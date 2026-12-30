# Architecture Overview

«از الکترون تا Hello World» is structured in strict layers so EE/CE students can review curriculum text, simulation math, and UI independently:

```text
src/
├── engine/          # Pure TypeScript deterministic physics/logic/CPU math (no React/DOM)
├── content/
│   ├── schema.ts    # TypeScript types + runtime validator for curriculum JSON
│   └── stages/      # Static Persian JSON stage definitions (*.json)
├── state/           # localStorage progress persistence & React simulation hooks
├── components/      # Reusable RTL UI + interactive SVG/Canvas workbench components
├── __tests__/       # Vitest unit tests for src/engine/* and src/content/schema.ts
├── App.tsx          # Top-level shell & reserved @IEEE_ASMU / EE+CE footer slot
├── index.css        # Self-hosted Vazirmatn + Tailwind CSS v4 entry
└── main.tsx         # React root mount
```

## Build & Verification Commands
- `npm run dev` — Local Vite dev server
- `npm run typecheck` — Strict TypeScript check (`strict: true`, `noImplicitAny: true`)
- `npm test` — Deterministic Vitest suite (`vitest run`)
- `npm run build` — Production static bundle (`dist/`) with relative `./` base path
