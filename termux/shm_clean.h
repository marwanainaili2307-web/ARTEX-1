#ifndef MX_SHM_H
#define MX_SHM_H
#include <stddef.h>
#include <sys/ipc.h>
#ifndef IPC_PRIVATE
#define IPC_PRIVATE 0
#endif
#include <sys/types.h>
#include <sys/mman.h>
#ifndef SHM_RDONLY
#define SHM_RDONLY 010000
#endif
typedef int mxkey_t;
extern int libandroid_shmget(mxkey_t key, size_t size, int flags);
extern void* libandroid_shmat(int shmid, void const* shmaddr, int shmflg);
extern int libandroid_shmdt(void const* shmaddr);
extern int libandroid_shmctl(int shmid, int cmd, void* buf);
int shmget(mxkey_t key, size_t size, int flags);
void* shmat(int shmid, void const* shmaddr, int shmflg);
int shmdt(void const* shmaddr);
int shmctl(int shmid, int cmd, void* buf);
#endif
