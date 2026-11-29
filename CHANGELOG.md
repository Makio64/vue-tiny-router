# Changelog

All notable changes to `vue-tiny-router` are documented here. Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [semver](https://semver.org/).

## [1.10.0] — 2026-11-29

Fix release: the router stops taking over navigations that belong to the browser. Library ships at **2.15 kB brotli** (from 2.20 kB).

### Fixed
- **`location.reload()` reloads again.** The Navigation API listener cancelled every navigation that matched a route, reloads included.
- **Back/forward.** `history.back()` and `$router.back()` after a link click pushed a new entry instead of going back, so repeated backs bounced between two pages; the browser back button left stray forward entries. Traversals are now left to `popstate`.
- **An app's own `history.pushState()` / `replaceState()`** were cancelled and replayed as router pushes (a new history entry and a remounted page). They now only change the URL.
- **`location.replace()`** replaces the current entry instead of pushing one.
- **Downloads and form posts** are left to the browser, even when a catch-all route matches, and so is a navigation that another `navigate` listener already cancelled.
- **Mixed params and catch-alls** such as `/files/:id/:rest(.*)*` returned their params under swapped names.
- **Unmounted routers** kept answering `popstate` / `hashchange` and kept writing `routeState`. They now remove their listeners, and `$router` falls back to the previous router.
- **Async `beforeEach`**: an older navigation could finish after a newer one and win. The latest navigation wins.
- **Routes kept in `data()`** caused Vue's "received a Component that was made a reactive object" warning, and `$router.component` returned a proxy.
- **Nested layouts** stay mounted while their child routes change; they remounted on every navigation.
- **A fragment-only navigation** (`#team`) scrolls without re-creating the page or asking its `beforeRouteLeave`.

### Changed
- Back/forward no longer jump to the top of the page: the browser restores the scroll position.
- The README showed `beforeRouteLeave(next, to)`; the guard has only ever received `next`.
- Internals: a `routers` stack replaces the single `TinyRouterInstance`. It is filled in `beforeMount`, so server rendering keeps no reference to its routers. `apply()` is folded into `proceed()`, route records carry their compiled matcher, and route records stay off Vue's reactivity.

### Types
- `$router` is declared on `'vue'`, as Vue's docs recommend, instead of `'@vue/runtime-core'`. With pnpm's strict layout `@vue/runtime-core` does not resolve from the app, so `this.$router` was untyped (TS2339).
- `exports` lists `types` before `import`.

## [1.9.0] — 2026-04-26

Feature release for common SPA routing use cases. Library ships at **~2.2 kB brotli** under the 2.2 kB budget.

### Added
- **Route location objects** — `push()` and `replace()` now accept strings or objects like `{ path, query, hash }` and `{ name, params, query }`.
- **Query state** — parsed `query` is exposed through `useRoute()`, `useRouter()`, `$router`, and `routeState`.
- **Named routes** — route records can define `name` and navigate by params.
- **Hash mode** — `mode="hash"` reads and writes hash URLs while reusing the existing matcher.
- **Global guards** — `beforeEach(fn)` and `afterEach(fn)` are available from `useRouter()` and `$router`.
- **Nested layout routes** — route records can define `children`; parent components render child routes through their default slot.
- **Explicit catch-all support** — `path: '*'`, `path: '/*'`, and `path: '/:pathMatch(.*)*'` can be used for not-found routes.
- **SSR-safe imports** — browser globals are read through `globalThis` guards.

### Changed
- `TinyRouter` now accepts `mode: 'history' | 'hash' | 'memory'`; `memoryMode` remains as a backward-compatible shortcut.
- `routeState` now includes `path`, `query`, `hash`, `name`, and `matched`.
- Documentation and assistant guidance now describe the expanded release API and 2.2 kB size budget.

### Types
- [index.d.ts](index.d.ts): added `RouteLocationRaw`, `RouterMode`, global guard types, `name`, `children`, `query`, `hash`, and `matched`.

### Migration
Existing string navigation and `memoryMode` usage continue to work. Apps can opt into object navigation, route names, hash mode, and nested layouts incrementally.

## [1.8.1] — 2026-04-23

Hotfix for subpath deployments (apps served from e.g. `example.com/jsmap/`). Library remains at **1.47 kB brotli** (under the 1.5 kB budget).

### Fixed
- The Navigation API listener added in 1.8.0 caused full page reloads on every internal link when the app was served from a subpath. `findMatch` compared the raw pathname (`/jsmap/about`) against app-relative route paths (`/about`) and never matched, so the listener bailed and the browser handled the click. `popstate` and `initialRoute` had the same issue.

### Added
- **Base path support via auto-detection** — the router now reads Vite's `import.meta.env.BASE_URL` at build time, so Vite apps with `base: '/jsmap/'` in `vite.config.js` work with zero config. Routes stay app-relative; the router strips the base prefix on match and re-adds it on history writes.
- **`basePath` ref export** — for non-Vite bundlers. Set `basePath.value = '/jsmap/'` before mount.

### Types
- [index.d.ts](index.d.ts): added `basePath` export.

### Migration
None required — if you already use Vite with a `base` config, this just works. If you're not using Vite and deploy to a subpath, set `basePath.value` before mount.

## [1.8.0] — 2026-04-15

Fully backward-compatible with 1.7.x. Adds navigation helpers, route `meta`, and a match-regex cache.

### Added
- **`replace(path)`** on `$router` and `useRouter()` — navigates via `history.replaceState` (no new history entry).
- **`back()`, `forward()`, `go(n)`** on `$router` and `useRouter()` — thin wrappers over the `history` API (no-op in `memoryMode`).
- **Route `meta`** — routes now accept an optional `meta: Record<string, any>`. Exposed via `useRoute().meta`, `useRouter().meta`, `$router.meta`, and `routeState.meta`.
- **`AGENTS.md`** — guide for AI coding assistants working in the repo.

### Changed
- Match-regex cache keyed by `route.path` — route patterns are compiled once instead of on every render.
- `useRouter()` now exposes the same surface as `$router` (navigation actions + getters).
- Dev dependencies bumped: ESLint 10, Vite 8, Vitest 4.1, size-limit 12, jsdom 29, pnpm 10.33.

### Fixed
- Size budget still honored — library ships at **1.45 kB brotli** (limit: 1.5 kB) despite the added surface.

### Types
- [index.d.ts](index.d.ts): added `replace`, `back`, `forward`, `go`, and `meta` to `RouterAPI`; added `meta?` to `Route`; added `meta` to `RouteState`.

### Migration
None required. Existing 1.7.x code runs unchanged. Optional upgrades:
- Replace `history.replaceState(...)` + manual route sync with `$router.replace('/path')`.
- Attach auth flags / titles via `{ path, component, meta: { requiresAuth: true } }` and read them in guards via `useRoute().meta`.

---

## [1.7.1] — prior

Baseline before this release. See git history for earlier changes.
