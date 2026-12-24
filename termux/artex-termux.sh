#!/bin/sh
# ARTEX on Termux (proot-distro path)
# Run inside Termux:  sh artex-termux.sh [--start]
# Installs Debian proot (+PostgreSQL) and the compiled SysV shm/sem shims,
# drops the ARTEX arm64 release next to a config.json, and starts it.
set -eu
VERSION="${ARTEX_VERSION:-0.3.15}"
REPO="${ARTEX_REPO:-marwanainaili2307-web/ARTEX-1}"
DISTRO="${ARTEX_DISTRO:-debian}"
ROOT="${ARTEX_ROOT:-/root/artex}"
PGPORT="${ARTEX_PGPORT:-5432}"
API_PORT="${ARTEX_PORT:-8787}"
DB_NAME="${ARTEX_DB:-artex}"
DB_USER="${ARTEX_DBUSER:-artex}"
DB_PASS="$(head -c 12 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 16)"

say(){ printf '\033[36m[*]\033[0m %s\n' "$*"; }
ok(){ printf '\033[32m[+]\033[0m %s\n' "$*"; }
die(){ printf '\033[31m[x]\033[0m %s\n' "$*" >&2; exit 1; }

# Detect the Termux (non-proot) side without relying on TERMUX_VERSION:
if [ "${ARTEX_INSIDE:-}" != 1 ] && { [ -n "${TERMUX_VERSION:-}" ] || [ -d /data/data/com.termux ] || { [ -n "${PREFIX:-}" ] && [ "${PREFIX#/data/data/com.termux}" != "$PREFIX" ]; }; }; then
  command -v proot-distro >/dev/null 2>&1 || { say "installing proot-distro"; pkg install -y proot-distro; }
  proot-distro install "$DISTRO" >/dev/null 2>&1 || proot-distro login "$DISTRO" -- true >/dev/null 2>&1 || true
  # copy the script into the distro and run it there
  SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
  proot-distro login "$DISTRO" --shared-tmp -- sh -c "cat > /root/artex-termux.sh" < "$SELF" || die "could not copy script into distro"
  proot-distro login "$DISTRO" --shared-tmp -- env ARTEX_INSIDE=1 ARTEX_VERSION="$VERSION" ARTEX_REPO="$REPO" ARTEX_PORT="$API_PORT" sh /root/artex-termux.sh "$@"
  exit 0
fi

echo "ARTEX on Termux (proot)"
echo "-------------------------"

if [ "${ARTEX_SKIP_PREREQ:-0}" != 1 ]; then
  command -v apt-get >/dev/null 2>&1 || die "this script must run inside a Debian/Ubuntu proot (apt-get missing)"
  command -v psql >/dev/null 2>&1 || { say "installing postgresql + toolchain"; apt-get update -qq && apt-get install -y -qq postgresql postgresql-client gcc libc6-dev curl unzip ca-certificates >/dev/null; }
fi
ok "prereqs present"
mkdir -p "$ROOT"
cd "$ROOT"

# ── 1) shims (SysV shm + sem emulation for PRoot) ─────────────────────────
if [ ! -f "$ROOT/libandroid-shmem.so" ] || [ ! -f "$ROOT/libmxsem.so" ]; then
  if [ -n "${ARTEX_SHIM_SRC:-}" ] && [ -d "$ARTEX_SHIM_SRC" ]; then
    say "building shims from $ARTEX_SHIM_SRC"
    sh "$ARTEX_SHIM_SRC/build-shims.sh" "$ROOT"
  else
    say "fetching shim sources from repo termux/"
    SHIM_TMP="$ROOT/.shimsrc"; rm -rf "$SHIM_TMP"; mkdir -p "$SHIM_TMP"
    for f in shmem_proot.c sem_proot.c shm_clean.h build-shims.sh; do
      curl -fsSL -o "$SHIM_TMP/$f" "https://raw.githubusercontent.com/$REPO/${ARTEX_BRANCH:-termux-installer}/termux/$f" || die "fetch $f failed"
    done
    sh "$SHIM_TMP/build-shims.sh" "$ROOT"
    rm -rf "$SHIM_TMP"
  fi
fi
PRELOAD="$ROOT/libandroid-shmem.so:$ROOT/libmxsem.so"
ok "shims: $PRELOAD"

# free space: apt lists + downloaded .debs are the biggest one-off cost
apt-get clean >/dev/null 2>&1 || true
rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/*.deb 2>/dev/null || true

# gcc/libc6-dev are only needed to build the shims — drop them unless ARTEX_KEEP_TOOLCHAIN=1
if [ "${ARTEX_KEEP_TOOLCHAIN:-0}" != 1 ]; then
  apt-get purge -y -qq gcc libc6-dev >/dev/null 2>&1 || true
  apt-get autoremove -y -qq >/dev/null 2>&1 || true
  ok "freed toolchain + apt caches"
fi

# ── 2) PostgreSQL with the shims ───────────────────────────────────────────
# Debian keeps server binaries in /usr/lib/postgresql/<ver>/bin (not on PATH, and
# `su` resets PATH anyway), while Alpine puts them in /usr/bin.  Resolve both.
PGBIN=""
for d in /usr/lib/postgresql/*/bin /usr/local/pgsql/bin /usr/bin; do
  if [ -x "$d/initdb" ] && [ -x "$d/pg_ctl" ]; then PGBIN="$d"; break; fi
done
[ -n "$PGBIN" ] || die "postgresql server binaries (initdb/pg_ctl) not found - run: apt install postgresql"
export PATH="$PGBIN:$PATH"
ok "postgres binaries: $PGBIN"
PGDATA="$ROOT/pgdata"
if [ ! -d "$PGDATA/base" ]; then
  say "initdb"
  mkdir -p "$PGDATA"; chown postgres:postgres "$PGDATA" "$ROOT"; chmod 700 "$PGDATA"
  touch "$ROOT/pg.log"; chown postgres:postgres "$ROOT/pg.log"
  su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=$PRELOAD initdb -D '$PGDATA' -U '$DB_USER' --auth=trust -E UTF8 --locale=C" >/dev/null
  ok "initdb done"
fi
# readiness probe: a TCP connect. `pg_ctl status` cannot be trusted under proot
# because each login is a fresh process tree (no shared pid namespace view).
pg_ready(){ su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=$PRELOAD psql -h 127.0.0.1 -p $PGPORT -U '$DB_USER' -d postgres -tAc 'SELECT 1'" 2>/dev/null | grep -q 1; }
if ! pg_ready; then
  say "starting postgres on 127.0.0.1:$PGPORT"
  # proot logins are fresh process namespaces: a postmaster.pid left over from a
  # previous session may point at an unrelated PID.  TCP probe failed -> it is stale.
  if [ -f "$PGDATA/postmaster.pid" ]; then
    say "removing stale postmaster.pid (no server answering)"
    rm -f "$PGDATA/postmaster.pid"
  fi
  rm -f "/tmp/.s.PGSQL.$PGPORT" "/tmp/.s.PGSQL.$PGPORT.lock" 2>/dev/null || true
  su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=$PRELOAD pg_ctl -D '$PGDATA' -l '$ROOT/pg.log' -w -t 20 -o '-p $PGPORT -k /tmp -h 127.0.0.1' start" >/dev/null || true
  pg_ready || { tail -8 "$ROOT/pg.log" 2>/dev/null; die "postgres did not come up - see $ROOT/pg.log"; }
  ok "postgres up"
fi
su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=$PRELOAD psql -h 127.0.0.1 -p $PGPORT -U '$DB_USER' -d postgres -tAc \"SELECT 1 FROM pg_database WHERE datname='$DB_NAME'\"" 2>/dev/null | grep -q 1 || \
  su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=$PRELOAD psql -h 127.0.0.1 -p $PGPORT -U '$DB_USER' -d postgres -c \"CREATE DATABASE $DB_NAME OWNER $DB_USER\"" >/dev/null
ok "database $DB_NAME ready"

# ── 3) ARTEX release ───────────────────────────────────────────────────────
ZIP="$ROOT/artex-$VERSION-linux-arm64.zip"
if [ ! -x "$ROOT/artex-$VERSION-linux-arm64/artex" ]; then
  say "downloading ARTEX v$VERSION (linux-arm64)"
  curl -fsSL -o "$ZIP" "https://github.com/$REPO/releases/download/v$VERSION/artex-$VERSION-linux-arm64.zip"
  curl -fsSL -o "$ROOT/SHA256SUMS" "https://github.com/$REPO/releases/download/v$VERSION/SHA256SUMS"
  ( cd "$ROOT" && grep "artex-$VERSION-linux-arm64.zip" SHA256SUMS | sha256sum -c - ) || die "sha256 mismatch"
  unzip -q -o "$ZIP" -d "$ROOT"
  rm -f "$ZIP" "$ROOT/SHA256SUMS"
  ok "unpacked"
fi
BIN="$ROOT/artex-$VERSION-linux-arm64"
cd "$BIN"

# ── 4) config.json + supervisor wrapper ────────────────────────────────────
cat > "$BIN/config.json" <<JSON
{
  "database": {
    "host": "127.0.0.1",
    "port": $PGPORT,
    "user": "$DB_USER",
    "password": "$DB_PASS",
    "dbname": "$DB_NAME",
    "sslmode": "disable"
  }
}
JSON
ok "config.json written"

cat > "$BIN/run-artex.sh" <<EOF
#!/bin/sh
# ARTEX under PRoot shims. Usage: ./run-artex.sh [extra artex flags]
export LD_PRELOAD="$PRELOAD"
PGDATA="$ROOT/pgdata"; PGPORT="$PGPORT"; PRELOAD="$PRELOAD"
if ! su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=\$PRELOAD psql -h 127.0.0.1 -p \$PGPORT -U $DB_USER -tAc 'SELECT 1'" >/dev/null 2>&1; then
  [ -f "\$PGDATA/postmaster.pid" ] && rm -f "\$PGDATA/postmaster.pid"
  rm -f "/tmp/.s.PGSQL.\$PGPORT" "/tmp/.s.PGSQL.\$PGPORT.lock" 2>/dev/null || true
  su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=\$PRELOAD pg_ctl -D \$PGDATA -l $ROOT/pg.log -w -t 20 -o '-p \$PGPORT -k /tmp -h 127.0.0.1' start" >/dev/null 2>&1 || true
  su -s /bin/sh postgres -c "PATH=$PGBIN:\$PATH LD_PRELOAD=\$PRELOAD psql -h 127.0.0.1 -p \$PGPORT -U $DB_USER -tAc 'SELECT 1'" >/dev/null 2>&1 || \
    { tail -8 "$ROOT/pg.log"; echo "postgres failed to start" >&2; exit 1; }
fi
if [ "\$#" -eq 0 ]; then
  exec "$BIN/artex" -addr 127.0.0.1:$API_PORT -proxy 127.0.0.1:$((API_PORT + 1))
fi
exec "$BIN/artex" "\$@"
EOF
chmod +x "$BIN/run-artex.sh"
ok "launcher: $BIN/run-artex.sh"
say "start with:  cd $BIN && ./run-artex.sh"
case "${1:-}" in
  --start) say "starting"; exec "$BIN/run-artex.sh" ;;
  --inside) ;;  # internal: we are already in the proot
  *) say "ready. start:  cd $BIN && ./run-artex.sh" ;;
esac
