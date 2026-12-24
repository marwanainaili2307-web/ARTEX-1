/* SysV semaphore emulation for PRoot: file-backed counting semaphores with flock */
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/sem.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <unistd.h>

#define MX_SEM_MAX 256

static void sem_path(int key, int idx, char *out, size_t n){ snprintf(out, n, "/tmp/mxsem_%d_%d", key, idx); }

int semget(int key, int nsems, int flags)
{
	(void)flags;
	if (nsems <= 0 || nsems > MX_SEM_MAX) { errno = EINVAL; return -1; }
	for (int i = 0; i < nsems; i++) {
		char p[160]; sem_path(key, i, p, sizeof p);
		int fd = open(p, O_RDWR|O_CREAT, 0600);
		if (fd < 0) { errno = EACCES; return -1; }
		close(fd);
	}
	return key;
}

/* waitpid-free blocking semop for values 0 and -1 (post/wait) */
static int sem_try_op(int fd, int num, int op, int wait)
{
	(void)num;
	flock(fd, LOCK_EX);
	unsigned long v = 0;
	if (pread(fd, &v, sizeof v, 0) != (ssize_t)sizeof v) v = 0;
	int ok;
	if (op < 0) {
		unsigned long need = (unsigned long)(-(long)op);
		ok = v >= need;
		if (ok) { v -= need; pwrite(fd, &v, sizeof v, 0); }
	} else {
		v += (unsigned long)op;
		pwrite(fd, &v, sizeof v, 0);
		ok = 1;
	}
	flock(fd, LOCK_UN);
	if (!ok) {
		if (wait) { usleep(10000); return -2; }
		errno = EAGAIN; return -1;
	}
	return 0;
}

int semop(int semid, struct sembuf *sops, size_t nsops)
{
	for (size_t i = 0; i < nsops; i++) {
		char p[160]; sem_path(semid, sops[i].sem_num, p, sizeof p);
		int fd = open(p, O_RDWR);
		if (fd < 0) { errno = EINVAL; return -1; }
		int r;
		for (;;) {
			r = sem_try_op(fd, sops[i].sem_num, (int)sops[i].sem_op, 1);
			if (r != -2) break;
		}
		close(fd);
		if (r < 0) return -1;
	}
	return 0;
}

int semctl(int semid, int semnum, int cmd, ...)
{
	(void)cmd; (void)semnum; (void)semid;
	return 0;
}

int semtimedop(int semid, struct sembuf *sops, size_t nsops, const struct timespec *t)
{
	(void)t; return semop(semid, sops, nsops);
}
