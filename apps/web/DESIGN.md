---
name: Coroinhas
description: Azulejo de igreja com objetos litúrgicos, para a rotina de uma pastoral
colors:
  cobalt: "#1f479f"
  cobalt-hover: "#183a86"
  cobalt-deep: "#132a66"
  cobalt-soft: "#e1eafb"
  ground: "#f2f6fc"
  surface: "#ffffff"
  surface-2: "#eaf0fa"
  surface-3: "#dbe5f5"
  ink: "#13214a"
  ink-2: "#33436f"
  muted: "#52628c"
  line: "#d9e3f3"
  line-strong: "#b9c9e4"
  ochre: "#f6b92f"
  ochre-text: "#7d5600"
  success: "#1a7048"
  warning: "#835500"
  danger: "#b4232f"
  liturgical-green: "#1f8a5b"
  liturgical-purple: "#5c2d91"
  liturgical-white-trim: "#dcb23f"
  liturgical-red: "#c8283c"
  liturgical-rose: "#d9749b"
typography:
  display:
    fontFamily: "Young Serif, Georgia, serif"
    fontWeight: 400
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Algarismos, Atkinson Hyperlegible Next Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  title:
    fontSize: "1.0625rem"
    fontWeight: 700
  label:
    fontSize: "0.9375rem"
    fontWeight: 600
rounded:
  mark: "6px"
  field: "9px"
  tile: "10px"
  card: "14px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.surface}"
    rounded: "{rounded.field}"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-hover}"
  button-attention:
    backgroundColor: "{colors.ochre}"
    textColor: "{colors.cobalt-deep}"
    rounded: "{rounded.field}"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  chip-selected:
    backgroundColor: "{colors.cobalt-soft}"
    textColor: "{colors.cobalt}"
    rounded: "{rounded.mark}"
---

# Design System: Coroinhas

Source of truth: `src/index.css`. Dark values live under `.dark` in the same file; this document names the light ones.

## Overview

The interface is a church wall of blue and white tiles where each tile holds an object an altar server handles. The wall appears where the app introduces itself (menu, login, next celebration, public form, printed schedule). Everything else is calm working space: pale blue ground, white panels, dark blue ink.

## Colors

- **Cobalt** is the brand and the primary action. `--field` and `--rail` are the large painted areas; `--brand` is for controls; `--link` is cobalt used as text or icon.
- **Ochre** means "this waits for you". One ochre button per screen at most. As text use `--accent-strong`, never the bright value.
- **Liturgical colours** (`--lit-*`) belong to dates. They never colour a button, a status or a chart. White is drawn as white with a gold trim so it does not vanish on white panels. The colour is always written out too ("Roxo, 4ª semana do Advento").
- **Status** uses success, warning and danger with their `-soft` grounds.
- Text contrast is at least 4.5:1 in both themes.

## Typography

- Young Serif for page, panel-group and dialog titles only (`font-display`). It has one weight; do not fake bold.
- Atkinson Hyperlegible Next for everything else, chosen for older volunteers. Its slashed zero read as "Ø" in times and prices, so digits come from Libre Franklin through a `unicode-range` face named `Algarismos`.
- `tabular` for columns of numbers, `font-figure` for large figures.
- Sentence case everywhere. No all-caps labels and no small label above a title.

## Layout

- Desktop: 248 px sticky rail and content up to 1240 px. Below 1024 px the rail becomes a drawer under a cobalt top bar.
- Forms pair a short explanation on the left with fields on the right; on phones they stack.
- Lists keep the title readable on phones: two lines at most, status below it.
- Unsaved changes use `SaveBar`, fixed at the bottom. Long forms use `FormActions`, sticky at the bottom.

## Elevation & Depth

Flat. Panels have one hairline and no shadow. Shadow means something floats above the page: menus, dialogs, save bars, toasts, the companion's speech bubble.

## Shapes

Tiles are nearly square, so corners are tight: 6 px for marks and chips, 9 px for fields and buttons, 10 px for date tiles, 14 px for panels. Nothing is a pill or a circle, except the small dot in a status badge.

## Components

- `LiturgicalPattern`: the tile wall, a 4 × 3 repeat. `size` is the tile side in px. Decorative, hidden from assistive technology.
- `ObjectIcon`, `RoleIcon`, `ChaliceIcon`: the same line drawings on a 24 px grid. Each of the eight roles keeps one object across the app.
- `CelebrationDate`: date tile in the colour of the day. `DateTile` is the neutral version for meetings and birthdays.
- `LiturgyTag`, `YearRibbon`: the colour in words, and the liturgical year as a ruler.
- `Figures`: a row of numbers inside one panel, instead of a grid of cards.
- `WhatsappText`: preview of a message; sending to a group always shows it first.
- São Tarcísio stands on the rail footer, or in the lower right corner when the window is small, and steps up when a save bar appears.

## Do's and Don'ts

- Do reuse the object that already represents a role. Don't invent a second icon for it.
- Do keep the tile wall for introductions. Don't place it behind text or data.
- Do show what will be sent before sending it to a WhatsApp group.
- Don't use a liturgical colour for anything but the liturgy.
- Don't join facts with middle dots; write them as a phrase with commas.
- Don't put a panel inside a panel.
