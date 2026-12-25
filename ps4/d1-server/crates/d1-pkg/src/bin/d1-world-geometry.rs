// SPDX-License-Identifier: GPL-2.0-or-later
//! The level geometry of a world as one GLB, from the user's own packages. `d1-world-geometry.py` is the
//! usual way to run this: it turns a world's name into the bubbles to read.
//!
//! The output is game data: it is refused inside a source checkout.

use std::path::PathBuf;

use anyhow::Context;
use clap::Parser;
use d1_pkg::content::Content;
use d1_pkg::{glb, world};

#[derive(Parser)]
struct Args {
    /// Packages folder; repeat for a split dump (base, then update).
    #[arg(long, required = true)]
    packages: Vec<PathBuf>,
    /// Folder holding the Oodle decoder library.
    #[arg(long)]
    oodle: PathBuf,
    /// The GLB to write.
    #[arg(long)]
    out: PathBuf,
    /// `<static world hash>:<bubble index>:<slice set>`, repeatable.
    #[arg(long = "bubble", required = true)]
    bubbles: Vec<String>,
    /// Largest file, in bytes.
    #[arg(long, default_value_t = 60_000_000)]
    limit: usize,
}

fn main() -> anyhow::Result<()> {
    let args = Args::parse();
    let folder = args
        .out
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(".".as_ref());
    std::fs::create_dir_all(folder)?;
    anyhow::ensure!(
        !folder
            .canonicalize()?
            .ancestors()
            .any(|a| a.join(".git").exists()),
        "refusing to write inside a source checkout: the geometry is game data"
    );
    let mut content = Content::open(&args.packages, &args.oodle)?;
    let manifests = content.of_class(world::MANIFEST);
    let mut placed = world::Placed::default();
    let mut worlds = std::collections::BTreeMap::new();
    for spec in &args.bubbles {
        let mut f = spec.split(':');
        let mut next = || f.next().with_context(|| format!("bad --bubble {spec}"));
        let hash = u32::from_str_radix(next()?.trim_start_matches("0x"), 16)?;
        let (bubble, set): (usize, u32) = (next()?.parse()?, next()?.parse()?);
        let bubbles = worlds
            .entry(hash)
            .or_insert_with(|| world::bubbles(&mut content, &manifests, hash))
            .as_ref()
            .with_context(|| format!("no world with hash {hash:#010x} in these packages"))?;
        if let Some(&tag) = bubbles.get(bubble) {
            world::placed(&mut content, tag, set, &mut placed);
        }
    }
    eprintln!("placed: {} static maps, {} terrains", placed.statics.len(), placed.terrains.len());
    let (mut scene, stats) = world::build(&mut content, &placed);
    eprintln!("{}", serde_json::to_string(&stats)?);
    let (bytes, done) = glb::write_within(&mut scene, args.limit)?;
    std::fs::write(&args.out, &bytes)?;
    println!(
        "{}",
        serde_json::json!({"out": args.out, "bytes": bytes.len(), "reduced": done, "stats": stats})
    );
    Ok(())
}
