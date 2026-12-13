# PayWindow design system

Consumer money-app surface for clip payout clarity. Mobile-first (`390px`), scales to centered column on desktop.

## Palette

| Token | Value | Use |
|-------|-------|-----|
| Canvas | `#070708` | Page background + subtle lime vignette |
| Surface | `#121214` | Hero and cards (glass + blur) |
| Surface raised | `#1a1a1e` | Elevated chips |
| Foreground | `#fafafa` | Primary text |
| Muted | `rgba(255,255,255,0.58)` | Secondary copy |
| Lime | `#9eff00` | Money, primary CTA |
| Crimson | `#ff4d4d` | Skip / errors |
| Amber | `#ffc233` | Crowded signals |

## Typography

- **Family:** Plus Jakarta Sans (400–800).
- **Hero money:** extrabold, tabular nums, lime, ~52–84px responsive.
- **Verdict badges:** bold caps-ish labels in bordered pills.

## Voice

Plain English verdicts: `DEAD POOL — SKIP`, `SUPER CROWDED`, `WORTH CLIPPING`. Payout story as one line: views → gross → cap → fee → in your pocket.

## Motion & touch

- Animated payout count-up, floating `+$` deltas, single hero ring pulse on load (no particle burst), subtle jackpot ring at max clip power.
- Haptics via `navigator.vibrate` where supported (selection, success, jackpot, error); disabled when `prefers-reduced-motion`.
- Mobile: fixed `100svh` app shell (no infinite page scroll); pools live in bottom sheet + desktop rail. Dock shows browse pools + live take-home. Views slider sits directly under the hero amount.
- Quest strip (Adapty-style checklist): pick pool → set views → ready to clip.
- Ambient hero glow (Kraken/Suno-style) keyed to verdict tone.
- Radial clip-power ring on small screens (inspired by 21st Vo₂ progress cards).

## Components

- Compact top bar + full-width paste field + lime primary button.
- Payout hero: title, verdict pill, giant in-pocket amount, stat strip, view presets + slider.
- Pools: scroll only inside sheet / right rail — not on the main page.
- Pro waitlist: header chip → modal sheet.