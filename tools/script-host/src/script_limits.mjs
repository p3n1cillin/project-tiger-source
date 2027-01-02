// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A time and a memory limit for scripts somebody else may have written: a draft or a mod (docs/SANDBOX.md, "Drafts from other
// people"). The script machine stops a thread after a million instructions by itself; a loop that starts more of them, or keeps
// all it makes, went on. Past a limit every thread that runs breaks off with the reason, and the mission stands still.

import { getHeapStatistics } from "node:v8";

export const LIMITS = { ms: 5000, bytes: 768 * 1024 * 1024 }; // for one message of the host, a tick; for the whole mission
const LOOK = 4096; // instructions between two looks

const used = () => getHeapStatistics().used_heap_size;

export function limitScripts(session, { ms, bytes } = LIMITS, now = () => performance.now(), heap = used) {
  const { vm } = session.runtime;
  const before = heap();
  const handle = session.handle.bind(session);
  let began = now();
  let count = 0;
  session.handle = (msg) => {
    began = now();
    return handle(msg);
  };
  vm.debugHook = {
    beforeInstruction(thread) {
      if (++count % LOOK === 0) {
        if (now() - began > ms) thread.fail(`the scripts took longer than ${ms / 1000} s at once`);
        if (heap() - before > bytes) thread.fail(`the scripts use more than ${Math.round(bytes / 1024 / 1024)} MB`);
      }
      return "continue";
    },
  };
}
