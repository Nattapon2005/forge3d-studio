---
name: ui-motion-craft
description: >-
  Craft smooth, tactile UI micro-interactions, spring side-sliding drawers,
  frosted-glass modal/popover entrances, luminous CTA hover shimmers, and
  collision-free floating toolbar choreography for dark Void + Acid Lime +
  Violet glassmorphic interfaces. Use when polishing UI motion, button feel,
  drawer transitions, or floating layout spacing.
---

# UI Motion & Micro-Interaction Craft Skill

## 1. Spring Easing & Timing Curves
- **Drawer / Panel Side-Slide:** `cubic-bezier(0.22, 1, 0.36, 1)` at `300ms–360ms` — fast confident departure with a silky soft settle (never linear, never sluggish).
- **Glass Popover / Modal Entrance:** `cubic-bezier(0.16, 1, 0.3, 1)` at `220ms` scaling `0.95 → 1.0` with `translateY(8px → 0)`.
- **Tactile Button Press:** `active:scale-[0.96]` with `120ms` response so every click feels physical and responsive.

## 2. Non-Destructive Side-Sliding Drawers
- Avoid hard conditional unmounting (`{open && <aside>}`) for primary side drawers when smooth slide-out choreography is desired; instead toggle transform & opacity (`translate-x-0 opacity-100` vs `-translate-x-[112%] opacity-0 pointer-events-none`) so opening and collapsing both animate smoothly.
- Keep floating center docks dynamically inset between active side drawers (`left-[400px]` / `left-[76px]` and `right-[296px]` / `right-3`) with matching spring transition so floating controls **never collide** with side drawers.

## 3. Theme-Matched Micro-Delight (Void + Acid Lime + Violet)
- Apply a subtle diagonal light sheen (`.btn-acid-shimmer`) on hover for primary `#CCFF00` CTA buttons.
- Trigger subtle horizontal slide-fade (`.animate-panel-slide`) when switching tool modes or tabs.
- Always respect `@media (prefers-reduced-motion: reduce)` by disabling keyframe/transform motion for users who prefer reduced motion.
