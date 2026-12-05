# BrainQuest Security Architecture & Honest Limits

## Zero-Data Contract
BrainQuest collects **zero personal data**. There are no user accounts, no servers, no analytics, no cookies, and no outbound network requests after static assets and content bundles are cached.

## Controls Implemented (PRD §13.3)
- **Strict CSP & Security Headers (`vercel.json` & `public/_headers`)**: `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `require-trusted-types-for 'script'; trusted-types bq-policy`, HSTS preload, COOP/COEP/CORP, Referrer-Policy `no-referrer`, and Permissions-Policy denying all sensors.
- **Trusted Types (`src/security/trustedTypes.ts`)**: `bq-policy` only permits same-origin script URLs (e.g., Service Worker / Worker URLs) and blocks `createHTML` and `createScript`.
- **No HTML Injection (`S03`)**: ESLint strictly bans `eval`, `Function`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, and string `setTimeout`. Question formatting uses a custom token-to-React/MathML parser (`src/ui/primitives/SafeRichText.tsx`).
- **Worker Isolation (`S09`, `S10`)**: Answer keys remain inside `src/engine/` (Web Worker). UI and Phaser receive `ChallengeView` objects with answers stripped.
- **Safe Import & Storage (`S06`, `S07`, `S08`)**: `.bqsave` imports enforce a 2 MB limit, depth limit (12), string length limit (200), prototype-pollution reviver blocking `__proto__`/`constructor`/`prototype`, Zod schema validation, range checks, and logical progression checks. Save integrity uses SHA-256 via Web Crypto with rolling shadow backups.
- **Hosting Access Logs**: Static hosting (Vercel) should have analytics disabled and log retention set to the minimum supported tier.

## Honest Security Statement
No software is impossible to hack. BrainQuest makes attacks extremely hard and nearly pointless: there is no server, no database, no accounts and no personal data to steal. The realistic risks are supply-chain attacks on the code and malicious files a player imports, and those are exactly what controls S01–S20 target.

Client-side games cannot fully prevent a player from cheating on their own device (for example by using developer tools). Because BrainQuest is offline and single-player with no leaderboards, this only affects that player and is accepted by design.
