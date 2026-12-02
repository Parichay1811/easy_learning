# Technology research

Checked on 1 December 2026. Part of the strategy set in this folder: start with
[README.md](README.md). Where each technology is used is in [TODO.md](TODO.md), under
the ids shown in the "Use here" columns.

## How to read this

- Versions, release dates and licences were read from the npm registry, GitHub, Hugging
  Face model cards or the project's own documentation on 1 December 2026.
- The web-search allowance ran out part-way through. Later checks were direct reads of
  known primary pages. Anything that could not be confirmed is marked **(U)** for
  unverified and listed in [section 9](#9-not-verified).
- "Effort" is S (days), M (one to two weeks) or L (several weeks) for this codebase.
- Nothing here is recommended because it is popular. Each row says what it replaces and
  why. [Section 7](#7-do-not-adopt) lists what was looked at and turned down.

## Contents

1. [Findings that change the plan](#1-findings-that-change-the-plan)
2. [Speed and delivery](#2-speed-and-delivery)
3. [Motion, character and sound](#3-motion-character-and-sound)
4. [Camera, speech and learning on the device](#4-camera-speech-and-learning-on-the-device)
5. [Server, data and operations](#5-server-data-and-operations)
6. [Comparison matrix for the main decisions](#6-comparison-matrix-for-the-main-decisions)
7. [Do not adopt](#7-do-not-adopt)
8. [Where the stack is behind](#8-where-the-stack-is-behind)
9. [Not verified](#9-not-verified)
10. [Sources](#10-sources)

---

## 1. Findings that change the plan

1. **Node 20 has reached end of life.** `server/package.json` asks for Node 20.11 or
   later, CI runs 22. Several current libraries need 22 or 24 (`ts-fsrs` 6 and `ltijs`
   need 24). Moving the server to Node 24 is step zero (OPS-005).
2. **Speaking questions use a recogniser that may send audio to a server.** MDN says
   browser speech recognition is server-based by default on some browsers unless
   on-device processing is required. This undercuts the privacy story and is the main
   reason for AIX-003.
3. **Three licences need a note before any sale or investment review** (BIZ-004):
   - GSAP is free but proprietary; the owner can change or end the terms. It is only used
     by the AI Teacher's static page.
   - PM2 is AGPL-3.0. Running it unchanged is fine, but reviewers will ask.
   - Supertonic 3, the production voice, is under OpenRAIL-M, which carries use
     restrictions that should be read.
4. **The companion puppy is pre-made video.** A character that grows, wears unlocked
   items and moves its mouth with the voice cannot be done with video clips. That is the
   case for Rive ([section 3](#3-motion-character-and-sound)).
5. **Google's Gemini developer API cannot be used for anything a child touches.** Its
   terms bar apps "directed towards or likely to be accessed by individuals under the age
   of 18".
6. **EU AI Act dates moved.** The education "high-risk" duties now apply from 2 December
   2027. The ban on inferring emotions in education has applied since 2 February 2025.
   Telling users they are talking to an AI has applied since 2 August 2026.
7. **Several options that are often suggested are closed, archived or stale:** Lemon
   Squeezy (closing 31 March 2027), Pulse (archived), express-mongo-sanitize (last release
   2022), Learning Locker (2021), Lucia (deprecated), Vaul (unmaintained), WebGazer
   (upkeep ended), Chatterbox (retired).

---

## 2. Speed and delivery

| Technology | Maturity | Use here | Why this over the usual choice | Effort · performance | Licence · security · cost |
|---|---|---|---|---|---|
| **Nginx HTTP/2, then HTTP/3** ([changes](https://nginx.org/en/CHANGES)) | The live server runs 1.24; mainline is 1.31.10. HTTP/3 is still labelled experimental | SPD-001. One line turns on HTTP/2 | The site sends 30+ files on first load over HTTP/1.1, six at a time | S · removes the queueing | BSD-2 (U) · keep patched · free |
| **Brotli made at build time** (`vite-plugin-compression2` or a small script; Nginx `brotli_static`) | Brotli is a third-party Nginx module (U for the packaged build on this server) | SPD-001 | Today gzip is done on every request. Measured here: the vendor chunk is 109 KB gzip and 94 KB Brotli | S · about 14% smaller, no CPU per request | Free |
| **A CDN for static files only**: [Bunny](https://bunny.net/pricing/) or [Cloudflare](https://developers.cloudflare.com/) | Both mature | SPD-002. Static files on their own cookieless hostname; the API stays on the origin | Every file comes from one server today | S · connection time falls for distant visitors | Bunny: EU-owned, $0.01 per GB, $1 a month minimum. Cloudflare: free tier, US-owned, adds a processor to declare |
| **vite-plugin-pwa 2.0 + Workbox 7.4** ([repo](https://github.com/vite-pwa/vite-plugin-pwa)) | 2.0.0 on 3 October 2026; supports Vite 8 since 1.3 | SPD-007. Manifest, service worker, cached shell, translations, voice files and tracking models | A generated worker is safer than a hand-written one | M · repeat visits open without the network | MIT (U) · a stale worker is the risk: ship an "update ready" prompt · free |
| **TanStack Query 5** ([repo](https://github.com/TanStack/query)) | 5.108 | SPD-005, SPD-006. One cache for server data; mutations that pause offline and resume | 11 hand-written API helpers with three error styles and no cache. RTK Query is already installed but unused and has no offline queue | M–L · about 13 KB gzip (third-party figure) | MIT · free |
| **Dexie** ([repo](https://github.com/dexie/Dexie.js)) | 14.7k stars, active | SPD-006. The local outbox for answers, rounds and camera sessions | Much less code than raw IndexedDB, and no sync server to run | M · size (U) | Apache-2.0 · clear on sign-out because devices are shared · free |
| **React Compiler 1.0** ([docs](https://react.dev/learn/react-compiler/installation)) | Stable since 7 October 2025 | SPD-010. Automatic memoisation; the code has no `React.memo` at all | Removes hand-tuning of re-renders | S–M · slower builds (U) · needs code that follows React's rules; 52 lint rules are switched off today | MIT (U) · free |
| **web-vitals 6** ([repo](https://github.com/GoogleChrome/web-vitals)) | 6.2.3, 5 October 2026 | SPD-008. Real loading and tap-response times, sent to Learnigo's own endpoint | Lab scores miss what real devices see | S · tiny | Apache-2.0 (U) · first-party only · free |
| **size-limit** ([repo](https://github.com/ai/size-limit)) with **Sonda** ([repo](https://github.com/filipsobol/sonda)) | 7.1k stars; 790 stars | SPD-008. A pull request fails if the first load grows | Budgets that are not enforced slip | S | MIT · free |
| **Speculation rules** on the public pages ([docs](https://developer.chrome.com/docs/web-platform/prerender-pages)) | Chromium only; Safari support (U) | SPD-011. Sign-in and Home are ready before the tap | No router work | S · at most 2 prerenders; skipped on data saver | Guard the visit counter so prerenders are not counted · free |
| **View Transitions** (React 19.3 `<ViewTransition>`) | Same-document transitions are in all current browsers since October 2025 | UX-005. A world card grows into its round | Native, cheap, respects reduced motion | S | Free |

**Fonts.** Lexend (OFL-1.1, repository archived) and Atkinson Hyperlegible Next (2025,
free for commercial use) are sound choices. Neither Lexend nor OpenDyslexic cites
evidence for helping dyslexia. Keep offering the choice and make no clinical claim.

---

## 3. Motion, character and sound

| Technology | Maturity | Use here | Why this over the usual choice | Effort · performance | Licence · security · cost |
|---|---|---|---|---|---|
| **Motion 14** with `LazyMotion` ([docs](https://motion.dev/docs/react-reduce-bundle-size)) | 14.14.0, 13 November 2026. The project is on framer-motion 12 | SPD-003. All interface motion | The full library is 131 KB in the first load today; the lazy form is about 5 KB + 24 KB | M · breaking changes from 12 are (U) | MIT · free |
| **Rive** ([runtime docs](https://rive.app/docs/runtimes/web/web-js)) | Web runtime 2.40 | LOOP-004. The companion as one rigged character: moods, mouth movement, unlocked items, growth | Today's puppy is pre-made video and cannot change. One Rive file reacts to app state | M for code, plus an animator's time · runtime size (U); load after first paint | Runtime MIT. The editor is paid: free tier has 3 files and a splash; $9 per seat a month |
| **Replicate** ([pricing](https://replicate.com/pricing), [data retention](https://replicate.com/docs/topics/predictions/data-retention)) | In use: `tools/companion/` already makes the puppy's clips with it | PUP-002. Runs the three models below from the developer's machine, never from the server or a child's session | One API for image, edit and video models; pay per run; no GPU to run | S · API outputs are deleted after one hour, so the pipeline copies them at once; 600 new predictions a minute, much less on low credit | Terms (1 April 2026): we own inputs and outputs and may use them commercially; outputs must not be passed off as made by people. Token in `REPLICATE_API_TOKEN`, never committed |
| **`prunaai/p-image-edit`** ([model](https://replicate.com/prunaai/p-image-edit)) | Model page updated November 2026 | PUP-002, PUP-003. Every picture with the puppy, edited from the approved reference so it stays the same dog | Takes several images, so the reference puppy and a scene go in together (how many: (U)) | S · "under one second" (claim) | About $0.01 a run (page summary; no price table shown) · licence not shown: confirm with PrunaAI |
| **`prunaai/z-image-turbo`** ([model](https://replicate.com/prunaai/z-image-turbo)) | 6B model from Tongyi-MAI, optimised by PrunaAI | PUP-002. Backgrounds, props and early sketches; text only, so never the puppy itself | Very cheap and fast for scenery | S · best at 1024×1024, 9 steps, guidance 0 (page) | $0.0025 up to 0.5 MP, $0.005 up to 1 MP, $0.01 up to 2 MP · Apache 2.0 (per the page) |
| **`prunaai/p-video`** ([model](https://replicate.com/prunaai/p-video)) | In use in `tools/companion/` since November 2026 | PUP-002 to 005. 5-second clips from approved stills, with first and last frame set | Text, image or audio to video in one model; a draft mode for cheap previews | S · 1–10 s, 720p or 1080p, 24 or 48 fps; weak at multi-scene stories and extreme motion (page) | $0.02 a second at 720p, $0.005 in draft; $0.04 and $0.01 at 1080p · licence not shown: confirm with PrunaAI |
| **dotLottie** ([repo](https://github.com/LottieFiles/dotlottie-web)) | Active | The fallback for the companion if Rive is not wanted; one-off celebration animations | Open format, many ready-made files | S–M | MIT · free |
| **canvas-confetti** ([repo](https://github.com/catdad/canvas-confetti)) | 12.9k stars | LOOP-002. The reward moment | Runs in a worker | S · set `disableForReducedMotion` (it is off by default) | ISC · free |

**Generated art, and what it does not replace.** The puppy's growth stages and story
chapters are fixed content, so generating them ahead of time and reviewing them suits
them well. Items the child puts on the puppy multiply with every clip, so they stay as
overlays on stills (PUP-003); Rive remains the option if the companion later needs
smooth moods and worn items in motion. No picture or clip carries words, so one set
serves all 14 languages.

**Sound.** `client/src/utils/sounds.js` already makes its sounds with the Web Audio API.
Keep it; Howler would add a library for nothing.

**Haptics.** The Vibration API works in Chromium only. Firefox removed it and Safari
never shipped it. Treat vibration as a bonus on Android and never as the only feedback.

**Motion and neurodivergent children.** WCAG 2.2.2 requires a way to pause motion that
starts by itself and lasts over five seconds. The W3C cognitive accessibility guidance
asks that content "does not move unexpectedly" and that distractions can be turned off
easily. Learnigo's own motion setting, on top of the device setting, is the right
design. No child-specific study on motion and ADHD or autism was found.

---

## 4. Camera, speech and learning on the device

| Technology | Maturity | Use here | Why this over the usual choice | Effort · performance | Licence · security · cost |
|---|---|---|---|---|---|
| **MediaPipe Tasks Vision 1.2.x** ([repo](https://github.com/google-ai-edge/mediapipe)) | 1.2.3, 11 November 2026. The project pins 1.0.1 | OPS-005. Camera games | The only maintained body and hand tracker for browsers that was found | S–M · **1.2.2 dropped the builds for processors without SIMD**: test the oldest Chromebook before upgrading | Apache-2.0 (U) · frames stay on the device · free |
| **transformers.js 4** ([repo](https://github.com/huggingface/transformers.js)) | 4.3.2, 27 October 2026. The server is on 3.8 | AIX-003. Speech recognition in the browser | One maintained runtime for browser and server | M · speed claims not confirmed; measure on the reference devices | Apache-2.0 · host the model files yourself so no third party is contacted · free |
| **Whisper base as ONNX** ([model](https://huggingface.co/onnx-community/whisper-base)) or **Moonshine** ([repo](https://github.com/moonshine-ai/moonshine)) | Whisper model updated 2 November 2026. Moonshine is MIT and already used on the server | AIX-003. Check what the child said against the sentence they were asked to say | The child's voice stays on the device, in every browser. Today Safari and Firefox get no speaking at all | L · no published speed for Chromebooks; test first | Apache-2.0 / MIT · free |
| **Voice made ahead of time** with the voices already in use (Supertonic 3, Kokoro) | Supertonic 3 covers 13 of the 14 languages (not Chinese); Kokoro-82M covers Chinese | SPD-009. Every scripted line becomes an audio file at build time, named by a hash of its text | Today each sentence is requested from one process that speaks one sentence at a time | M · voice starts at once; the speech server leaves the hot path | Supertonic: OpenRAIL-M (read the restrictions). Kokoro: Apache-2.0 · free |
| **Forced alignment**: [Qwen3-ForcedAligner](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B) or [Montreal Forced Aligner](https://github.com/MontrealCorpusTools/Montreal-Forced-Aligner) | January 2026; 3.4.5 on 25 November 2026 | AIX-002. Word timings, so each word lights up as it is spoken | None of the voices gives word timings, and the browser's timing event has limited support | M · a build step in Python. The Qwen aligner covers 11 languages (not Dutch, Turkish, Indonesian or Vietnamese) | Apache-2.0 / MIT · build-time only · free |
| **Elo rating** for item difficulty ([Pelánek 2016](https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf)) | Peer-reviewed | AIX-006. Learn how hard each question really is from answers | Works from the first answer and needs no library. Research found deep-learning models do no better at this scale | S · about 20 lines | Free |
| **ts-fsrs** ([repo](https://github.com/open-spaced-repetition/ts-fsrs)) | 6.0.1, 22 November 2026; needs Node 24 | AIX-006. When to bring a skill back for review | Today's fixed steps (0, 1, 3, 7, 14, 30 days) ignore how well the child knew it | S | MIT · free |
| **jsCAT** ([repo](https://github.com/yeatmanlab/jsCAT)) | 5.3.2, May 2026; small project | Later: a shorter, better placement check | Checked against the standard R package | M · needs calibrated question difficulties first, which AIX-006 provides | MIT / ISC · free |
| **wordfreq** ([repo](https://github.com/rspeer/wordfreq)) | 3.1.1; data frozen around 2021 | CNT-001. Tag word difficulty in all 14 languages | One source for every language | S · a build step | Code Apache-2.0. **Data is CC BY-SA 4.0 (share-alike)**: keep derived tags as a separate data file |
| **Qwen3Guard-Gen 0.6B** ([model](https://huggingface.co/Qwen/Qwen3Guard-Gen-0.6B)) | September 2025; 119 languages | AIX-001. Check what a child typed and what the AI Teacher is about to say | Small enough for the CPU server, and multilingual | M · a ready-made build for the current runtime is (U); accuracy of the small size is not independently tested | Apache-2.0 · local · free |
| **Claude API with batches** ([Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)) | Current models: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` | CNT-002. Offline only: draft question variants, review translations, review topic packs. No child data is involved | Batches cost half the normal price, and structured outputs keep the result in the question schema | M | Commercial. For 10,000 items (about 1,500 tokens in, 500 out each) as a batch: about $80 on Opus 5.5 ($4 / $20 per million tokens), about $20 on Sonnet 5.5 ($2 / $10), about $2 on Haiku 5.5 ($0.10 / $0.50). Start on Opus 5.5 and move bulk steps down only if a review shows quality holds |
| **promptfoo** ([repo](https://github.com/promptfoo/promptfoo)) | 0.126, November 2026 | CNT-002, AIX-001. Regression tests for prompts and for the safety layer, in CI | Runs locally | S | MIT · free |
| **MetricX-24** ([repo](https://github.com/google-research/metricx)) | 2024 models, repository active | CNT-005. Flag weak translations for a human to review | Usable commercially. The better-known XCOMET is non-commercial | M · Python, offline | Apache-2.0 · free |

**What was looked at and not chosen here.**

- **A child-tuned recogniser.** The best open one (`pasketti-word`, 17% word error on
  children) needs a GPU. No child-tuned model that runs in a browser in 14 languages
  was found.
- **Phoneme-level scoring.** `pasketti-phonetic` exists but is English only, needs the
  audio to leave the device, and has a restricted licence. Park it under MOON-001.
- **Use recognition to confirm, never to mark wrong.** Studies and model cards report
  that recognisers do worst on the youngest children, noisy rooms and speech
  differences. A child should never be told they were wrong on a recogniser's word.

---

## 5. Server, data and operations

| Technology | Maturity | Use here | Why this over the usual choice | Effort · performance | Licence · security · cost |
|---|---|---|---|---|---|
| **Node 24 and Express 5** ([migration guide](https://expressjs.com/en/guide/migrating-5.html)) | Express 5.3.0, October 2026 | OPS-005. Stay on Express, upgrade in place with the official codemod | Errors in async handlers reach the error handler instead of crashing. A rewrite on another framework buys speed nobody needs | M | MIT · free |
| **helmet 8** ([site](https://helmetjs.github.io)) | 8.3.0, July 2026 | SEC-004. Security headers and the Content-Security-Policy | Maintained defaults | S for headers, M for the policy · `'wasm-unsafe-eval'` allows the tracking engine without allowing `eval` | MIT · free |
| **Zod 4** ([site](https://zod.dev)) with **zod-openapi** and **Scalar** | Zod 4.6.7 | SEC-006, ENT-004. One schema validates input and generates API documentation | Strict schemas are the real defence against operator injection. `express-mongo-sanitize` is stale | M, route by route · needs Node 22+ | MIT · free |
| **Mongoose `sanitizeFilter`** | Built in, off by default | SEC-006 | One setting | S | Free |
| **rate-limiter-flexible** ([repo](https://github.com/animir/node-rate-limiter-flexible)) | 11.6.2, 29 November 2026 | OPS-004. Limits kept in MongoDB, so they survive restarts and work with two processes | The alternative with a Mongo store is stale; a Redis server is not needed | S | ISC · free |
| **pino + pino-http** ([site](https://getpino.io)) | pino 10.4 | OPS-002. JSON logs with request ids | 143 `console` calls today | S · set redaction for names and tokens | MIT · free |
| **close-with-grace** | 2.5.0 | OPS-002. Finish requests before stopping | The two better-known helpers are stale | S | MIT · free |
| **Bugsink** ([repo](https://github.com/bugsink/bugsink)) | 2.7.1, 26 November 2026 | OPS-002. Error tracking for server and browser | One small container. Self-hosted Sentry needs about 16 GB of memory | S · scrub personal data before sending | **PolyForm Shield** (source-available; fine for own use). MIT alternative: GlitchTip · free |
| **An outside uptime check** ([Better Stack](https://betterstack.com/pricing) free tier) | Service | OPS-002. Monitoring must live off the server it watches | | S | Free for 10 monitors |
| **A nightly `mongodump`**, encrypted with **age**, sent to object storage | Standard tools | OPS-001 | Atlas's lower tiers have limited or no backups | S | Hetzner Object Storage €6.49 a month, or Cloudflare R2 with 10 GB free |
| **migrate-mongo** ([repo](https://github.com/seppevs/migrate-mongo)) | 14.0.7 | DATA-003. Numbered migrations with a version table | Today's hand-run scripts leave no record | S | MIT · free |
| **croner** with a jobs collection | 11.0.1 | OPS-004. One scheduler holding a database lease | Two schedulers and a stray timer exist today | S | MIT · free |
| **Server-Sent Events** through Nginx | Built into browsers | UX-007. Replace polling every 8–60 seconds | No new server. Needs HTTP/2 (SPD-001) and cookie sign-in (SEC-007) | M | Free |
| **Stripe Billing, Tax and Invoicing** ([docs](https://docs.stripe.com/billing/entitlements)) | SDK 23.2 | BIZ-001. Tutors pay by card; schools pay by invoice | One vendor covers both. Sellers of record cannot issue purchase-order invoices | M | About 1.5% + €0.25 per EEA card payment, plus 0.5–0.7% for Billing and Tax |
| **Better Auth** ([site](https://www.better-auth.com)) | 1.7.29, very active | DATA-001, ENT-001, only when accounts are unified. Sessions, organisations, passkeys, per-school sign-on | No fee per user or per connection | L · **not now**: five sign-in flows work today, and SEC-007 fixes the token risk in-house first | MIT · free |
| **Wonde** ([partners](https://www.wonde.com/partner-mis-sis/)) | Service | ENT-001. Roster sync for Irish and UK schools | The only aggregator checked that lists VSware, Aladdin and Compass | M · price (U) | Commercial; needs a data agreement |
| **Kamal 2** ([site](https://kamal-deploy.org)) | 2.12, June 2026 | OPS-003, second step. Containers built in CI, switched over after a health check | Reproducible releases and one-command rollback | M · start with the simpler release-folder method in OPS-003 | MIT · free |
| **SOPS + age** ([repo](https://github.com/getsops/sops)) | 3.13 | OPS-003. Secrets encrypted in the repository | No service to depend on | S | MPL-2.0 / BSD-3 · free |
| **Renovate**, `npm audit signatures`, pinned GitHub Actions | Active | OPS-005. Updates arrive as pull requests; installs are checked | Advice since the 2025 npm worm incidents: wait a day before taking new releases and block install scripts | S | Free |
| **Playwright 1.65 + axe-core 4.14** ([notes](https://playwright.dev/docs/release-notes)) | Current | QA-002, UX-003. Journeys for each role, screenshots, accessibility checks, reduced-motion mode | One runner for all of it | M | Apache-2.0 (U); axe is MPL-2.0 (U) · free |
| **TypeScript 7 as a checker only** ([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)) | 7.0, 8 July 2026 | QA-003. `checkJs` and JSDoc on the files where client and server must agree | Types without a rewrite; about ten times faster than before | M, file by file | Apache-2.0 (U) · free |
| **eslint-plugin-jsx-a11y**, **knip 6** | Active | UX-003, QA-001. Catch inaccessible markup; find unused files and exports | | S | MIT / ISC · free |
| **Weblate, self-hosted** ([site](https://weblate.org/en/hosting/)) | Active | CNT-005. Translators and reviewers work in a browser | Free when self-hosted. Hosted tools charge by word count, and 14 languages is a lot of words | M | GPLv3+ (a separate tool, not linked into the product) · free |

**Standards to support only when a buyer asks:** QTI 3.0 for moving questions in and
out, xAPI for exporting learning records, OneRoster 1.2 CSV for rosters, LTI 1.3 for
launching from a school's system. Irish and UK schools ask for roster sync and Google
or Microsoft sign-in far more often than any of these (a judgement, not a sourced
fact).

---

## 6. Comparison matrix for the main decisions

Scores are 1 (poor) to 5 (excellent) for this product and this team.

**Server data in the browser, and offline**

| Option | Fit with today's code | Offline writes | Extra to run | Upkeep | Verdict |
|---|---|---|---|---|---|
| TanStack Query + a Dexie outbox | 4 | 5 | 5 (nothing) | 4 | **Pick** |
| RTK Query (already installed) | 4 | 2 | 5 | 4 | Fine for the cache; no offline queue |
| A sync engine (PowerSync, RxDB) | 2 | 5 | 2 (a service, or a paid tier) | 2 | Too much for answers and rounds |
| Keep 11 hand-written helpers | 5 | 1 | 5 | 1 | No |

**A CDN for static files**

| Option | Speed gain | European data story | Cost | Extra protection | Verdict |
|---|---|---|---|---|---|
| Bunny | 4 | 5 | 4 ($1+ a month) | 3 | **Pick** if the European story is the priority |
| Cloudflare free | 5 | 3 | 5 | 5 | Pick if attack protection matters more; declare it as a processor |
| None | 1 | 5 | 5 | 1 | No |

**The companion character**

| Option | Can grow and wear items | Mouth moves with the voice | File size | Who makes it | Verdict |
|---|---|---|---|---|---|
| Rive | 5 | 5 | 4 | An animator, about a week | **Pick** |
| dotLottie | 3 | 2 | 4 | An animator | Fallback |
| Today's video clips | 1 | 1 | 2 (3.3 MB) | A generation pipeline | Keep until Rive is ready |
| Spine | 5 | 4 | 4 | An animator | No: runtime licence tied to the editor |

**Error tracking**

| Option | Weight on the server | Children's data stays in-house | Licence | Cost | Verdict |
|---|---|---|---|---|---|
| Bugsink, self-hosted | 5 | 5 | 3 (source-available) | 5 | **Pick** |
| GlitchTip | 4 | 5 (self-hosted) | 5 (MIT) | 4 | Pick if only open-source licences are acceptable |
| Sentry cloud, EU region | 5 | 3 | 5 | 4 (free to 5,000 errors) | Acceptable with scrubbing |
| Sentry self-hosted | 1 | 5 | 4 | 2 | No |

**Shipping releases**

| Option | Downtime | Rollback | New things to learn | Verdict |
|---|---|---|---|---|
| Build in CI, copy to a release folder, switch a link, reload | None | One command | Little | **Pick now** |
| Kamal 2 with containers | None | One command | Docker, a registry | **Pick when a second server arrives** |
| Coolify or Dokploy | None | Yes | A control panel to keep patched | No |
| Today: pull and build on the server | Yes | None | None | No |

**Speech recognition for speaking questions**

| Option | Works in every browser | Voice stays on device | Accuracy on children | Effort | Verdict |
|---|---|---|---|---|---|
| Whisper or Moonshine in the browser | 5 | 5 | 3 | L | **Pick**, used to confirm, never to mark wrong |
| The browser's built-in recogniser (today) | 2 | 1–3, depending on the browser | 3 | Done | Keep as a fallback, with on-device mode requested where the browser offers it |
| A cloud service with child models (Azure) | 5 | 1 | 4 | M | No: children's voices leave the device |

**Scheduled and background work**

| Option | Extra to run | Safe with two processes | Verdict |
|---|---|---|---|
| croner + a jobs collection with a lease | Nothing | Yes | **Pick** |
| Agenda 6 | Nothing | Yes | When retries and delays are needed |
| BullMQ | Redis or Valkey | Yes | No |
| Temporal, Trigger.dev, Inngest | Several services | Yes | No |

**Live updates**

| Option | Extra to run | Fits the need | Verdict |
|---|---|---|---|
| Server-Sent Events | Nothing | Yes: the server tells the page something changed | **Pick** |
| WebSockets (ws, Socket.IO) | Nothing, but more code | More than needed | Only if a live classroom quiz needs it |
| Ably, Pusher | A paid service | Yes | No |

**Payments**

| Option | Card payments by tutors | Invoices for schools | VAT handled for you | Verdict |
|---|---|---|---|---|
| Stripe Billing + Tax + Invoicing | 5 | 5 | 3 (you register for EU VAT) | **Pick** |
| Paddle (seller of record) | 5 | 3 | 5 | An option for tutors only |
| Lemon Squeezy | | | | Closing |

---

## 7. Do not adopt

| Technology | Why not |
|---|---|
| A rewrite on Next.js, TanStack Start or another framework | Months of work for no change a child would see. Next.js also needs a Node server for pages and has had a heavy run of security patches |
| Astro for the public pages | A second stack and a second translation pipeline. The build-time prerender works |
| A move to PostgreSQL | About 90,000 lines use Mongoose. No user value |
| Merging the three databases now | Risky and not urgent. Fix the duplicated organisation first (DATA-002) |
| Fastify, Hono or NestJS | The database and the AI worker are the limits, not the web framework |
| Keycloak, Zitadel or Ory | A separate identity server to run and patch |
| Redis or Valkey | Nothing needs it yet |
| Kubernetes, Terraform-style tools | One or two servers |
| A sync engine (Zero, ElectricSQL, InstantDB, TanStack DB, Jazz, Triplit) | They need PostgreSQL, are in beta, or are AGPL |
| Self-hosted Sentry, SigNoz, the Grafana stack | Too heavy for one small server |
| Session replay, or third-party analytics on pages children use | Regulators' guidance, store rules for children's apps, and Learnigo's own decision in November 2026 |
| Chrome's built-in AI and WebNN as something to depend on | They need high-end hardware, exclude most Chromebooks and all of Android, and cover five languages |
| A language model running in the child's browser | The smallest good models are several gigabytes. See MOON-002 |
| Webcam gaze tracking as "dyslexia screening" | The evidence comes from laboratory infrared equipment with a chin rest, not webcams |
| Emotion, attention or engagement detection from the camera | Prohibited in education under the EU AI Act |
| Deep-learning or LLM-based models of what a child knows | No gain over simple models at this scale |
| A second game engine (Phaser, Babylon, PlayCanvas) | The mini-games are DOM-sized. Use PixiJS only if a sprite-heavy game needs it |
| WebGPU as a requirement | Not in every browser, and patchy on cheap Android tablets |
| Tailwind, Panda or another styling system | Churn on a working plain-CSS codebase. Tokens (UX-002) solve the real problem |
| Native apps with Capacitor or Tauri now | An installable web app first (SPD-007); a store wrapper only when a buyer needs one (ENT-007) |
| The Gemini developer API in anything a child uses | Its terms forbid it |
| ISO 27001 or SOC 2 before a buyer requires it | Cost and time; the trust pack (CMP-002) answers most school questions |
| Lemon Squeezy, Pulse, Lucia, Vaul, WebGazer, Chatterbox, Learning Locker | Closing, archived, deprecated or unmaintained |
| Non-commercial or copyleft models and tools inside the product: F5-TTS, XTTS-v2, XCOMET, Ultralytics YOLO, Piper | Licence terms |

---

## 8. Where the stack is behind

| Package | In the project | Current | Note |
|---|---|---|---|
| Node (server requirement) | 20.11+ | 24 LTS | Node 20 is end of life |
| express | 4.22 | 5.3 | Codemod available |
| mongoose | 8.23 | 8.24 (fixes a critical advisory), 9.13 | Take 8.24 now, 9 later |
| @huggingface/transformers | 3.8.1 | 4.3.2 | Major upgrade |
| onnxruntime-node | 1.21.0 | 1.31.1 | |
| @mediapipe/tasks-vision | 1.0.1 | 1.2.3 | Test old devices first |
| framer-motion | 12.38 | 14.14 (renamed `motion`) | |
| react, react-dom | 19.2.5 | 19.3.1 | Adds `<ViewTransition>` |
| react-router-dom | 7.18.2 | 7.18.7 (fixes two advisories), 8.5 | Take 7.18.7 now |
| i18next | 26.2 | 26.7 (fixes an advisory), 27.2 | |
| firebase | 12.12 | 12.19, 13.4 | Fixes advisories in its dependencies |
| nodemailer | 6.10 | 10.6 | High-severity advisory |
| cloudinary | 1.41 | 2.11 | High-severity advisory |
| multer | 2.2.0 | 2.5.0 | High-severity advisory |

---

## 9. Not verified

- **Sizes and speeds:** gzip sizes of Rive, dotLottie, Dexie and PixiJS; recognition and
  voice speeds on a small server or a Chromebook; the React Compiler's effect on build
  time.
- **Browser support:** Safari and speculation rules; on-device mode for the built-in
  speech recogniser; WebGPU on specific Chromebook graphics chips.
- **Breaking changes:** framer-motion 12 to Motion 14; React Router 7 to 8.
- **Licences marked (U) above.**
- **Prices:** Wonde, Clever, ClassLink; consent vendors (k-ID, PRIVO, Yoti); Atlas
  point-in-time restore; certification and privacy-seal fees.
- **Coverage:** Montreal Forced Aligner's language list; Whisper's quality in each of
  the 14 languages for children.
- **Law:** whether e-learning is a covered service under the European Accessibility Act;
  parental-consent ages in EU countries other than Ireland; details of the amended COPPA
  rule beyond its dates.
- **Evidence:** trials of AI tutors for dyslexic or under-8 children (none found).

---

## 10. Sources

**Generated art (checked 2 December 2026)**
- https://replicate.com/prunaai/p-image-edit, https://replicate.com/prunaai/z-image-turbo, https://replicate.com/prunaai/p-video
- https://replicate.com/pricing, https://replicate.com/docs/topics/predictions/data-retention, https://replicate.com/docs/topics/predictions/rate-limits, https://replicate.com/terms

**Speed and delivery**
- https://react.dev/blog/2026/09/09/react-19-3
- https://react.dev/learn/react-compiler/installation
- https://vite.dev/guide/migration and https://rolldown.rs/in-depth/manual-code-splitting
- https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available
- https://developer.chrome.com/docs/web-platform/prerender-pages
- https://github.com/GoogleChrome/web-vitals/blob/main/CHANGELOG.md
- https://github.com/vite-pwa/vite-plugin-pwa/releases and https://github.com/GoogleChrome/workbox/releases
- https://github.com/TanStack/query/releases and https://github.com/dexie/Dexie.js
- https://nginx.org/en/CHANGES
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://github.com/googlefonts/lexend and https://www.brailleinstitute.org/freefont/

**Motion, character and sound**
- https://motion.dev/changelog and https://motion.dev/docs/react-reduce-bundle-size
- https://gsap.com/community/standard-license/
- https://rive.app/pricing and https://rive.app/docs/runtimes/web/web-js
- https://github.com/LottieFiles/dotlottie-web
- https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- https://www.w3.org/TR/coga-usable/

**Camera, speech and learning**
- https://github.com/google-ai-edge/mediapipe/releases
- https://github.com/huggingface/transformers.js/releases
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
- https://blog.drivendata.org/blog/on-top-of-pasketti-winners
- https://aclanthology.org/2026.aimecon-main.53/
- https://huggingface.co/hexgrad/Kokoro-82M and https://huggingface.co/Supertone/supertonic-3
- https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf
- https://jedm.educationaldatamining.org/index.php/JEDM/article/view/451
- https://github.com/open-spaced-repetition/ts-fsrs
- https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0165508
- https://huggingface.co/Qwen/Qwen3Guard-Gen-0.6B
- https://platform.claude.com/docs/en/about-claude/pricing
- https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors
- https://aistudio.google.com/docs/terms
- https://www.gov.uk/government/publications/generative-ai-product-safety-standards/generative-ai-product-safety-standards
- https://artificialintelligenceact.eu/article/5/ and https://artificialintelligenceact.eu/annex/3/
- https://www.orrick.com/en/Insights/2026/07/EU-AI-Act-Update-Digital-Omnibus-Finalizes-8-Compliance-Changes
- https://arxiv.org/abs/2410.03017 and https://arxiv.org/abs/2402.09809

**Server, data and operations**
- https://nodejs.org/en/about/previous-releases
- https://expressjs.com/en/guide/migrating-5.html
- https://github.com/helmetjs/helmet and https://mongoosejs.com/docs/api/mongoose.html
- https://github.com/animir/node-rate-limiter-flexible
- https://www.better-auth.com/docs/adapters/mongo and https://better-auth.com/blog/authjs-joins-better-auth
- https://www.wonde.com/partner-mis-sis/
- https://stripe.com/ie/pricing and https://docs.stripe.com/billing/entitlements
- https://www.lemonsqueezy.com/blog/2026-update
- https://github.com/agenda/agenda and https://redis.io/legal/licenses/
- https://www.mongodb.com/pricing and https://mongoosejs.com/docs/migrating_to_9.html
- https://github.com/bugsink/bugsink and https://glitchtip.com/pricing
- https://develop.sentry.dev/self-hosted/
- https://kamal-deploy.org/docs/installation/
- https://developers.cloudflare.com/r2/pricing/ and https://www.hetzner.com/storage/object-storage/
- https://bunny.net/pricing/
- https://pnpm.io/supply-chain-security
- https://playwright.dev/docs/release-notes
- https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
- https://weblate.org/en/hosting/
- https://www.1edtech.org/standards/qti/index and https://www.1edtech.org/standards/oneroster
