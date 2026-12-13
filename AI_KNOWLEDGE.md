# Attendant Scheduler - AI Context & Knowledge Base

This document contains key information about the *Attendant Scheduler* project, its architecture, and development commands to assist future sessions in understanding the codebase immediately.

## Project Overview
- **Name:** Attendant Scheduler (version sourced from `package.json` via `__APP_VERSION__`)
- **Purpose:** A purely client-side React PWA and Electron desktop tool designed for scheduling attendant volunteers for Jehovah's Witnesses Circuit Assemblies and Regional Conventions.
- **Stack:** React 18 + TypeScript + Vite (`vite-plugin-singlefile`) + Tailwind CSS + Zustand (`src/store/useAppStore.ts`) + Electron.
- **Data Persistence:** IndexedDB via `localforage` (browser), Electron native encrypted storage (`safeStorage` with PBKDF2-AES-256-GCM fallback and legacy read compatibility), encrypted JSON backups, `.assemblyhall` blueprints, CSV imports, and Excel (`.xlsx`) / PNG report generation.

## Key Technical Decisions
1. **No Backend:** The application is entirely client-side. Global application state lives in the Zustand store at `src/store/useAppStore.ts` (with undo/redo history and persistence via `src/utils/persistence.ts`).
2. **Alerts & Modals:** Native OS blocking dialogs (`window.alert`, `window.confirm`, `window.prompt`) are strictly prohibited in UI flows (including Electron where `window.prompt` is unsupported).
   - Use `toast` from `react-hot-toast` for success/error/info notifications (single `<Toaster />` mounted in `src/main.tsx`).
   - Use `useConfirm()` (provided by `ConfirmProvider` in `src/main.tsx`) for async confirmations, and in-app Tailwind modals for text input (e.g. Blueprint naming in `ConfigView.tsx`).
3. **Styling:** Tailwind CSS with explicit Dark Mode support (`dark:bg-slate-800`, `dark:text-white`).
4. **Single-Source Versioning:** `package.json` is the single source of truth for the app version, injected into the app as `__APP_VERSION__` and into `index.html` `<title>` by `vite.config.ts`.

## Core Components
- **`src/main.tsx`**: Mounts `ConfirmProvider`, `App`, and the single `Toaster`, with safe DOM fatal-error rendering.
- **`src/App.tsx`**: Root shell, navigation, encrypted backup/restore, Electron native load hook, and view switcher.
- **`src/store/useAppStore.ts`**: Zustand state store managing personnel, areas, shifts, positions, assignments, tags, rules, blueprints, and logs.
- **`src/components/ConfigView.tsx`**: Manages Areas, Shifts, Positions, Rules, and reusable Blueprints.
- **`src/components/RosterView.tsx`**: (Modularized under `src/components/roster/`) Manages the volunteer list, CSV imports (`CSVMapperModal.tsx`), capabilities, tags, and unavailabilities.
- **`src/components/ScheduleView.tsx`**: Core scheduling matrix, drag-and-drop, conflict detection, weighted Auto-Fill (`src/utils/schedulerEngine.ts`), and replacement/domino-swap workflows (`FindReplacementModal.tsx`).
- **`src/components/DepartmentView.tsx` / `PrintView.tsx`**: Print-friendly reports for Key Men and global schedules.

## Development & Verification Commands
- **Typecheck:** `npx tsc --noEmit`
- **Unit Tests:** `npx vitest run`
- **Dev Server:** `npm run dev` (or `npm run electron:dev` for Electron + Vite)
- **Production Build:** `npm run build` (outputs single-file `dist/index.html`; `schedule.html` is a release artifact and not tracked in git)
