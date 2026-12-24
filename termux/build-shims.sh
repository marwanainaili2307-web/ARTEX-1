#!/bin/sh
# Build the PRoot SysV shm/sem shims (musl). Run inside a proot-distro Alpine
# with gcc installed ("apk add gcc musl-dev"). Debian/glibc also works.
set -eu
DIR=$(cd "$(dirname "$0")" && pwd)
CC="${CC:-gcc}"
OUT="${1:-$DIR/out}"
mkdir -p "$OUT"

$CC -fPIC -shared -std=gnu11 -Wall -I"$DIR" -DSHM_ALIAS_MODE \
    -o "$OUT/libandroid-shmem.so" "$DIR/shmem_proot.c"
$CC -fPIC -shared -std=gnu11 -Wall \
    -o "$OUT/libmxsem.so" "$DIR/sem_proot.c"

echo "[+] built: $OUT/libandroid-shmem.so $OUT/libmxsem.so"
echo "LD_PRELOAD=$OUT/libandroid-shmem.so:$OUT/libmxsem.so"
