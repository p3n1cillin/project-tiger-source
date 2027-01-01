// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! What this PC has to host with (`crate::takeover`).

use sha2::{Digest, Sha256};
use std::time::{Duration, Instant};

/// shortcut: a guess at what the servers take beside a running game; measure a set with a game on it, then set it right.
const LEAST_GB: f64 = 6.0;

pub fn score() -> u32 {
    let (free, battery) = facts();
    crate::takeover::score(free, LEAST_GB, work(), battery)
}

/// Hashes of 64 KB, all cores together in 50 ms, as hundreds.
fn work() -> f64 {
    let cores = std::thread::available_parallelism().map_or(1, |n| n.get());
    let block = vec![7u8; 64 << 10];
    let done: u32 = std::thread::scope(|s| {
        let one = || {
            let (t, mut n) = (Instant::now(), 0u32);
            while t.elapsed() < Duration::from_millis(50) {
                std::hint::black_box(Sha256::digest(std::hint::black_box(&block)));
                n += 1;
            }
            n
        };
        let all: Vec<_> = (0..cores).map(|_| s.spawn(one)).collect();
        all.into_iter().map(|t| t.join().unwrap_or(0)).sum()
    });
    f64::from(done) / 100.0
}

/// Free memory in GB, and whether it runs on battery.
#[cfg(target_os = "linux")]
fn facts() -> (f64, bool) {
    let mem = std::fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let kb = mem.lines().find_map(|l| l.strip_prefix("MemAvailable:")?.trim().strip_suffix(" kB")?.parse::<f64>().ok()).unwrap_or(0.0);
    let battery = std::fs::read_dir("/sys/class/power_supply").into_iter().flatten().flatten().any(|d| {
        std::fs::read_to_string(d.path().join("status")).is_ok_and(|s| s.trim() == "Discharging")
    });
    (kb / (1 << 20) as f64, battery)
}

#[cfg(windows)]
fn facts() -> (f64, bool) {
    #[repr(C)]
    #[derive(Default)]
    struct Memory {
        length: u32,
        load: u32,
        total: u64,
        free: u64,
        rest: [u64; 5],
    }
    #[repr(C)]
    #[derive(Default)]
    struct Power {
        ac: u8,
        rest: [u8; 3],
        life: [u32; 2],
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GlobalMemoryStatusEx(m: *mut Memory) -> i32;
        fn GetSystemPowerStatus(p: *mut Power) -> i32;
    }
    let mut m = Memory { length: std::mem::size_of::<Memory>() as u32, ..Default::default() };
    let mut p = Power::default();
    // SAFETY: both fill a structure of the documented layout, which outlives the call
    let (mem, power) = unsafe { (GlobalMemoryStatusEx(&mut m) != 0, GetSystemPowerStatus(&mut p) != 0) };
    (if mem { m.free as f64 / (1u64 << 30) as f64 } else { 0.0 }, power && p.ac == 0)
}

/// Not asked elsewhere: such a PC doesn't host.
#[cfg(not(any(target_os = "linux", windows)))]
fn facts() -> (f64, bool) {
    (0.0, false)
}
