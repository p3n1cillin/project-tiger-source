// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameState } from "@/bridge/messages";
import { GameScreen } from "./GameScreen";

afterEach(cleanup);

const saved: GameState = { discord: true, direct: true, native: false, towerNpcs: true, noIdleKick: false, ascendToLight: false, startItems: false, saved: false, error: "" };
const none = () => undefined;
const nav = { servers: true, onTab: none, onBack: none, onOther: none };
const NATIVE = "Run without the emulator (experimental)";
const TOWER = "Tower characters (This PC)";
const IDLE = "Never kick for inactivity (This PC)";
const YEAR_ONE = "Year 1 gear can reach your Light (This PC)";

describe("GameScreen", () => {
  it("sends the whole group once something changed", () => {
    const onAction = vi.fn();
    render(<GameScreen state={saved} onAction={onAction} nav={nav} />);
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Show what I'm playing in Discord"));
    fireEvent.click(screen.getByLabelText("Connect straight to other players"));
    fireEvent.click(screen.getByLabelText(NATIVE));
    fireEvent.click(screen.getByLabelText(IDLE));
    fireEvent.click(screen.getByLabelText(YEAR_ONE));
    fireEvent.click(save);
    expect(onAction.mock.calls).toEqual([[{ type: "settings/save-game", payload: { discord: false, direct: false, native: true, towerNpcs: true, noIdleKick: true, ascendToLight: true, startItems: false } }]]);
  });

  it("greys what the install does not have, says why, and sends its saved value back unchanged", () => {
    const onAction = vi.fn();
    render(<GameScreen state={{ ...saved, native: true, unsupported: ["native"] }} onAction={onAction} nav={nav} />);
    expect([NATIVE, TOWER, IDLE, YEAR_ONE].map((name) => screen.getByLabelText<HTMLInputElement>(name).disabled)).toEqual([true, false, false, false]);
    expect(screen.getByText("This release does not have it.")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Start the item manager with the game (This PC)"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAction.mock.calls[0][0].payload).toEqual({ discord: true, direct: true, native: true, towerNpcs: true, noIdleKick: false, ascendToLight: false, startItems: true });
  });
});
