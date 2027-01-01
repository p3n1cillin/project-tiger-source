// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => { cleanup(); delete window.chrome; });

describe("App over a running game", () => {
  it("shows only the Events page until the host closes it, and Back asks the host", () => {
    let send!: (data: unknown) => void;
    const postMessage = vi.fn();
    window.chrome = { webview: { postMessage, removeEventListener: vi.fn(), addEventListener: (_t, l) => { send = (data) => l({ data } as MessageEvent<unknown>); } } };
    render(<App />);
    act(() => send({ type: "state/events", payload: { open: true } }));
    expect(screen.getByRole("heading", { name: "Patrol events" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(postMessage).toHaveBeenLastCalledWith({ type: "home/open", payload: { target: "playing" } });
    act(() => send({ type: "state/events", payload: { open: false } }));
    expect(screen.queryByRole("heading", { name: "Patrol events" })).toBeNull();
  });
});
