//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! json.dumps() as the Python writes it: `, ` between items, `: ` after keys, ensure_ascii
//! (every non-ASCII character as \uXXXX, surrogate pairs above the BMP). serde_json's compact
//! writer is the same JSON but different bytes; the page parses either, but the 1:1 port keeps
//! the exact bytes so responses diff clean against the Python tool.

use std::io;

use serde::Serialize;
use serde_json::ser::Formatter;
use serde_json::Value;

pub struct PyFormatter;

impl Formatter for PyFormatter {
    fn begin_array_value<W>(&mut self, writer: &mut W, first: bool) -> io::Result<()>
    where
        W: io::Write + ?Sized,
    {
        if first {
            Ok(())
        } else {
            writer.write_all(b", ")
        }
    }

    fn begin_object_key<W>(&mut self, writer: &mut W, first: bool) -> io::Result<()>
    where
        W: io::Write + ?Sized,
    {
        if first {
            Ok(())
        } else {
            writer.write_all(b", ")
        }
    }

    fn begin_object_value<W>(&mut self, writer: &mut W) -> io::Result<()>
    where
        W: io::Write + ?Sized,
    {
        writer.write_all(b": ")
    }

    fn write_string_fragment<W>(&mut self, writer: &mut W, fragment: &str) -> io::Result<()>
    where
        W: io::Write + ?Sized,
    {
        if fragment.is_ascii() {
            return writer.write_all(fragment.as_bytes());
        }
        let mut out = String::with_capacity(fragment.len() + 8);
        for c in fragment.chars() {
            let n = c as u32;
            if n < 0x80 {
                out.push(c);
            } else if n <= 0xFFFF {
                out.push_str(&format!("\\u{n:04x}"));
            } else {
                let v = n - 0x1_0000;
                out.push_str(&format!("\\u{:04x}\\u{:04x}", 0xD800 + (v >> 10), 0xDC00 + (v & 0x3FF)));
            }
        }
        writer.write_all(out.as_bytes())
    }
}

/// json.dumps(value).encode() — compact=False defaults: `, ` and `: ` separators, ensure_ascii.
pub fn dumps(value: &Value) -> Vec<u8> {
    let mut out = Vec::new();
    let mut ser = serde_json::Serializer::with_formatter(&mut out, PyFormatter);
    value.serialize(&mut ser).ok();
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn dumps_uses_python_separators() {
        assert_eq!(
            dumps(&json!({"a": 1, "b": [1, 2], "c": "x", "d": {"e": true}})),
            br#"{"a": 1, "b": [1, 2], "c": "x", "d": {"e": true}}"#.to_vec()
        );
    }

    #[test]
    fn dumps_escapes_non_ascii_like_ensure_ascii() {
        assert_eq!(dumps(&json!("héllo→")), br#""h\u00e9llo\u2192""#.to_vec());
        // Above the BMP: a surrogate pair, as Python's json.dumps writes it.
        assert_eq!(dumps(&json!("😀")), br#""\ud83d\ude00""#.to_vec());
    }

    #[test]
    fn dumps_keeps_ascii_and_structure() {
        assert_eq!(dumps(&json!([true, null, 2.5, "s"])), br#"[true, null, 2.5, "s"]"#.to_vec());
    }
}
