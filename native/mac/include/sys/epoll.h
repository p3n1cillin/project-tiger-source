// SPDX-License-Identifier: GPL-2.0-or-later
// The part of Linux's epoll that hle_net.c uses, on kqueue (mac_sys.c).
#pragma once
#include <stdint.h>
enum { EPOLLIN = 1, EPOLLOUT = 4, EPOLLERR = 8, EPOLLHUP = 0x10, EPOLLRDHUP = 0x2000 };
enum { EPOLL_CTL_ADD = 1, EPOLL_CTL_DEL = 2, EPOLL_CTL_MOD = 3 };
#define EPOLL_CLOEXEC 1
struct epoll_event { uint32_t events; union { int fd; uint64_t u64; } data; };
int epoll_create1(int flags);
int epoll_ctl(int ep, int op, int fd, struct epoll_event* ev);
int epoll_wait(int ep, struct epoll_event* ev, int max, int ms);
