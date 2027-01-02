// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The fireteam's score in the Challenge of the Elders.
//!
//! What is known: kills, precision kills and Orbs score; each week one kind of kill (the modifiers' "Grenade", "Melee", "Precision"
//! or "Super Kill Bonus") is worth more, and more in each round; a round that is done pays a bonus; 5 minutes into a boss Variks
//! takes 50 points, and 50 more every 45 seconds; a wipe costs some. Players' readings: in round 3 of a Precision week a Super kill
//! was 100 and a precision kill 270, in round 1 a Super kill 10 more than a precision one; an Orb 40; a fireteam had 6,000 to 9,000
//! points after round 1, 20,000 to 24,000 after round 2 and 40,000 to 46,000 after round 3 (community guides of 2016).
//!
//! ⚠ OURS, chosen to fit those: every other number here, and that the five minutes run from the start of the round.
//!
//! shortcut: the game's own board has a row for the score, but shows it only under the arena's own rules, which change more than the
//! board (`D1_AH_OWN_RULES`); until those are tried in the game, the Elders' Sigil is where a player reads it.

use std::time::Instant;

const KILL: u32 = 50;
/// A kill's word (`kill-kinds.tsv`), its points, and the flag of the week in which it is the bonus kind. The flags are the
/// activity's modifiers in the order of their names; reports of its first three weeks (precision, grenade, melee) say the same.
const KINDS: [(&str, u32, u16); 4] = [("grenade", 90, 5484), ("melee", 90, 5485), ("precision", 90, 5486), ("super", 100, 5487)];
const ORB: u32 = 40;
/// Times the round.
const ROUND_DONE: u32 = 2_500;
const WIPE: u32 = 500;
const LATE_AFTER: u64 = 300;
const LATE_EVERY: u64 = 45;
const LATE: u32 = 50;

/// The Challenge's playlist, which the modifier weeks name.
const PLAYLIST: u16 = 333;

/// The round a phase of the arena is.
pub fn round_of(phase: &str) -> Option<u32> {
    phase.strip_prefix("phase_prison_angelfish_round")?.parse().ok()
}

/// The modifiers of the week, for [`Score::kill`].
pub fn week(now: i64) -> &'static [u16] {
    d1_bap::modifier_weeks::groups().iter().find(|g| g.activities.contains(&PLAYLIST)).map_or(&[], |g| g.flags(now))
}

pub struct Score {
    pub round: u32,
    since: Instant,
    /// The points at the round's start: a late round or a wipe takes no more than the round gave.
    floor: u32,
    points: u32,
    told: u32,
}

impl Score {
    pub fn new(round: u32, now: Instant) -> Self {
        Self { round, since: now, floor: 0, points: 0, told: 0 }
    }

    /// One defeated enemy, by the words of its report; a kill of several kinds is the best of them.
    pub fn kill(&mut self, words: &[&str], week: &[u16]) {
        let of = KINDS.iter().filter(|k| words.contains(&k.0)).map(|k| k.1 * if week.contains(&k.2) { self.round } else { 1 });
        self.points += of.max().unwrap_or(KILL);
    }

    pub fn orbs(&mut self, n: u32) {
        self.points += n * ORB;
    }

    fn lose(&mut self, n: u32) {
        self.points = self.points.saturating_sub(n).max(self.floor);
    }

    fn late(&mut self, now: Instant) {
        if let Some(over) = now.saturating_duration_since(self.since).as_secs().checked_sub(LATE_AFTER) {
            self.lose(LATE * (1 + (over / LATE_EVERY) as u32));
        }
    }

    /// The round starts again.
    pub fn wipe(&mut self, now: Instant) {
        self.late(now);
        self.lose(WIPE);
        self.since = now;
    }

    /// The round is done, and `next` begins. The word for the rewards: the points since the last one, and the run's.
    pub fn round_done(&mut self, next: u32, now: Instant) -> String {
        self.late(now);
        self.points += ROUND_DONE * self.round;
        let gain = self.points - self.told;
        (self.round, self.since, self.floor, self.told) = (next, now, self.points, self.points);
        format!("points:{gain}:{}", self.points)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn a_run_scores_as_the_guides_say() {
        let t = Instant::now();
        let mut s = Score::new(1, t);
        let precision = [5478, 5486, 5490];
        s.kill(&["precision", "fallen"], &precision);
        s.kill(&["super"], &precision);
        s.kill(&[], &precision);
        s.orbs(1);
        assert_eq!(s.points, 90 + 100 + 50 + 40);
        assert_eq!(s.round_done(2, t + Duration::from_secs(299)), "points:2780:2780");
        // 5 minutes and 46 seconds late in round 2, and never below what round 1 gave.
        s.kill(&["precision"], &precision);
        assert_eq!(s.round_done(3, t + Duration::from_secs(299 + 346)), "points:5080:7860");
        s.kill(&["precision", "super"], &precision);
        assert_eq!(s.points - s.floor, 270);
        s.wipe(t + Duration::from_secs(700));
        assert_eq!(s.points, 7860);
        assert_eq!(s.round_done(4, t + Duration::from_secs(900)), "points:7500:15360");
    }

    #[test]
    fn every_week_has_one_bonus_and_the_rounds_are_the_scripts() {
        for w in 0..18 {
            let flags = week(1_800_000_000 + w * 7 * 86_400);
            assert_eq!(KINDS.iter().filter(|k| flags.contains(&k.2)).count(), 1, "{flags:?}");
        }
        let script = include_str!("../../../../scripts/56578/arena_angelfish/es/arena_angelfish/arena_angelfish.es");
        let rounds: Vec<u32> = script.split('"').filter_map(round_of).collect();
        assert_eq!(rounds, [1, 2, 3]);
    }
}
