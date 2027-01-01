// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The voice lines of a mission: in the file of the dialogue bundle (voice()), or, where they are rows of the phases,
// in the activity's own (voiceRoot()). The mission says how far it is (reach), and one thread says the lines in their order, so no
// line starts over another and each is said once.
//
//   moments: [[number, what it is], ...]  the steps of the mission a line can wait for
//   lines:   [[row, first, last, note, longest], ...]  said once the mission is at moment `first`, left out when it is already past `last`.
//            `longest` is for a row of several remarks without a length of its own: the seconds of the longest
//   quiet:   true for a mission with something to be heard between two lines: quiet() says that none is being said or due
//   trigs:   the bundle's own triggers. The phase they lie in arms them and waits on them, so none counts before its time
//   left:    the rows that are not written, and why
//   source:  for a mission there is a recording of: what is known of the lines and from where, in place of the text below
//   transcript: the one that was read, where it is not the usual two

const SPEAKS = (title, transcript) =>
  `Known: the rows, their numbers and lengths, what each line says (the content's own subtitles), and the order and occasions in ${transcript ? `a published transcript of the original (${transcript}, ${title})` : `two published transcripts of the original (destinypedia and Ishtar Collective, ${title})`}. Inferred from these: the moment each line is given here. Ours: the second between two lines, and that a line whose moment has gone by is left out.`;

const PICKS = `
# The same for a row of several remarks. They lie in a block of a class of its own (0x80800850), are other ways to say the same, and
# the transcripts have one of them: so the game says one (inferred). The row has no length to wait for. The stop is ours: nothing
# goes on or repeats, whatever the row does.
def say_one(line, first, last, longest):
    sleep_until(moment >= first)
    if moment <= last:
        line.cue_start()
        sleep(longest + 1)
        line.cue_stop()
`;

// how far the mission is, and the thread that says the lines
const thread = (moments, lines, quiet) => {
  const call = ([row, a, b, , longest]) => (longest ? `say_one(${row}, ${a}, ${b}, ${longest})` : `say(${row}, ${a}, ${b})`);
  const width = Math.max(...lines.map((l) => call(l).length));
  return `# How far the mission is. It never goes back.
${moments.map(([n, what]) => `#  ${String(n).padStart(2)}  ${what}`).join("\n")}
def reach(n):
    if n > moment:
        moment = n

# Waits for the moment \`first\`, says the line and waits for its end. Once the mission is past \`last\` the line is left out.
def say(line, first, last):
${quiet ? "    speaking = moment >= first\n" : ""}    sleep_until(moment >= first)
${quiet ? "    speaking = true\n" : ""}    if moment <= last:
        line.cue_start()
        sleep_until_timeout(line.is_done(), 40)  # longer than any line
        sleep(1)
${quiet ? "\ndef quiet():\n    return not speaking\n" : ""}${lines.some((l) => l[4]) ? PICKS : ""}
@startup()
script sc_voice():
${lines.map((l) => (l[3] ? `    ${call(l).padEnd(width)}  # ${l[3]}` : `    ${call(l)}`)).join("\n")}`;
};

export const voice = ({ bundle, id, title, source, transcript, note, left, moments, lines, trigs = [], quiet = false }) => ({
  bundle,
  id,
  plain: true,
  header: `The voice lines: the bundle 0x${(id >>> 0).toString(16).padStart(8, "0")}, served in every slice set (no name found for it). ${source ?? `There is no recording of this mission. ${SPEAKS(title, transcript)}`}${note ? ` ${note}` : ""} Nothing in the mission waits on a line. ${left ? `Not written: ${left}.` : "All of them are written."}`,
  extraDecls: ["int moment = 0", ...(quiet ? ["bool speaking = false"] : [])],
  body(e) {
    for (const [row] of lines) e.decl("sequence", row);
    e.trig(...trigs);
    return thread(moments, lines, quiet);
  },
});

// For lines that are rows of the phases ("<phase>.<row>"), which only the activity's own file can name together: what it declares and
// says, for a spec's rootDecls and rootDefs. Each phase declares its own rows and gets the activity's file as a handle.
export const voiceRoot = ({ title, transcript, left, moments, lines }) => ({
  rootDecls: "int moment = 0",
  rootDefs: `# The voice lines, which are rows of the phases. Known: the rows, their lengths, what each line says (the content's own subtitles), and
# the order and occasions in a published transcript of the original (${transcript}, ${title}). Inferred: the moment each line
# is given here. Ours: the second between two lines, and that a line whose moment has gone by is left out. Nothing in the mission
# waits on a line.${left ? ` Not written: ${left}.` : " All of them are written."}
${thread(moments, lines)}`,
});
