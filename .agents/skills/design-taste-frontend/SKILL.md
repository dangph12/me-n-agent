---
name: design-taste-frontend
description: >-
  Design and build distinctive, high-craft web dashboards, workspaces, queues, and operational UI
  using Taste Skill 2.6 principles adapted for this project's Mantine v9 + CSS Modules stack.
  Use when designing layouts, building new screens/components, structuring ticket & multi-agent
  workflows, data displays, or fixing generic AI-looking UI. Runs alongside `impeccable`
  (which handles review, audit, polish, and hardening).
---

# Design Taste Frontend (Taste Skill 2.6 — Project Edition)

Adapted from `Leonxlnx/taste-skill` (v2.6, MIT License) for **Hệ thống Ticket IT Helpdesk & Đa Agent** (`PRODUCT.md`).

Respect the brief, Vietnamese UI copy, Apple monotone gray flat identity, Mantine v9 + CSS Modules stack, accessibility (WCAG AA >= 4.5:1), and existing behavior. Scope edits tightly. Critique the biggest visual or usability issue first.

## Role Split With `impeccable`

- **Use `design-taste-frontend` (this skill)** when **framing a new screen, deciding layout/hierarchy, designing ticket queues, operational flows, agent panels, data visualizations, or replacing generic AI-slop UI**.
- **Use `impeccable`** when **auditing, reviewing, polishing, hardening edge cases, accessibility checks, or refining an existing screen**.
- Never conflict with `PRODUCT.md` or `frontend/AGENTS.md` — project constraints always win over generic templates.

## Project Stack & Dials (Locked for Internal Helpdesk)

- **Stack:** React 19 + TypeScript + **Mantine v9** + **CSS Modules (`*.module.css`)** + CSS variables in `frontend/src/index.css` + `@tabler/icons-react`.
  - **Do NOT** install Tailwind CSS, Lucide, Framer Motion, or static HTML kit scripts (`system.css`/`system.js`).
  - Use Mantine v9 for interactive primitives (`Modal`, `Drawer`, `Select`, `Dates`, `Dropzone`, `Tiptap`, `Notifications`, `Form`, `Tooltip`) and CSS Modules for bespoke layout, split panes, and flat `1px` surfaces.
- **Visual Constraints:** Apple monotone gray (`appleGray`), flat surfaces with `1px` borders (`var(--border)`), **zero `box-shadow` or colored glow**, semantic green (`--success`) and red (`--destructive`) reserved strictly for status/errors.
- **UI Copy:** 100% natural Vietnamese IT Helpdesk terminology. Never invent fake SLA metrics, ticket counts, or customer claims; label demo/placeholder fixtures clearly if needed.
- **Tuned Dials (Desktop-First Operational Dashboard):**
  - `DESIGN_VARIANCE: 3 / 10` — predictable, fast-scanning operational layouts over editorial asymmetry.
  - `MOTION_INTENSITY: 2 / 10` — immediate, quiet state transitions; instant state swap under `prefers-reduced-motion`.
  - `VISUAL_DENSITY: 7 / 10` — dense enough to scan multiple tickets, SLA timers, and agent states without clutter.

## Step 1: Design Read (Before Writing Code)

State a concise 1–2 line **Design Read** before implementing any new screen or major component:
- **Screen kind & job:** (e.g., `workspace` ticket queue, `operations` SLA/assignment board, `detail` ticket + multi-agent panel, `data-picture` report).
- **Primary action & focal point:** What the technician must notice in 1 second and what action comes next.

Then read the matching reference guide in `references/`:
- Queues, inboxes, editors, settings, split-pane detail views -> [workspace.md](references/workspace.md)
- Assignment, escalation, status transitions, reconciliation, agent handoffs -> [operations.md](references/operations.md)
- Charts, SLA meters, timelines, trend figures -> [data-picture.md](references/data-picture.md)
- Cards, structured list items -> [cards.md](references/cards.md)
- Button labels, errors, empty states, summaries -> [writing.md](references/writing.md)
- Product-view density, visual craft, and finishing details -> [craft.md](references/craft.md)

## Step 2: Build Discipline (Dashboard & Workspace)

1. **Start inside the task:** Open directly on real work (queue, active ticket, pending agent proposal) — no decorative welcome banners, hero blocks, or vanity KPI card trios.
2. **Pair answers with evidence, edits with effects:**
   - Every agent recommendation shows its evidence/reasoning beside the approve/reject action.
   - Moving, assigning, or resolving a ticket visibly updates affected counters and queue state without hiding the user's context.
3. **One selected state, one focal accent:**
   - In any list or split pane, make the active selection unmistakable (`var(--primary)` / `var(--primary-foreground)`), keep secondary metadata quiet (`var(--muted-foreground)`), and reserve green/red strictly for semantic success/SLA breach/error states.
4. **Row & typography discipline:**
   - Ticket rows `36–48px` (or compact two-line rows when metadata demands it), readable body `13–14px`, functional labels `>= 11px`, tabular numerals (`font-variant-numeric: tabular-nums`) for ticket IDs, timestamps, counts, and SLA countdowns.
5. **Respect real states:**
   - Always design explicit states for: loading (skeleton matching real row geometry), empty queue, filtered-to-zero (with one-click reset), stale/refreshing, and rejected save (preserving user draft, naming the smallest fix).
6. **Interaction integrity:**
   - Keep controls right beside the results they affect.
   - Preserve keyboard navigation, focus return on modal/drawer close, click/key alternatives to drag-and-drop, and prevent duplicate submits.

## Step 3: Anti-Slop Finish Checklist

Before declaring any UI work complete, reject and strip:
- Decorative divider rules, invented logos/marks, meaningless eyebrows, uppercase monospace badges used as decoration, `01 / 02 / 03` numbered cards, identical 3-card KPI rows, colored icon boxes, gradients, or any `box-shadow` / glow.
- Generic button labels ("Xác nhận", "Gửi") when a specific verb + object is clearer ("Giao ticket", "Áp dụng đề xuất agent", "Đóng ticket").
- Unverified numbers, fake SLA percentages, or placeholder success banners before persistence completes.

Verify in a real viewport (desktop primary `1440px` + narrow desktop `1024px`) for both light and dark modes (`:root[data-mantine-color-scheme="dark"]`), test keyboard tabbing and primary actions, and run `pnpm format:check`, `pnpm lint`, and `pnpm build`.
