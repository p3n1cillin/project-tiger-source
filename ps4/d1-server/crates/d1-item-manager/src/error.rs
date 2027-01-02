//! SPDX-License-Identifier: GPL-2.0-or-later

/// `Refused` of item_manager.py: an expected refusal, answered 200 {"error": ...} on GET and
/// {"ok": false, "error": ...} on POST.
#[derive(Debug)]
pub struct Refused(pub String);

impl Refused {
    pub fn new(msg: impl Into<String>) -> Self {
        Self(msg.into())
    }
}

impl std::fmt::Display for Refused {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Refused {}

/// `BadRequest`: a value outside what the route takes (answered 400).
#[derive(Debug)]
pub struct BadRequest(pub String);

impl std::fmt::Display for BadRequest {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for BadRequest {}

/// `Busy`: the responder is not keeping up (answered 503).
#[derive(Debug)]
pub struct Busy(pub String);

impl std::fmt::Display for Busy {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Busy {}

pub type Result<T> = std::result::Result<T, Refused>;

/// Anything a handler can fail with, mapped to the right status like the Python's do_GET/do_POST.
pub enum Fail {
    Refused(Refused),
    BadRequest(BadRequest),
    Busy(Busy),
    Other(anyhow::Error),
}

impl Fail {
    pub fn refused(msg: impl Into<String>) -> Self {
        Fail::Refused(Refused::new(msg))
    }
}

impl std::fmt::Display for Fail {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Fail::Refused(e) => e.fmt(f),
            Fail::BadRequest(e) => e.fmt(f),
            Fail::Busy(e) => e.fmt(f),
            Fail::Other(e) => e.fmt(f),
        }
    }
}

impl std::fmt::Debug for Fail {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        std::fmt::Display::fmt(self, f)
    }
}

impl From<Refused> for Fail {
    fn from(e: Refused) -> Self {
        Fail::Refused(e)
    }
}

impl From<BadRequest> for Fail {
    fn from(e: BadRequest) -> Self {
        Fail::BadRequest(e)
    }
}

impl From<Busy> for Fail {
    fn from(e: Busy) -> Self {
        Fail::Busy(e)
    }
}

impl From<anyhow::Error> for Fail {
    fn from(e: anyhow::Error) -> Self {
        Fail::Other(e)
    }
}

pub type RouteResult<T> = std::result::Result<T, Fail>;
