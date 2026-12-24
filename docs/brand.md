# Memento brand

Memento is a quiet, local archive: a warm room, paper and brass, no cloud.
The brand exists to promise calm and ownership, not productivity.

## Name and voice

- Product name: **Memento**. Always capitalised that way.
- Canonical tagline: **Your little universe**. It is used in the page title,
  PWA manifest and og:title.
- Descriptive variants are allowed where they explain the product: *a cozy
  little home for everything you love* (meta description), *a quiet home for
  your things* (About), *PERSONAL ARCHIVE* / *ЛИЧНЫЙ АРХИВ* (sidebar).
- Do not invent new names or translations of the product name. Interface voice
  and glossary are in `docs/voice.md`.

## Mark

One mark: the angular **M** drawn in `public/icon.svg`. The favicon in
`index.html`, the maskable/192/512 PNG icons and the in-app `BrandMark`
component all use the same path. The lucide `Aperture` glyph is no longer a
brand mark; decorative icons are always `aria-hidden`.

| Asset | Source | Size |
| --- | --- | --- |
| Favicon | data URI in `index.html` | inline SVG |
| `public/icon.svg` | canonical SVG | 64×64 viewBox |
| `public/icons/icon-192.png` | export of the SVG | 192×192 |
| `public/icons/icon-512.png` | export of the SVG | 512×512 |
| `public/icons/icon-maskable-512.png` | export with safe zone | 512×512 |
| `public/icons/apple-touch-icon.png` | export | 180×180 |

## Palette

| Role | Hex | Meaning |
| --- | --- | --- |
| Walnut | `#513a2a` | Room/sidebar, brand square |
| Parchment | `#f1e7d9` | Main wall, PWA background and theme colour |
| Cream | `#e2c393` | Brand monogram |
| Ink | `#3c2f24` | Text |
| Brass | `#a87a43` | Accents and focus |

Dark mode keeps the same roles: walnut becomes `#1b1510`, cream text
`#f1e5cf`, brass lightens to `#c9a365`. See `docs/design-system.md` for the
full semantic token table. `index.html` paints the saved theme before first
paint and keeps `#theme-color-active` in sync with the toggle.

## Audience fit

The intended visitor collects books, films, games and music privately and
wants a gentle place to browse them. That promise is kept by: low-saturation
warm colours, serif headings, generous spacing on the home page, local-first
copy, and short concrete UI text. Dense Settings/Room panels are acceptable
only because they are opt-in tools; keep functional type at 10px or larger and
avoid adding further uppercase captions to the home page.

## Review checklist

- [ ] Name, tagline and mark match this page and the manifest.
- [ ] New icons come from `lucide-react` and use the semantic icon map.
- [ ] Remote imagery has a local fallback (`src/lib/coverFallback.ts`).
- [ ] No new remote asset is required for first paint or offline use.
