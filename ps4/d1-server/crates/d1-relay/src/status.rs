// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The player's Discord status on hosted servers. The relay server asks the set's activity host what
//! the player of this session is doing, naming the addresses its own connections for this session
//! come from (never anything the client says), and sends the answer down the session as a STATUS
//! frame; the client writes it to `D1_DISCORD_STATUS_FILE`. Only a client that asked for it in its
//! Hello is sent the frame: an older one would end the session on a type it does not know.

use crate::mux::OutQueue;
use crate::frame::{Frame, MAX_STATUS};
use d1_status::{Badge, Status, Writer};
use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::net::UdpSocket;

/// The set's activity host: its TCP port, and its status question on the same UDP port.
pub const AH_PORT: u16 = 4110;
/// The game's BAP connection: once one is open the player has signed on.
const BAP_PORT: u16 = 3075;

const EVERY: Duration = Duration::from_secs(2);
const ANSWER_WITHIN: Duration = Duration::from_millis(500);

/// What a server session has connected to on its player's behalf.
#[derive(Default)]
pub struct Dialed {
    /// Stream id to our own address of the connection to the activity host.
    ah: Mutex<HashMap<u32, SocketAddr>>,
    signed_on: AtomicBool,
}

/// Held while the stream runs.
pub struct DialedStream(Arc<Dialed>, u32);

impl Drop for DialedStream {
    fn drop(&mut self) {
        self.0.ah.lock().unwrap().remove(&self.1);
    }
}

impl Dialed {
    /// Stream `id` to the allowlisted `port` is connected from `local`.
    pub fn connected(self: &Arc<Self>, id: u32, port: u16, local: Option<SocketAddr>) -> DialedStream {
        if port == BAP_PORT {
            self.signed_on.store(true, Ordering::Relaxed);
        }
        if let (AH_PORT, Some(a)) = (port, local) {
            self.ah.lock().unwrap().insert(id, a);
        }
        DialedStream(self.clone(), id)
    }

    fn peers(&self) -> Vec<String> {
        self.ah.lock().unwrap().values().map(|a| a.to_string()).collect()
    }
}

#[derive(serde::Deserialize)]
struct Answer {
    status: Option<Status>,
}

/// One question to the activity host at `ah`. None: no answer (an older set, or not up).
async fn ask(sock: &UdpSocket, peers: &[String]) -> Option<Answer> {
    let mut buf = vec![0u8; 4096];
    while sock.try_recv(&mut buf).is_ok() {} // a late answer to an earlier question
    sock.send(&serde_json::to_vec(peers).ok()?).await.ok()?;
    let n = tokio::time::timeout(ANSWER_WITHIN, sock.recv(&mut buf)).await.ok()?.ok()?;
    serde_json::from_slice(&buf[..n]).ok()
}

/// Keep the client told until its session is gone. A set that never answers is told nothing.
pub async fn push(dialed: Arc<Dialed>, out: OutQueue, ah: SocketAddr, badge: Badge) {
    let sock = match UdpSocket::bind("0.0.0.0:0").await {
        Ok(s) if s.connect(ah).await.is_ok() => s,
        _ => return tracing::warn!("Discord status: no socket to ask the set with"),
    };
    let mut sent: Option<Status> = None;
    let mut tick = tokio::time::interval(EVERY);
    while !out.gone() {
        tick.tick().await;
        let Some(answer) = ask(&sock, &dialed.peers()).await else { continue };
        let orbit = || dialed.signed_on.load(Ordering::Relaxed).then(d1_status::orbit);
        let Some(now) = answer.status.or_else(orbit).map(|s| s.badged(badge)) else { continue };
        if sent.as_ref() != Some(&now) {
            match serde_json::to_vec(&now) {
                Ok(json) if json.len() <= MAX_STATUS => out.send(&Frame::Status(json)),
                _ => continue,
            }
            sent = Some(now);
        }
    }
}

/// The client's side: what to do with a STATUS frame's payload.
pub fn file_writer(path: PathBuf) -> Arc<dyn Fn(&[u8]) + Send + Sync> {
    let w = Arc::new(Mutex::new(Writer::new(path)));
    Arc::new(move |json| {
        if let Ok(s) = serde_json::from_slice::<Status>(json) {
            d1_status::set_shared(&w, s);
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_activity_host_connections_are_named_and_only_while_they_run() {
        let d = Arc::new(Dialed::default());
        let a = d.connected(1, AH_PORT, Some("127.0.0.1:5000".parse().unwrap()));
        let _b = d.connected(2, 443, Some("127.0.0.1:5001".parse().unwrap()));
        assert_eq!(d.peers(), ["127.0.0.1:5000"]);
        assert!(!d.signed_on.load(Ordering::Relaxed));
        let _c = d.connected(3, BAP_PORT, None);
        assert!(d.signed_on.load(Ordering::Relaxed));
        drop(a);
        assert!(d.peers().is_empty());
    }
}
