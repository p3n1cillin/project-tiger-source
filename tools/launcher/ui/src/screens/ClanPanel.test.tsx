// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseHostMessage } from "@/bridge/messages";
import { ClanPanel } from "./ClanPanel";

afterEach(cleanup);
const clans = [{ name: "Project Tiger", tag: "TGR", open: true, members: 3 }, { name: "Shut", tag: "S", open: false, members: 1 }];

describe("ClanPanel", () => {
  it("without a clan: joins an open one and makes a new one", () => {
    const onAction = vi.fn();
    render(<ClanPanel view={{ clan: null, invites: [], clans, error: "" }} onAction={onAction} />);
    expect(screen.queryByRole("button", { name: "Join Shut" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Join Project Tiger" }));
    fireEvent.change(screen.getByLabelText("New clan's name"), { target: { value: "Night Owls" } });
    fireEvent.change(screen.getByLabelText("New clan's tag"), { target: { value: "OWL" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onAction.mock.calls.map(([a]) => a.payload)).toEqual([{ op: "join", name: "Project Tiger" }, { op: "create", name: "Night Owls", tag: "OWL" }]);
  });

  it("only a founder invites and puts members out", () => {
    const members = [{ name: "Ada", founder: true, online: true }, { name: "Bob", founder: false, online: false }];
    const clan = { name: "Night Owls", tag: "OWL", open: true, founder: true, members };
    const onAction = vi.fn();
    const { rerender } = render(<ClanPanel view={{ clan, invites: [], clans, error: "" }} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Put Bob out" }));
    fireEvent.click(screen.getByRole("button", { name: "Only by invitation" }));
    expect(onAction.mock.calls.map(([a]) => a.payload)).toEqual([{ op: "kick", name: "Bob" }, { op: "close" }]);
    rerender(<ClanPanel view={{ clan: { ...clan, founder: false }, invites: [], clans, error: "No." }} onAction={onAction} />);
    expect(screen.queryByRole("button", { name: "Put Bob out" })).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("No.");
    expect(screen.getByRole("button", { name: "Leave clan" })).toBeTruthy();
  });

  it("the bridge takes the site's answer and nothing of another shape", () => {
    const ok = { clan: null, invites: [], clans, error: "" };
    expect(parseHostMessage({ type: "state/clan", payload: ok })).toEqual({ type: "state/clan", payload: ok });
    expect(parseHostMessage({ type: "state/clan", payload: { error: "No." } })).toEqual({ type: "state/clan", payload: { error: "No." } });
    expect(parseHostMessage({ type: "state/clan", payload: { ...ok, clan: { name: "x" } } })).toBeNull();
  });
});
