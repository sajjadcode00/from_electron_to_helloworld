# Project Engineering Rules — «از الکترون تا Hello World»

This repository hosts a 100% client-side static Progressive Web App built for the **IEEE Student Branch (`@IEEE_ASMU`)** and the **Electrical Engineering & Computer Engineering Student Associations of Azarbaijan Shahid Madani University**.

All contributors and coding agents **MUST** follow these non-negotiable rules:

## 1. 100% Client-Side Static Architecture
- Zero backend, zero database, zero external API calls, and zero telemetry/analytics SDKs.
- Zero runtime CDN dependencies (no Google Fonts `<link>`, no external script/CSS/icon CDNs). Local fonts (e.g., `vazirmatn`) and static assets MUST be bundled by Vite for offline/PWA readiness.

## 2. Deterministic Simulation Engine (`src/engine/`)
- All electrical, transistor, logic-gate, combinational/sequential, CPU, and assembly simulation math lives **exclusively** inside `src/engine/`.
- `src/engine/` modules MUST have **zero** React, DOM (`window`, `document`), or `localStorage` imports.
- Every simulation module in `src/engine/` MUST have corresponding deterministic unit tests in `src/__tests__/` executed via `npm test` (`vitest run`).
- React UI components only render derived state and dispatch deterministic actions.

## 3. Bidi / RTL Hygiene
- Root document is Persian RTL (`<html lang="fa" dir="rtl">`).
- Persian prose, titles, hints, and instructions use `dir="rtl"`.
- Binary/hexadecimal numbers (`0b1010`, `0xFF`), truth-table values, mathematical/electrical formulas, units (`5 V`, `220 Ω`, `10 mA`), opcodes, assembly code, register names, and circuit node labels MUST be wrapped in `dir="ltr"` (with monospace styling where appropriate) so bidirectional text never scrambles.

## 4. Content–Logic Separation (`src/content/stages/`)
- All Persian curriculum stories, conceptual explanations, hints, and behavioral-model notes live in static JSON files under `src/content/stages/*.json` and MUST pass `validateStageDefinition` in `src/content/schema.ts`.
- Keep the tone engaging, intuitive, and non-textbook, making it easy for EE/CE student reviewers to edit JSON independently of TypeScript code.
- Clearly flag simplified behavioral models whenever real-world analog physics (e.g., thermal drift, parasitic capacitance, non-ideal MOSFET subthreshold effects) differs from the interactive abstraction.

## 5. UI Implementation Skills Rule
- Before building UI components or visual workbenches (Step 5+), explicitly read and apply the project-local skills installed in `.agents/skills/`:
  - `frontend-design`
  - `vercel-react-best-practices`
  - `web-design-guidelines`

## 6. Branding Footer Slot
- Keep the subtle, non-intrusive branding footer displaying the IEEE logo (`<BrandLogos variant="footer" compact />`) alongside both exact Persian attribution lines:
  - `انجمن علمی IEEE`
  - `معاونت فرهنگی و اجتماعی دانشگاه شهید مدنی آذربایجان`
- Keep `<BrandLogos variant="header" />` displaying both header logos (`ieee-asmu.jpg` and `asmu-cultural.jpg`).

## 7. Theme & Design Tokens (`IEEE Minimal Precision`)
- Preserve the IEEE Minimal Precision visual tokens defined in `src/index.css`:
  - Light canvas & surfaces: `#F8FAFC` (`--bg-canvas`), `#FFFFFF` (`--bg-surface`), `1px` hairlines `#E2E8F0` / `#CBD5E1`, inks `#0B1220` / `#475569` / `#64748B`.
  - Brand accent: IEEE Blue `#00629B` (hover `#004E7C`, soft `#EEF6FB`).
  - Dark technical workbenches (interactive labs only): `#0B1220` / `#0F172A` with subtle measurement grid (`.bench-grid`) and `1px` `#1E293B` hairlines.
  - Functional signal semantics: Logic `1` / Verified `#10B981`, Data / Clock `#0284C7` / `#38BDF8`, Power / Carry / Warning `#D97706` / `#F59E0B`, Inactive `#475569`, Fault / Burned / Cycle `#DC2626` / `#EF4444`.
- Keep navigation placement intact: `نقشهٔ مسیر` at the top of `<StageLayout />`, `→ مرحلهٔ قبل` and `مرحلهٔ بعد ←` strictly at the bottom, and zero redundant completion status banner text on the roadmap.

## 8. Static Hosting & Easy Handoff
- Keep `vite.config.ts` configured with `base: './'` and use relative paths for assets so the built `dist/` bundle deploys cleanly to GitHub Pages subpaths or any static host.
- Keep `npm run typecheck`, `npm test`, and `npm run build` green on every change.
