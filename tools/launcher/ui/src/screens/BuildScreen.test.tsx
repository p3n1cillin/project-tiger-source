// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BuildScreen } from "./BuildScreen";

it("has each tool's own action, and Back", () => {
  const onAction = vi.fn();
  const onBack = vi.fn();
  render(<BuildScreen onAction={onAction} onBack={onBack} />);
  const [back, ...tools] = screen.getAllByRole("button");
  for (const b of tools) fireEvent.click(b);
  expect(onAction.mock.calls.map(([a]) => a.payload?.target ?? a.type)).toEqual(["tools/open-sandbox", "tools/open-tim", "tools/open-items", "mods-folder", "logs-folder"]);
  fireEvent.click(back);
  expect(onBack).toHaveBeenCalledOnce();
});
