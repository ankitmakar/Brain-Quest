# BrainQuest — The Knowledge Adventure (v3.2.0)

A fully offline, zero-data, animated educational action-RPG across **9 subject Kingdoms**, **4 difficulty stages** (`Easy`, `Hard`, `Hell`, `Nightmare`), and **3,600 levels**, built with TypeScript (strict), React, Phaser 3, Vite, IndexedDB (`bq-v3`), Web Workers, and an offline Service Worker (PWA).

## Zero-Data Privacy Promise
- Zero accounts, zero analytics, zero cookies, zero external font/CDN requests.
- All progress, adaptive mastery, spaced revision, and Exam Simulation history stay locally in IndexedDB on the player's device, with `.bqsave` export/import and full erase in Settings.

## Running Locally

```bash
npm ci --ignore-scripts
npm run dev
```

## Question Banks
- `content/BrainQuest_Question_Bank_v1.json`: the 144-question starter bank (4 per stage per Kingdom).
- `content/BrainQuest_Question_Bank_Expansion_1.json`: 54 extra verified questions (6 per Kingdom across all stages), same schema.
- `content/BrainQuest_Question_Bank_Expansion_2.json`: 54 more verified questions (6 per Kingdom, weighted toward Hell and Nightmare), same schema.
- `content/BrainQuest_Question_Bank_Expansion_3.json`: 54 more verified questions (6 per Kingdom: 1 Easy, 2 Hard, 2 Hell, 1 Nightmare), same schema.

## Verification & Content Pipeline

```bash
npm run typecheck
npm run lint
npm test
npm run content:validate
npm run content:fuzz
npm run build
npm run security:scan-origins
npm run preview
```

## Deploying to Vercel

Security headers and cache rules are pre-configured in `vercel.json` (and `public/_headers` for other static hosts):

```bash
vercel login
vercel --prod
```

## Documentation
- [Security Architecture](docs/SECURITY.md)
- [Dependencies & Licenses](docs/DEPENDENCIES.md)
