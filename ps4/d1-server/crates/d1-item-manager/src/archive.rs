//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! A JSON document kept as text plus a byte-offset index. The item manifest's two archives
//! decompress to ~50 MB; as a `serde_json::Value` tree that costs ~10x in DOM nodes (~600 MB
//! resident), while every read the item manager makes is by table and key. The text is kept
//! whole and `table -> entry key -> value span` is indexed on first use, so an entry costs a
//! few KB to parse and is dropped after the caller reads it.

use std::cell::RefCell;
use std::collections::HashMap;
use std::path::Path;
use std::rc::Rc;

use serde::de::{IgnoredAny, MapAccess, Visitor};
use serde::Deserializer as _;
use serde_json::Value;

use crate::error::{Refused, Result};

/// table name -> (value start, value end) byte span in `text`
type Spans = HashMap<String, (usize, usize)>;

/// Bound on cached parsed entries; past it the cache clears, as codec.rs's decode cache does.
const PARSED_CACHE: usize = 1024;

pub struct JsonArchive {
    text: String,
    tables: Spans,
    /// table name -> entry key -> value span, indexed on first use
    keys: RefCell<HashMap<String, Rc<Spans>>>,
    /// (table, key) -> parsed entry, so repeated lookups do not re-parse
    parsed: RefCell<HashMap<(String, String), Value>>,
}

fn ws_end(s: &str, mut i: usize) -> usize {
    let b = s.as_bytes();
    while i < b.len() && matches!(b[i], b' ' | b'\t' | b'\n' | b'\r') {
        i += 1;
    }
    i
}

/// End of the JSON string whose opening quote is at `i` (`\\` escapes honoured).
fn string_end(s: &str, i: usize) -> usize {
    let b = s.as_bytes();
    let mut j = i + 1;
    while j < b.len() {
        match b[j] {
            b'\\' => j += 2,
            b'"' => return j + 1,
            _ => j += 1,
        }
    }
    j
}

/// End of the JSON value starting at `i` (leading whitespace skipped).
fn value_end(s: &str, i: usize) -> usize {
    let b = s.as_bytes();
    let i = ws_end(s, i);
    match b.get(i) {
        Some(b'{') | Some(b'[') => {
            let mut depth = 0i32;
            let mut j = i;
            while j < b.len() {
                match b[j] {
                    b'"' => j = string_end(s, j),
                    b'{' | b'[' => {
                        depth += 1;
                        j += 1;
                    }
                    b'}' | b']' => {
                        depth -= 1;
                        j += 1;
                        if depth == 0 {
                            return j;
                        }
                    }
                    _ => j += 1,
                }
            }
            j
        }
        Some(b'"') => string_end(s, i),
        _ => {
            let mut j = i;
            while j < b.len() && !matches!(b[j], b',' | b'}' | b']' | b' ' | b'\t' | b'\n' | b'\r') {
                j += 1;
            }
            j
        }
    }
}

/// (key, value start, value end) for each member of the object whose `{` is at `open`.
fn object_entries(s: &str, open: usize) -> Vec<(String, usize, usize)> {
    let b = s.as_bytes();
    let mut out = Vec::new();
    let mut i = ws_end(s, open + 1);
    if b.get(i) == Some(&b'}') {
        return out;
    }
    loop {
        i = ws_end(s, i);
        if b.get(i) != Some(&b'"') {
            break;
        }
        let ks = i;
        let ke = string_end(s, i);
        let key = serde_json::from_str::<String>(&s[ks..ke]).unwrap_or_default();
        i = ws_end(s, ke);
        if b.get(i) == Some(&b':') {
            i += 1;
        }
        let vs = ws_end(s, i);
        let ve = value_end(s, vs);
        out.push((key, vs, ve));
        i = ws_end(s, ve);
        match b.get(i) {
            Some(b',') => i += 1,
            _ => break,
        }
    }
    out
}

impl JsonArchive {
    /// An archive with no tables (the Python's `{}` answer when the files are not downloaded).
    pub fn empty() -> Self {
        Self {
            text: String::new(),
            tables: HashMap::new(),
            keys: RefCell::new(HashMap::new()),
            parsed: RefCell::new(HashMap::new()),
        }
    }

    /// `load_gz_json` of tables.rs: gunzip then index. The document must be a top-level object
    /// of tables; anything else indexes as empty, as the Python's `.get(table)` would miss.
    pub fn load_gz(path: &Path) -> Result<Self> {
        let f = std::fs::File::open(path)
            .map_err(|e| Refused::new(format!("cannot read {}: {e}", path.display())))?;
        let mut gz = flate2::read::GzDecoder::new(f);
        let mut text = String::new();
        std::io::Read::read_to_string(&mut gz, &mut text)
            .map_err(|e| Refused::new(format!("cannot decompress {}: {e}", path.display())))?;
        Ok(Self::from_text(text))
    }

    fn from_text(text: String) -> Self {
        let mut tables = HashMap::new();
        let open = ws_end(&text, 0);
        if text.as_bytes().get(open) == Some(&b'{') {
            for (name, vs, ve) in object_entries(&text, open) {
                tables.insert(name, (vs, ve));
            }
        }
        Self {
            text,
            tables,
            keys: RefCell::new(HashMap::new()),
            parsed: RefCell::new(HashMap::new()),
        }
    }

    /// The entry index of `table`, built on first use.
    fn key_index(&self, table: &str) -> Option<Rc<Spans>> {
        if let Some(rc) = self.keys.borrow().get(table) {
            return Some(rc.clone());
        }
        let &(ts, _te) = self.tables.get(table)?;
        let mut m = HashMap::new();
        for (k, vs, ve) in object_entries(&self.text, ts) {
            m.insert(k, (vs, ve));
        }
        let rc = Rc::new(m);
        self.keys.borrow_mut().insert(table.to_string(), rc.clone());
        Some(rc)
    }

    /// One entry of `table` parsed to a Value, or None when the table or key is absent.
    /// Repeated lookups are served from a small cache.
    pub fn entry(&self, table: &str, key: &str) -> Option<Value> {
        let ck = (table.to_string(), key.to_string());
        if let Some(v) = self.parsed.borrow().get(&ck) {
            return Some(v.clone());
        }
        let idx = self.key_index(table)?;
        let &(vs, ve) = idx.get(key)?;
        let v: Value = serde_json::from_str(&self.text[vs..ve]).ok()?;
        let mut cache = self.parsed.borrow_mut();
        if cache.len() >= PARSED_CACHE {
            cache.clear();
        }
        cache.insert(ck, v.clone());
        Some(v)
    }

    /// `f(key, u64)` for each entry of `table` whose object carries `field` as a JSON integer.
    /// Only that field is materialised; the rest of each entry is skipped, so a pass over a
    /// large table costs a fraction of `each_entry`'s per-entry Value.
    pub fn each_entry_u64(&self, table: &str, field: &str, mut f: impl FnMut(&str, u64)) {
        let Some(idx) = self.key_index(table) else { return };
        for (k, &(vs, ve)) in idx.iter() {
            let mut de = serde_json::Deserializer::from_str(&self.text[vs..ve]);
            let mut found = None;
            let _ = de.deserialize_map(FieldVisitor { field, out: &mut found });
            f(k, found.unwrap_or(0));
        }
    }

    /// Every entry of `table` as (key, parsed Value), in no particular order.
    pub fn collect(&self, table: &str) -> Vec<(String, Value)> {
        let mut out = Vec::new();
        self.each_entry(table, |k, v| out.push((k.to_string(), v)));
        out
    }

    /// `f` for each entry of `table` that parses; absent tables call nothing. The table's
    /// text is streamed once through serde's MapAccess, so entries are parsed one at a time
    /// and never retained as a DOM.
    pub fn each_entry(&self, table: &str, mut f: impl FnMut(&str, Value)) {
        let Some(&(ts, te)) = self.tables.get(table) else { return };
        let mut de = serde_json::Deserializer::from_str(&self.text[ts..te]);
        let _ = de.deserialize_map(EntryVisitor { f: &mut f });
    }
}

struct FieldVisitor<'a> {
    field: &'a str,
    out: &'a mut Option<u64>,
}

impl<'de> Visitor<'de> for FieldVisitor<'_> {
    type Value = ();

    fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        f.write_str("a definition object")
    }

    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> std::result::Result<(), A::Error> {
        while let Some(k) = map.next_key::<String>()? {
            if k == self.field {
                *self.out = map.next_value::<Value>().ok().and_then(|v| v.as_u64());
            } else {
                map.next_value::<IgnoredAny>()?;
            }
        }
        Ok(())
    }
}

struct EntryVisitor<'a, F: FnMut(&str, Value)> {
    f: &'a mut F,
}

impl<'de, F: FnMut(&str, Value)> Visitor<'de> for EntryVisitor<'_, F> {
    type Value = ();

    fn expecting(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        f.write_str("a table of definitions")
    }

    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> std::result::Result<(), A::Error> {
        while let Some((k, v)) = map.next_entry::<String, Value>()? {
            (self.f)(&k, v);
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn arch(text: &str) -> JsonArchive {
        JsonArchive::from_text(text.to_string())
    }

    #[test]
    fn indexes_tables_and_entries() {
        let a = arch(r#"{"T":{"k1":{"x":1},"k2":[1,2]},"U":{"z":true}}"#);
        assert_eq!(a.entry("T", "k1").unwrap(), json!({"x": 1}));
        assert_eq!(a.entry("T", "k2").unwrap(), json!([1, 2]));
        assert_eq!(a.entry("U", "z").unwrap(), json!(true));
        assert!(a.entry("T", "nope").is_none());
        assert!(a.entry("nope", "k1").is_none());
    }

    #[test]
    fn entries_keep_escapes_and_nested_strings() {
        let a = arch(r#"{"T":{"k":"a\"b\\c","n":{"deep":[{"y":"z"}]}}}"#);
        assert_eq!(a.entry("T", "k").unwrap(), json!("a\"b\\c"));
        assert_eq!(a.entry("T", "n").unwrap(), json!({"deep": [{"y": "z"}]}));
    }

    #[test]
    fn scalars_and_empty_tables() {
        let a = arch(r#"{"T":{},"N":{"a":0,"b":-3,"c":1.5,"d":null,"e":false}}"#);
        assert!(a.collect("T").is_empty());
        assert_eq!(a.entry("N", "a").unwrap(), json!(0));
        assert_eq!(a.entry("N", "b").unwrap(), json!(-3));
        assert_eq!(a.entry("N", "d").unwrap(), json!(null));
    }

    #[test]
    fn each_entry_u64_reads_only_the_named_field() {
        let a = arch(
            r#"{"T":{"a":{"talentGridHash":42,"big":[1,2,3]},"b":{"talentGridHash":"no"},
                   "c":{"other":1},"d":{"talentGridHash":7}}}"#,
        );
        let mut got = Vec::new();
        a.each_entry_u64("T", "talentGridHash", |k, v| got.push((k.to_string(), v)));
        got.sort();
        assert_eq!(
            got,
            vec![
                ("a".to_string(), 42),
                ("b".to_string(), 0),
                ("c".to_string(), 0),
                ("d".to_string(), 7),
            ]
        );
    }

    #[test]
    fn each_entry_streams_every_value() {
        let a = arch(r#"{"T":{"a":{"x":1},"b":{"x":2}},"U":{"only":{}}}"#);
        let mut t: Vec<(String, Value)> = a.collect("T");
        t.sort_by(|x, y| x.0.cmp(&y.0));
        assert_eq!(t.len(), 2);
        assert_eq!(t[0].1, json!({"x": 1}));
        assert_eq!(a.collect("U").len(), 1);
        assert!(a.collect("missing").is_empty());
    }

    #[test]
    fn repeated_lookups_serve_the_cache() {
        let a = arch(r#"{"T":{"k":{"v":[1,2,3]}}}"#);
        for _ in 0..3 {
            assert_eq!(a.entry("T", "k").unwrap(), json!({"v": [1, 2, 3]}));
        }
    }

    #[test]
    fn empty_archive_answers_like_the_python() {
        let a = JsonArchive::empty();
        assert!(a.entry("T", "k").is_none());
        assert!(a.collect("T").is_empty());
        let mut n = 0;
        a.each_entry("T", |_, _| n += 1);
        a.each_entry_u64("T", "f", |_, _| n += 1);
        assert_eq!(n, 0);
    }

    #[test]
    fn non_object_documents_index_as_empty() {
        for text in ["[1,2,3]", "42", "\"str\"", ""] {
            let a = arch(text);
            assert!(a.entry("T", "k").is_none());
        }
    }
}
