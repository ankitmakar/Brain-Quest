# BrainQuest Dependencies

Every runtime and build dependency is pinned in `package-lock.json` and vetted against the Zero-Data Contract (§2) and license allow-list (MIT, Apache-2.0, BSD, ISC, OFL).

| Package | Purpose | License | Notes |
| --- | --- | --- | --- |
| `react` / `react-dom` | UI shell rendering with safe text nodes | MIT | Zero telemetry; no HTML string injection |
| `phaser` | 2D WebGL/Canvas arena engine (lazy-loaded on Mission) | MIT | Runs strictly without `eval` or network calls |
| `idb` | Promise wrapper (~1 KB) around IndexedDB `bq-v3` | ISC | Local device storage only |
| `zod` | Runtime schema validation for saves, imports, content, and GameBus | MIT | Untrusted input boundary protection |
| `@fontsource/bricolage-grotesque` | Self-hosted display typography | OFL-1.1 | Bundled locally; zero Google Fonts requests |
| `@fontsource/atkinson-hyperlegible` | Self-hosted accessible body typography | OFL-1.1 | Designed for legibility |
| `@fontsource/jetbrains-mono` | Self-hosted tabular monospace typography | OFL-1.1 | Tabular figures for scores, timers, code |
| `vite` / `@vitejs/plugin-react` | Bundler & code-splitting | MIT | Dev-only |
| `vite-plugin-pwa` | Offline Service Worker precaching & update prompt | MIT | Same-origin caching only |
| `typescript` / `eslint` / `prettier` / `vitest` | Strict static typing, linting (S03 rules), formatting, unit & component tests | MIT / Apache-2.0 | Dev-only |
