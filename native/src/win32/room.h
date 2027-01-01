// SPDX-License-Identifier: GPL-2.0-or-later
// Included by win32.c and by tools/low_room_test.c.
#pragma once
#include <windows.h>
#include <psapi.h>
#include "d1.h"

// The eboot runs at one fixed address, and Windows, a driver or an overlay can have put something there before main(). A fresh process
// is empty while it is still suspended: this starts the program again as one, keeps the room in it before anything else runs, and
// stays as its parent. Only when the room is taken; says what took it.
// Where Windows is set not to spread a program's memory out (Exploit protection: "Randomize memory allocations", "High-entropy ASLR"),
// the stack of every new process lies at just this address, suspended or not. So the new process asks for both.
static void room_taken(HANDLE p, u64 base, u64 size) {
    MEMORY_BASIC_INFORMATION mi;
    for (u64 a = base; a < base + size && VirtualQueryEx(p, (void*)a, &mi, sizeof mi); a = (u64)mi.BaseAddress + mi.RegionSize) {
        char path[MAX_PATH] = "";
        if (mi.State == MEM_FREE) continue;
        path[K32GetMappedFileNameA(p, mi.AllocationBase, path, sizeof path - 1)] = 0;
        const char* f = strrchr(path, '\\');
        d1_log("d1native: 0x%llx to 0x%llx is taken (%s%s)", (unsigned long long)mi.BaseAddress, (unsigned long long)mi.BaseAddress + mi.RegionSize,
               mi.Type == MEM_IMAGE ? "program " : mi.Type == MEM_MAPPED ? "file " : "memory of this process", f ? f + 1 : "");
    }
}
void d1w_make_room(u64 base, u64 size) {
    int free_ = 1;
    size = (size + 0xffff) & ~0xffffull;
    if (GetEnvironmentVariableW(L"D1_ROOM_KEPT", NULL, 0)) {
        VirtualFree((void*)base, 0, MEM_RELEASE);
        SetEnvironmentVariableW(L"D1_ROOM_KEPT", NULL);
        return;
    }
    MEMORY_BASIC_INFORMATION mi;
    for (u64 a = base; a < base + size && VirtualQuery((void*)a, &mi, sizeof mi); a = (u64)mi.BaseAddress + mi.RegionSize) free_ &= mi.State == MEM_FREE;
    if (free_) return;
    room_taken(GetCurrentProcess(), base, size);
    wchar_t exe[32768];
    if (!GetModuleFileNameW(NULL, exe, 32768)) return;
    HANDLE job = CreateJobObjectW(NULL, NULL);  // who ends this process ends the game with it
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION li = {.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE};
    SetInformationJobObject(job, JobObjectExtendedLimitInformation, &li, sizeof li);
    SetEnvironmentVariableW(L"D1_ROOM_KEPT", L"1");
    DWORD64 spread = 1ull << 16 | 1ull << 20;  // PROCESS_CREATION_MITIGATION_POLICY_{BOTTOM_UP,HIGH_ENTROPY}_ASLR_ALWAYS_ON
    _Alignas(16) char room[256];
    SIZE_T room_size = sizeof room;
    LPPROC_THREAD_ATTRIBUTE_LIST list = (void*)room;
    if (!InitializeProcThreadAttributeList(list, 1, 0, &room_size) ||
        !UpdateProcThreadAttribute(list, 0, PROC_THREAD_ATTRIBUTE_MITIGATION_POLICY, &spread, sizeof spread, NULL, NULL)) list = NULL;
    for (int k = 0; k < 16; k++) {
        STARTUPINFOEXW si = {.lpAttributeList = list};
        PROCESS_INFORMATION pi;
        GetStartupInfoW(&si.StartupInfo);
        si.StartupInfo.lpReserved2 = NULL, si.StartupInfo.cbReserved2 = 0;
        if (list) si.StartupInfo.cb = sizeof si;
        if (!CreateProcessW(exe, GetCommandLineW(), NULL, NULL, TRUE, CREATE_SUSPENDED | (list ? EXTENDED_STARTUPINFO_PRESENT : 0), NULL, NULL,
                            &si.StartupInfo, &pi)) {
            d1_log("d1native: could not start again (error %lu)", GetLastError());
            break;
        }
        if (VirtualAllocEx(pi.hProcess, (void*)base, size, MEM_RESERVE, PAGE_NOACCESS) == (void*)base) {
            DWORD code = 1;
            d1_log("d1native: starting again with the room kept");
            fflush(NULL);
            AssignProcessToJobObject(job, pi.hProcess);
            AllowSetForegroundWindow(pi.dwProcessId);
            ResumeThread(pi.hThread);
            WaitForSingleObject(pi.hProcess, INFINITE);
            GetExitCodeProcess(pi.hProcess, &code);
            TerminateProcess(GetCurrentProcess(), code);
        }
        if (!k) room_taken(pi.hProcess, base, size);
        TerminateProcess(pi.hProcess, 1);
        CloseHandle(pi.hThread);
        CloseHandle(pi.hProcess);
    }
    SetEnvironmentVariableW(L"D1_ROOM_KEPT", NULL);
}
