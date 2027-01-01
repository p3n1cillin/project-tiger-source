// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ClanOp, ClanUpdate, ClientAction } from "@/bridge/messages";

const input = "h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

// The clan on Our servers: the name under the Guardian's own in the game. Every answer (and error text) comes from the host.
export function ClanPanel({ view, onAction }: { view: ClanUpdate | null; onAction: (action: ClientAction) => void }) {
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const send = (op: ClanOp, who?: string, newTag?: string) => {
    onAction({ type: "clan/action", payload: { op, ...(who ? { name: who } : {}), ...(newTag ? { tag: newTag } : {}) } });
    setName("");
    setTag("");
  };
  const clan = view?.clan;
  const invites = view?.invites ?? [];
  const joinable = (view?.clans ?? []).filter((c) => c.open || invites.includes(c.name));
  return (
    <section aria-labelledby="clan-title" className="rounded-lg border border-border bg-card p-4">
      <h2 id="clan-title" className="mb-2 text-sm font-semibold">Clan (Our servers)</h2>
      {view?.error ? <p role="alert" className="mb-2 text-sm text-[#f0a8a8]">{view.error}</p> : null}
      {!view ? <p className="text-sm text-muted">Loading...</p> : null}
      {clan ? (
        <>
          <p className="text-sm">{clan.name} <span className="text-xs text-muted">[{clan.tag}] {clan.open ? "open to all" : "by invitation"}</span></p>
          <ul className="my-2 max-h-40 overflow-y-auto text-sm">
            {clan.members.map((m) => (
              <li key={m.name} className="flex items-center justify-between gap-2 py-1">
                <span>{m.name} <span className="text-xs text-muted">{m.founder ? "founder, " : ""}{m.online ? "online" : "offline"}</span></span>
                {clan.founder && !m.founder ? <Button size="sm" variant="outline" aria-label={`Put ${m.name} out`} onClick={() => send("kick", m.name)}>Put out</Button> : null}
              </li>
            ))}
          </ul>
          {clan.founder ? (
            <form className="mb-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) send("invite", name.trim()); }}>
              <input aria-label="Guardian to invite" placeholder="Guardian name" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} className={input} />
              <Button size="sm" type="submit">Invite</Button>
            </form>
          ) : null}
          <div className="flex gap-2">
            {clan.founder ? <Button size="sm" variant="outline" onClick={() => send(clan.open ? "close" : "open")}>{clan.open ? "Only by invitation" : "Open to all"}</Button> : null}
            <Button size="sm" variant="outline" onClick={() => send("leave")}>Leave clan</Button>
          </div>
        </>
      ) : null}
      {clan === null ? (
        <>
          <ul className="max-h-40 overflow-y-auto text-sm">
            {joinable.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-2 py-1">
                <span>{c.name} <span className="text-xs text-muted">[{c.tag}] {c.members}{invites.includes(c.name) ? ", invited you" : ""}</span></span>
                <Button size="sm" variant="outline" aria-label={`Join ${c.name}`} onClick={() => send("join", c.name)}>Join</Button>
              </li>
            ))}
          </ul>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim() && tag.trim()) send("create", name.trim(), tag.trim()); }}>
            <input aria-label="New clan's name" placeholder="New clan" value={name} maxLength={26} onChange={(e) => setName(e.target.value)} className={input} />
            <input aria-label="New clan's tag" placeholder="Tag" value={tag} maxLength={4} onChange={(e) => setTag(e.target.value)} className={input.replace("flex-1", "w-16")} />
            <Button size="sm" type="submit">Create</Button>
          </form>
        </>
      ) : null}
      {view?.clan !== undefined ? <p className="mt-2 text-xs text-muted">The game shows it the next time you sign in.</p> : null}
    </section>
  );
}
