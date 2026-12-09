# Pi Mascot – Animations (React & Rust)

All transitions are authored individually between `default` and each emotion state (`happy`, `mad`, `sad`, `thinking`), as well as back to `default` (`512×512` `viewBox`, clean cubic Bézier contours without background artifacts, ready for Dark & Light mode):

| Forward Transition (`Default → State`) | Return Transition (`State → Default`) |
| :--- | :--- |
| `default_to_happy` | `happy_to_default` |
| `default_to_mad` | `mad_to_default` |
| `default_to_sad` | `sad_to_default` |
| `default_to_thinking` | `thinking_to_default` |

> **Live Preview:** Open `preview.html` directly in a browser to inspect all 8 transitions, the automatic state controller, Dark/Light themes, and timeline scrubbing.

---

## Directory Structure & Formats

- **`pi_animations.json`** – Compact universal vector format (all 5 static states + all 8 transitions as matched cubic Bézier keyframes) for smooth 60/120/144 fps interpolation in code.
- **`react/PiMascot.tsx`** – Zero-dependency React/TypeScript component using `requestAnimationFrame` interpolation.
- **`rust/pi_mascot.rs` + `rust/pi_animations_data.rs`** – Zero-dependency Rust module (compiles without external crates; outputs both `<svg>` strings and raw `CubicSegment` vectors for `egui`, `iced`, `vello`, `lyon`, `usvg`/`resvg`, `slint`, `dioxus`, or `tauri`).
- **`lottie/{dark,light}/*.json`** – Standard Lottie 5.7 JSON files for `lottie-react`, `@lottiefiles/dotlottie-react`, or Rust crates such as `velato`, `rlottie`, and `thorvg`.
- **`svg/{currentColor,dark,light}/*.svg`** – Standalone animated SVGs (`<animate attributeName="d" fill="freeze" />`). `currentColor` inherits the CSS text color automatically.

---

## Usage in React

### Option A: Recommended – `<PiMascot />` (Zero Dependencies)

Copy `pi_animations.json` and `react/PiMascot.tsx` into your frontend project:

```tsx
import { useState } from "react";
import { PiMascot, PiState } from "./PiMascot";

export function LessonFeedback() {
  const [mood, setMood] = useState<PiState>("default");

  return (
    <div>
      {/* Automatically transitions cleanly: default -> sad -> default -> happy */}
      <PiMascot state={mood} theme="dark" size={180} />

      {/* Or play a single specific transition: */}
      {/* <PiMascot animation="default_to_sad" theme="dark" size={180} /> */}

      <button onClick={() => setMood("sad")}>Sad</button>
      <button onClick={() => setMood("default")}>Reset</button>
    </div>
  );
}
```

### Option B: With `lottie-react`

```tsx
import Lottie from "lottie-react";
import defaultToSad from "./lottie/dark/default_to_sad.json";

<Lottie animationData={defaultToSad} loop={false} style={{ width: 180, height: 180 }} />
```

---

## Usage in Rust

Copy `rust/pi_mascot.rs` and `rust/pi_animations_data.rs` into your `src/` directory:

```rust
mod pi_mascot;
use pi_mascot::{
    sample_bezier_paths, sample_svg, AnimationId, MascotState, PiAnimator, COLOR_DARK_MODE,
};

fn example() {
    // 1. Sample a single transition at progress t in [0.0..=1.0]:
    let svg_frame: String = sample_svg(AnimationId::DefaultToSad, 0.5, COLOR_DARK_MODE);
    let raw_beziers = sample_bezier_paths(AnimationId::DefaultToSad, 0.5);

    // 2. Or drive via state machine in a UI render loop (egui, iced, vello, slint, bevy):
    let mut animator = PiAnimator::new(MascotState::Default);
    animator.set_state(MascotState::Sad); // plays DefaultToSad

    // Call per frame with dt_seconds:
    let needs_repaint = animator.tick(1.0 / 60.0);
    let current_svg = animator.current_svg(COLOR_DARK_MODE);
    let _ = (svg_frame, raw_beziers, needs_repaint, current_svg);
}
```
