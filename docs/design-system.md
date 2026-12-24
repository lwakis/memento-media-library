# Memento design system

Memento has no component vendor and no design service. The design system is the
contract between `src/styles.css`, the primitives in `src/components/ui/`, and
this page. A change that bypasses the contract is a bug, not a style choice.

## 1. Tokens

All colour tokens live in `:root` in `src/styles.css`. `[data-theme='dark']`
redefines the **same** tokens; it never removes them. A token must never refer
to itself (`--ink-strong: var(--ink-strong)` was a real defect: the light theme
silently fell back to inheritance).

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--wall` | `#f1e7d9` | `#1b1510` | Page background |
| `--paper` / `--paper-deep` | `#fbf6ec` / `#f5ecdd` | `#2a2119` / `#241c15` | Cards and panels |
| `--ink` | `#3c2f24` | `#f1e5cf` | Primary text |
| `--ink-strong` | `#3c2f24` | `#f3e7d2` | Headings |
| `--text-soft` | `#5c4c3d` | `#d0bda1` | Secondary copy |
| `--text-muted` | `#6f6050` | `#9c8a72` | Metadata, hints (≥4.5:1 on paper) |
| `--brass` / `--brass-light` | `#a87a43` / `#c9a365` | `#c9a365` / `#e0bf85` | Accent, focus ring |
| `--brass-deep` | `#82592f` | `#e0bf85` | Small label text on paper/wall (≥4.5:1) |
| `--on-brass` | `#fffaf0` | `#2a1d13` | Text on brass surfaces |
| `--line` / `--line-strong` | `rgba(92,66,44,.16/.3)` | `rgba(232,205,164,.16)` / `#4a3827` | Dividers and borders |
| `--field` / `--field-hover` | `#fffaf0` / `#f5ecdd` | `#33281e` / `#3d3125` | Inputs |
| `--surface*` | translucent parchment | translucent white on dark | Dialogs, notices, bulk bars |
| `--done` | `#59633b` | `#a9bd97` | Completed/finished state |
| `--radius-sm/md/lg` | `3/4/8px` | same | Corner radii |

Rules:

- Prefer a token over a literal hex value. Literals are allowed only inside a
  gradient, a data-driven colour from `item.spine`, or the brand mark itself.
- Contrast floor: 4.5:1 for text, 3:1 for icons and control borders. Audited
  pairs are listed above; re-check with a contrast calculator when changing one.
- Type floor: 10px for functional labels and metadata, 11px for prose. Only
  decorative book-spine lettering may be smaller. Heading scale must stay
  descending at every breakpoint.
- Target size: 24×24px minimum, 44×44px under `(pointer:coarse)`, including
  `role="button"` elements. One `focus-visible` ring for the whole app.

## 2. Primitives

| Primitive | File | Contract |
| --- | --- | --- |
| `Button` | `src/components/ui/Button.tsx` | `variant`: `primary`, `outline`, `danger`, `icon`, `text`. Always a real `<button>`, native `disabled`. |
| `Dialog` | `src/components/ui/Dialog.tsx` | One backdrop, Escape, focus trap, `aria-modal`, labelled dialog; `alertdialog` and sheet variants via props/classes. |
| `Field`, `SearchField`, `Spinner`, `EmptyState` | `src/components/ui/Field.tsx` | One label/hint/spinner/empty markup pattern. |

### Component state matrix

| State | Required markup |
| --- | --- |
| hover/focus | CSS only; `:focus-visible` ring is global, never redefined per component |
| disabled | native `disabled`; canonical `.add-btn`, `.outline-btn`, `.danger-btn`, `.icon-btn`, `.close-btn` have a shared `:disabled` rule |
| loading | `aria-busy` on the region + disabled control + `Loader2.spin` or `Spinner` |
| empty | `EmptyState` (heading, short copy, one CTA) |
| error | `.toast.is-error` for actions, inline `.import-error` for forms; `role="alert"` for interruptions |
| selected | one `is-active/` `on` convention per widget plus `aria-pressed` on toggle buttons |

Do not place a button (or `role="button"`) inside another button. A card is a
container with one real primary button and sibling quick-action buttons.

## 3. Icons

All icons come from `lucide-react` (one set, default stroke). The size scale is
**12 / 14 / 16 / 20 / 28px**; no other literal is allowed in TSX. One concept →
one glyph: export `Download`, import `Upload`, settings `Settings`, add `Plus`,
delete `Trash2`, close `X`. The brand mark is the separate `BrandMark` component
and is never replaced by an icon from the set. Decorative icons carry
`aria-hidden`; icon-only controls carry `aria-label`.

## 4. Motion and responsive rules

- Use CSS keyframes and `usePresence`; no animation library (ADR-0004).
- The global `(prefers-reduced-motion: reduce)` guard is mandatory. Infinite
  animations are decorative only. 3D glow pulses must respect `useCalm`.
- Canonical breakpoints: 420, 640, 760 and 1100px. CSS variables cannot be used
  inside `@media`, so the `--bp-*` variables are documentation, not logic.

## 5. Print and export

`window.print()` uses the `@media print` block at the end of `styles.css`: app
chrome, canvas and controls are hidden, colours are forced to black on white,
cards avoid page breaks, external links show their URL. Structured export stays
the source of truth (JSON archive, CSV, room JSON, canvas photo). Print is a
view of the current library, not a backup.

## 6. Migration status (audit 127–146)

- Migrated to primitives: `Confirm`, `Shortcuts`, `MediaCard` quick actions,
  loading regions in `CoverField` and `DetailLookup`.
- Still on legacy class markup: room panel, notes board and older Settings
  controls. They follow the token and state rules above; converting them to
  primitives is incremental and must not change behaviour.
- New screens must start from `src/components/ui/` rather than copying inline
  markup from `App.tsx`.

## 7. Review checklist

- [ ] New colours are tokens; dark theme has been checked in the browser.
- [ ] Text and icon contrast pass the floors above.
- [ ] Loading, disabled, empty and error states are implemented.
- [ ] Interactive targets meet 24/44px; one focus ring; no nested buttons.
- [ ] All strings pass through `t()` (see `docs/voice.md`).
- [ ] Reduced motion and print were checked for the changed screen.
