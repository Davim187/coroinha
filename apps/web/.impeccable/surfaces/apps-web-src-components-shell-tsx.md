---
version: 1
slug: "apps-web-src-components-shell-tsx"
primary_target: "apps/web/src/components/shell.tsx"
related_targets: ["apps/web/src/pages"]
---

## Scope

The whole authenticated app shell of apps/web and every page inside it, plus login, the public form page and the printed schedule. Visitor mode: Operate (login and public form lean Read/Operate).

Audience and job: ministry coordinators building schedules, taking attendance, running raffles and fundraising, on desktop at the office and on phone at church, equally.

Constraints: the user rejected the previous wine and ivory world and asked for a more beautiful one, above all in colour. They pinned the direction in their own words: "Formato do azulejo, só que no lugar das imagens dos azulejos, ser ícones de objetos litúrgicos". Navigation and page flows stay as they were. Parish name and logo come from Configurações, never hard-coded. Light and dark themes both ship. São Tarcísio, the pixel-art companion the user asked for earlier, stays.

## Direction contract

THESIS: The ministry's tool looks like the tiled wall of a Brazilian church. Cobalt and white carry the brand; the pattern is drawn from the objects altar servers actually hold, so decoration doubles as vocabulary. Refuses the grey admin template and the ivory-and-serif parish cliché.

OWN-WORLD: Cobalt fields (#1f479f, deep #132a66) covered by a 4 × 3 repeat of twelve tiles: chalice, missal, thurible, processional cross, candlestick, monstrance, cruets, stole, incense boat, ciborium, bell, holy-water bucket. White grout, a ring at each crossing, an ochre dot in the middle. Working area is pale blue (#f2f6fc) with white panels and one hairline. Ochre (#f6b92f) is spent only on what waits for the person. Liturgical colours (green, purple, white with a gold trim, red, rose) mark dates and nothing else. Type: Young Serif for titles, Atkinson Hyperlegible Next for the rest, with plain-zero numerals.

STORY: The coordinator meets the wall of tiles, learns which season the Church is in, sees the next Mass and what is missing, and acts. The same icon marks a role in the pattern, in the builder, in the suggestion dialog and on the printed page.

FIRST VIEWPORT: Desktop: cobalt rail with a tile band, parish mark overlapping it, grouped navigation, companion standing on the rail footer. Content: search, greeting with date, the liturgical year as a ruler with today marked, then one cobalt panel for the next celebration with its tile wall and a single ochre action. Phone: cobalt top bar, the same ruler, and the tile band on top of the next-celebration panel.

FORM: User-chosen direction, position 1 of 1. seed: none (unavailable). Signature moves: the liturgical-object tile wall, and the year ruler from Advent to Christ the King.

FINISH: Reviewed in-thread at 1440 px and 390 px in both themes; text contrast measured on 14 routes per theme. DESIGN.md records the shipped system.

## Unresolved

- Parish logo file: uploaded by the administrator after deploy.
- São Tarcísio art: generated (provenance in apps/web/src/components/tarcisio/tarcisio-sprites.provenance.json); the user may still want a hand-drawn version.
