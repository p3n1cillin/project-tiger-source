// SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeScreen } from "./HomeScreen";
import { noFriends, type FriendsView } from "./FriendsPanel";
import type { InfoState } from "@/bridge/messages";

afterEach(cleanup);

const info: InfoState = { rotation: "", players: "", status: "", news: "Servers restart soon", teleport: false };
const friends: FriendsView = {
  loaded: true,
  friends: [{ name: "Ada", online: true }],
  incoming: ["Bob"],
  outgoing: ["Cyd"],
  error: "",
};

describe("HomeScreen", () => {
  it("has one Play button for each Our servers mode and says not available for missing data", () => {
    const onAction = vi.fn();
    render(<HomeScreen info={info} friends={noFriends} releaseLabel="" onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Play: Our servers" }));
    fireEvent.click(screen.getByRole("button", { name: "Play: Our servers, hosted on this PC" }));
    expect(onAction.mock.calls.map(([a]) => a.payload)).toEqual([{ mode: "ours" }, { mode: "this-pc" }]);
    expect(screen.getByText("Servers restart soon")).toBeTruthy();
    expect(screen.getAllByText("Not available")).toHaveLength(3);
  });

  it("test server sends its session and activity, and test tools use the bridge", () => {
    const onAction = vi.fn();
    render(<HomeScreen info={info} friends={noFriends} releaseLabel="" onAction={onAction} />);
    fireEvent.change(screen.getByLabelText("Session"), { target: { value: "mission1" } });
    fireEvent.change(screen.getByLabelText("Activity number"), { target: { value: "168" } });
    fireEvent.click(screen.getByRole("button", { name: "Play: Test server" }));
    fireEvent.click(screen.getByRole("button", { name: "Play: Test server on This PC" }));
    fireEvent.click(screen.getByLabelText("F10 test teleport"));
    fireEvent.click(screen.getByRole("button", { name: "Open item manager" }));
    expect(onAction.mock.calls.map(([a]) => a)).toEqual([
      { type: "home/play", payload: { mode: "test", session: "mission1", activity: 168 } },
      { type: "home/play", payload: { mode: "test-this-pc", session: "mission1", activity: 168 } },
      { type: "tools/teleport", payload: { enabled: true } },
      { type: "tools/open-items" },
    ]);
  });
});

describe("FriendsPanel", () => {
  it("adds, accepts, declines and removes through the bridge", () => {
    const onAction = vi.fn();
    render(<HomeScreen info={info} friends={friends} releaseLabel="" onAction={onAction} />);
    fireEvent.change(screen.getByLabelText("Guardian name"), { target: { value: "Dee" } });
    fireEvent.click(screen.getByRole("button", { name: "Add friend" }));
    fireEvent.click(screen.getByRole("button", { name: "Accept Bob" }));
    fireEvent.click(screen.getByRole("button", { name: "Decline Bob" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Ada" }));
    expect(onAction.mock.calls.map(([a]) => a.payload)).toEqual([
      { op: "request", name: "Dee" },
      { op: "accept", name: "Bob" },
      { op: "decline", name: "Bob" },
      { op: "remove", name: "Ada" },
    ]);
    expect(screen.getByText("request sent")).toBeTruthy();
  });

  it("shows the server's error text without crashing", () => {
    render(<HomeScreen info={info} friends={{ ...noFriends, loaded: true, error: "No such Guardian." }} releaseLabel="" onAction={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toBe("No such Guardian.");
  });
});
