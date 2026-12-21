# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Coordination team of a parish altar-server ministry (pastoral de coroinhas): administrators, coordinators and secretaries. They register altar servers, build the liturgical schedule for each Mass, take attendance, run raffles and fundraising, plan meetings and publish sign-up forms. They use the system on a computer at the parish office (building schedules, reports, finances) and on a phone at church (attendance during or right after Mass, quick lookups) in roughly equal measure.

Secondary audience: parents and altar servers who only open public forms (`/f/:slug`) from a shared link, usually on a phone.

## Product Purpose

One place for the ministry's routine: who serves, at which celebration, in which liturgical role, who showed up, and how the ministry's money comes in. Success is a coordinator closing a month of schedules, attendance and finances without spreadsheets or paper.

## Positioning

Built around the real liturgical routine of one parish: the eight altar-server roles per celebration, attendance tied to the published schedule, raffles sold in blocks and mini-blocks exactly as the ministry's spreadsheet did, and fundraising with unique participants.

## Operating Context

- Schedules are drafted, published, printed (`/imprimir/escalas/:id`) and exported as PDF and CSV.
- Attendance is taken per celebration and per meeting, often on a phone inside the church.
- A monthly attendance report runs automatically.
- Public forms are filled by families from links shared in messaging groups.
- The ministry talks to families in WhatsApp groups. A published schedule and the day's birthdays can be sent to one chosen group, by a person or (birthdays only) automatically at a set time.
- Every date carries its liturgical colour, because servers prepare vestments and altar cloths by it.

## Capabilities and Constraints

- Modules: overview dashboard, coroinhas (with archive and history), escalas, presença, agenda and meetings, formulários (with public answer page), rifas, arrecadações, relatórios, usuários and permissões, configurações and audit log.
- Schedules: weekly Masses can be created in bulk, and empty roles can be suggested by balance (who served least, then who did that role least). Suggestions are never published on their own.
- WhatsApp sending depends on an Evolution API configured on the server; without it the interface offers copy and "open in WhatsApp" instead.
- The liturgical calendar is computed (Brazil); saints' memorials and parish-specific feasts may call for another colour, and the interface says so.
- Roles: Administrador (everything), Coordenador, Secretário; permissions are enforced by the API and the interface only shows allowed actions.
- Stack: React 19, Vite, Tailwind CSS v4, shadcn/ui-style components, Lucide icons, Recharts, Sonner. Light and dark themes are both kept.
- Interface language: Brazilian Portuguese.

## Brand Commitments

- The parish name (`Setting.parishName`) and the parish logo are configured by the administrator inside the system (Configurações) and appear in the app's identity areas. No parish name or logo is hard-coded.
- Product name in generic contexts: "Coroinhas".

## Evidence on Hand

- Real data lives in the production database; the interface must never ship invented people, numbers or testimonials.
- No parish logo file exists in the repository yet; the administrator uploads it.

## Product Principles

1. The liturgical routine comes first: schedules and attendance must be fast on a phone at church.
2. Show only what the person's role allows; never tease locked actions.
3. Money is shown exactly and traceably.
4. Printing and exports are first-class outputs, not afterthoughts.

## Accessibility & Inclusion

Volunteers of many ages use it, including older coordinators: readable sizes, clear contrast in both themes, large touch targets on phone.
