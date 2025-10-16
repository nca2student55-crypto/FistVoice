# Repository Guidelines

## Project Structure & Module Organization
- Root app: `App.tsx`, entry `index.tsx`, HTML shell `index.html`.
- Services: `services/handTrackingService.ts` (gesture logic, debouncing).
- Types: `types.ts` (shared TypeScript types).
- Config: `vite.config.ts`, `tsconfig.json`, `.gitignore`, `.env.local` (secrets), `metadata.json` (app permissions).
- Pattern: React components in `.tsx` at root; utilities/services in `services/`; shared types in `types.ts`.

## Build, Test, and Development Commands
- `npm run dev` — Start Vite dev server (default http://localhost:5173).
- `npm run build` — Create production build in `dist/`.
- `npm run preview` — Serve the built app locally.
Notes: External libraries (Tone.js, MediaPipe, Tailwind) load via CDN in `index.html`. Update versions there when upgrading.

## Coding Style & Naming Conventions
- Language: TypeScript + React.
- Indentation: 4 spaces; include semicolons.
- Components: PascalCase (e.g., `App.tsx`, `LoadingSpinner`).
- Modules/utilities: camelCase files (e.g., `services/handTrackingService.ts`).
- Types & enums: PascalCase (e.g., `HandState`).
- Keep imports relative and minimal; avoid adding deps unless necessary.

## Testing Guidelines
- No test framework is configured yet. If adding tests, prefer Vitest + React Testing Library.
- Place tests alongside sources or in `__tests__/`; name `*.test.ts` or `*.test.tsx`.
- Aim to cover gesture classification and state transitions in `GestureStateManager`.
- Example (after setup): `npx vitest run` or `npm test` if a script is added.

## Commit & Pull Request Guidelines
- Commits: imperative, concise subject (<=72 chars), meaningful body when needed.
- Conventional Commits encouraged: `feat:`, `fix:`, `refactor:`, `chore:`.
- PRs: clear description, linked issues, short test plan (steps/results), and UI screenshots if visuals change.
- Keep diffs focused; avoid unrelated formatting churn.

## Security & Configuration Tips
- Secrets: use `.env.local` (e.g., `GEMINI_API_KEY`); never commit secrets. `.gitignore` already excludes `*.local`.
- Browser permissions: camera and microphone required (see `metadata.json`).
- If changing CDN libraries or versions, update import map and script tags in `index.html`.

## Agent-Specific Notes
- Follow file placement patterns above; prefer `services/` for new logic and `types.ts` for shared types.
- Preserve existing style; small, targeted patches are preferred. Update this guide when structure changes.

