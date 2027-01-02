// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Everything for testers and builders on This PC, on one page.
import type { ClientAction } from "@/bridge/messages";
import { Button } from "@/components/ui/button";

const TOOLS: { title: string; text: string; does: string; action: ClientAction }[] = [
  {
    title: "Mission sandbox",
    text: "Take a mission apart, change it and play it in the game. New challenges, missions from others, checks, how far each mission gets, and your last runs played again.",
    does: "Open the sandbox",
    action: { type: "tools/open-sandbox" },
  },
  { title: "TIM", text: "Look up any item and make your own.", does: "Open TIM", action: { type: "tools/open-tim" } },
  { title: "Items", text: "Give your Guardian any item.", does: "Give items", action: { type: "tools/open-items" } },
  { title: "Mods", text: "The folder of your own mods. The sandbox exports missions to it.", does: "Open the mods folder", action: { type: "open/external", payload: { target: "mods-folder" } } },
  { title: "Logs", text: "What the game and its servers wrote, a folder for each start.", does: "Open the logs folder", action: { type: "open/external", payload: { target: "logs-folder" } } },
];

export function BuildScreen({ onAction, onBack }: { onAction: (action: ClientAction) => void; onBack: () => void }) {
  return (
    <main className="min-h-screen bg-background p-6 text-foreground">
      <div className="max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold">Build</h1>
          <Button size="sm" variant="outline" onClick={onBack}>Back</Button>
        </div>
        <p className="mb-5 mt-1 text-sm text-muted">For testers and builders. All of it stays on This PC: our servers never load a draft or a mod of yours.</p>
        <ul className="rounded-lg border border-border bg-card">
          {TOOLS.map((t) => (
            <li key={t.title} className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t.title}</span>
                <span className="block text-sm text-muted">{t.text}</span>
              </span>
              <Button size="sm" variant="outline" className="shrink-0" onClick={() => onAction(t.action)}>{t.does}</Button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
