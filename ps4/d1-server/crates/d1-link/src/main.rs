// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The start script and the launcher read what this prints: `d1-link: ready`, `way direct|forwarded`, `joined NAME`, `left NAME`.
use anyhow::Result;
use clap::{Parser, Subcommand};
use d1_link::{
    code, direct, endpoint, forward, host, identity, join, new_secret, read_code, write_private,
    Host, Keys,
};
use std::io::Write;
use std::net::{Ipv4Addr, SocketAddr};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

#[derive(Parser)]
#[command(
    name = "d1-link",
    about = "Play on a friend's PC, or let friends play on yours"
)]
struct Cli {
    #[command(subcommand)]
    mode: Mode,
}
#[derive(Subcommand)]
enum Mode {
    /// Let friends in to the relay server on this PC, and write the code for them to a file: what is printed ends up in bug reports.
    Host {
        /// Port of `d1-relay server` on 127.0.0.1
        #[arg(long)]
        relay_port: u16,
        /// The relay server's key file; made if it isn't there
        #[arg(long)]
        keys: PathBuf,
        /// This PC's identity; made if it isn't there
        #[arg(long)]
        identity: PathBuf,
        /// Where the code for the friends goes
        #[arg(long)]
        code_file: PathBuf,
        /// Where the key for this PC's own game goes
        #[arg(long)]
        key_file: PathBuf,
        #[arg(long)]
        name: String,
        #[arg(long)]
        release: String,
    },
    /// Join with a code (D1_LINK_CODE), and open the friend's relay on a port of this PC.
    Join {
        #[arg(long)]
        port: u16,
        #[arg(long)]
        identity: PathBuf,
        /// Where the relay key the host gives goes
        #[arg(long)]
        key_file: PathBuf,
        #[arg(long)]
        name: String,
        #[arg(long)]
        release: String,
    },
}

fn say(s: &str) {
    println!("d1-link: {s}");
    let _ = std::io::stdout().flush();
}

#[tokio::main]
async fn main() {
    // nothing without RUST_LOG
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .with_writer(std::io::stderr)
        .with_ansi(false)
        .init();
    tokio::select! {
        r = run(Cli::parse().mode) => if let Err(e) = r {
            say(&format!("failed {e:#}"));
            std::process::exit(1);
        },
        _ = tokio::signal::ctrl_c() => {}
    }
}

async fn run(mode: Mode) -> Result<()> {
    match mode {
        Mode::Host {
            relay_port,
            keys,
            identity: me,
            code_file,
            key_file,
            name,
            release,
        } => {
            let keys = Keys::open(keys).await?;
            write_private(
                &key_file,
                &keys
                    .give(identity(&me).await?.public().as_bytes(), &name)
                    .await?,
            )
            .await?;
            // new with every hosting, so an old code opens nothing
            let ep = endpoint(iroh::SecretKey::generate()).await?;
            let secret = new_secret();
            // the friend finds this PC through its forwarder: without one the code would lead nowhere
            if tokio::time::timeout(Duration::from_secs(30), ep.online())
                .await
                .is_err()
            {
                anyhow::bail!("no way out to the internet was found");
            }
            write_private(&code_file, &code(ep.id(), &secret)).await?;
            say("ready");
            host(
                ep,
                Arc::new(Host {
                    secret,
                    release,
                    relay: SocketAddr::from((Ipv4Addr::LOCALHOST, relay_port)),
                    keys,
                    say,
                }),
            )
            .await;
            Ok(())
        }
        Mode::Join {
            port,
            identity: me,
            key_file,
            name,
            release,
        } => {
            let (to, secret) = read_code(&std::env::var("D1_LINK_CODE").unwrap_or_default())?;
            let local = tokio::net::TcpListener::bind((Ipv4Addr::LOCALHOST, port)).await?;
            let ep = endpoint(identity(&me).await?).await?;
            let (c, key) = join(&ep, to, &secret, &name, &release).await?;
            write_private(&key_file, &key).await?;
            say("ready");
            let watched = c.clone();
            tokio::spawn(async move {
                let mut was = None;
                loop {
                    let now = direct(&watched);
                    if now.is_some() && now != was {
                        say(if now == Some(true) {
                            "way direct"
                        } else {
                            "way forwarded"
                        });
                        was = now;
                    }
                    tokio::time::sleep(Duration::from_secs(5)).await;
                }
            });
            forward(c, local).await
        }
    }
}
