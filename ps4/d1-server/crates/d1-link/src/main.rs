// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! The start script and the launcher read what this prints: `d1-link: ready`, `way direct|forwarded`, `joined NAME`, `left NAME`, `lost`, `back`;
//! of `peers`: `ours up|down`, `plan home|wait|host|join CODE` (the code lets one in: not for a log).
use anyhow::{bail, Context, Result};
use clap::{Parser, Subcommand};
use d1_link::{
    code, direct, endpoint, forward, host, identity, join, new_secret, peers, read_code,
    write_private, Host, Keys, ALPN,
};
use iroh::endpoint::{Connection, ConnectionError};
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
        /// Where the code for the friends goes; beside it open.json, for the launcher's list of players' games
        #[arg(long)]
        code_file: PathBuf,
        /// Where the key for this PC's own game goes
        #[arg(long)]
        key_file: PathBuf,
        #[arg(long)]
        name: String,
        #[arg(long)]
        release: String,
        /// Take the players' copies of their own Guardians, and put them here for the servers
        #[arg(long)]
        copies: Option<PathBuf>,
        /// The copy of this PC's own player
        #[arg(long, requires = "copies")]
        guardian: Option<PathBuf>,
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
        /// A copy of this player's own Guardian for the host to start from, if there is one
        #[arg(long)]
        guardian: Option<PathBuf>,
    },
    /// Run beside the launcher: agree with the friends' PCs on a host while Our servers are down. The tester key is in D1_LINK_KEY;
    /// stdin takes `playing`, `stopped`, `failed` (hosting here), and its end is the end.
    Peers {
        #[arg(long)]
        api: String,
        #[arg(long)]
        dir: PathBuf,
        /// `host`'s open.json
        #[arg(long)]
        open_file: PathBuf,
        #[arg(long)]
        release: String,
        /// How well this PC would host; 0: it can't
        #[arg(long)]
        score: u32,
        #[arg(long, default_value_t = 5, value_parser = clap::value_parser!(u64).range(1..))]
        pace: u64,
    },
}

/// How long a friend keeps trying after the connection dropped
const BACK_IN: Duration = Duration::from_secs(120);
const OFFLINE: &str = "no way out to the internet was found: check the connection, and that no firewall blocks d1-link";

/// Says which way the connection goes, whenever that changes.
async fn watch(c: &Connection) {
    let mut was = None;
    loop {
        let now = direct(c);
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
            copies,
            guardian,
        } => {
            let keys = Keys::open(keys).await?;
            write_private(
                &key_file,
                &keys
                    .give(identity(&me).await?.public().as_bytes(), &name, None)
                    .await?,
            )
            .await?;
            if let (Some(dir), Some(copy)) = (&copies, guardian.and_then(|g| std::fs::read(g).ok()))
            {
                keys.file_copy(dir, identity(&me).await?.public().as_bytes(), &copy)
                    .await?;
            }
            // new with every hosting, so an old code opens nothing
            let ep = endpoint(iroh::SecretKey::generate(), ALPN).await?;
            let secret = new_secret();
            // the friend finds this PC through its forwarder: without one the code would lead nowhere
            if tokio::time::timeout(Duration::from_secs(30), ep.online())
                .await
                .is_err()
            {
                bail!(OFFLINE);
            }
            write_private(&code_file, &code(ep.id(), &secret)).await?;
            host(
                ep,
                Arc::new(Host {
                    secret,
                    release,
                    relay: SocketAddr::from((Ipv4Addr::LOCALHOST, relay_port)),
                    keys,
                    say,
                    open_file: code_file.with_file_name("open.json"),
                    copies,
                }),
            )
            .await
        }
        Mode::Join {
            port,
            identity: me,
            key_file,
            name,
            release,
            guardian,
        } => {
            let copy = guardian.and_then(|g| std::fs::read(g).ok());
            let (to, secret) = read_code(&std::env::var("D1_LINK_CODE").unwrap_or_default())?;
            let local = tokio::net::TcpListener::bind((Ipv4Addr::LOCALHOST, port))
                .await
                .map_err(|_| {
                    anyhow::anyhow!(
                        "port {port} of this PC is taken: is another game still running?"
                    )
                })?;
            let ep = endpoint(identity(&me).await?, ALPN).await?;
            let first =
                async || join(&ep, to, &secret, &name, &release, None, copy.as_deref()).await;
            let began = std::time::Instant::now();
            let mut joined = first().await;
            // the start scripts wait 60 s; one try takes 30 at most
            while joined
                .as_ref()
                .is_err_and(|e| e.to_string() == d1_link::NO_ANSWER)
                && began.elapsed() < Duration::from_secs(25)
            {
                tokio::time::sleep(Duration::from_secs(5)).await;
                joined = first().await;
            }
            let (mut c, key) = match joined {
                Ok(joined) => joined,
                // whose side it is on: without a forwarder this PC itself is offline
                Err(e) => {
                    let online = tokio::time::timeout(Duration::from_secs(5), ep.online()).await;
                    bail!(if online.is_ok() {
                        format!("{e:#}")
                    } else {
                        OFFLINE.into()
                    })
                }
            };
            write_private(&key_file, &key).await?;
            say("ready");
            loop {
                let why = tokio::select! {
                    why = forward(&c, &local) => why?,
                    _ = watch(&c) => unreachable!(),
                };
                if matches!(why, ConnectionError::ApplicationClosed(_)) {
                    bail!("the host ended the session");
                }
                say("lost");
                // the relay client keeps knocking on `local` meanwhile, with the same key
                let again = async {
                    loop {
                        match join(&ep, to, &secret, &name, &release, Some(&key), None).await {
                            Ok((c, k)) if k == key => return c,
                            _ => tokio::time::sleep(Duration::from_secs(2)).await,
                        }
                    }
                };
                c = tokio::time::timeout(BACK_IN, again)
                    .await
                    .context("the connection to the host was lost")?;
                say("back");
            }
        }
        Mode::Peers {
            api,
            dir,
            open_file,
            release,
            score,
            pace,
        } => {
            tokio::fs::create_dir_all(&dir).await?;
            let node = identity(&dir.join("node.txt")).await?;
            let key = std::env::var("D1_LINK_KEY").unwrap_or_default();
            let cfg = peers::Config {
                api,
                key,
                release,
                score,
                dir,
                open_file,
                pace,
                say,
            };
            peers::Node::new(cfg, node)?.run().await
        }
    }
}
