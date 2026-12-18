---
version: 1
slug: "apps-web-src-components-shell-tsx"
primary_target: "apps/web/src/components/shell.tsx"
related_targets: ["apps/web/src/pages"]
---

## Scope

The whole authenticated app shell of apps/web and every page inside it, plus login and the public form page. Visitor mode: Operate (login and public form lean Read/Operate).

Audience and job: ministry coordinators building schedules, taking attendance, running raffles and fundraising, on desktop at the office and on phone at church, equally.

Constraints: user pinned the layout language (reference 1: flight-booking dashboard) and the palette (reference 2: "Retiro dos Coroinhas" poster). After the first pass the user said it was "muito vermelhado" and chose an ivory rail; burgundy is now an accent, not a field. Parish name and logo come from Configurações, never hard-coded. Light and dark themes both ship. The user asked for a São Tarcísio companion in detailed pixel art (their own reference images: 32-bit style, dark outlines, soft shading, chibi) that sits in a corner, reacts to actions, can be dragged, and can be hidden.

## Direction contract

THESIS: A parish working tool that feels like the ministry's own printed material, not a generic SaaS. Refuses the grey admin template with one blue accent: ivory paper everywhere, wine ink, antique gold for the one action that matters, burgundy only where something is chosen.

OWN-WORLD: Ivory rail (#fffaf2, deeper #f7eddc for the identity block) floating on a warm parchment ground (#f3eadc), group labels in antique gold, active item in burgundy text; content on large ivory-white cards with 24px radius; every control is a pill (inputs filled with tinted ivory, no hard borders); antique gold is the call to action with deep-wine text; deep-wine ink. Type: Cinzel inscriptional capitals for page titles only, Source Sans 3 for all UI; small uppercase tracked labels on buttons and table heads. Dark theme: wine-black ground, dark wine rail (#1f1216), gold actions, cream ink. São Tarcísio companion: a 54 × 90 pixel-art sprite sheet (idle, blink, wave, happy, worried) drawn at 1.5 CSS px per art pixel on desktop and 1 on phone, image-rendering pixelated, kept out of the rail on desktop.

STORY: The coordinator sees the parish identity first, finds every module in the rail, and works in one clear card at a time; the primary action on each screen is the single gold pill.

FIRST VIEWPORT: Desktop: rail at left (parish logo in a gold ring, parish name, ministry line; grouped nav; signed-in person at the bottom with account menu). Content: slim top bar with the search pill and theme switch, then page title in Cinzel with the gold primary action at right, then cards. Phone: top bar with menu, parish mark, search and avatar; rail becomes a drawer.

FORM: Pinned by the user (references 1 and 2), not rolled; position 1 of 1. seed: none (unavailable) — concept-seed not run because the direction is user-pinned. Signature move: the active nav item is a pill that cuts through the ivory rail and merges into the content ground, with inverted rounded corners above and below it.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Parish logo file: uploaded by the administrator after deploy.
- São Tarcísio art: generated (provenance in apps/web/src/components/tarcisio/tarcisio-sprites.provenance.json); the user may still want a hand-drawn version.
