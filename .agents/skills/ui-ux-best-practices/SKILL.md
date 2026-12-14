---
name: ui-ux-best-practices
description: UI/UX, accessibility, interaction and responsive checklist for this portfolio. Use when designing, building, reviewing or auditing any interface change before calling it done.
---

# UI/UX best practices checklist

Run through this for every UI change. Fix failures before finishing; mention anything you consciously skip.

## Hierarchy & content
- One clear primary action per view (`.btn-primary`); secondary actions are `.btn-secondary` or text links.
- Recruiters scan: lead with outcomes, keep paragraphs ≤ 3–4 lines, never hide key info (skills, dates, links) behind tabs or hovers.
- Headings in order (one `h1` in Hero, `h2` per section via `SectionHeader`, `h3` for cards). Use `text-wrap: balance` on titles.
- Empty / placeholder links (`#`) are never rendered — hide the control instead.

## Accessibility (WCAG 2.2 AA)
- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI borders that convey state). Don't darken `--text-faint`.
- Every interactive element reachable by keyboard with a visible `:focus-visible` ring (amber, 2px, offset).
- Touch targets ≥ 44×44px on mobile (`.icon-link`, toggle buttons).
- Icon-only controls get `aria-label`; decorative SVG/icons get `aria-hidden="true"`.
- External links: `target="_blank" rel="noopener noreferrer"` + sr-only "(opens in a new tab)".
- Landmarks: skip link → `<main id="main-content">`, `<header>/<nav aria-label>`, `<footer>`; sections use `aria-labelledby`.
- Widgets follow WAI-ARIA patterns: tabs (roving tabindex, arrow/Home/End), dialogs (focus moved in, Esc closes, focus returned, background scroll locked), combobox + listbox (aria-activedescendant).
- Forms: visible labels, `aria-invalid` + `aria-describedby` to the error, validate on blur, focus first invalid field on submit, never discard input on error.

## Interaction
- Feedback within 100ms for every action (hover, pressed, loading text, success/error modal).
- Hover effects must have a keyboard (`:focus-within`) equivalent and must not be the only way to reach content.
- Keyboard shortcuts are discoverable (Ctrl/⌘K hint in nav + footer) and never hijack typing in inputs.
- Smooth scroll respects reduced motion (`behavior: 'auto'`).

## Responsive
- Check 390px, 768px, 1024px, 1440px. No horizontal scroll; no hard-coded desktop pixel positions.
- Use `100svh` not `100vh` for full-height mobile sections.
- Inputs/selects/textareas ≥ 16px at every width (iOS zooms on focus otherwise). Respect `env(safe-area-inset-*)` on fixed UI.
- Test with real device emulation (isMobile + hasTouch), including landscape phones (e.g. 740×360) and with JavaScript disabled — content must still be visible.
- Measure DOM (ResizeObserver) for geometry that depends on layout (e.g. the experience timeline).

## Motion & performance
- Animate transform/opacity only; throttle scroll handlers with rAF; canvases pause when hidden and idle when settled.
- `prefers-reduced-motion: reduce` → content fully intact, decorative motion off.
- No layout shift from fonts/images; lazy-load below-the-fold media.

## Verify
Build, serve `out/`, and screenshot each section at desktop and mobile (Playwright). Tab through the page once. Open/close the command palette with the keyboard. Check the console for errors.
