/* Proot/Termux SysV shm emulation on memfd + SCM_RIGHTS (derived from termux/libandroid-shmem, BSD-3-Clause) */
#include <errno.h>
#include <pthread.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <sys/types.h>
#include <sys/ioctl.h>
#include <stddef.h>
#include <sys/syscall.h>

#include "shm_clean.h"

#define DBG(...) do {} while (0)
#define ANDROID_SHMEM_SOCKNAME "mxshm/%08x"
#define ROUND_UP(N, S) ((((N) + (S) - 1) / (S)) * (S))

static pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;

typedef struct {
	int id;
	void *addr;
	int descriptor;
	size_t size;
	bool markedForDeletion;
	key_t key;
} shmem_t;

static shmem_t* shmem = NULL;
static size_t shmem_amount = 0;
static int ashv_local_socket_id = 0;
static int ashv_pid_setup = 0;
static pthread_t ashv_listening_thread_id = 0;
static int shmem_counter = 0;
static int shmget_calls = 0;

static int ashmem_create_region(char const* name, size_t size)
{
	/* file-backed segment: any process can reopen by path (no SCM_RIGHTS dependency) */
	char path[256];
	snprintf(path, sizeof(path), "/tmp/%s", name);
	int fd = open(path, O_RDWR|O_CREAT|O_TRUNC, 0600);
	if (fd < 0) return -1;
	if (ftruncate(fd, (off_t)size) != 0) { close(fd); return -1; }
	return fd;
}

static int open_segment_file(int shmid, size_t *out_size)
{
	char path[256], name[128];
	snprintf(path, sizeof(path), "/tmp/mxshm_name_%d", shmid);
	FILE *f = fopen(path, "r");
	if (!f) return -1;
	if (!fgets(name, sizeof(name), f)) { fclose(f); return -1; }
	fclose(f);
	name[strcspn(name, "\n")] = 0;
	char fpath[256];
	snprintf(fpath, sizeof(fpath), "/tmp/%s", name);
	int fd = open(fpath, O_RDWR);
	if (fd < 0) return -1;
	struct stat st;
	if (fstat(fd, &st) != 0) { close(fd); return -1; }
	*out_size = (size_t)st.st_size;
	return fd;
}

static int ashmem_get_size_region(int fd)
{
	struct stat st;
	if (fstat(fd, &st) != 0) return -1;
	return (int)st.st_size;
}

static void ashv_ensure_listener(void);
static int listen_sock = -1;

static void ashv_check_pid(void)
{
	pid_t mypid = getpid();
	if (ashv_pid_setup == 0) {
		ashv_pid_setup = mypid;
	} else if (ashv_pid_setup != mypid) {
		ashv_pid_setup = mypid;
		/* child inherits the listener socket; keep socket id so shmid->socket mapping
		   stays valid, just drop in-memory segment table (fds are inherited, though). */
		shmem_amount = 0;
		pthread_mutex_unlock(&mutex);
		if (shmem != NULL) free(shmem);
		shmem = NULL;
		ashv_listening_thread_id = 0;
		if (listen_sock >= 0) { close(listen_sock); listen_sock = -1; }
		ashv_local_socket_id = 0;
	}
}

static int ashv_shmid_from_counter(int counter)
{
	return ashv_local_socket_id * 0x10000 + counter;
}
static int ashv_socket_id_from_shmid(int shmid)
{
	return shmid / 0x10000;
}
static int ashv_find_local_index(int shmid)
{
	for (size_t i = 0; i < shmem_amount; i++)
		if (shmem[i].id == shmid)
			return i;
	return -1;
}

static int ancil_send_fd(int sock, int fd)
{
	char nothing = '!';
	struct iovec nothing_ptr = { .iov_base = &nothing, .iov_len = 1 };
	struct { struct cmsghdr align; int fd[1]; } ancillary_data_buffer;
	struct msghdr message_header;
	memset(&message_header, 0, sizeof(message_header));
	message_header.msg_iov = &nothing_ptr;
	message_header.msg_iovlen = 1;
	message_header.msg_control = &ancillary_data_buffer;
	message_header.msg_controllen = sizeof(ancillary_data_buffer);
	struct cmsghdr* cmsg = CMSG_FIRSTHDR(&message_header);
	cmsg->cmsg_len = CMSG_LEN(sizeof(int));
	cmsg->cmsg_level = SOL_SOCKET;
	cmsg->cmsg_type = SCM_RIGHTS;
	memcpy(CMSG_DATA(cmsg), &fd, sizeof(int));
	message_header.msg_controllen = CMSG_SPACE(sizeof(int));
	return sendmsg(sock, &message_header, 0) >= 0 ? 0 : -1;
}

static int ancil_recv_fd(int sock)
{
	char nothing = '!';
	struct iovec nothing_ptr = { .iov_base = &nothing, .iov_len = 1 };
	struct { struct cmsghdr align; int fd[1]; } ancillary_data_buffer;
	struct msghdr message_header;
	memset(&message_header, 0, sizeof(message_header));
	message_header.msg_iov = &nothing_ptr;
	message_header.msg_iovlen = 1;
	message_header.msg_control = &ancillary_data_buffer;
	message_header.msg_controllen = sizeof(ancillary_data_buffer);
	if (recvmsg(sock, &message_header, 0) < 0) return -1;
	struct cmsghdr* cmsg = CMSG_FIRSTHDR(&message_header);
	if (!cmsg) return -1;
	int fd;
	memcpy(&fd, CMSG_DATA(cmsg), sizeof(int));
	return fd;
}

static void* ashv_thread_function(void* arg)
{
	int sock = *(int*)arg;
	free(arg);
	for (;;) {
		struct sockaddr_un addr;
		socklen_t len = sizeof(addr);
		memset(&addr, 0, sizeof(addr));
		int client = accept(sock, (struct sockaddr*)&addr, &len);
		if (client < 0) break;
		int shmid;
		if (read(client, &shmid, sizeof(shmid)) != sizeof(shmid)) { close(client); continue; }
		int idx = -1;
		pthread_mutex_lock(&mutex);
		idx = ashv_find_local_index(shmid);
		pthread_mutex_unlock(&mutex);
		if (idx == -1) { DBG("[shm] listener: unknown shmid=%d (amount=%zu)", shmid, shmem_amount); close(client); continue; }
		DBG("[shm] listener: serving shmid=%d idx=%d", shmid, idx);
		key_t key = shmem[idx].key;
		if (write(client, &key, sizeof(key)) != sizeof(key)) { close(client); continue; }
		if (ancil_send_fd(client, shmem[idx].descriptor) != 0) { close(client); continue; }
		close(client);
	}
	return NULL;
}

static int ashv_read_remote_segment(int shmid)
{
	struct sockaddr_un addr;
	memset(&addr, 0, sizeof(addr));
	addr.sun_family = AF_UNIX;
	sprintf(&addr.sun_path[1], ANDROID_SHMEM_SOCKNAME, ashv_socket_id_from_shmid(shmid));
	int addrlen = sizeof(addr.sun_family) + strlen(&addr.sun_path[1]) + 1;

	int recvsock = socket(AF_UNIX, SOCK_STREAM, 0);
	if (recvsock == -1) return -1;
	if (connect(recvsock, (struct sockaddr*) &addr, addrlen) != 0) {
	/* Fallback: look up shmid via key registry files and open memfd through /proc/<owner>/fd is not permitted in PRoot;
	   so instead try well-known fd-by-key file path approach: none available. Retry after brief wait in case binder is in progress. */
	usleep(5000);
	if (connect(recvsock, (struct sockaddr*) &addr, addrlen) != 0) { DBG("[shm] read_remote connect fail %s addr=%s", strerror(errno), &addr.sun_path[1]); close(recvsock); return -1; }
	}

	if (write(recvsock, &shmid, sizeof(shmid)) != sizeof(shmid)) { close(recvsock); return -1; }
	key_t key;
	if (read(recvsock, &key, sizeof(key_t)) != sizeof(key_t)) { DBG("[shm] read_remote read key fail"); close(recvsock); return -1; }
	int descriptor = ancil_recv_fd(recvsock);
	if (descriptor < 0) { DBG("[shm] read_remote recv fd fail %s", strerror(errno)); close(recvsock); return -1; }
	close(recvsock);
	int size = ashmem_get_size_region(descriptor);
	if (size == 0 || size == -1) return -1;
	int idx = shmem_amount;
	shmem_amount ++;
	shmem = realloc(shmem, shmem_amount * sizeof(shmem_t));
	shmem[idx].id = shmid;
	shmem[idx].descriptor = descriptor;
	shmem[idx].size = size;
	shmem[idx].addr = NULL;
	shmem[idx].markedForDeletion = false;
	shmem[idx].key = key;
	return idx;
}

static int shmid_by_key(key_t key)
{
	char path[256], buf[128];
	snprintf(path, sizeof(path), "/tmp/mxshm_key_%d", (int)key);
	FILE *f = fopen(path, "r");
	if (!f) return -1;
	if (!fgets(buf, sizeof(buf), f)) { fclose(f); return -1; }
	fclose(f);
	return atoi(buf);
}

static void set_key_shmid(key_t key, int shmid)
{
	char path[256];
	snprintf(path, sizeof(path), "/tmp/mxshm_key_%d", (int)key);
	FILE *f = fopen(path, "w");
	if (f) { fprintf(f, "%d\n", shmid); fclose(f); }
}

static int reg_create_new(key_t key, size_t size, int socket_id, int counter)
{
	int idx = shmem_amount;
	shmem_amount++;
	shmem = realloc(shmem, shmem_amount * sizeof(shmem_t));
	int shmid = ashv_shmid_from_counter(counter);
	char name[64];
	snprintf(name, sizeof(name), "mxshm_seg_%d", shmid);
	size = ROUND_UP(size, 4096);
	shmem[idx].size = size;
	shmem[idx].descriptor = ashmem_create_region(name, size);
	{
		char npath[256];
		snprintf(npath, sizeof(npath), "/tmp/mxshm_name_%d", shmid);
		FILE *nf = fopen(npath, "w");
		if (nf) { fprintf(nf, "%s\n", name); fclose(nf); }
	}
	shmem[idx].addr = NULL;
	shmem[idx].id = shmid;
	shmem[idx].markedForDeletion = false;
	shmem[idx].key = key;
	if (shmem[idx].descriptor < 0) { shmem_amount--; return -1; }
	return shmid;
}

static void ashv_ensure_listener(void)
{
	if (ashv_listening_thread_id != 0) return;
	if (listen_sock < 0) {
		listen_sock = socket(AF_UNIX, SOCK_STREAM, 0);
		if (listen_sock < 0) return;
		/* reuse inherited bound socket after fork: socket_id is inherited too */
		if (ashv_local_socket_id == 0) {
			int sock = listen_sock;
			for (int i = 0; i < 4096; i++) {
				struct sockaddr_un addr;
				memset(&addr, 0, sizeof(addr));
				addr.sun_family = AF_UNIX;
				ashv_local_socket_id = (getpid() + i) & 0xffff;
				sprintf(&addr.sun_path[1], ANDROID_SHMEM_SOCKNAME, ashv_local_socket_id);
				int len = offsetof(struct sockaddr_un, sun_path) + 1 + strlen(&addr.sun_path[1]);
				if (bind(sock, (struct sockaddr*)&addr, len) != 0) continue;
				break;
			}
			if (listen(sock, 16) != 0) { close(sock); listen_sock = -1; ashv_local_socket_id = 0; return; }
		}
	}
	int *arg = malloc(sizeof(int));
	*arg = listen_sock;
	pthread_create(&ashv_listening_thread_id, NULL, &ashv_thread_function, arg);
}

int libandroid_shmget(key_t key, size_t size, int flags)
{
	(void) flags;
	DBG("[shm] shmget key=%d size=%zu flags=%d", key, size, flags);
	ashv_check_pid();
	if (shmget_calls++ > 200000) _exit(0); /* runaway loop guard */
	pthread_mutex_lock(&mutex);

	ashv_ensure_listener();

	int shmid = -1;
	if (key != IPC_PRIVATE) {
		shmid = shmid_by_key(key);
		if (shmid != -1) {
			/* existing segment: hand back id; attach happens in shmat (file fallback supported) */
			/* verify the backing name file exists to avoid stale registry */
			char npath[256];
			snprintf(npath, sizeof(npath), "/tmp/mxshm_name_%d", shmid);
			if (access(npath, R_OK) == 0) { pthread_mutex_unlock(&mutex); return shmid; }
		}
	}
	shmem_counter = (shmem_counter + 1) & 0x7fff;
	shmid = reg_create_new(key, size, ashv_local_socket_id, shmem_counter);
	if (shmid < 0) { DBG("[shm] shmget create fail %s", strerror(errno)); pthread_mutex_unlock(&mutex); return -1; }
	if (key != IPC_PRIVATE) set_key_shmid(key, shmid);
	DBG("[shm] shmget -> shmid=%d", shmid);
	pthread_mutex_unlock(&mutex);
	return shmid;
}

void* libandroid_shmat(int shmid, void const* shmaddr, int shmflg)
{
	ashv_check_pid();
	ashv_ensure_listener();
	int socket_id = ashv_socket_id_from_shmid(shmid);
	pthread_mutex_lock(&mutex);
	int idx = ashv_find_local_index(shmid);
	if (idx == -1 && socket_id != ashv_local_socket_id) idx = ashv_read_remote_segment(shmid);
	if (idx == -1) {
		size_t fsz = 0;
		int ffd = open_segment_file(shmid, &fsz);
		if (ffd >= 0) {
			idx = shmem_amount;
			shmem_amount++;
			shmem = realloc(shmem, shmem_amount * sizeof(shmem_t));
			shmem[idx].id = shmid;
			shmem[idx].descriptor = ffd;
			shmem[idx].size = fsz;
			shmem[idx].addr = NULL;
			shmem[idx].markedForDeletion = false;
			shmem[idx].key = 0;
			DBG("[shm] adopted file-backed segment shmid=%d size=%zu", shmid, fsz);
		}
	}
	if (idx == -1) { DBG("[shm] shmat shmid=%d socket_id=%d local_socket=%d addr=%p -> EINVAL", shmid, socket_id, ashv_local_socket_id, shmaddr); pthread_mutex_unlock(&mutex); errno = EINVAL; return (void*)-1; }
	if (shmem[idx].addr == NULL) {
		DBG("[shm] mmap size=%zu flg=%d", shmem[idx].size, shmflg);
		int prot = PROT_READ | ((shmflg & SHM_RDONLY) == 0 ? PROT_WRITE : 0);
		int mflags = MAP_SHARED | (shmaddr ? MAP_FIXED : 0);
		void *a = mmap((void*)shmaddr, shmem[idx].size, prot, mflags, shmem[idx].descriptor, 0);
		if (a == MAP_FAILED) { DBG("[shm] mmap failed: %s", strerror(errno)); pthread_mutex_unlock(&mutex); errno = EINVAL; return (void*)-1; }
		shmem[idx].addr = a;
	}
	void *addr = shmem[idx].addr;
	pthread_mutex_unlock(&mutex);
	return addr;
}

int libandroid_shmdt(void const* shmaddr)
{
	ashv_check_pid();
	pthread_mutex_lock(&mutex);
	for (size_t i = 0; i < shmem_amount; i++) {
		if (shmem[i].addr == shmaddr) {
			munmap(shmem[i].addr, shmem[i].size);
			shmem[i].addr = NULL;
			pthread_mutex_unlock(&mutex);
			return 0;
		}
	}
	pthread_mutex_unlock(&mutex);
	return 0;
}

int libandroid_shmctl(int shmid, int cmd, void *buf)
{
	(void)cmd; (void)buf;
	ashv_check_pid();
	pthread_mutex_lock(&mutex);
	int idx = ashv_find_local_index(shmid);
	if (idx != -1) {
		close(shmem[idx].descriptor);
		shmem[idx].descriptor = -1;
		shmem_amount--;
		memmove(&shmem[idx], &shmem[idx+1], (shmem_amount - idx) * sizeof(shmem_t));
		/* remove key file if it pointed to this shmid */
	}
	pthread_mutex_unlock(&mutex);
	return 0;
}

int libandroid_shmat_fd(int shmid, size_t* out_size)
{
	ashv_check_pid();
	pthread_mutex_lock(&mutex);
	int idx = ashv_find_local_index(shmid);
	if (idx == -1) idx = ashv_read_remote_segment(shmid);
	if (idx == -1) { pthread_mutex_unlock(&mutex); errno = EINVAL; return -1; }
	int fd = shmem[idx].descriptor;
	*out_size = shmem[idx].size;
	pthread_mutex_unlock(&mutex);
	return fd;
}
int libandroid_shmdt_fd(int fd) { (void)fd; return 0; }


int shmget(key_t key, size_t size, int flags) { DBG("[shm] wrapper shmget key=%d", key); return libandroid_shmget(key, size, flags); }
void* shmat(int shmid, void const *shmaddr, int shmflg) { return libandroid_shmat(shmid, shmaddr, shmflg); }
int shmdt(void const *shmaddr) { return libandroid_shmdt(shmaddr); }
int shmctl(int shmid, int cmd, void *buf) { return libandroid_shmctl(shmid, cmd, buf); }
