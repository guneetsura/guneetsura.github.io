---
name: portfolio-design-system
description: Guneet Sura's portfolio design system — Flash × Star Wars theme, tokens, components and copy voice. Use before adding or restyling any section, component, or visual effect in this repo.
---

# Portfolio design system — "Speed Force meets Hyperspace"

The site fuses two of Guneet's obsessions: The Flash (speed, lightning, amber energy) and Star Wars (deep space, hyperspace, sabers, HUD targeting). Evoke them with **original** shapes and motion — never copyrighted logos, characters, quotes, fonts, or audio.

## Tokens (`src/app/globals.css`)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#07080C` | page / deep space |
| `--surface`, `--surface-2` | `#121319`, `#191B22` | cards, chips (mix with transparency so stars show through) |
| `--border`, `--border-strong` | 8% / 14% white | hairlines |
| `--text` / `--text-muted` / `--text-faint` | `#EDEDF0` / `#9297A3` / `#7A8090` | all pass WCAG AA on `--bg` |
| `--accent` | `#E2A945` | lightning / hyperspace amber — CTAs, active states, sparingly |
| `--accent-soft` | 12% amber | icon badges, selection, hover fills |
| `--accent-2` | `#6C8EF5` | saber blue — faint nebula tints only |
| `--success` / `--danger` | green / red | status dot, form validation |

Fonts: Ubuntu (body + display, 700 for headings, tight tracking); **Bitcount Prop Single** (`.font-signal`) only for tiny uppercase HUD labels (kickers, readouts, project indices). Mono (`font-mono`) for dates and terminal lines.

## Building blocks
- `SectionHeader` — every section opens with it: `episode` (Roman numeral, in page order), `label`, `title`, optional `intro`, `titleId` (wire to the section's `aria-labelledby`).
- `.hud-frame` — amber corner brackets for "targeting computer" framing. Use on 1–2 focal elements per section, not everything.
- `.saber-divider` / `.saber-progress` — glowing blade lines; animate with `scaleX` only.
- `Starfield` — single fixed canvas; trigger a warp burst with `window.dispatchEvent(new Event(HYPERSPACE_EVENT))` from `src/lib/events.ts`. Never add a second canvas.
- `CommandPalette` — add new destinations/actions to its `commands` array instead of new floating buttons.
- `.icon-badge`, `.badge`, `.chip`, `.skill-chip`, `.text-link`, `.btn-primary`, `.btn-secondary`, `.icon-link` (44px touch target), `.project-card` (pointer spotlight via `--mx/--my`).
- `lockScroll()` from `src/lib/scroll-lock.ts` for any new overlay (reference-counted, iOS-safe).
- Flash runner + lightning in the Hero are hand-drawn SVG; keep them original.

## Layout patterns (from typeui.sh prompt catalogue)
Hero: blueprint-framed split hero + stats row · About: split intro with card rows + mode tabs · Experience: scroll-charged lightning timeline · Projects: featured asymmetric grid (lead card spans 2 cols) · Skills: crosshair matrix (all categories visible, no tabs) · Contact: two-column (channels left, form right) · Footer: minimal social bar with terminal path.

## Motion rules
Restrained: fade-up on enter via the CSS classes `.reveal` (sections, scroll-driven view timeline) and `.reveal-load` (hero, `--reveal-delay`); never hide content with Framer Motion `initial` opacity — the static HTML must show everything without JS. Springy toggles and scroll-linked effects (`useScroll`/`useTransform`) are fine on decorative or already-visible elements. Transform/opacity only. Every effect needs a `prefers-reduced-motion` static fallback. No `backdrop-filter` on phones.

## Copy voice
Confident, plain, specific, a little playful in labels only ("Episode III", "Engage hyperdrive", "Where to, pilot?"). Body copy stays recruiter-clear: outcomes, stack, numbers from the resume. Never invent metrics or employers.

## Hard rule
Never show Guneet's email or phone number anywhere (see AGENTS.md → Privacy).
