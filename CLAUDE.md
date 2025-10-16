# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Real-time Autotune with Hand Tracking - A web application that uses MediaPipe hand tracking to control a real-time autotune effect on microphone input. Making a fist activates the effect; opening your hand deactivates it.

## Development Commands

- `npm install` — Install dependencies
- `npm run dev` — Start Vite dev server (runs on http://localhost:3000, not default 5173)
- `npm run build` — Create production build in `dist/`
- `npm run preview` — Serve the built app locally

## Architecture & Key Patterns

### CDN-Based Dependencies
External libraries (Tone.js, MediaPipe, Tailwind CSS) load via CDN in `index.html`:
- Tone.js v14.7.77 for audio processing
- MediaPipe Hands v0.4 for gesture recognition
- MediaPipe drawing_utils v0.3 for visualization
- Tailwind CSS for styling
- React 19.2.0+ via import map from aistudiocdn.com

When upgrading library versions, update the CDN script tags in `index.html`.

### Application Flow
1. **Initialization** (`App.tsx:startSession`):
   - Tone.js audio context starts with low latency settings
   - Audio chain: `UserMedia → PitchShift → AutoFilter → Reverb → Destination`
   - MediaPipe Hands initializes with model complexity 0 for performance
   - Webcam stream requested (640×480, echo cancellation enabled)

2. **Animation Loop** (`App.tsx:animate`):
   - requestAnimationFrame drives MediaPipe hand detection
   - Results flow to `onResults` callback
   - Canvas cleared and redrawn each frame with landmarks/connections

3. **Gesture Recognition** (`services/handTrackingService.ts`):
   - `getHandState()` classifies hand as FIST/OPEN/PARTIAL/UNKNOWN based on finger curl detection
   - `GestureStateManager` debounces state changes using a 5-frame buffer
   - State changes trigger audio effect wet/dry transitions (0.2s ramp)

### State Management Pattern
Uses React refs for persistent objects across renders:
- `handsRef` — MediaPipe Hands instance
- `audioFxRef` — Audio effect chain (mic, pitchShift, autoFilter, reverb)
- `gestureStateManagerRef` — Debouncing manager instance
- `animationFrameIdRef` — RAF loop ID for cleanup

TypeScript types are declared globally for CDN libraries (`declare const Tone`, etc.) since they're not npm packages.

### File Organization
- **Root components**: `App.tsx` (main app), `index.tsx` (entry), `index.html` (shell)
- **Services**: `services/handTrackingService.ts` (gesture logic, debouncing)
- **Types**: `types.ts` (HandState, Landmark interfaces)
- **Config**: `vite.config.ts`, `tsconfig.json`, `metadata.json`

## Environment Variables

Set `GEMINI_API_KEY` in `.env.local` (referenced by `vite.config.ts` but not currently used in app logic). Never commit `.env.local` — it's gitignored.

## Code Style

- **Language**: TypeScript + React
- **Indentation**: 4 spaces, semicolons required
- **Naming**:
  - Components: PascalCase (e.g., `LoadingSpinner`, `StatusIndicator`)
  - Files: Match component name for `.tsx`, camelCase for services (e.g., `handTrackingService.ts`)
  - Types/enums: PascalCase (e.g., `HandState`)
- **Imports**: Relative paths, minimal dependencies

## Browser Permissions

Requires camera and microphone access (specified in `metadata.json`). User is prompted on first session start.

## Notes for AI Agents

- **Adding new gesture logic**: Modify `getHandState()` or add new detection functions in `services/handTrackingService.ts`
- **Changing audio effects**: Edit the Tone.js chain setup in `App.tsx:startSession` (lines 120-131)
- **Adjusting debouncing**: Modify `GestureStateManager` constructor parameter or update logic in `services/handTrackingService.ts:48-95`
- **TypeScript globals**: Add new CDN library types via `declare const` at the top of `App.tsx`
- Prefer small, targeted changes; this is a single-page app with tight coupling between gesture and audio systems
