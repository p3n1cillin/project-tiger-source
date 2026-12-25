// SPDX-License-Identifier: GPL-2.0-or-later
//! Decompressed entry payloads of the PS4 packages, by tag.
//!
//! The Oodle decoder is loaded at run time from a library the user provides (`oo2core_3_win64.dll`, or
//! `liblinoodle3.so` on Linux), the one `d1-navmesh.py` already asks for (`D1_OODLE_DIR`). Nothing here
//! implements a compression format. `d1-oracle` reads the same bytes with the client's own decoder.

use std::collections::{HashMap, VecDeque};
use std::ffi::c_void;
use std::path::Path;

use crate::{tag_index, tag_pkg, Entry, Estate, BLOCK_PLAIN_SIZE};

type Decompress = unsafe extern "system" fn(
    *const u8,
    i64,
    *mut u8,
    i64,
    i32,
    i32,
    i32,
    *mut c_void,
    *mut c_void,
    *mut c_void,
    *mut c_void,
    *mut c_void,
    i64,
    i32,
) -> i64;

#[cfg(windows)]
fn symbol(path: &Path, name: &[u8]) -> Option<*mut c_void> {
    use std::os::windows::ffi::OsStrExt;
    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryW(path: *const u16) -> *mut c_void;
        fn GetProcAddress(module: *mut c_void, name: *const u8) -> *mut c_void;
    }
    let wide: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    // SAFETY: both strings are NUL-terminated; the module stays loaded for the life of the process.
    unsafe {
        let module = LoadLibraryW(wide.as_ptr());
        let found = if module.is_null() {
            module
        } else {
            GetProcAddress(module, name.as_ptr())
        };
        (!found.is_null()).then_some(found)
    }
}

#[cfg(unix)]
fn symbol(path: &Path, name: &[u8]) -> Option<*mut c_void> {
    use std::os::unix::ffi::OsStrExt;
    #[cfg_attr(target_os = "linux", link(name = "dl"))]
    extern "C" {
        fn dlopen(path: *const u8, flags: i32) -> *mut c_void;
        fn dlsym(module: *mut c_void, name: *const u8) -> *mut c_void;
    }
    let mut c = path.as_os_str().as_bytes().to_vec();
    c.push(0);
    // SAFETY: both strings are NUL-terminated; 2 is RTLD_NOW; the module is never closed.
    unsafe {
        let module = dlopen(c.as_ptr(), 2);
        let found = if module.is_null() {
            module
        } else {
            dlsym(module, name.as_ptr())
        };
        (!found.is_null()).then_some(found)
    }
}

/// The library file name inside the folder `D1_OODLE_DIR` names.
pub const OODLE_LIBRARY: &str = if cfg!(windows) {
    "oo2core_3_win64.dll"
} else {
    "liblinoodle3.so"
};

pub struct Content {
    estate: Estate,
    decompress: Decompress,
    cache: HashMap<(usize, u32), Vec<u8>>,
    order: VecDeque<(usize, u32)>,
    newest: HashMap<u16, usize>,
}

const CACHE_BLOCKS: usize = 512;

impl Content {
    pub fn open(packages: &[std::path::PathBuf], oodle_dir: &Path) -> anyhow::Result<Self> {
        let library = oodle_dir.join(OODLE_LIBRARY);
        let found = symbol(&library, b"OodleLZ_Decompress\0").ok_or_else(|| {
            anyhow::anyhow!("cannot load the Oodle decoder {}", library.display())
        })?;
        // SAFETY: the exported OodleLZ_Decompress has this signature.
        let decompress = unsafe { std::mem::transmute::<*mut c_void, Decompress>(found) };
        let (estate, _) = Estate::load_dirs_lenient(packages)?;
        // Locale 0 packages, the newest generation of each id.
        let mut newest: HashMap<u16, usize> = HashMap::new();
        for (i, p) in estate.packages.iter().enumerate() {
            if p.locale() == 0 {
                let slot = newest.entry(p.id()).or_insert(i);
                if estate.packages[*slot].gen() < p.gen() {
                    *slot = i;
                }
            }
        }
        anyhow::ensure!(!newest.is_empty(), "no packages found");
        Ok(Self {
            estate,
            decompress,
            cache: HashMap::new(),
            order: VecDeque::new(),
            newest,
        })
    }

    fn entry(&self, tag: u32) -> Option<(usize, Entry)> {
        let id = u16::try_from(tag_pkg(tag)).ok()?;
        let package = *self.newest.get(&id)?;
        let entry = self.estate.packages[package].entry(tag_index(tag))?;
        // not `has_data()`: that is false under 16 bytes, and a vertex buffer header has 12.
        (entry.size() > 0).then_some((package, entry))
    }

    /// The class word of an entry. For a resource header this is the tag of its data.
    pub fn class(&self, tag: u32) -> Option<u32> {
        self.entry(tag).map(|(_, e)| e.class_tag)
    }

    /// Every tag whose entry has this class.
    pub fn of_class(&self, class: u32) -> Vec<u32> {
        let mut out: Vec<u32> = self
            .newest
            .values()
            .flat_map(|&i| {
                let p = &self.estate.packages[i];
                let id = p.id();
                p.entries()
                    .filter(move |e| e.class_tag == class && e.has_data())
                    .map(move |e| crate::make_tag(id, e.index))
            })
            .collect();
        out.sort_unstable();
        out
    }

    fn block(&mut self, package: usize, index: u32) -> anyhow::Result<&[u8]> {
        let key = (package, index);
        if !self.cache.contains_key(&key) {
            let p = &self.estate.packages[package];
            let block = p
                .block(index)
                .ok_or_else(|| anyhow::anyhow!("{}: no block {index}", p.name))?;
            let stored = self.estate.read_block_stored(p, &block)?;
            let plain = if block.compressed() {
                let mut out = vec![0u8; BLOCK_PLAIN_SIZE];
                let null = std::ptr::null_mut();
                // SAFETY: both buffers live across the call and their lengths are passed with them.
                // A block may decode to less than the ceiling; the decoder then reports 0 although
                // every stored byte was used, so its result is not checked (the stored bytes are
                // SHA-1 verified above and the tail stays zero).
                unsafe {
                    (self.decompress)(
                        stored.as_ptr(),
                        stored.len() as i64,
                        out.as_mut_ptr(),
                        out.len() as i64,
                        1,
                        0,
                        0,
                        null,
                        null,
                        null,
                        null,
                        null,
                        0,
                        3,
                    );
                }
                out
            } else {
                stored
            };
            if self.order.len() >= CACHE_BLOCKS {
                if let Some(old) = self.order.pop_front() {
                    self.cache.remove(&old);
                }
            }
            self.order.push_back(key);
            self.cache.insert(key, plain);
        }
        Ok(&self.cache[&key])
    }

    /// The payload of one entry, concatenated forward across blocks when it spans them.
    pub fn read(&mut self, tag: u32) -> Option<Vec<u8>> {
        let (package, entry) = self.entry(tag)?;
        let size = usize::try_from(entry.size()).ok()?;
        let mut data = Vec::with_capacity(size);
        let (mut block, mut offset) = (entry.block(), entry.block_off() as usize);
        while data.len() < size {
            let plain = self.block(package, block).ok()?;
            let end = plain.len().min(offset + (size - data.len()));
            if offset >= end {
                return None;
            }
            data.extend_from_slice(&plain[offset..end]);
            block += 1;
            offset = 0;
        }
        Some(data)
    }
}
