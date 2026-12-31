// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// tools/voice-lines.mjs on a bank made up here: no game data.

import assert from "node:assert/strict";
import { it } from "node:test";
import { bankTexts } from "../tools/voice-lines.mjs";

it("a text is its pieces, each character raised by the piece's own number", () => {
  const pieces = [["it’s ", 31], ["here", 5], ["Zoë", 1]].map(([text, raise]) => ({ raise, data: Buffer.from([...text].map((c) => String.fromCodePoint(c.codePointAt(0) - raise)).join("")) }));
  const [texts, first, chars] = [0x60, 0x80, 0x100];
  const bank = Buffer.alloc(0x180);
  bank.writeUInt32LE(2, 0x48);
  bank.writeBigInt64LE(BigInt(texts - 16 - 0x50), 0x50);
  // the first text is the first two pieces, the second the third
  for (const [i, piece, count] of [[0, 0, 2], [1, 2, 1]]) {
    bank.writeBigInt64LE(BigInt(first + 32 * piece - (texts + 16 * i)), texts + 16 * i);
    bank.writeUInt32LE(count, texts + 16 * i + 8);
  }
  pieces.reduce((to, { raise, data }, i) => {
    const at = first + 32 * i;
    bank.writeBigInt64LE(BigInt(to - (at + 8)), at + 8);
    bank.writeUInt16LE(data.length, at + 0x14);
    bank.writeUInt8(raise, at + 0x18);
    data.copy(bank, to);
    return to + data.length;
  }, chars);
  assert.deepEqual(bankTexts(bank), ["it’s here", "Zoë"]);
});
