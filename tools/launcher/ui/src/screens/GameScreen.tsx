// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import { useEffect, useState } from "react";
import type { ClientAction, GameSettings, GameState, GameUnsupported } from "@/bridge/messages";
import { SaveRow, SettingsFrame, Toggle, type SettingsNav } from "./settingsParts";

interface GameScreenProps {
  state: GameState | null;  // null until the host answers settings/get-game
  onAction: (action: ClientAction) => void;
  nav: SettingsNav;
}

function settingsOf(s: GameSettings): GameSettings {
  return { discord: s.discord, direct: s.direct, native: s.native, towerNpcs: s.towerNpcs, noIdleKick: s.noIdleKick, ascendToLight: s.ascendToLight, startItems: s.startItems };
}

export function GameScreen({ state, onAction, nav }: GameScreenProps) {
  const [draft, setDraft] = useState<GameSettings | null>(state && settingsOf(state));
  const reset = () => setDraft(state && settingsOf(state));
  // What the host has replaces what is shown, except after a save that failed: the choices stay, to try again.
  useEffect(() => { if (state && !state.error) reset(); }, [state]);

  const change = (part: Partial<GameSettings>) => setDraft((old) => old && { ...old, ...part });
  const dirty = state !== null && draft !== null && JSON.stringify(draft) !== JSON.stringify(settingsOf(state));
  const can = (what: GameUnsupported) => !state?.unsupported?.includes(what);
  const save = () => { if (draft && dirty) onAction({ type: "settings/save-game", payload: draft }); };

  return (
    <SettingsFrame tab="game" dirty={dirty} ready={state !== null && draft !== null} nav={nav} onSave={save}>
      {state && draft ? (
        <>
          <Toggle
            title="Show what I'm playing in Discord"
            hint={'Discord rich presence: "Playing Project Tiger" with where you are (In orbit, The Tower, a mission). Discord\'s own activity sharing must be on too.'}
            checked={draft.discord}
            onChange={(discord) => change({ discord })}
          />
          <Toggle
            title="Connect straight to other players"
            hint="Your game talks to the PCs of the players you play with, not only through Our servers: less delay. Your PC and theirs then see each other's internet address."
            checked={draft.direct}
            onChange={(direct) => change({ direct })}
          />
          {can("native") ? (
            <Toggle
              title="Run without the emulator (experimental)"
              hint="Plays with Project Tiger's own game runner instead of the emulator. It uses the 60 Hz game clock; the frame rate is set in the game's settings panel (F10 unless you changed it)."
              checked={draft.native}
              onChange={(native) => change({ native })}
            />
          ) : null}
          {can("towerNpcs") ? (
            <Toggle title="Tower characters (This PC)" hint="Places the characters of all three Tower areas" checked={draft.towerNpcs} onChange={(towerNpcs) => change({ towerNpcs })} />
          ) : null}
          {can("noIdleKick") ? (
            <Toggle
              title="Never kick for inactivity (This PC)"
              hint="Leaves you where you are however long you do nothing, in activities and social places. It counts from the next Play."
              checked={draft.noIdleKick}
              onChange={(noIdleKick) => change({ noIdleKick })}
            />
          ) : null}
          {can("ascendToLight") ? (
            <Toggle
              title="Year 1 gear can reach your Light (This PC)"
              hint="Ascend takes a Year 1 weapon or armour piece to the Light of the gear you wear, at most 400, instead of 170. The original game did not have this. It counts from the next Play."
              checked={draft.ascendToLight}
              onChange={(ascendToLight) => change({ ascendToLight })}
            />
          ) : null}
          <Toggle
            title="Start the item manager by itself (Test server only)"
            hint="On a Test server Play on This PC, the item manager starts when you press Play."
            checked={draft.startItems}
            onChange={(startItems) => change({ startItems })}
          />
          <SaveRow dirty={dirty} valid state={state} onCancel={reset} onBack={nav.onBack} />
        </>
      ) : null}
    </SettingsFrame>
  );
}
