// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The values a type's fields have before anything is decoded into it (`d1_rsat::defaults`).

fn eboot() -> bool {
    let here = std::path::Path::new(&d1_eboot::image::default_eboot()).is_file();
    if !here {
        eprintln!("SKIP: the selected executable is absent; set D1_EBOOT to an owned image");
    }
    here
}

/// The account's user data (`0x80801716`) and the struct it holds at field 1 (`0x808017d6`) each have a
/// program of their own in the executable: they must give the same bytes, and the same as the codec reads back.
#[test]
fn a_types_defaults_agree_with_those_of_the_struct_inside_it() {
    if !eboot() {
        return;
    }
    let s = d1_rsat::schemas().unwrap();
    let inner = &s.get(0x8080_1716).unwrap().fields[1];
    let (at, whole, part) = (inner.offset as usize, d1_rsat::defaults(0x8080_1716).unwrap(), d1_rsat::defaults(inner.child).unwrap());
    assert!(part.iter().any(|b| *b != 0), "the Settings are not zero");
    assert_eq!(whole[at..at + part.len()], part);
    assert!(whole[..at].iter().all(|b| *b == 0));
    let wire = d1_rsat::encode(0x8080_1716, &whole).unwrap();
    assert_eq!(d1_rsat::decode(0x8080_1716, &wire.payload).unwrap().object, whole);
}

/// A program with a step that is not a plain copy gives an error, not half an object.
#[test]
fn defaults_that_need_another_step_are_refused() {
    if !eboot() {
        return;
    }
    assert!(d1_rsat::defaults(0x8080_18c7).is_err(), "the account's lists are filled element by element");
}
