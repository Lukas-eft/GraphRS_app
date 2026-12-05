//! Zero-dependency Rust animation engine for the Graph.rs Pi mascot.
//!
//! Works out-of-the-box with:
//! - SVG renderers (`usvg` / `resvg`, `egui_extras`, `iced::widget::svg`, `dioxus`, `tauri`)
//! - Native 2D vector renderers (`lyon`, `vello` / `kurbo`, `iced::widget::canvas`, `egui::epaint`, `skia-safe`)

#[path = "pi_animations_data.rs"]
mod pi_animations_data;

use pi_animations_data::{
    ClipData, DEFAULT_TO_HAPPY_CLIP, DEFAULT_TO_MAD_CLIP, DEFAULT_TO_SAD_CLIP,
    DEFAULT_TO_THINKING_CLIP, HAPPY_TO_DEFAULT_CLIP, MAD_TO_DEFAULT_CLIP, SAD_TO_DEFAULT_CLIP,
    THINKING_TO_DEFAULT_CLIP,
};
use std::collections::VecDeque;
use std::fmt::Write;

pub const VIEWBOX_SIZE: f32 = 512.0;
pub const COLOR_DARK_MODE: &str = "#FFFFFF";
pub const COLOR_LIGHT_MODE: &str = "#242529";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum MascotState {
    Default,
    Happy,
    Mad,
    Sad,
    Thinking,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum AnimationId {
    DefaultToHappy,
    HappyToDefault,
    DefaultToMad,
    MadToDefault,
    DefaultToSad,
    SadToDefault,
    DefaultToThinking,
    ThinkingToDefault,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct CubicSegment {
    pub p0: [f32; 2],
    pub c1: [f32; 2],
    pub c2: [f32; 2],
    pub p3: [f32; 2],
}

impl AnimationId {
    pub fn clip_data(self) -> &'static ClipData {
        match self {
            Self::DefaultToHappy => &DEFAULT_TO_HAPPY_CLIP,
            Self::HappyToDefault => &HAPPY_TO_DEFAULT_CLIP,
            Self::DefaultToMad => &DEFAULT_TO_MAD_CLIP,
            Self::MadToDefault => &MAD_TO_DEFAULT_CLIP,
            Self::DefaultToSad => &DEFAULT_TO_SAD_CLIP,
            Self::SadToDefault => &SAD_TO_DEFAULT_CLIP,
            Self::DefaultToThinking => &DEFAULT_TO_THINKING_CLIP,
            Self::ThinkingToDefault => &THINKING_TO_DEFAULT_CLIP,
        }
    }

    pub fn duration_secs(self) -> f32 {
        self.clip_data().duration_ms as f32 / 1000.0
    }

    pub fn target_state(self) -> MascotState {
        match self {
            Self::DefaultToHappy => MascotState::Happy,
            Self::DefaultToMad => MascotState::Mad,
            Self::DefaultToSad => MascotState::Sad,
            Self::DefaultToThinking => MascotState::Thinking,
            Self::HappyToDefault
            | Self::MadToDefault
            | Self::SadToDefault
            | Self::ThinkingToDefault => MascotState::Default,
        }
    }

    /// Returns the sequence of 1 or 2 transitions needed to move cleanly between any two states via `Default`.
    pub fn sequence_between(from: MascotState, to: MascotState) -> Vec<AnimationId> {
        if from == to {
            return Vec::new();
        }
        match (from, to) {
            (MascotState::Default, MascotState::Happy) => vec![Self::DefaultToHappy],
            (MascotState::Default, MascotState::Mad) => vec![Self::DefaultToMad],
            (MascotState::Default, MascotState::Sad) => vec![Self::DefaultToSad],
            (MascotState::Default, MascotState::Thinking) => vec![Self::DefaultToThinking],
            (MascotState::Happy, MascotState::Default) => vec![Self::HappyToDefault],
            (MascotState::Mad, MascotState::Default) => vec![Self::MadToDefault],
            (MascotState::Sad, MascotState::Default) => vec![Self::SadToDefault],
            (MascotState::Thinking, MascotState::Default) => vec![Self::ThinkingToDefault],
            (other_from, other_to) => {
                let mut seq = Self::sequence_between(other_from, MascotState::Default);
                seq.extend(Self::sequence_between(MascotState::Default, other_to));
                seq
            }
        }
    }
}

/// Evaluates raw closed cubic Bezier contours at `progress` in `[0.0, 1.0]`.
/// Outer Vec = compound `<path>` layers; middle Vec = closed subpaths (CW solid / CCW holes); inner Vec = segments.
pub fn sample_bezier_paths(anim: AnimationId, progress: f32) -> Vec<Vec<Vec<CubicSegment>>> {
    let clip = anim.clip_data();
    let clamped = progress.clamp(0.0, 1.0);

    clip.paths
        .iter()
        .map(|subpaths| {
            subpaths
                .iter()
                .map(|sub| {
                    let max_idx = sub.keyframe_count - 1;
                    let scaled = clamped * (max_idx as f32);
                    let idx0 = (scaled.floor() as usize).min(max_idx.saturating_sub(1));
                    let idx1 = idx0 + 1;
                    let alpha = scaled - (idx0 as f32);
                    let inv = 1.0 - alpha;

                    let stride = sub.stride;
                    let kf0 = &sub.data[idx0 * stride..(idx0 + 1) * stride];
                    let kf1 = &sub.data[idx1 * stride..(idx1 + 1) * stride];
                    let n_segs = stride / 6;

                    let mut segs = Vec::with_capacity(n_segs);
                    for s in 0..n_segs {
                        let i = s * 6;
                        let next_i = ((s + 1) % n_segs) * 6;
                        segs.push(CubicSegment {
                            p0: [inv * kf0[i] + alpha * kf1[i], inv * kf0[i + 1] + alpha * kf1[i + 1]],
                            c1: [inv * kf0[i + 2] + alpha * kf1[i + 2], inv * kf0[i + 3] + alpha * kf1[i + 3]],
                            c2: [inv * kf0[i + 4] + alpha * kf1[i + 4], inv * kf0[i + 5] + alpha * kf1[i + 5]],
                            p3: [
                                inv * kf0[next_i] + alpha * kf1[next_i],
                                inv * kf0[next_i + 1] + alpha * kf1[next_i + 1],
                            ],
                        });
                    }
                    segs
                })
                .collect()
        })
        .collect()
}

/// Renders a complete standalone `<svg>` frame at `progress` in `[0.0, 1.0]`.
pub fn sample_svg(anim: AnimationId, progress: f32, fill_color: &str) -> String {
    let layers = sample_bezier_paths(anim, progress);
    let mut svg = String::with_capacity(8192);
    let _ = write!(
        svg,
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none"><g fill="{}" fill-rule="nonzero">"#,
        fill_color
    );

    for subpaths in &layers {
        svg.push_str(r#"<path d=""#);
        for segs in subpaths {
            if let Some(first) = segs.first() {
                let _ = write!(svg, "M{:.2} {:.2}", first.p0[0], first.p0[1]);
                for seg in segs {
                    let _ = write!(
                        svg,
                        "C{:.2} {:.2} {:.2} {:.2} {:.2} {:.2}",
                        seg.c1[0], seg.c1[1], seg.c2[0], seg.c2[1], seg.p3[0], seg.p3[1]
                    );
                }
                svg.push('Z');
            }
        }
        svg.push_str(r#""/>"#);
    }

    svg.push_str("</g></svg>");
    svg
}

/// Renders the static rest SVG of any `MascotState`.
pub fn static_state_svg(state: MascotState, fill_color: &str) -> String {
    match state {
        MascotState::Default => sample_svg(AnimationId::DefaultToHappy, 0.0, fill_color),
        MascotState::Happy => sample_svg(AnimationId::DefaultToHappy, 1.0, fill_color),
        MascotState::Mad => sample_svg(AnimationId::DefaultToMad, 1.0, fill_color),
        MascotState::Sad => sample_svg(AnimationId::DefaultToSad, 1.0, fill_color),
        MascotState::Thinking => sample_svg(AnimationId::DefaultToThinking, 1.0, fill_color),
    }
}

/// Stateful controller for immediate-mode / retained Rust UI loops (`egui`, `iced`, `vello`, `slint`).
#[derive(Debug, Clone)]
pub struct PiAnimator {
    current_state: MascotState,
    active_anim: Option<(AnimationId, f32)>,
    queue: VecDeque<AnimationId>,
    pub speed: f32,
}

impl Default for PiAnimator {
    fn default() -> Self {
        Self::new(MascotState::Default)
    }
}

impl PiAnimator {
    pub fn new(initial: MascotState) -> Self {
        Self {
            current_state: initial,
            active_anim: None,
            queue: VecDeque::new(),
            speed: 1.0,
        }
    }

    /// Plays a single transition directly (e.g. `AnimationId::DefaultToSad`).
    pub fn play(&mut self, anim: AnimationId) {
        self.queue.clear();
        self.active_anim = Some((anim, 0.0));
    }

    /// Transitions smoothly to `target` (routing through `Default` automatically when needed).
    pub fn set_state(&mut self, target: MascotState) {
        let from = self
            .queue
            .back()
            .map(|a| a.target_state())
            .or_else(|| self.active_anim.map(|(a, _)| a.target_state()))
            .unwrap_or(self.current_state);

        for anim in AnimationId::sequence_between(from, target) {
            self.queue.push_back(anim);
        }
        if self.active_anim.is_none() {
            if let Some(next) = self.queue.pop_front() {
                self.active_anim = Some((next, 0.0));
            }
        }
    }

    /// Advances the animation by `dt_secs` (returns `true` while animating so UI knows to request a repaint).
    pub fn tick(&mut self, dt_secs: f32) -> bool {
        if let Some((anim, elapsed)) = &mut self.active_anim {
            *elapsed += dt_secs.max(0.0) * self.speed.max(0.05);
            let dur = anim.duration_secs();
            if *elapsed >= dur {
                self.current_state = anim.target_state();
                self.active_anim = self.queue.pop_front().map(|next| (next, 0.0));
            }
            return true;
        }
        false
    }

    pub fn is_animating(&self) -> bool {
        self.active_anim.is_some()
    }

    pub fn current_svg(&self, fill_color: &str) -> String {
        if let Some((anim, elapsed)) = self.active_anim {
            let p = (elapsed / anim.duration_secs()).clamp(0.0, 1.0);
            sample_svg(anim, p, fill_color)
        } else {
            static_state_svg(self.current_state, fill_color)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_eight_animations_sample_cleanly() {
        let all = [
            AnimationId::DefaultToHappy,
            AnimationId::HappyToDefault,
            AnimationId::DefaultToMad,
            AnimationId::MadToDefault,
            AnimationId::DefaultToSad,
            AnimationId::SadToDefault,
            AnimationId::DefaultToThinking,
            AnimationId::ThinkingToDefault,
        ];
        for anim in all {
            for &p in &[0.0_f32, 0.25, 0.5, 0.75, 1.0] {
                let svg = sample_svg(anim, p, COLOR_DARK_MODE);
                assert!(svg.starts_with("<svg"));
                assert!(svg.ends_with("</svg>"));
                assert!(svg.contains("M"));
            }
        }
    }

    #[test]
    fn animator_routes_state_transitions_via_default() {
        let mut anim = PiAnimator::new(MascotState::Default);
        anim.set_state(MascotState::Sad);
        assert!(anim.is_animating());
        while anim.is_animating() {
            anim.tick(0.05);
        }
        assert_eq!(anim.current_state, MascotState::Sad);

        // Switching Sad -> Thinking automatically plays SadToDefault then DefaultToThinking
        anim.set_state(MascotState::Thinking);
        while anim.is_animating() {
            anim.tick(0.05);
        }
        assert_eq!(anim.current_state, MascotState::Thinking);
    }
}
