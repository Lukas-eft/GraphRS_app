# Pi Maskottchen – Animationen (React & Rust)

Alle Übergänge sind **einzeln** zwischen `default` und jedem Emotions-State (`happy`, `mad`, `sad`, `thinking`) sowie zurück zu `default` gebaut (`512×512` `viewBox`, saubere Cubic-Bezier-Konturen ohne Hintergrund-Artefakte, Dark- & Light-Mode-fähig):

| Hin-Animation (`Default → State`) | Zurück-Animation (`State → Default`) |
| :--- | :--- |
| `default_to_happy` | `happy_to_default` |
| `default_to_mad` | `mad_to_default` |
| `default_to_sad` | `sad_to_default` |
| `default_to_thinking` | `thinking_to_default` |

> **Live-Vorschau:** Öffne einfach `preview.html` per Doppelklick im Browser, um alle 8 Einzel-Animationen, den automatischen State-Controller, Dark/Light-Mode und Zeitlupe/Scrubbing direkt auszuprobieren.

---

## Ordnerstruktur & Formate

- **`pi_animations.json`** – Kompaktes Universal-Vektorformat (alle 5 statischen States + alle 8 Übergänge als abgestimmte Cubic-Bezier-Keyframes). Ideal für flüssige 60/120/144fps-Interpolation in Code.
- **`react/PiMascot.tsx`** – Fertige **Zero-Dependency** React/TypeScript-Komponente (`requestAnimationFrame`-Interpolation).
- **`rust/pi_mascot.rs` + `rust/pi_animations_data.rs`** – Fertiges **Zero-Dependency** Rust-Modul (kompiliert ohne externe Crates; liefert sowohl fertige `<svg>`-Strings als auch rohe `CubicSegment`-Vektoren für `egui`, `iced`, `vello`, `lyon`, `usvg`/`resvg`, `slint`, `dioxus`, `tauri`).
- **`lottie/{dark,light}/*.json`** – Standard **Lottie 5.7 JSON**-Dateien für `lottie-react`, `@lottiefiles/dotlottie-react` sowie Rust-Crates wie `velato`, `rlottie` oder `thorvg`.
- **`svg/{currentColor,dark,light}/*.svg`** – Eigenständige animierte SVGs (`<animate attributeName="d" fill="freeze" />`). `currentColor` erbt automatisch die CSS-Textfarbe.

---

## Verwendung in React

### Option A: Empfohlen – `<PiMascot />` (keine externen Packages nötig)
Kopiere `pi_animations.json` und `react/PiMascot.tsx` in dein Frontend-Projekt:

```tsx
import { useState } from "react";
import { PiMascot, PiState } from "./PiMascot";

export function LessonFeedback() {
  const [mood, setMood] = useState<PiState>("default");

  return (
    <div>
      {/* Wechselt automatisch sauber: default -> sad -> default -> happy */}
      <PiMascot state={mood} theme="dark" size={180} />

      {/* Oder gezielt genau EINE Einzel-Animation abspielen: */}
      {/* <PiMascot animation="default_to_sad" theme="dark" size={180} /> */}

      <button onClick={() => setMood("sad")}>Traurig</button>
      <button onClick={() => setMood("default")}>Zurück zu Default</button>
    </div>
  );
}
```

### Option B: Mit `lottie-react`
```tsx
import Lottie from "lottie-react";
import defaultToSad from "./lottie/dark/default_to_sad.json";

<Lottie animationData={defaultToSad} loop={false} style={{ width: 180, height: 180 }} />
```

---

## Verwendung in Rust

Kopiere `rust/pi_mascot.rs` und `rust/pi_animations_data.rs` in dein `src/`-Verzeichnis:

```rust
mod pi_mascot;
use pi_mascot::{
    sample_bezier_paths, sample_svg, AnimationId, MascotState, PiAnimator, COLOR_DARK_MODE,
};

fn example() {
    // 1. Gezielt eine einzelne Animation bei Fortschritt t in [0.0..=1.0] abfragen:
    let svg_frame: String = sample_svg(AnimationId::DefaultToSad, 0.5, COLOR_DARK_MODE);
    let raw_beziers = sample_bezier_paths(AnimationId::DefaultToSad, 0.5);

    // 2. Oder im UI-Render-Loop (egui, iced, vello, slint, bevy) per State-Machine steuern:
    let mut animator = PiAnimator::new(MascotState::Default);
    animator.set_state(MascotState::Sad); // spielt DefaultToSad

    // Pro Frame mit dt_seconds aufrufen:
    let needs_repaint = animator.tick(1.0 / 60.0);
    let current_svg = animator.current_svg(COLOR_DARK_MODE);
    let _ = (svg_frame, raw_beziers, needs_repaint, current_svg);
}
```
