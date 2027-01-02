// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// A draft for somebody else, somebody else's draft, and a change for the project.
import { $, api, button, el, say } from "./common.js";

export function dialog(title, ...content) {
  const box = $("dialog");
  box.replaceChildren(el("h2", { id: "dialogtitle", textContent: title }), ...content);
  if (!box.open) box.showModal();
  return box;
}
export const closeDialog = () => $("dialog").close();

function save(name, text) {
  const link = el("a", { href: URL.createObjectURL(new Blob([text])), download: name });
  link.click();
  URL.revokeObjectURL(link.href);
}

export const shareDraft = (name) => {
  el("a", { href: `/api/draftfile?draft=${encodeURIComponent(name)}`, download: "" }).click();
  say("saved to your downloads: whoever gets the file opens it with Open a shared mission");
};

const list = (lines) => el("ul", {}, ...lines.map((textContent) => el("li", { textContent })));

// Shows what somebody's mission changes before anything of it runs. `open(name)` and `play(name)` come after the yes.
export async function openShared(file, { open, play }) {
  let body;
  try {
    body = JSON.parse(await file.text());
  } catch {
    return say("this file is not a mission somebody shared");
  }
  const about = await api("/api/look", body);
  if (!about) return undefined;
  const add = (then) => async () => {
    const added = await api("/api/import", body);
    closeDialog();
    if (added) await then(added.name);
  };
  return dialog(about.title, el("p", { textContent: `A change of ${about.world}. What it changes:` }),
    list(about.changes.length ? about.changes : ["nothing: it is the world's own mission"]),
    el("p", { textContent: "It is code somebody else wrote. It runs in the script machine only, which has no way to your files, the network or other programs that we know of, and is stopped when it takes too long or too much memory." }),
    ...(about.script.length ? [el("details", {}, el("summary", { textContent: `its own script lines (${about.script.length})` }), el("pre", { textContent: about.script.join("\n") }))] : []),
    el("p", {}, button("Play in the game", add(play)), button("Open in the editor", add(open)), button("Don't open it", closeDialog)));
}

export async function toProject(name) {
  const it = await api(`/api/project?draft=${encodeURIComponent(name)}`);
  if (!it) return;
  const both = () => {
    save(`${name}.patch`, it.patch);
    save(`${name}.md`, `# ${it.title}\n\n${it.body}\n`);
  };
  dialog("Send to the project", el("p", { textContent: "The change as a patch, and the text that goes with it. Nothing is sent from here." }),
    el("pre", { textContent: `${it.title}\n\n${it.body}` }),
    el("p", {}, button("Save both files", both),
      el("a", { href: it.url, target: "_blank", rel: "noopener noreferrer", textContent: "Open the project's page with it filled in" }), button("Close", closeDialog)),
    el("p", {}, el("small", { textContent: "That page is on GitHub, which asks for an account of its own. Without one, give the two files to a contributor." })));
}
