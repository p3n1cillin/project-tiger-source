# Chat word lists (German, French, Spanish, Portuguese, Italian, Polish, Dutch)

`de.txt`, `es.txt`, `fr.txt`, `it.txt`, `nl.txt`, `pl.txt`, `pt.txt` are the lists of the same names from
[List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words)
by Shutterstock, Inc. and contributors, commit `5faf2ba42d7b1c0977169ec3611df25a3c08eb13`, licensed under
[Creative Commons Attribution 4.0 International](LICENSE.txt). Unchanged except for line endings. English is left to
the `rustrict` crate.

`d1-responder`'s chat (`chat.rs`) masks every entry as a whole word. Two files here are this project's own
(GPL-2.0-or-later) and change what happens to an entry:

* `allow.txt`: entries of the lists that are ordinary words somewhere (every list applies to every line) and are left
  as typed.
* `refuse.txt`: slurs and telling someone to harm themselves, in any language. The line is not sent.
