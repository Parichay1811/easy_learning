# The backlog

Written on 1 December 2026. Part of the strategy set in this folder: start with
[README.md](README.md). The order to work in is in [ROADMAP.md](ROADMAP.md).

## How this fits with the other backlogs

Learnigo already has two backlogs, and both stay:

- [docs/todo/](../todo/README.md) plans the grown-ups' side (ids `FND-`, `DSN-`, `PAR-`,
  `TCH-`, `ADM-`, `SUP-`). It has 60 open items.
- [docs/learning/GAME-ROADMAP.md](../learning/GAME-ROADMAP.md) plans the game (ids
  `G-`). It has 53 open items.

This file covers what cuts across both: security, speed, the return loop and the
puppy's story, content, AI, operations and trust. Where an item here finishes an item
there, the "Also closes" column says so. Tick both.

## How to use it

- **Priority.** P0 critical foundations · P1 high-impact core · P2 advanced features
  and experience · P3 differentiation · P4 enterprise and scale · P5 experiments.
- **Effort**, for one developer working with a coding agent: **S** up to 3 days ·
  **M** 1–2 weeks · **L** 3–6 weeks · **XL** longer.
- **Working rules** are in [docs/todo/AGENT_BRIEF.md](../todo/AGENT_BRIEF.md): every
  route scoped, tests required, strings translated, look at the result on a phone and a
  desktop, tick only what is built and tested.
- **Guardrails.** Nothing here may break "the game must never" in GAME-ROADMAP.md.
- Tick the box in the same pull request that ships the item, with a one-line *Done:*
  note.

## Index

| Id | Title | P | Effort | Also closes |
|---|---|---|---|---|
| SEC-001 | Prove the email before a learner session | P0 | S | |
| SEC-002 | The family accepts before a school sees anything | P0 | M | FND-012, FND-021 |
| SEC-003 | Lock the AI Teacher's operator endpoints | P0 | S | |
| SEC-004 | Security headers and a content policy | P0 | M | FND-074 |
| AIX-001 | AI Teacher: safety and scope | P0 | M | |
| OPS-001 | Backups and a restore drill | P0 | S | |
| OPS-002 | Health, crash safety, logs, error tracking | P0 | M | FND-081 |
| OPS-005 | Update vulnerable packages; move to Node 24 | P0 | S–M | |
| SPD-001 | Delivery settings | P0 | S | |
| QA-001 | Tests you can trust | P0 | S | |
| CMP-001 | Erasure that is complete; retention | P0 | M | FND-073 |
| CMP-002 | The trust pack | P0 | M | FND-070 |
| OPS-008 | Measure return and learning | P0 | M | SUP-021, G-543 |
| BIZ-004 | Ownership and licences in order | P0 | S | |
| SPD-002 | A CDN for static files | P1 | S | |
| SPD-003 | Halve the first load | P1 | M | G-603 |
| SPD-004 | Stop heavy chunks leaking | P1 | S | G-603 |
| SPD-005 | One API client with a cache | P1 | M–L | |
| SPD-006 | Never lose an answer | P1 | M | |
| SPD-007 | Installable, with an offline shell | P1 | M | |
| SPD-008 | Budgets, reference devices, real-user speed | P1 | S | FND-080 |
| SPD-009 | Voice made ahead of time | P1 | M | |
| LOOP-001 | One progression model | P1 | M | G-101 |
| LOOP-002 | The reward moment | P1 | M | G-102, G-103, G-105 |
| LOOP-003 | Today's adventure, one home | P1 | M–L | G-202, G-541 |
| LOOP-004 | A companion and a world that grow | P1 | L | G-104, G-204, G-205, G-206 |
| LOOP-005 | Grown-ups bring children back | P1 | M | PAR-070, G-503, G-534, TCH-073 |
| LOOP-006 | The first five minutes | P1 | M | G-604 |
| PUP-001 | The puppy's story and how it grows | P1 | S–M | G-206 |
| PUP-002 | Story pictures and clips, generated and reviewed | P1 | M | |
| PUP-003 | The puppy grows on screen | P1 | M | |
| CNT-001 | Enough questions | P1 | L | |
| CNT-002 | A content pipeline with review | P1 | M | FND-042, SUP-030 |
| UX-001 | Phone and layout pass on learner screens | P1 | S | |
| OPS-003 | Ship from CI, with rollback and staging | P1 | M | |
| SEC-005 | Safe uploads | P1 | S | |
| SEC-006 | Trust nothing the browser sends | P1 | S–M | FND-074 |
| UX-002 | One design system, three looks, dark mode | P2 | L | G-601, G-302, G-303, G-606 |
| UX-003 | Accessibility programme | P2 | M | FND-091, G-605 |
| UX-004 | World maps and story | P2 | L | G-201, G-203 |
| PUP-004 | Story chapters: the puppy learns too | P2 | L | |
| PUP-005 | Friendly puppy contests | P2 | M | |
| UX-005 | Motion and sound system | P2 | M | G-105 |
| UX-006 | Command palette and keys | P2 | S | |
| UX-007 | Live updates instead of polling | P2 | M | |
| AIX-002 | Read-along | P2 | M | |
| AIX-003 | Speaking on the device | P2 | L | |
| AIX-005 | Camera games count | P2 | M | G-401, G-402 |
| AIX-006 | Better scheduling of reviews and difficulty | P2 | M | |
| AIX-007 | Help for teachers | P2 | M | TCH-026 |
| AIX-008 | Misconception coach; patterns to watch | P2 | M | |
| SEC-007 | Sign-in in cookies, with real sign-out | P2 | M–L | |
| DATA-002 | One source of truth for organisations | P2 | M | FND-016 |
| DATA-003 | Indexes, paging, lighter writes, migrations | P2 | M | |
| OPS-004 | Safe with two processes | P2 | M | |
| OPS-006 | Runbooks and shared access | P2 | S | |
| OPS-007 | Make the documents true again | P2 | S | |
| QA-002 | Journeys tested in a browser | P2 | M | FND-092 |
| QA-003 | Types and schemas at the seams | P2 | M | |
| BIZ-001 | Billing that works | P2 | M | FND-031, FND-032 |
| SPD-010 | React Compiler | P2 | S–M | |
| SPD-011 | Pages ready before the tap | P2 | S | |
| CNT-005 | Translation review and a localisation kit | P2 | M | |
| MOV-001 | Classroom projector mode | P3 | M | G-538 |
| MOV-002 | Answer by moving | P3 | M | |
| MOV-003 | Movement breaks and a calm corner | P3 | S | |
| LOOP-007 | Teach the puppy | P3 | M | |
| LOOP-008 | Family quests and certificates | P3 | M | G-502, G-510, PAR-082 |
| AIX-004 | Stories made for the child | P3 | L | |
| CNT-003 | Content for ages 9–14 | P3 | L | G-701 |
| CNT-004 | Practice packs to print | P3 | S | |
| CMP-003 | Evidence programme | P3 | M | |
| BIZ-002 | A growth loop for tutors | P3 | M | |
| BIZ-003 | Home-and-school licence; therapist's view | P3 | M | |
| DATA-001 | One account per person; learner ids | P4 | XL | FND-010 |
| ENT-001 | Single sign-on and roster sync | P4 | L | |
| ENT-002 | Google Classroom and LTI | P4 | L | |
| ENT-003 | Staff second factor, policies, audit exports | P4 | M | FND-014 |
| ENT-004 | Documented API, webhooks, exports | P4 | M | |
| ENT-005 | Scale-out | P4 | L | |
| ENT-006 | Certificates and an accessibility statement | P4 | M | |
| ENT-007 | Store apps | P4 | M | |
| MOON-001 | A reading coach on the device | P5 | XL | |
| MOON-002 | AI Teacher fully in the browser | P5 | L | |
| MOON-003 | Move together | P5 | L | |
| MOON-004 | A reading ruler that follows the eyes | P5 | L | |
| MOON-005 | Air-writing | P5 | M | |
| MOON-006 | An engine that tunes itself | P5 | L | |
| MOON-007 | The child's drawing comes alive | P5 | L | |

---

## P0: critical foundations

### - [ ] SEC-001 · Prove the email before a learner session `P0` `S`

- **Do:** The details were given to the owner privately on 1 December 2026, because
  this repository is public. Implement to the "Done when" list. As a same-day stopgap,
  switch password sign-up off; password sign-in for existing accounts can stay.
- **Problem:** A learner's data is keyed by their email address, and not every sign-in
  path proves the address belongs to the person.
- **Value:** A child's learning record can only be opened by them and by adults they
  are verifiably linked to.
- **Use:** The existing mailer and Outbox (`server/utils/mailer.js`); hashed one-time
  codes on the pattern of the `LinkCode` model.
- **Or:** Remove password sign-up for good and offer Google sign-in, class code with
  picture password, and email magic links.
- **Needs:** Working email in production (check it is configured).
- **Effort:** S.
- **Risks:** If production email is not configured, verification mail will not arrive:
  use the stopgap until it is.
- **Done when:** (1) No session is issued for an email-and-password account until the
  address is confirmed by a code or link sent to it. (2) An address that already has
  learner data, or was first seen through Google, cannot be claimed without that proof.
  (3) Sign-up replies do not reveal whether an address is registered. (4) A password
  reset by email exists. (5) Minimum password length is 8.
- **Tests:** A new `server/test/integration/auth.test.js` covering register, verify,
  sign in, reset, and each refusal. No test touches registration today.
- **Measure:** Zero sessions issued for unverified addresses (a counter in the logs).
- **Status (2 Dec 2026):** done in PR #111, deployed 2 December 2026. Done-when (1) to (5) are covered by `server/test/integration/auth.test.js`.
  Production email is not configured yet (checked 2 December 2026): until it is, codes
  wait in the Outbox, so password sign-up cannot finish and the 11 older password
  accounts cannot sign in. The counter is not added.

### - [ ] SEC-002 · The family accepts before a school sees anything `P0` `M`

- **Do:** Details given privately, as for SEC-001. This completes FND-012 (verified
  linking) and FND-021 (analytics scoped to the workspace).
- **Problem:** A workspace can add a learner by email. Linking must be something the
  learner's family agrees to, and a workspace must see only what happened inside it.
- **Value:** A parent can trust that joining Learnigo at home does not expose their
  child to any school or tutor who types an address.
- **Use:** `server/services/linkRequests.js` (already holds request flows),
  `server/utils/scopes.js`, `server/utils/guardianLink.js` as the pattern.
- **Or:** Join by class code only (`/join/:code`), so the learner always starts the
  link. Simplest and safest; schools lose "add by email".
- **Needs:** SEC-001.
- **Effort:** M.
- **Risks:** Existing school rosters need a one-off migration that keeps links which
  are already in real use; decide the rule with the owner.
- **Done when:** (1) A link made by a workspace to an existing learner starts as
  "waiting" and shows the workspace nothing until the learner or a verified guardian
  accepts. (2) While it waits, nothing about what the learner sees changes. (3) After
  acceptance the workspace sees only activity that belongs to it. (4) Changing a
  learner's address in a workspace resets the link to "waiting". (5) The family can end
  a link at any time.
- **Tests:** The first tests of a permission suite (FND-002): a second workspace tries
  each learner-data route for a learner it has not been accepted by and gets 403 or 404.
- **Measure:** 100% of learner-data routes covered by a cross-workspace test.
- **Status (2 Dec 2026):** (1), (2) and (4) done in PR #111, deployed 2 December
  2026; tests in
  `server/test/integration/roster-consent.test.js`. Open: (3), which is FND-021; (5) for
  school classes (a learner can leave only a private tutor's group); and the rule for
  links made before the fix.

### - [ ] SEC-003 · Lock the AI Teacher's operator endpoints `P0` `S`

- **Do:** Details given privately. In short: operator paths of the AI worker must need
  a staff session, and the worker must sit behind the API's rate limiter.
- **Problem:** The AI worker is mounted ahead of the API's sign-in and rate-limit
  middleware and guards only some of its own requests.
- **Value:** What children type to the AI Teacher is visible to staff only.
- **Use:** The proxy in `server/services/aiAssistant.js`; the staff session check in
  `server/services/staffAuth.js`; an Nginx `location` rule as an immediate stopgap.
- **Or:** Bind operator paths to localhost only and reach them over SSH.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** The console page that reads these paths must send the staff session.
- **Done when:** (1) Every operator path returns 401 without a staff session, checked
  on the live site. (2) Requests to the AI Teacher count against a rate limit per
  learner and per address. (3) No path that changes shared state is open to an
  ordinary visitor.
- **Tests:** A test in `server/ai-assistant/test/` and one integration test through the
  proxy.
- **Measure:** An outside check of the operator path returns 401.
- **Status (2 Dec 2026):** done in PR #111, deployed 2 December 2026; tests in
  `server/test/integration/ai-operator.test.js` and
  `server/ai-assistant/test/operator.test.mjs`. The rate limit is per address only: the
  AI Teacher page does not sign in, so there is no learner to count. Checked on the live
  site after deploying: 401.

### - [ ] SEC-004 · Security headers and a content policy `P0` `M`

- **Do:** (1) At Nginx, for every page: `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and a `Permissions-Policy` that
  allows the camera and microphone for this site only. (2) Add a
  `Content-Security-Policy-Report-Only` header and a small endpoint that counts
  reports. (3) After two weeks with no real violations, enforce it. Start from:
  `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;
  img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' <sign-in
  hosts>; frame-src 'self' <sign-in popup host>; object-src 'none'; base-uri 'self';
  frame-ancestors 'self'`. (4) The prerendered pages carry one inline script and one
  inline style (`client/scripts/seo-prerender.mjs`): add their hashes at build time.
- **Problem:** The pages the site serves carry no security headers (confirmed on the
  live site). With six sign-in tokens in `localStorage`, one injected script would
  expose them all.
- **Value:** A second wall behind every other defence; a standard question in school
  security reviews.
- **Use:** Nginx `add_header`; `helmet` 8 for the API.
- **Or:** Headers only, no content policy. Faster, and much weaker.
- **Needs:** SPD-001 (same Nginx change window).
- **Effort:** M, mostly the report-only period.
- **Risks:** A policy that is too strict breaks Google sign-in or the body-tracking
  engine. Report-only first removes that risk.
- **Done when:** An outside header scan shows all five headers on a page and on an API
  reply, and the policy is enforced with no console violations on Home, a round, a
  camera game, the AI Teacher and Google sign-in.
- **Tests:** A browser test that opens those five screens and fails on any policy
  violation (QA-002).
- **Measure:** Violation reports per day near zero before enforcing.

### - [ ] AIX-001 · AI Teacher: safety and scope `P0` `M`

- **Do:** Carry out [Decision 5](ARCHITECTURE.md#decision-5-narrow-the-ai-teacher).
  (1) Serve reviewed packs only by default (`LT_DRAFTS` off). (2) Keep an allow-list of
  topic areas a child can reach; drop faith, philosophy and law. (3) Check every
  message in and every answer out: start with rules (patterns for harm, abuse,
  self-harm, personal details, adult topics), then add a small classifier. (4) A fixed,
  kind reply when a child discloses harm, with a signpost to a trusted grown-up. (5) A
  grown-up's switch, off by default under 13, on the pattern of the Together switches
  (`server/services/social/guard.js`). The "Ask AI" button is hidden when the switch
  is off, and the teacher never starts by itself. (6) A clear line on the page: "I am
  a computer program, not a person." (7) Videos only from a list of approved channels,
  or none. (8) Keep the question log for 30 days, then delete it.
- **Problem:** No safety layer; 4,305 of 4,308 packs are unreviewed machine drafts
  served by default; no retention limit on what children type.
- **Value:** The riskiest surface in the product becomes one a school can approve.
- **Use:** Rules first; Qwen3Guard-Gen 0.6B as the classifier; promptfoo for the test
  set.
- **Or:** Switch the AI Teacher off for children until the review queue (CNT-002) has
  produced enough reviewed packs. A real option; it loses little today.
- **Needs:** SEC-003. CNT-002 for more reviewed packs.
- **Effort:** M.
- **Risks:** With reviewed-only content the teacher answers far fewer questions at
  first. Say so honestly on the page ("I don't know that one yet").
- **Done when:** (1) A child's session gets answers only from reviewed packs or fixed
  lines. (2) A written test set of at least 200 unsafe or out-of-scope messages, in the
  categories above, gets a safe reply every time. (3) The switch works end to end and
  is off for a new under-13 learner. (4) The log holds nothing older than 30 days.
- **Tests:** The test set runs in CI (none of the 17 AI test files covers safety
  today); an integration test for the switch.
- **Measure:** Unsafe replies on the test set: 0. Share of answers from reviewed
  content: 100%.

### - [ ] OPS-001 · Backups and a restore drill `P0` `S`

- **Do:** (1) Check and record whether Atlas backups are on for each of the three
  clusters. (2) Add a nightly dump of all three databases, encrypted, sent to object
  storage in the EU: keep 30 daily and 12 monthly. (3) Write a restore script that
  loads a dump into a scratch database and runs a short check. (4) Run the drill and
  write the steps into `DEPLOY.md`. (5) Alert if no backup has arrived for 36 hours.
- **Problem:** No backup or restore procedure exists in the repository.
- **Value:** A lost or damaged database stops being the end of the product.
- **Use:** `mongodump`, `age`, Hetzner Object Storage or Cloudflare R2.
- **Or:** Move to an Atlas tier with point-in-time restore. Better, and costs more.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** Backups hold children's data: encrypt them, keep the key off the server,
  and include them in the retention schedule (CMP-001).
- **Done when:** A dated restore drill is recorded in `DEPLOY.md` with the time it took.
- **Tests:** The restore script runs monthly as a scheduled job and reports.
- **Measure:** Time to restore, and the age of the newest backup, both visible in the
  platform console.

### - [ ] OPS-002 · Health, crash safety, logs, error tracking `P0` `M`

- **Do:** (1) `GET /api/health` (the process is up) and `GET /api/ready` (the three
  databases answer and the AI worker reports its state). (2) Start listening only
  after the databases connect (`server/server.js`). (3) Handlers for uncaught errors
  and rejected promises that log and exit cleanly, and a wrapper so an error in any
  async route reaches the error handler. (4) JSON logs with a request id; redact
  names, emails and tokens. (5) Finish requests in flight before stopping. (6) An
  error tracker for the server and the browser, with personal data scrubbed; extend
  the client's error boundary to cover the navbar, voice bar and guide
  (`client/src/App.jsx`). (7) An outside monitor on `/api/ready` and on Home.
- **Problem:** No health endpoint; `/api/status` answers 200 when the database is down;
  143 `console` calls; no error tracker; some routes can crash the process.
- **Value:** Problems are seen by the team before they are reported by a parent.
- **Use:** pino, pino-http, close-with-grace, Bugsink, Better Stack's free monitor.
- **Or:** GlitchTip (MIT) or Sentry's EU cloud in place of Bugsink.
- **Needs:** Nothing. Express 5 (OPS-005) makes step 3 automatic.
- **Effort:** M.
- **Risks:** Error reports can carry personal data: scrub before sending, and never
  attach request bodies from learner routes.
- **Done when:** Stopping the database turns `/api/ready` red and raises an alert
  within 5 minutes; a thrown error in a route appears in the tracker with a request id
  and no personal data.
- **Tests:** Integration tests for both endpoints; a test that a route which throws
  returns 500 and the process stays up.
- **Measure:** Uptime and error counts visible; time from fault to alert under 5
  minutes.

### - [ ] OPS-005 · Update vulnerable packages; move to Node 24 `P0` `S–M`

- **Do:** (1) Now, with no breaking change: mongoose 8.24.x, multer 2.5, express
  4.22.3, react-router-dom 7.18.7, i18next 26.7, firebase 12.19. (2) Next, one at a
  time with tests: nodemailer 10, cloudinary 2. (3) Node 24 on the server, in CI and
  in `engines`. (4) Then Express 5 with the official codemod. (5) Move `nodemon` to
  development dependencies. (6) Add `npm audit --omit=dev --audit-level=high` to CI,
  with a short written allow-list (`sharp` inside the AI packages, `exceljs`).
  (7) Renovate, with a one-day wait before new releases. (8) Upgrade MediaPipe to
  1.2.x as its own change, tested on the oldest reference device, because 1.2.2
  dropped the builds for older processors.
- **Problem:** 18 advisories on the server (3 critical) and 9 on the client; Node 20 is
  end of life.
- **Value:** Known holes closed, and a route to current libraries.
- **Use:** `npm audit`, Renovate, the Express codemod.
- **Or:** pnpm, whose defaults block install scripts. A bigger change; consider later.
- **Needs:** QA-001, so the tests can be trusted while upgrading.
- **Effort:** S for steps 1, 5 and 6; M for the rest.
- **Risks:** The AI worker's native packages are sensitive to the Node version: test
  it on the server before switching.
- **Done when:** `npm audit --omit=dev` shows no high or critical advisory outside the
  allow-list, and CI fails if a new one appears.
- **Tests:** The existing suites, plus a smoke test of the AI worker on Node 24.
- **Measure:** Count of high and critical advisories: 0 outside the allow-list.

### - [ ] SPD-001 · Delivery settings `P0` `S`

- **Do:** In Nginx and the build: (1) `http2 on;`. (2) Brotli files made at build
  time and served as static files; keep gzip as the fallback. (3) `Cache-Control`:
  `no-cache` for HTML; one year and `immutable` for the body-tracking files under a
  versioned path; translations fetched with the build's version in the address and
  cached for a year. (4) A real 404 for a missing file that has an extension, so
  `/sw.js` and `/manifest.webmanifest` stop returning the app's HTML. (5) Delete files
  nothing uses: `public/boy-reading.png`, `public/dashboardbg.png`, and the unused
  files under `client/src/assets` (confirm each with a search first). (6) Replace the
  1.4 MB `public/logo.png` share image with one under 150 KB.
- **Problem:** HTTP/1.1 only; gzip on every request; translations and tracking files
  re-checked on every visit; about 11 MB of unused files deployed.
- **Value:** Every visitor's first load gets faster for half a day's work.
- **Use:** Nginx; `vite-plugin-compression2` or a short script.
- **Or:** Let a CDN do the compression (SPD-002). Do both.
- **Needs:** Access to the server; a backup of the Nginx file first. Do not undo the
  `try_files` rules recorded in `DEPLOY.md`.
- **Effort:** S.
- **Risks:** A wrong `try_files` line breaks the prerendered pages: test the list of
  addresses in `DEPLOY.md` after the change.
- **Done when:** `curl` shows HTTP/2 and `content-encoding: br` on a script, the cache
  headers above, and a 404 for `/sw.js` (until SPD-007 adds a real one).
- **Tests:** A script in the repository that checks those headers against the live
  site after each deploy.
- **Measure:** First-load transfer size and time on a throttled phone profile, before
  and after.

### - [ ] QA-001 · Tests you can trust `P0` `S`

- **Do:** (1) Add a `test` script to `client/package.json` for the 27 `*.test.mjs`
  files and run it in CI. (2) The integration harness waits only 15 seconds for the
  server to start (`server/test/integration/harness.js`): wait up to 60 and poll. One
  local run failed in `admin-school.test.js` with the connection closed; find out
  whether the server crashed. (3) Fix `fileUrl` used without an import
  (`server/controllers/adminController.js:138`) and add a test for admin avatar upload.
  (4) The example in `server/test/integration/dev-server.js` uses port 5061, which
  Node's `fetch` and Chrome refuse: change it, and say that `DEMO_FILE` keeps two demo
  servers from overwriting each other's `server/tmp/demo.json`. (5) Fix the learner
  stars bug for Google sign-in (`client/src/pages/SubjectPage.jsx:26`). (6) Run `knip`
  once and remove what is dead.
- **Problem:** Client tests exist and never run; the server suite is sensitive to
  load; small known bugs.
- **Value:** A green build means something, which everything after this depends on.
- **Use:** `node --test`, knip.
- **Or:** Move client tests to Vitest. Not needed yet.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** None of note.
- **Done when:** CI runs server, AI and client tests; ten server runs in a row pass on
  CI.
- **Tests:** This item is tests.
- **Measure:** Flaky failures per 50 CI runs: 0.

### - [ ] CMP-001 · Erasure that is complete; retention `P0` `M`

- **Do:** (1) Extend `server/services/dataRights.js` to cover test attempts, teacher
  notes, class moves, messages, notifications, link requests, uploaded files, camera
  sessions, the AI question log and the sign-in account. (2) Add deletion, with the
  same 30-day grace, for parents, teachers, admins and whole organisations. (3) Write
  `docs/DATA-MAP.md`: every collection, why it exists, its key, how long it is kept.
  (4) Add time limits where none exist: raw answers, contact messages, camera
  sessions. (5) Lower-case the email on `StudentAnswer` and `StudentRound`, and
  backfill.
- **Problem:** Erasure misses several collections, and adults and organisations cannot
  delete their accounts at all.
- **Value:** A legal duty met, and a clean answer for a school's data-protection
  officer.
- **Use:** MongoDB TTL indexes; the existing daily job.
- **Or:** Erase by hand on request. It does not scale and cannot be shown to work.
- **Needs:** Nothing.
- **Effort:** M.
- **Risks:** Deleting too much: a teacher's record of a test should lose the child's
  identity and keep the totals.
- **Done when:** After erasing a learner who has data of every kind, no document
  anywhere holds their email or id.
- **Tests:** A "nothing left" test that walks **every** model looking for the learner,
  so a model added later cannot be forgotten.
- **Measure:** Collections covered by the nothing-left test: all of them.

### - [ ] CMP-002 · The trust pack `P0` `M`

- **Do:** Write and publish: (1) a data protection impact assessment; (2) a record of
  processing; (3) a data-processing agreement a school can sign; (4) a list of
  sub-processors (database, sign-in, images, hosting, email, payments, CDN); (5) a
  truth pass on the privacy policy, which must say that speaking questions in Chrome
  send audio to Google, what the AI Teacher logs and for how long, and that camera
  frames stay on the device; (6) consent records for learners under 16 in Ireland
  (FND-070); (7) a security page and `/.well-known/security.txt`; (8) a
  self-assessment against the UK Children's Code's 15 standards.
- **Problem:** Every credible competitor shows these. Learnigo has a policy and none
  of the rest.
- **Value:** Removes the most common reason a school says no. Needed for any sale.
- **Use:** The regulators' own templates (Irish DPC, UK ICO).
- **Or:** Buy a privacy seal. Costs more, and still needs these documents.
- **Needs:** CMP-001 for the retention facts; legal review before publishing.
- **Effort:** M, mostly writing. The owner's task, with drafting help.
- **Risks:** Writing something the product does not do. Every claim must point to code
  or a test.
- **Done when:** The documents are linked from the footer, and each claim in the
  privacy policy can be traced to code.
- **Tests:** A checklist in the repository that maps each claim to a file or a test.
- **Measure:** Time for a school to complete its data-protection review of Learnigo.

### - [ ] OPS-008 · Measure return and learning `P0` `M`

- **Do:** From Learnigo's own daily rollups (`LearnerDay`), with no third-party tool:
  (1) a daily job that writes platform figures: new learners; back on day 1, day 7 and
  day 30; learning days per learner per week; the north star in
  [FEATURE_IDEAS.md](FEATURE_IDEAS.md#25-how-to-know-it-is-working); rounds started
  and finished; reviews right first time; median minutes per visit by age band; visits
  inside quiet hours. (2) A page in the platform console (finishes SUP-021).
  (3) Definitions added to `server/utils/metrics.js`, and the two different meanings
  of "mastery" in the code reduced to one. (4) Leave out staff and demo accounts.
- **Problem:** Nothing measures whether children come back. The goal cannot be steered.
- **Value:** Every later item in this file can be judged by its effect.
- **Use:** A MongoDB aggregation job; the existing dashboard kit.
- **Or:** A product-analytics service. Ruled out for pages children use.
- **Needs:** Nothing. OPS-004 makes the job safe with two processes.
- **Effort:** M.
- **Risks:** Small numbers mislead: show counts beside every percentage.
- **Done when:** The console shows each figure by week, with its definition one click
  away.
- **Tests:** An integration test that builds a small history and checks each figure.
- **Measure:** A baseline for return on day 1, 7 and 30 exists within four weeks.

### - [ ] BIZ-004 · Ownership and licences in order `P0` `S`

- **Do:** The owner's task. (1) A signed assignment of rights from every contributor,
  and a written release from any employer whose time or email was used. (2) A register
  of everything third-party: fonts, sounds, the generated companion art and the terms
  of the services that made it, the voice model (Supertonic 3, OpenRAIL-M), GSAP
  (proprietary, free), PM2 (AGPL), wordfreq data (share-alike). (3) A generated
  third-party notices file. (4) **This repository is public and
  `server/package.json` says `"license": "ISC"`**, which reads as permission for
  anyone to reuse the server code. Decide on purpose: make the repository private, or
  add a clear licence file and set the field to `UNLICENSED`.
- **Problem:** Unclear ownership and an accidental open-source licence are the first
  things a buyer's or investor's review finds.
- **Value:** Protects the value of everything else in this file.
- **Use:** `license-checker` for the notices file.
- **Or:** None.
- **Needs:** Nothing.
- **Effort:** S of work; calendar time for signatures.
- **Risks:** Making the repository private breaks the GitHub Pages workflow, which is
  not the real deployment (OPS-003 replaces it).
- **Done when:** The assignments are signed and filed, and the licence state of the
  repository is deliberate.
- **Tests:** CI fails if a dependency with a licence outside an allowed list is added.
- **Measure:** Open ownership questions: 0.

---

## P1: high-impact core

### - [ ] SPD-002 · A CDN for static files `P1` `S`

- **Do:** Serve `/assets`, `/mediapipe`, `/locales`, and later `/voice`, from a CDN on
  its own hostname with no cookies. HTML and `/api` stay on the origin. Set the asset
  address at build time (Vite `base` or `renderBuiltUrl`). Keep worker scripts on the
  main hostname: a module worker cannot be loaded from another origin.
- **Problem:** Every file comes from one server, however far away the family is.
- **Value:** Faster loads abroad and on mobile; load taken off the server.
- **Use:** Bunny (EU-owned) or Cloudflare.
- **Or:** Put the whole site behind the CDN with `/api` passed straight through.
  Simpler to set up, but the API's traffic then crosses a third party.
- **Needs:** SPD-001.
- **Effort:** S.
- **Risks:** Cross-origin scripts need the right CORS header; the vision worker must
  stay same-origin.
- **Done when:** A script loads from the CDN hostname with a cache hit, and camera
  games still start.
- **Tests:** The header-check script from SPD-001, extended.
- **Measure:** Connection and download time from two distant test locations.

### - [ ] SPD-003 · Halve the first load `P1` `M`

- **Do:** (1) Split `translation.json` (242 KB, 4,026 strings) into namespaces: core,
  learn, camera games (935 strings today), grown-ups, public. Load `seo` only on
  public pages. Build one file per language already merged with the English fallback,
  so a Spanish user makes one request, not two (`client/src/i18n/i18n.js`).
  (2) Load Firebase only when someone presses "Continue with Google"
  (`client/src/context/AuthContext.jsx`). (3) Move to Motion's `LazyMotion` and `m`
  components, and use CSS or View Transitions for the page fade (`client/src/App.jsx`).
  (4) Replace the five icon sets in the first load with a small generated module
  holding only the icons used. (5) Use the variable Fredoka font in place of four
  weights.
- **Problem:** About 323 KB of script and 94 KB of translations (both gzip) arrive
  before the first screen works.
- **Value:** The first screen appears in roughly half the time on a school Chromebook.
- **Use:** i18next namespaces; `motion` 14; a build script.
- **Or:** Server-rendering the shell. Much more work for less gain here.
- **Needs:** SPD-008's size budget, so the gain holds.
- **Effort:** M.
- **Risks:** A missing namespace shows keys instead of words: add a test that every
  route's namespaces load.
- **Done when:** Script before the first screen ≤ 150 KB gzip; blocking translations
  ≤ 25 KB gzip.
- **Tests:** size-limit in CI; a browser test in two languages.
- **Measure:** Largest Contentful Paint on the reference Chromebook, before and after.

### - [ ] SPD-004 · Stop heavy chunks leaking `P1` `S`

- **Do:** (1) `client/src/components/dashboard/index.js` re-exports the charts, so
  about 45 chunks import recharts: move chart exports to their own entry and load them
  lazily. (2) Split `client/src/ar/catalog/games.js` into light metadata (ids, titles,
  groups) and the engines. `GamesPage.jsx`, `ProgressTab.jsx` and
  `ar/core/recommend.js` import metadata only. (3) Give each camera-game engine its
  own chunk, loaded when a game starts.
- **Problem:** The student dashboard pulls about 1.17 MB of script it does not use;
  the plain Games menu pulls the tracking code.
- **Value:** The two screens a child opens most get much lighter.
- **Use:** Dynamic `import()`; the `codeSplitting` groups already in `vite.config.js`.
- **Or:** None needed.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** A missed import brings the weight back: the budget in SPD-008 catches it.
- **Done when:** Opening the student dashboard fetches no camera-game engine and no
  chart code until a chart is shown.
- **Tests:** size-limit entries for those routes.
- **Measure:** Script fetched to open the student dashboard: down by about 1 MB.

### - [ ] SPD-005 · One API client with a cache `P1` `M–L`

- **Do:** (1) Create `client/src/api/client.js`: one base address, sign-in attached in
  one place, one error type, retries with back-off for reads, cancellation, and a key
  on every write. (2) One answer to an expired sign-in: ask again in place and return
  to the same screen. (3) Add a query cache. (4) Move areas over one at a time: the
  learner's round and Home first, then parent, teacher, school, platform. (5) Delete
  each old helper as its area moves; retire Redux when its two slices are gone.
  (6) A lint rule that forbids `fetch` outside `client/src/api/`.
- **Problem:** Raw `fetch` in 46 files; 11 helpers with three error styles; the base
  address worked out in 34 files; no cache.
- **Value:** Fewer spinners, consistent errors, and the base for SPD-006 and UX-007.
- **Use:** TanStack Query 5.
- **Or:** RTK Query, which is already installed. Fine for the cache; it has no offline
  queue.
- **Needs:** Nothing.
- **Effort:** M for the learner area, L for everything.
- **Risks:** A long migration with two systems alive: go area by area and delete as
  you go.
- **Done when:** The learner area has no direct `fetch`; an expired sign-in during a
  round asks again and resumes the round.
- **Tests:** Unit tests for the client; a browser test for expiry in a round.
- **Measure:** Requests per page change in the learner area; "could not load" screens
  per 1,000 visits.

### - [ ] SPD-006 · Never lose an answer `P1` `M`

- **Do:** (1) A local outbox (IndexedDB) for answers, round results and camera
  sessions, each with a unique key. `recordAnswer` in
  `client/src/hooks/useQuestionRound.js` writes there first. (2) Send on a timer, on
  `online`, and when the app starts. (3) On the server, remember each key for 72
  hours and return the first reply if it arrives again
  (`server/controllers/dashboardController.js`, `arController.js`). (4) Send one
  request per answer in place of today's two (`log-session` and `log-answer`).
  (5) Show a small "saved on this device" note while anything is waiting. Never show
  a child an error for this. (6) Keep each learner's outbox separate on a shared
  device.
- **Problem:** An answer is posted once and forgotten if it fails.
- **Value:** A child's work always counts, on a train or on school wifi.
- **Use:** Dexie; an idempotency collection with a time limit.
- **Or:** TanStack Query's paused mutations with a persister. Less code, harder to
  inspect.
- **Needs:** SPD-005 for the client.
- **Effort:** M.
- **Risks:** Counting twice. The key on the server is what prevents it; G-001 fixed a
  double-count once already.
- **Done when:** Ten questions answered with no network arrive exactly once each when
  it returns, and the round shows once in the history.
- **Tests:** A browser test in offline mode; a server test that the same key twice
  makes one record.
- **Status (2 Dec 2026):** built, not deployed. Client `client/src/utils/outbox.js` (per
  learner, `localStorage` rather than IndexedDB, capped at 2,000) behind the three
  logging thunks, with `OutboxNote`; server `middleware/idempotent.js` and
  `IdempotencyKey` (72-hour TTL) on log-session, log-answer and log-round. Tests:
  `client/src/utils/outbox.test.mjs`, `server/test/integration/outbox.test.js`. Not done:
  (4) one request per answer; camera sessions; a browser test in offline mode.
- **Measure:** Answers that arrive more than a minute late (the outbox at work);
  double-counted answers: 0.

### - [ ] SPD-007 · Installable, with an offline shell `P1` `M`

- **Do:** (1) A manifest: name, maskable icons, standalone display. (2) A service
  worker that precaches the app shell, the core styles, fonts and the current
  language. (3) Runtime caching: hashed files and tracking models cache-first;
  translations stale-while-revalidate; voice files cache-first with a size cap; the
  API network-only, except "what next" and the current round, which fall back to the
  last copy. (4) App routes fall back to the shell; public prerendered pages and
  `/api` do not. (5) Updates: the companion says a new version is ready, and it is
  applied between rounds, never during one. (6) Ask for persistent storage after
  install. (7) A kill switch: `/sw.js` is never cached, and can unregister itself.
- **Problem:** No manifest and no service worker: nothing opens without the network.
- **Value:** Repeat visits open at once; schools can install it on Chromebooks.
- **Use:** vite-plugin-pwa 2 with Workbox 7.
- **Or:** A hand-written worker. More control, more risk.
- **Needs:** SPD-001 (a real 404 for missing files), SPD-006.
- **Effort:** M.
- **Risks:** A stale worker serving an old app is the classic failure: the update
  prompt and the kill switch are not optional.
- **Done when:** After one visit, Home opens with the network off and a cached round
  can be played; Chrome offers to install it.
- **Tests:** A browser test: load, go offline, reload, play. An update test.
- **Measure:** Share of visits served from the cache; time to Home on a repeat visit.

### - [ ] SPD-008 · Budgets, reference devices, real-user speed `P1` `S`

- **Do:** (1) size-limit budgets on the first load and on the learner routes, failing
  the pull request. (2) Lighthouse in CI on Home, a round and the camera-games hub,
  signed in against the demo server, with a throttled phone profile. Today it checks
  only the public start page. (3) Send real loading and tap-response figures to
  Learnigo's own endpoint, with no cookie, by route and device class only. (4) Buy or
  borrow one low-cost school Chromebook and one low-cost Android tablet; write a
  monthly ten-minute checklist to run on them.
- **Problem:** Nothing stops the app getting slower, and nobody knows how it feels on
  a real school device.
- **Value:** Speed gains are kept.
- **Use:** size-limit, Sonda, Lighthouse CI (already in the repository), web-vitals 6.
- **Or:** A paid monitoring service. Not needed.
- **Needs:** OPS-008's console page to show the figures.
- **Effort:** S.
- **Risks:** Budgets set too tight get switched off: start from today's numbers and
  step down.
- **Done when:** A pull request that adds 30 KB to the first load fails CI.
- **Tests:** This item is tests.
- **Measure:** The budgets in
  [SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md#43-budgets-to-hold).

### - [ ] SPD-009 · Voice made ahead of time `P1` `M`

- **Do:** (1) A script (`server/scripts/voice/`) that walks every known line
  (question text, hints, feedback, `narration-phrases.json`, the `guide.*` strings,
  lesson steps) in every language, makes audio with the production voice, and writes
  `voice/<language>/<hash>.<ext>` plus a manifest. It only makes what is new.
  (2) `client/src/utils/narrator.js` works out the same hash and asks for the file
  first; it calls the speech server only for text that is not in the manifest.
  (3) The service worker caches the next few sentences of the current round.
  (4) Record which lines have been reviewed by a person (CNT-002).
- **Problem:** Each sentence is requested from one process that speaks one sentence at
  a time.
- **Value:** Voice starts at once and works offline; the speech process stops being a
  bottleneck.
- **Use:** The voices already in use (Supertonic 3, Kokoro); MP3 or AAC for the widest
  support; object storage and the CDN.
- **Or:** A second speech process. Treats the symptom.
- **Needs:** SPD-002 for delivery; object storage.
- **Effort:** M.
- **Risks:** A change of voice model remakes every file: the hash includes the model
  version so old and new can live side by side.
- **Done when:** In a bank round, no request goes to the speech server.
- **Tests:** A test that every question's lines have a file in every language.
- **Measure:** Time from question shown to voice start ≤ 300 ms at the 75th
  percentile; speech-server requests per round down by 90%.

### - [ ] LOOP-001 · One progression model `P1` `M`

- **Do:** G-101 as written, plus [Decision 8](ARCHITECTURE.md#decision-8-one-evidence-contract-for-every-activity).
  (1) `GET /api/learn/player`: one answer built from `StudentActivity`,
  `LearnerProfile`, `SkillMastery` and `StudentAchievement`. (2) One name for each
  thing: player level (from learning only, never minutes), world level, zone, area
  stars, trophies. (3) Define the evidence event and make the engine the only writer
  of mastery, level and unlocks. (4) Retire the duplicate counters, and settle the two
  meanings of "mastery" in `server/utils/metrics.js` and
  `server/services/learning/mastery.js`. (5) A one-page glossary for children,
  parents and teachers.
- **Problem:** Five kinds of "level" and three reward systems that do not agree.
- **Value:** The game adds up, and every later reward has one place to live.
- **Use:** The existing engine.
- **Or:** None: this is the spine.
- **Needs:** Nothing.
- **Effort:** M.
- **Risks:** Children's existing levels must not appear to drop: map old to new so
  nobody loses anything.
- **Done when:** Every screen shows the same names and numbers, from one endpoint.
- **Tests:** `server/test/integration/player.test.js`; a test that no learner's level
  falls in the migration.
- **Measure:** Screens reading progress from anywhere but `/api/learn/player`: 0.

### - [ ] LOOP-002 · The reward moment `P1` `M`

- **Do:** G-102, G-103 and G-105. (1) Rebuild
  `client/src/components/RoundComplete/`: the bar fills, stars land with `sfx.star`,
  and a card says what the child can now do, using
  `server/services/learning/evidence.js`. New badges appear here, not in a separate
  toast. One button: the next quest from `/api/learn/next`. (2) Inside a round:
  "three in a row!" with the rising pitch and particles from the camera games
  (`client/src/ar/core/feedback.js`). A miss never shows a penalty. (3) An occasional
  "golden moment" for a real comeback: earned, never random. (4) Hide the Practice /
  Warrior switch until a learner has finished a few rounds, and keep it out of
  adventures. (5) Keep keyboard focus inside the screen; Escape closes it.
- **Problem:** A round ends on "Play again" and "Back".
- **Value:** The moment a child most wants a reward becomes the best moment in the
  product.
- **Use:** canvas-confetti with reduced motion respected; the existing sound module.
- **Or:** A Rive celebration scene once LOOP-004 lands.
- **Needs:** LOOP-001.
- **Effort:** M.
- **Risks:** Too much celebration tires quickly: three intensities, the biggest saved
  for real milestones.
- **Done when:** The screen shows evidence, progress and one next step; it is calm
  with reduced motion; it passes an accessibility check.
- **Tests:** Component tests; a reduced-motion screenshot; axe.
- **Measure:** "Next quest" tapped on at least half of round ends; rounds per visit.
- **Status (2 Dec 2026):** built, not deployed, except (3) the golden moment. The round
  end shows what the child can do now (the engine's new `newlyMastered`), badges in
  place, and the first of `/api/learn/next` as the main button; focus stays inside and
  Escape goes back. "3 in a row!" (`components/Momentum`, `sfx.streak`). The Practice /
  Warrior switch waited for three finished rounds until 24 Dec 2026; a tester found "no
  warrior mode", so it shows from the first round again. Also built
  from the delight list: keys 1–9 and A–D answer, Space reads aloud, H gives a hint.
  Browser-checked; no component or axe test yet.

### - [ ] LOOP-003 · Today's adventure, one home `P1` `M–L`

- **Do:** (1) Make Home the one hub: fold the "Up next" card of the learner's
  dashboard into `client/src/pages/Home.jsx`. The dashboard keeps progress, badges and
  history. (2) `GET /api/learn/adventure` returns three stops: a warm-up of reviews
  that are due, the main round, and a choice of a camera game tied to today's skill or
  a discovery. Store it on `LearnerProfile`. An unfinished adventure waits; it never
  expires. (3) An end card: "That's a great place to stop", then "Pick tomorrow's
  quest" from two. (4) "Days you learned this week": seven dots that fill, three
  celebrated, nothing ever removed. (5) A text diet: no learner-facing sentence over
  eight words, and every one spoken.
- **Problem:** Two homes; no shape to a visit; no reason for tomorrow.
- **Value:** The core of the return loop
  ([FEATURE_IDEAS.md](FEATURE_IDEAS.md#2-the-return-loop)).
- **Use:** `server/services/learning/journey.js`, `actions.js`, `spacing.js`.
- **Or:** Quest board first (G-202) and the merge of homes later. Slower to feel.
- **Needs:** LOOP-001, LOOP-002.
- **Effort:** M–L.
- **Risks:** "Days you learned" drifting into a streak. The rule: no text or picture
  ever mentions a missed day.
- **Done when:** A learner lands on one home, plays three stops and is told it is a
  good place to stop.
- **Tests:** An integration test for the adventure with a fixed seed; a browser test
  of the whole visit; a test that no string in the feature mentions losing or missing.
- **Measure:** Adventures finished ≥ 70% of those started; return on day 7 against the
  baseline from OPS-008; median visit ≤ 15 minutes for under-9s.

### - [ ] LOOP-004 · A companion and a world that grow `P1` `L`

- **Do:** G-104, G-204, G-205 and G-206. (1) Rebuild the puppy as one rigged character
  with inputs for mood, talking and worn items
  ([Decision 7](ARCHITECTURE.md#decision-7-the-companion-becomes-a-rigged-character)).
  Its mouth follows the voice's loudness. (2) The child picks its name from a list.
  (3) Unlock rules in `server/config/learning.js`, earned only by skills mastered,
  reviews remembered, discoveries and misconceptions cleared. A new `Unlock` model
  records the item, the reason and the evidence. (4) A "my world" screen: dress the
  companion, place stickers in a scene. (5) Collections: skill cards that show their
  evidence, and a discovery journal. (6) The companion grows with mastery and is never
  sad or hungry.
- **Problem:** Nothing in Learnigo belongs to the child, and the video companion
  cannot change.
- **Value:** Ownership is the strongest safe reason to return.
- **Use:** Rive; an animator for about a week.
- **Or:** Layered pictures with CSS. Cheaper, stiffer.
- **Needs:** LOOP-001. An animator.
- **Effort:** L.
- **Risks:** Art that no longer matches the current puppy: rig the existing artwork in
  layers.
- **Done when:** A child can name the companion, earn an item by mastering a skill,
  and put it on.
- **Tests:** Unit tests for the rules, including one that fails if any rule mentions
  time, days in a row or minutes; a browser test of dress-up.
- **Measure:** Learners who customise in their first week ≥ 60%.

### - [ ] LOOP-005 · Grown-ups bring children back `P1` `M`

- **Do:** (1) A routine: the parent picks days and a time and gets the reminder
  themselves, by email first, later by web push to their own device. (2) The weekly
  email (PAR-070): the week in a few true sentences, one question to ask the child,
  one thing to do at home. (3) A proud-moment card after a real milestone, to share
  or show. (4) One tap for a teacher to celebrate a child (G-503). (5) Retry failed
  email: today only queued mail is retried (`server/services/consoleJobs.js`).
  (6) Limits on how often, and an unsubscribe for each kind.
- **Problem:** Nothing prompts a return, and prompting the child is not allowed.
- **Value:** The adults who choose Learnigo are the safe way back to it.
- **Use:** `server/services/digests.js`, `notify()`, the Outbox; `web-push` later.
- **Or:** A calendar file the parent adds. Do it too; it is an hour's work.
- **Needs:** OPS-008 for the facts; working email.
- **Effort:** M.
- **Risks:** Too many emails get muted: one weekly, plus routine reminders the parent
  chose.
- **Done when:** A parent sets a routine and receives it; the weekly email goes out
  with real content.
- **Tests:** Integration tests for the schedule, the content and the unsubscribe.
- **Measure:** Weekly email opens; learner visits within a day of a reminder.

### - [ ] LOOP-006 · The first five minutes `P1` `M`

- **Do:** (1) "Play now" with no account at `/play`: a short adventure with bundled
  sample questions and one camera game. Nothing is sent to the server. (2) The start
  page puts "Play now" first and "I'm a grown-up" second; the five role cards move
  behind the second. (3) After the demo: "Keep your stars: ask a grown-up", leading
  to the parent's sign-up, which creates the child's login. (4) Comfort set-up as
  three playful choices. (5) A signed-out visitor on a lesson page sees "Sign in to
  play" and is returned there afterwards
  (`client/src/components/ModulePlayer/ModulePlayer.jsx`; the pattern is in
  `Dashboard.jsx`). (6) The splash shows on the first visit only (G-604).
- **Problem:** A new child meets a splash, five role cards and a form. A signed-out
  visitor on a lesson sees "Could not load. Is the server running?".
- **Value:** A child plays within seconds, and the grown-up makes the account.
- **Use:** Existing rounds with a local question set.
- **Or:** A guest account on the server. More to secure and to clean up.
- **Needs:** Nothing.
- **Effort:** M.
- **Risks:** The demo must not look like the whole product: end it with what a real
  account adds.
- **Done when:** From the start page a child answers a question within 15 seconds and
  with no sign-in.
- **Tests:** A browser test of the path; a test that the demo makes no API call.
- **Measure:** Visitors who finish a first round; sign-ups that complete.

### - [ ] CNT-001 · Enough questions `P1` `L`

- **Do:** (1) Generators for maths that write questions in the bank's own format with
  skill and level tags: number facts, place value, time, money, fractions and
  multiplication, which the bank lacks entirely. Check each with the existing
  `audit.js` checks and the answer solver. (2) Word-list variants for literacy: the
  same skill with different words, chosen by letter pattern and word difficulty.
  (3) A no-repeat rule in `server/services/learning/round.js`: a question answered
  right is not shown again for 14 days unless it is a scheduled review. (4) Fill the
  gaps the audit admits: maths above level 5 (27 questions today), science above
  level 4. (5) A coverage report by skill and level that flags thin cells.
- **Problem:** 1,970 questions. One level of one module typically holds 20 to 50,
  which is two to five rounds.
- **Value:** Without this, nothing else in the return loop holds: a child will not
  come back to questions they have seen.
- **Use:** The bank's schema and audit scripts; wordfreq for word difficulty.
- **Or:** Buy or license a question bank. Check fit with the skill map first.
- **Needs:** CNT-002 for review of anything a model drafts.
- **Effort:** L.
- **Risks:** Generated questions that are correct and dull: mix contexts, and keep
  hand-written questions in every round.
- **Done when:** Every skill at levels 0–5 has at least 60 fresh questions, and the
  coverage report is green.
- **Tests:** Every generator's output passes all 12 audit checks; a property test that
  the stated answer is right.
- **Measure:** Repeat rate (answers on a question seen in the last 14 days, reviews
  aside) under 5%.

### - [ ] CNT-002 · A content pipeline with review `P1` `M`

- **Do:** One path for every new piece of content: (1) draft, by a person or by a
  model in a batch, in the question format; (2) automatic checks: the 12 audit checks,
  a solver that answers without seeing the key, duplicates, word level; (3) a second
  model reviews; (4) a person approves, edits or rejects in a queue in the platform
  console; (5) a numbered migration puts it live. Use it for new questions, for the
  17,108 templated narrations nobody has reviewed, and for the AI Teacher's 4,305
  draft packs, starting with the 200 most asked-about. Show a "reviewed" mark.
- **Problem:** Machine-written content is served unreviewed, and there is no queue for
  a person to review it.
- **Value:** Content can grow quickly without growing risk.
- **Use:** The Claude API in batches with structured outputs, on `claude-opus-5-5` to
  start; promptfoo for regression tests; the existing audit scripts.
- **Or:** A local model, as the pack factory does today. Free, and weaker at review.
- **Needs:** Nothing. No child's data is involved.
- **Effort:** M.
- **Risks:** A reviewer who approves without reading: sample approved items for a
  second check.
- **Done when:** A new question goes from draft to live through the queue, with who
  approved it recorded.
- **Tests:** The pipeline's checks have their own tests; a regression set for prompts.
- **Measure:** Share of served content that a person has reviewed: 100% for the bank.

### - [ ] UX-001 · Phone and layout pass on learner screens `P1` `S`

- **Do:** The findings in
  [FEATURE_IDEAS.md](FEATURE_IDEAS.md#1-what-the-learners-screens-are-like-today).
  (1) In a round on a phone, hide the navbar and shrink any banner to a dot. (2) World
  cards stack, or scroll sideways with snapping, below 480 px. (3) The no-voice
  caption panel becomes compact and never covers the main button. (4) Fix the cut-off
  third button in the dashboard's welcome card on desktop. (5) Check each screen at
  1.5× text size and in German.
- **Problem:** On a phone a third of the screen is taken before the question; the
  first screen looks cramped.
- **Value:** The question owns the screen.
- **Use:** CSS only.
- **Or:** None.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** None of note.
- **Done when:** Screenshots at 360, 390, 768 and 1280 px show no cut-off text and no
  covered button.
- **Tests:** Screenshot tests at those sizes (QA-002).
- **Measure:** Share of the phone screen given to the question: from about 60% to
  about 85%.

### - [ ] OPS-003 · Ship from CI, with rollback and staging `P1` `M`

- **Do:** (1) CI builds the client and packages a release. (2) A deploy user that is
  not `root` copies it to a new folder on the server, runs numbered migrations,
  switches a link, reloads, and checks `/api/ready`. If the check fails, the link
  switches back. (3) Keep five releases. (4) A staging copy with its own database.
  (5) Remove the GitHub Pages "deploy" workflow, which is not the real deployment.
  (6) A lock so two deploys cannot run at once.
- **Problem:** Deploys are by hand, as `root`, build on the production server, cause
  downtime, and cannot be undone.
- **Value:** Shipping stops being risky, so it can happen more often.
- **Use:** GitHub Actions; PM2 reload. Kamal 2 when a second server arrives.
- **Or:** Kamal now. More to learn at once.
- **Needs:** OPS-002 (`/api/ready`), OPS-004 for a reload with no pause.
- **Effort:** M.
- **Risks:** The AI worker's native packages must be installed on a matching system:
  install them on the server per release, or build on the same OS image.
- **Done when:** A merge to main reaches staging by itself, production with one
  approval, and a bad release rolls back.
- **Tests:** A deliberate failing release in staging rolls back.
- **Measure:** Downtime per deploy: 0. Time to roll back: under a minute.

### - [ ] SEC-005 · Safe uploads `P1` `S`

- **Do:** In `server/middleware/upload.js`: (1) decide the type from the file's first
  bytes, not from what the browser says; (2) allow PNG, JPEG, WebP and PDF only;
  (3) store under a random name with a fixed extension; (4) per-address and global
  limits on contact attachments, plus a hidden-field trap for bots; (5) serve with
  `Content-Disposition: attachment` and `nosniff`. Also fix the upload links, which
  the documented Nginx file does not serve.
- **Problem:** The type and extension are trusted from the browser, and anyone can
  write 10 MB files to the server's disk.
- **Value:** Closes a route to stored script and to a full disk.
- **Use:** `file-type`; object storage (OPS-004).
- **Or:** Remove attachments from the public contact form.
- **Needs:** Nothing.
- **Effort:** S.
- **Risks:** None of note.
- **Done when:** An HTML file renamed to `.png` is refused.
- **Tests:** Integration tests with disguised files and with the limits.
- **Measure:** Refused uploads logged by reason.

### - [ ] SEC-006 · Trust nothing the browser sends `P1` `S–M`

- **Do:** (1) `mongoose.set('sanitizeFilter', true)`. (2) Escape user text before it
  goes into `$regex` (five places in `adminController.js`, `teacherController.js` and
  `superadminController.js`). (3) Schemas on the auth and learner-logging routes:
  emails must be strings, minutes are capped, XP is worked out on the server. (4) For
  graded questions the server checks the answer itself with
  `server/utils/scoreAnswer.js`, not the browser's word. (5) Generic messages on 500
  replies (`server/utils/questionController.js`).
- **Problem:** Operator injection is possible in places, and scores are asserted by
  the client.
- **Value:** Progress numbers that can be believed, which parents and teachers rely on.
- **Use:** Zod 4.
- **Or:** express-validator, already used in five files. Fine; choose one.
- **Needs:** Nothing.
- **Effort:** S–M.
- **Risks:** A too-strict schema rejects real answers: log rejections for a week
  before enforcing.
- **Done when:** A request with an object where an email should be is refused; a
  forged "correct" for a wrong answer is recorded as wrong.
- **Tests:** Integration tests for each case.
- **Measure:** Requests refused by a schema, by route.

### - [ ] PUP-001 · The puppy's story and how it grows `P1` `S–M`

- **Do:** The storyline in [FEATURE_IDEAS.md](FEATURE_IDEAS.md#26-the-storyline-grow-your-puppy).
  (1) A story bible in `docs/learning/PUPPY-STORY.md`: the five stages, the four powers
  (Listen, Read, Write, Speak), the 36 chapters (3 worlds × 4 skills × 3) and what the
  puppy learns in each, the puppy's look at each stage, and tone rules (never sad, hungry,
  guilty or needy; never "I missed you"). (2) Growth rules in `server/config/learning.js`
  on top of LOOP-001: the stage comes from skills mastered, each power from mastery in its
  skill area. (3) A `CompanionState` per learner (stage, powers, chapters opened), always
  recomputable from the evidence. (4) `GET /api/learn/companion`: stage, powers, chapters
  open, and the next step ("Master 2 more skills to grow"). (5) Time away changes nothing;
  after a gap the puppy wakes from a nap and recaps the last chapter.
- **Problem:** The puppy is decoration. Nothing is unfinished and nothing grows, the two
  strongest safe reasons to come back.
- **Value:** A character that is the child's own and a story they want to see the end of;
  growth a parent can see too.
- **Use:** The LOOP-001 progression engine and the `Unlock` model from LOOP-004.
- **Or:** Growth from stars. Simpler, but it rewards quantity, not learning.
- **Needs:** LOOP-001. The owner approves the bible.
- **Effort:** S–M.
- **Risks:** Thresholds too slow (no growth in week one) or too fast (nothing left by
  month two). Aim for the first stage change in the second or third visit; tune on the
  demo learners.
- **Done when:** Stage and powers come only from evidence; thirty days away leave them
  unchanged; the bible is approved.
- **Tests:** Unit tests for the rules, including the LOOP-004 guard that fails if any
  rule reads dates, days in a row or minutes; an integration test that a learner away
  for 30 days has the same stage and powers.
- **Measure:** New learners whose puppy grows in their first week ≥ 70%.
- **Status (2 Dec 2026):** built, not yet deployed. The bible is written
  ([docs/learning/PUPPY-STORY.md](../learning/PUPPY-STORY.md)); rules in
  `server/config/learning.js` (`puppy`) and `server/services/learning/puppy.js`; state in
  `PuppyState` (in the learner's export and erasure); API `GET /api/learn/puppy`,
  `PUT /api/learn/puppy/name`, `POST /api/learn/puppy/seen`. Tests:
  `server/test/puppy.test.js` (including the no-time guard) and
  `server/test/integration/puppy.test.js`. The thresholds still need tuning on real data.

### - [ ] PUP-002 · Story pictures and clips, generated and reviewed `P1` `M`

- **Do:** Extend the existing pipeline in `tools/companion/` (`replicate.mjs`,
  `generate.mjs`, `poses.mjs`, `plates.mjs`, the matte scripts, `selection.json`).
  (1) A `story.json` spec: per scene its id, stage, prompt, reference images, seed and
  size. (2) Pictures with the puppy: `prunaai/p-image-edit`, always edited from the
  approved reference puppy (`.work/home.png`) and the stage's approved still, so it is
  the same dog in every picture. Backgrounds and props: `prunaai/z-image-turbo`, which is
  text-only, so never for the puppy itself. (3) Clips: `prunaai/p-video` image-to-video
  from approved stills, first and last frame set, 5 seconds, 720p, no audio; a draft pass
  first ($0.005 a second), then the final ($0.02 a second). (4) Copy every output
  straight away: Replicate deletes API outputs after one hour. Keep a sidecar JSON per
  take (model, prompt, seed, prediction id, cost). (5) Contact sheets for review; only
  takes approved in `selection.json` reach the site, encoded as today (480 px web video,
  a poster still, WebP stills). (6) A `--budget` flag that stops a run when the estimate
  passes it, and a `--plan` dry run that prints scenes and cost without calling the API.
  (7) No words inside pictures or clips, so one set serves all 14 languages; narration
  comes from the voice files (SPD-009).
- **Problem:** Growth stages and 36 chapters need hundreds of consistent pictures and
  clips; by hand that is months of an illustrator.
- **Value:** The whole story for roughly $60–100 of generation (estimate below) plus review
  time, and repeatable when the story changes.
- **Use:** Replicate, with the three PrunaAI models above (prices from the model pages,
  December 2026). The token is `REPLICATE_API_TOKEN` in the developer's own environment
  only: never in the repository, CI, the server's `.env` or a log. Rotate any token
  that has been pasted into a chat or ticket.
- **Or:** `google/nano-banana` for edits, which `plates.mjs` uses today: compare both on
  ten scenes and keep the better. An illustrator for the five stage portraits only.
- **Needs:** Nothing to start the tooling; final art needs PUP-001's bible.
- **Effort:** M.
- **Risks:** (1) The puppy drifts (colour, markings, breed): always edit from the approved
  reference, and reject takes that melt or turn away, as `selection.json` already
  records. (2) `p-video` is weak at multi-scene stories and extreme motion (its own model
  page): one scene and a small move per clip. (3) Licences: Replicate's terms give us
  the outputs; `z-image-turbo` is Apache 2.0 per its page; no licence is shown for
  `p-image-edit` or `p-video`, so confirm with PrunaAI before launch. (4) Replicate's
  terms forbid passing outputs off as made by people: say on the About page that the
  pictures are made with AI tools and checked by the team. (5) Nothing about a child
  ever goes to Replicate: no name, photo, voice or drawing. The child's name appears in
  the app as text and voice only.
- **Done when:** One chapter (three stills, one clip) is generated, reviewed and on the
  site, with its run log and cost recorded, and a second run with the same seeds gives
  the same result.
- **Tests:** The `--plan` dry run in CI on `story.json`; a validator that fails a scene
  with no reference, seed or size.
- **Measure:** Cost and takes per approved scene.
- **Status (2 Dec 2026):** tooling done (`tools/companion/story.mjs`, `story.json`,
  `story-selection.json`, `sheet.py`, `story-export.py`) and everything generated and
  reviewed: 4 grown stages, 108 chapter pictures, 36 chapter clips, 3 contest scenes
  and clips, 4 growth moments, 40 companion moves. About $10. Web-ready files are in
  `tools/companion/.work/story/export/` (git-ignored). Still open: confirm the PrunaAI
  licences; a CI check of `--plan`.
- **Cost estimate:** stages: 5 × (stills about $0.25 + 12 clips × 5 s × 3 takes × $0.02 =
  $3.60) ≈ $20. Chapters: 36 × (4 stills × 4 takes × $0.01 + backgrounds $0.04 + 2 clips
  × 5 s × 3 takes × $0.02) ≈ $29. Contests ≈ $5. Drafts and retries roughly double it.

### - [ ] PUP-003 · The puppy grows on screen `P1` `M`

- **Do:** (1) For each of the five stages, generate the companion set the site already
  uses (`tools/companion/clips.json`: idle, hello, cheer, talk, comfort, sleepy, point,
  look left and right, walk, stand up, sit down), each stage edited from the one before
  so it is clearly the same dog, older and bigger. (2) A growth moment: a short clip of
  the puppy growing, then a card saying what it learned and which skills the child
  mastered. (3) The companion loads only the current stage's clips. (4) Worn items from
  LOOP-004 are drawn as overlays in "my world" and the reward moment, not baked into
  video, so items do not multiply the clips.
- **Problem:** Today there is one puppy, one size, forever.
- **Value:** Progress the child can see and feel every time the app opens.
- **Use:** The PUP-002 pipeline; the existing companion player and matte.
- **Or:** A Rive rig ([Decision 7](ARCHITECTURE.md#decision-7-the-companion-becomes-a-rigged-character),
  as first planned): smoother items and moods, but it needs an animator.
- **Needs:** PUP-001, PUP-002.
- **Effort:** M.
- **Risks:** Weight: about 12 clips per stage. Keep a stage at 2 MB or less, load it after
  the first screen, cache it offline (SPD-007); the growth clip loads only when due.
- **Done when:** A demo learner who reaches a stage sees the growth moment, and the grown
  puppy everywhere the companion appears.
- **Tests:** A browser test of the growth moment; a size check per stage in the budget
  job (SPD-008).
- **Measure:** New learners who reach their first growth moment within three visits ≥ 70%.
- **Status (2 Dec 2026):** built, not yet deployed. Clip sets for s2 to s5 in
  `client/public/companion/<stage>/`; the companion plays the learner's stage
  (`client/src/companion/CompanionStage.jsx`); the growth moment is
  `client/src/puppy/GrowthMoment.jsx`, shown on "My puppy" (`/puppy`) and announced by a
  shortcut on Home. Worn items (LOOP-004) are not built. Browser-checked on phone and
  desktop; no automated browser test yet.

---

## P2: advanced features and experience

From here on each item is written in five lines. The same twelve facts are there,
grouped. Expand an item to the full form above before starting it.

### - [ ] UX-002 · One design system, three looks, dark mode `P2` `L`

- **Do:** G-601, G-302, G-303, G-606. Extend the `--d-*` tokens to the learner side;
  replace the 685 hard-coded colours and 46 z-index values area by area; one Dialog,
  one Sheet, one Button; layout routes for learner, grown-up and public areas; token
  sets for Playful, Quest and Focus; dark mode. Retire `/admin-dashboard`,
  `/superadmin-classic` and the `components/Admin` kit.
- **Problem · value:** Two kits and two of each console double the upkeep, and the
  learner side cannot be themed. One system makes every later screen cheaper.
- **Use · or:** CSS variables, Style Dictionary, Base UI for dialogs and menus · or
  keep plain CSS and only add tokens (do this first in any case).
- **Needs · effort · risks:** LOOP-001 for the names · L · visual regressions, so do it
  behind screenshot tests (QA-002).
- **Done when · tests · measure:** No hard-coded colour outside the token files; both
  legacy consoles removed · screenshot tests in three looks · CSS shipped, and the
  count of distinct colours.

### - [ ] UX-003 · Accessibility programme `P2` `M`

- **Do:** FND-091, G-605. axe on 15 key screens in CI; `eslint-plugin-jsx-a11y`; one
  focus-trapped dialog (29 files declare a dialog, one traps focus); a skip link in
  the app layout; bring back scrollbars; fix 22 clickable `div`s and 16 files that
  remove outlines. Camera games read the learner's Comfort settings
  (`client/src/ar/core/settings.js` keeps its own). Add colour tints, a reading ruler
  and `forced-colors` support. Comfort suggestions that the child can accept or
  decline. Draft an accessibility statement.
- **Problem · value:** Strong settings, uneven basics, no automated checks. This is the
  product's promise, and schools ask for a statement.
- **Use · or:** axe-core with Playwright · or a paid audit, later, on top.
- **Needs · effort · risks:** QA-002 · M · automated checks find about a third of
  problems, so add a manual keyboard and screen-reader pass.
- **Done when · tests · measure:** No serious axe finding on the 15 screens; every
  flow works by keyboard · axe in CI · findings by severity over time.

### - [ ] UX-004 · World maps and story `P2` `L`

- **Do:** G-201, G-203. Each world card opens a map: zones are stages, stops are
  skills, and the engine opens stops (`/api/learn/journey`).
  `client/src/components/journey/JourneyMap.jsx` becomes clickable and `/subject/:s`
  folds into it. Short chapter cards with the companion, always skippable, in all 14
  languages. Chapters open with progress, never with the date.
- **Problem · value:** Progress is a table of circles. A place and a story are the
  strongest moderators of gamification in the research.
- **Use · or:** SVG and CSS, with Rive scenes for chapters · or a canvas engine, only
  if the maps outgrow SVG.
- **Needs · effort · risks:** LOOP-001, LOOP-004 · L · art and translation load, so
  start with one world.
- **Done when · tests · measure:** One world is explorable end to end · browser test,
  keyboard path through the map · share of rounds started from the map.

### - [ ] UX-005 · Motion and sound system `P2` `M`

- **Do:** Page changes with View Transitions in place of the fade in
  `client/src/App.jsx`; a world card grows into its round. Finish the sound pass
  (G-105): optional music per world, quieter under the voice, off in the Focus look.
  A light buzz on Android for a right answer. Every motion goes through the one calm
  gate (`useCalmMotion`).
- **Problem · value:** Motion is good in places and uneven across them. Coherent
  motion is most of what "wow" means.
- **Use · or:** React 19.3 `<ViewTransition>`, Motion 14 · or keep `AnimatePresence`.
- **Needs · effort · risks:** SPD-003 (Motion upgrade), React 19.3 · M · motion
  sickness, so the reduced-motion path is tested as carefully as the full one.
- **Done when · tests · measure:** Page changes use one mechanism and are still with
  reduced motion · screenshot tests in both modes · tap-response time unchanged.

### - [ ] UX-006 · Command palette and keys `P2` `S`

- **Do:** Mount the `CommandPalette` that already exists (today only in the dev
  gallery) in the grown-ups' dashboard shell, with a registry of actions per role and
  a "?" help sheet. In rounds: 1–4 answer, space reads aloud, H gives a hint.
- **Problem · value:** A finished component is unused, and power users have no fast
  path. Keys also help children who use switches or a keyboard.
- **Use · or:** The existing component · or cmdk.
- **Needs · effort · risks:** Nothing · S · keys must not fire while typing an answer.
- **Done when · tests · measure:** The palette opens with one shortcut in all four
  dashboards · component tests · palette uses per active adult.

### - [ ] UX-007 · Live updates instead of polling `P2` `M`

- **Do:** One event stream per signed-in tab (`GET /api/events`). The server sends
  "this changed"; the page refetches through the cache. Replace the polls: social
  inbox (8–45 s), unread counts (25 s), family dashboard (60 s). Set
  `X-Accel-Buffering: no` and a long read timeout in Nginx.
- **Problem · value:** Every open tab polls every few seconds. Updates become instant
  and the load falls.
- **Use · or:** Server-Sent Events · or WebSockets if a live class quiz needs two-way
  traffic.
- **Needs · effort · risks:** SPD-001 (HTTP/2), SPD-005, SEC-007 (cookies:
  `EventSource` cannot send headers) · M · held connections on one process, so cap
  them and fall back to slow polling.
- **Done when · tests · measure:** A team bar moves within a second of a team-mate's
  answer · integration test with two clients · polling requests per active minute.

### - [ ] AIX-002 · Read-along `P2` `M`

- **Do:** The voice build (SPD-009) also writes word timings per file. Captions in
  `client/src/components/VoiceBar/` light up each word as it is spoken; tap a word to
  hear it; an option to show syllables. Where no aligner covers a language, estimate
  timings from word length.
- **Problem · value:** Text and voice are not tied together. Following along is core
  support for a struggling reader.
- **Use · or:** Qwen3-ForcedAligner or Montreal Forced Aligner at build time · or the
  browser's own timing event, which has limited support.
- **Needs · effort · risks:** SPD-009 · M · timings that drift look worse than none, so
  check a sample by ear in each language.
- **Done when · tests · measure:** In English, highlight and voice stay within about
  150 ms · a timing test on sample files · use of "Read to me" and of word taps.

### - [ ] AIX-003 · Speaking on the device `P2` `L`

- **Do:** A spike first: run Whisper base and Moonshine in a worker on the reference
  devices and record speed, memory and download size. If it is usable: `useSpeech`
  tries the on-device model, then the browser's recogniser with on-device mode
  requested, then typing or choosing. Score with the existing keyword groups. A
  recogniser may confirm a right answer; it may never mark a child wrong by itself.
- **Problem · value:** Speaking works only where the browser has a recogniser, and in
  Chrome the audio goes to Google. This fixes reach and privacy together.
- **Use · or:** transformers.js 4 with an ONNX model · or stay with the browser's
  recogniser and declare it clearly.
- **Needs · effort · risks:** SPD-007 to cache the model · L · too slow on school
  Chromebooks; if so, ship for capable devices only and keep the fallback.
- **Done when · tests · measure:** A speaking question works in Safari with the
  network tab showing no audio upload · recorded-audio tests · share of speaking
  questions answered by voice, by browser.

### - [ ] AIX-005 · Camera games count `P2` `M`

- **Do:** G-401, G-402. Map phonics and counting games to skills and send their
  results as lower-weight evidence (`client/src/ar/core/journey.js`,
  `server/controllers/arController.js`). Move camera-game badges and rank to the
  server and the one player level. Offer a related camera game after a round.
  Translate the in-game prompts that are hard-coded in English
  (`client/src/ar/engines/asks.js`, `cueEngine.js`).
- **Problem · value:** About 70 games earn the child nothing in the main game, and
  their prompts are English only.
- **Use · or:** The evidence contract from LOOP-001 · or none.
- **Needs · effort · risks:** LOOP-001 · M · weight too high lets a game inflate
  mastery, so start low and compare with round results.
- **Done when · tests · measure:** A phonics game moves the same skill as a phonics
  round · integration test for the evidence · share of learners who play both in a
  week.

### - [ ] AIX-006 · Better scheduling of reviews and difficulty `P2` `M`

- **Do:** (1) Learn each question's difficulty from first-try answers with an Elo
  update. (2) Schedule reviews with FSRS in place of the fixed 0/1/3/7/14/30 days.
  Run both in shadow first: compute the new values, serve the old ones, and compare
  how well each predicts the next answer on the logged data. Switch only if the new
  one predicts better. `LearningDecision` records which policy made each choice.
- **Problem · value:** Every threshold in the engine is a chosen number that has not
  been tested against data.
- **Use · or:** Own Elo code, ts-fsrs (needs Node 24) · or Bayesian Knowledge Tracing,
  which needs more data per skill.
- **Needs · effort · risks:** OPS-005, OPS-008, real usage data · M · too little data
  to tell, so set a minimum sample before deciding.
- **Done when · tests · measure:** A written comparison on real data decides it ·
  replay tests on a fixed log · reviews right first time inside 80–90%.

### - [ ] AIX-007 · Help for teachers `P2` `M`

- **Do:** TCH-026. Draft three variants of a question at three levels; draft a
  translation; all drafts go to the teacher to edit, then through the normal review.
  "Who needs me today": three children and why. Group learners by a shared mistake.
  One task that gives each child their own level.
- **Problem · value:** Teachers' time is the scarce thing. This is what a tutor pays
  for.
- **Use · or:** The pipeline from CNT-002 · or templates only, with no model.
- **Needs · effort · risks:** CNT-002 · M · a wrong draft that a teacher trusts, so
  label drafts and require an edit or an explicit accept.
- **Done when · tests · measure:** A teacher makes a three-level task in under two
  minutes · integration tests · drafts accepted, edited and rejected.

### - [ ] AIX-008 · Misconception coach; patterns to watch `P2` `M`

- **Do:** After the same wrong idea twice, show a short drawn explanation of that
  exact idea, using the question's `distractor_insight` and the AI Teacher's board.
  Read the `analysis.dyslexia_marker` tag (filled on 452 questions, read by nothing)
  to show parents and teachers patterns such as letter swaps, worded as "something to
  watch", with what to try at home. Never the word "diagnosis" or "screening".
- **Problem · value:** The engine detects misconceptions and the product barely uses
  them.
- **Use · or:** Existing data and the board renderer · or text-only explanations.
- **Needs · effort · risks:** AIX-001 · M · a pattern read as a diagnosis, so the
  wording gets a specialist's review.
- **Done when · tests · measure:** A repeated mistake triggers its explanation · unit
  tests for the rules · the same misconception recurring after an explanation.

### - [ ] SEC-007 · Sign-in in cookies, with real sign-out `P2` `M–L`

- **Do:** Move all five roles from tokens in `localStorage` to `httpOnly`, `Secure`,
  `SameSite=Lax` cookies. Short access tokens with refresh tokens kept on the server;
  a sign-out endpoint that revokes them; an Origin check and a custom header against
  cross-site requests. One role at a time.
- **Problem · value:** 30-day tokens that renew without limit, readable by any script
  on the page, and no way to sign a device out.
- **Use · or:** In-house, on the staff-session pattern in
  `server/services/staffAuth.js` · or Better Auth, when DATA-001 is done.
- **Needs · effort · risks:** SEC-004 · M–L · signing everyone out during the switch,
  so accept both for one release.
- **Done when · tests · measure:** No token in `localStorage`; "sign out everywhere"
  works · integration tests per role · sessions revoked on request.

### - [ ] DATA-002 · One source of truth for organisations `P2` `M`

- **Do:** FND-016. Write an organisation in the organisations database only. The
  platform console reads it from there; platform-only fields (plan, flags) live in
  their own collection keyed by the organisation's id. Remove the dual writes in
  `server/controllers/adminController.js` and `superadminController.js`. A one-off
  script reports and repairs any drift first.
- **Problem · value:** Two copies written without a transaction can disagree.
- **Use · or:** A migration script · or keep both and add a nightly repair job.
- **Needs · effort · risks:** OPS-001 · M · console queries that assumed the mirror.
- **Done when · tests · measure:** One model, one write path · the existing admin and
  platform tests · drift found by the report: 0.

### - [ ] DATA-003 · Indexes, paging, lighter writes, migrations `P2` `M`

- **Do:** Indexes: `Student.email` and a unique `{orgId, email}`,
  `Organization.adminUid`, the platform organisation's `adminOrgId`, `StudentRound`
  `{email, completedAt}`. Page every admin and teacher list. Stop reading a learner's
  whole history for each stats call (`dashboardController.js`). One write and one
  event per answer, with rollups made by a job. One content route built from the
  registry in place of 12 copied files. A migration runner with a version table.
- **Problem · value:** 482 reads against 81 limits, missing indexes on hot paths, four
  writes per answer, hand-run migrations with no record.
- **Use · or:** migrate-mongo · or the existing script pattern plus a version
  collection.
- **Needs · effort · risks:** OPS-004 for the job · M · building indexes on a live
  database, so build them in the background.
- **Done when · tests · measure:** No unbounded list endpoint; slow-query log clean ·
  tests for paging · 95th-percentile API time by route.

### - [ ] OPS-004 · Safe with two processes `P2` `M`

- **Do:** Rate limits, the sign-out list and the staff lockout in MongoDB. One
  scheduler holding a database lease, replacing `jobs.js`, `scheduler.js` and the bare
  timer in `server/routes/teacherTests.js`. Uploads in object storage. Retry failed
  email. Then run two processes.
- **Problem · value:** State in one process's memory blocks reloads without a pause
  and any growth.
- **Use · or:** rate-limiter-flexible with its Mongo store, croner · or Redis, which
  nothing else needs.
- **Needs · effort · risks:** OPS-002 · M · two schedulers running the same job, which
  the lease prevents and a test must prove.
- **Done when · tests · measure:** Two processes serve traffic and each job runs once ·
  a test that starts two schedulers · duplicate job runs: 0.

### - [ ] OPS-006 · Runbooks and shared access `P2` `S`

- **Do:** Write the five runbooks: deploy, roll back, restore, rotate a secret, handle
  a data-rights request. A second person with server and database access. Secrets in
  a manager or encrypted in the repository. A deploy user that is not `root`.
- **Problem · value:** One person holds the knowledge and the keys.
- **Use · or:** SOPS with age · or a hosted secrets service's free tier.
- **Needs · effort · risks:** OPS-003 · S · none of note.
- **Done when · tests · measure:** The second person completes a deploy and a restore
  from the runbooks alone · a dated drill · people able to deploy: 2.

### - [ ] OPS-007 · Make the documents true again `P2` `S`

- **Do:** `docs/design-guide.md` still says there are no tests, one Redux slice per
  collection, and that Background3D runs everywhere. `DEPLOY.md` names a seed command
  that does not exist and 7-day tokens. The camera-game count is stated three ways.
  `server/.env.example` should list every variable the code reads. Link this folder
  from `docs/todo/README.md`.
- **Problem · value:** A coding agent or a new developer follows the guide and is
  misled.
- **Use · or:** A script that lists `process.env` uses and compares them with the
  example file.
- **Needs · effort · risks:** Nothing · S · none.
- **Done when · tests · measure:** The env check runs in CI · that check · stale claims
  found in review: 0.

### - [ ] QA-002 · Journeys tested in a browser `P2` `M`

- **Do:** FND-092. One journey per role against the demo server: a child plays an
  adventure, a parent links a child and reads a report, a teacher sets a task, an
  admin imports a roster, the platform operator suspends a school. A fake camera feed
  for one camera game. Screenshots at phone and desktop size. Reduced-motion and
  offline variants.
- **Problem · value:** No test opens a browser, so layout, sign-in expiry and offline
  behaviour are checked by hand or not at all.
- **Use · or:** Playwright with axe · or Vitest browser mode for component-level
  tests, in addition.
- **Needs · effort · risks:** QA-001 · M · flaky tests, so each waits on events and
  never on timers.
- **Done when · tests · measure:** Five journeys run on every pull request in under
  ten minutes · these tests · bugs that reach production per release.

### - [ ] QA-003 · Types and schemas at the seams `P2` `M`

- **Do:** Schemas, written once, for API requests, the evidence event and the question
  format. Turn on JavaScript type checking with JSDoc for `client/src/api/`, the two
  copies of `scoreAnswer.js`, and new modules. Move the answer checker into one shared
  module both sides import, ending the copy that a parity test holds together.
- **Problem · value:** Most cross-side bugs happen where client and server must agree.
- **Use · or:** Zod 4, TypeScript 7 as a checker only · or a full move to TypeScript,
  which is not worth it.
- **Needs · effort · risks:** SPD-005 · M · a wave of type errors, so check file by
  file.
- **Done when · tests · measure:** The checked files pass in CI and there is one answer
  checker · the type check · seam bugs per quarter.

### - [ ] BIZ-001 · Billing that works `P2` `M`

- **Do:** FND-031, FND-032. Replace the hand-rolled `fetch` calls in
  `server/services/billing/stripe.js` with the official SDK. Test the whole path in
  Stripe's test mode: checkout, the customer portal, a failed payment, a refund, and
  the webhook writing entitlements. Invoices for schools. Enforce limits. Register for
  EU VAT or use a seller of record for tutors.
- **Problem · value:** The code describes itself as untested against live Stripe.
  Nothing can be sold until it works.
- **Use · or:** Stripe Billing, Tax and Invoicing · or Paddle for tutors only.
- **Needs · effort · risks:** A decision on prices; BIZ-004 · M · tax handled wrongly,
  so take an accountant's advice.
- **Done when · tests · measure:** A test tutor upgrades, is charged, and gains the
  modules; a failed payment removes them after the grace period · webhook tests with
  signed fixtures · first paying customer.

### - [ ] SPD-010 · React Compiler `P2` `S–M`

- **Do:** Turn the compiler on for the learner area first and measure tap response on
  the reference devices. The code has no `React.memo`, and the question card redraws
  every second while a clock runs. Fix or opt out the components that break its rules
  (52 lint rules are switched off today).
- **Problem · value:** Wasted redraws on weak devices.
- **Use · or:** React Compiler 1.0 · or hand-written memoisation on the three largest
  components.
- **Needs · effort · risks:** SPD-008 to measure · S–M · subtle bugs in code that
  breaks React's rules, so go area by area.
- **Done when · tests · measure:** Enabled for the learner area with no test failing ·
  the existing tests · tap response at the 75th percentile.

### - [ ] SPD-011 · Pages ready before the tap `P2` `S`

- **Do:** Speculation rules on the prerendered public pages, so sign-in and Home are
  prepared in the background where the browser supports it. Make sure the visit
  counter does not count a prerender.
- **Problem · value:** The step from a public page into the app is a full page load.
- **Use · or:** A `<script type="speculationrules">` block · or `<link rel="prefetch">`.
- **Needs · effort · risks:** SPD-001 · S · none of note.
- **Done when · tests · measure:** In Chrome the step into the app paints at once ·
  a browser check · time from tap to first paint.

### - [ ] CNT-005 · Translation review and a localisation kit `P2` `M`

- **Do:** Fill the 144–227 strings missing in each language, and fail CI when a new
  one is missing. Fix the parent wizard's language list, which offers Hindi and Arabic
  (not supported) and leaves out eight languages that are
  (`client/src/pages/parent/SetupWizard.jsx`). Flag weak machine translations for a
  person to review; start with the three most-used languages. Translate
  `/help-at-home`. Put translation in a browser tool so a native speaker can help
  without touching the code.
- **Problem · value:** "14 languages" is the claim. 4–6% of strings fall back to
  English, and no person has reviewed 17,108 narrations.
- **Use · or:** Weblate self-hosted, MetricX-24 · or a spreadsheet round trip.
- **Needs · effort · risks:** CNT-002 · M · reviewers are people to find and pay.
- **Done when · tests · measure:** No missing string in any language · a CI check ·
  share of strings reviewed by a native speaker, by language.

### - [ ] PUP-004 · Story chapters: the puppy learns too `P2` `L`

- **Do:** The 36 chapters of the bible (PUP-001): in each, the puppy learns what the
  child just learned (hearing rhymes, reading a sign, writing its name with a paw, saying
  a hard word clearly). Each chapter is three stills and one 5-second clip from PUP-002,
  narrated from voice files in all 14 languages, with no words in the pictures. A chapter
  opens when its skill is mastered, never on a date; it ends at a good place to stop and
  never plays the next one on its own. They are the chapter cards of UX-004.
- **Problem · value:** There is no story to finish. This is the "unfinished, and I care
  how it ends" reason to come back.
- **Use · or:** The PUP-002 pipeline and CNT-002's review · or hand-drawn chapters.
- **Needs · effort · risks:** PUP-001 to 003, UX-004, SPD-009 · L · review load (about two
  to three days per world); a scene that shows something wrong, so a teacher checks each
  chapter too.
- **Done when · tests · measure:** One world's 12 chapters are live in 14 languages ·
  browser test that a chapter opens after its skill is mastered and not before · chapters
  watched to the end; skills mastered in the following week.
- **Status (2 Dec 2026):** built for all 36 chapters, not yet deployed: "My puppy"
  (`client/src/puppy/PuppyPage.jsx`) lists them by world, and `ChapterPlayer.jsx` shows
  the three pictures with lines read aloud and the clip. The page's words are in all 14
  languages; the chapters' own lines are English only so far (`client/src/puppy/story.js`,
  keys `puppy.ch.*`), for CNT-005. Not yet on the world maps (UX-004).

### - [ ] PUP-005 · Friendly puppy contests `P2` `M`

- **Do:** Contests between the puppies of friends and classmates the family allowed,
  built on Together (`server/services/social/`). (1) A buddy race: two friends answer the
  same round and each puppy runs with its child's right answers. (2) A team relay: a
  class or team fills one track and every puppy's powers add up. (3) A puppy show run by
  the teacher: each puppy shows a power it learned. A race has a winner on the day; no
  ranking is stored or shown, nothing is lost by losing, and each card shows the child's
  own best. A parent switch turns contests off.
- **Problem · value:** Competing with friends pulls children in, and Together already
  has friends and teams. This makes it about the puppy, inside the rule against
  leaderboards of children.
- **Use · or:** Together rounds · or team contests only, with no head-to-head.
- **Needs · effort · risks:** PUP-003, Together · M · a slower child shamed: no ranks, no
  names on any shared list, the loser's card leads with their own best.
- **Done when · tests · measure:** Two demo friends race and both get a finish card · an
  integration test that no endpoint returns a ranking of children · contests played per
  week; the grown-ups' guardrail question.
- **Status (2 Dec 2026):** the buddy race is built, not yet deployed: a finished round
  with a friend shows both children's puppies, each at its own stage, reaching the flag
  (`client/src/puppy/PuppyRace.jsx`; stages from `server/services/social/matches.js`).
  The team relay and the puppy show have their pictures and a card on "My puppy" but
  no game yet; no parent switch yet.

---

## P3: competitive differentiation

### - [ ] MOV-001 · Classroom projector mode `P3` `M`

- **Do:** G-538. A teacher opens a camera game on the class screen with no pupil
  accounts: large targets, turn-taking prompts ("Next: someone wearing blue"), a class
  total and no individual scores. Free. A class code at the end.
- **Problem · value:** Teachers have no reason to try Learnigo before setting up
  accounts. This is a five-minute first use and the way into a school.
- **Use · or:** The existing engines with a room-scale calibration · or a recorded
  demo, which shows it and teaches nothing.
- **Needs · effort · risks:** AIX-005 (translated prompts) · M · tracking several
  children at once; start with one child at the front.
- **Done when · tests · measure:** A game runs full-screen from a link with no sign-in ·
  a browser test with a fake camera · classes started, and class codes created after.

### - [ ] MOV-002 · Answer by moving `P3` `M`

- **Do:** A new ask type in `client/src/ar/engines/asks.js` that draws any
  multiple-choice question from the bank on the camera stage: the question is spoken,
  the answers are targets, the child reaches for one. Results go through the evidence
  contract at full weight, because it is a bank question. Offer it as a way to answer
  in any round when a camera is present.
- **Problem · value:** Camera games and the question bank are separate worlds. Joining
  them makes 1,970 questions into movement games, for the children who learn best
  moving. No competitor found does this.
- **Use · or:** The existing engine registry · or a separate set of "move" questions,
  which would not scale.
- **Needs · effort · risks:** LOOP-001, AIX-005 · M · a mis-tracked reach marked as a
  wrong answer, so confirm before marking and allow an undo.
- **Done when · tests · measure:** A reading round can be played entirely by reaching ·
  engine tests with recorded movement · share of answers given by movement.

### - [ ] MOV-003 · Movement breaks and a calm corner `P3` `S`

- **Do:** After a set number of questions, offer a 30-second stretch with the
  companion; no camera needed. After three misses in a row, offer a breathing exercise
  with the companion. Both are offers with "not now". The trigger is the child's
  answers, never their face.
- **Problem · value:** Break cards exist in Shorts only. Short movement helps children
  who find sitting hard.
- **Use · or:** The companion's animations · or a plain timer card.
- **Needs · effort · risks:** LOOP-004 for the animation · S · interrupting flow, so
  only between questions.
- **Done when · tests · measure:** Both offers appear at the right moments and can be
  declined · unit tests for the triggers · rounds finished after a break is taken.
- **Status (2 Dec 2026):** built, not deployed: `utils/breakTriggers.js` (tested in
  `breakTriggers.test.mjs`) and `components/BreakCard`, offered from the round player
  (never in Warrior rounds), in 14 languages. The companion cheers along; it has no
  stretch animation of its own yet.

### - [ ] LOOP-007 · Teach the puppy `P3` `M`

- **Do:** After a skill is mastered, a short activity where the companion tries
  questions on that skill and gets some wrong in the ways children do (using the
  `distractor_insight` data). The child marks them and picks the reason. Teaching it
  three skills helps it grow (ties to LOOP-004).
- **Problem · value:** Mastery ends a skill today. Explaining to someone else is one
  of the strongest ways to keep it, and it gives the companion a purpose.
- **Use · or:** A new question widget in `widgetRegistry.js` · or a plain "spot the
  mistake" question type.
- **Needs · effort · risks:** LOOP-004, AIX-008 · M · counts as review evidence only,
  never against the child.
- **Done when · tests · measure:** A mastered skill offers "teach it" · widget tests ·
  how well taught skills are remembered at 30 days against untaught ones.

### - [ ] LOOP-008 · Family quests and certificates `P3` `M`

- **Do:** G-502, G-510, PAR-082. A grown-up and a child fill one bar together: the
  child by learning, the grown-up by asking the week's question or reading together
  and tapping "we did it". A certificate to print when a zone is finished.
- **Problem · value:** Parents watch from a dashboard and are not part of the game.
- **Use · or:** The team-match code with a team of two · or a new model.
- **Needs · effort · risks:** LOOP-005 · M · pressure on a child whose parent is busy,
  so a quest never fails or expires.
- **Done when · tests · measure:** A family finishes a quest and prints a certificate ·
  integration tests · families with a quest active in a week.

### - [ ] AIX-004 · Stories made for the child `P3` `L`

- **Do:** A library of short stories written to a letter-pattern level, on topics from
  the child's Shorts interests, drafted in batches and reviewed by a person before any
  child sees one (CNT-002). The child chooses a character and a place and gets a
  matching reviewed story. Read-along built in. Nothing is generated live.
- **Problem · value:** There are no connected texts to read, only single questions.
- **Use · or:** The content pipeline with a decodability checker built from the bank's
  own skill map · or licensing decodable books.
- **Needs · effort · risks:** CNT-002, AIX-002 · L · a story that breaks the level's
  rules, which the checker must catch.
- **Done when · tests · measure:** 100 reviewed stories across three levels · checker
  tests · stories finished, and words read.

### - [ ] CNT-003 · Content for ages 9–14 `P3` `L`

- **Do:** G-701. Questions at levels 6–8 in all three subjects, in the Quest look,
  with topics that suit the age. Start with maths, where generators help most.
- **Problem · value:** The bank is written for ages 5–10. Struggling readers aged 9–14
  look under-served by the AI reading products.
- **Use · or:** The content pipeline · or a partner's content.
- **Needs · effort · risks:** CNT-001, CNT-002, UX-002 · L · content that feels
  childish to a 13-year-old, so test with that age.
- **Done when · tests · measure:** Levels 6–8 meet the coverage bar · the audit checks ·
  active learners aged 11 and over.

### - [ ] CNT-004 · Practice packs to print `P3` `S`

- **Do:** A parent or teacher prints a one-page sheet built from a child's tricky
  skills, in a clear font, with a QR code that opens the matching round with voice.
- **Problem · value:** Nothing bridges the screen and the kitchen table.
- **Use · or:** A print stylesheet (DSN-031) · or a PDF made on the server.
- **Needs · effort · risks:** CNT-001 for variants · S · none of note.
- **Done when · tests · measure:** A sheet prints cleanly on A4 and Letter · a print
  screenshot test · sheets printed per active family.

### - [ ] CMP-003 · Evidence programme `P3` `M`

- **Do:** (1) Publish the dose: how often and how long, and show it in the parent's
  dashboard. (2) A small study with two or three schools or tutors over 8–12 weeks: a
  recognised reading or number measure before and after, a comparison group if
  possible, and the plan written down before it starts. (3) A university partner.
  (4) Apply to the UK's government-backed edtech testbed. (5) An evidence page that
  says what is known and what is not. Until then, describe features and never
  outcomes.
- **Problem · value:** Every thing the engine does is an untested hypothesis, and
  schools ask for evidence. In this market evidence is the moat.
- **Use · or:** The learning data already recorded, plus an outside measure · or user
  surveys, which are weaker.
- **Needs · effort · risks:** OPS-008, CMP-002, real users · M of work over months · a
  null result, which is still worth more than no result if reported honestly.
- **Done when · tests · measure:** A written result is published · none · an effect
  size with its confidence interval.

### - [ ] BIZ-002 · A growth loop for tutors `P3` `M`

- **Do:** The public tutor page and shareable reports already exist. Add a class-code
  poster to print, "made with Learnigo" on shared reports, one tap to invite a
  colleague, and a month of the paid plan for each tutor who joins from an invitation.
- **Problem · value:** Tutors are the easiest paying customer to reach and have no way
  to bring the next one.
- **Use · or:** Existing pages and the entitlement overrides · or paid adverts, which
  cost more.
- **Needs · effort · risks:** BIZ-001 · M · rewards that are gamed, so cap them.
- **Done when · tests · measure:** An invited tutor signs up and both get the month ·
  integration tests · tutors joined per active tutor.

### - [ ] BIZ-003 · Home-and-school licence; therapist's view `P3` `M`

- **Do:** A school licence that also covers each pupil at home, with the family's own
  switches intact. A view for occupational and speech therapists of the movement
  measures the camera games already record (reach, crossing the middle, timing), with
  the stated limits printed on it.
- **Problem · value:** Two buyers the closest competitor serves and Learnigo does not
  address.
- **Use · or:** Entitlements and the existing camera-game insights · or an export for
  therapists' own tools.
- **Needs · effort · risks:** SEC-002, BIZ-001 · M · measures read as clinical
  assessment, so the page says plainly that they are not.
- **Done when · tests · measure:** A therapist account sees a linked child's movement
  measures · scope tests · therapist accounts active.

---

## P4: enterprise readiness and scale

Build these when a paying customer asks, or when the numbers in
[SECURITY_AND_PERFORMANCE.md](SECURITY_AND_PERFORMANCE.md#5-scale) are near.

### - [ ] DATA-001 · One account per person; learner ids `P4` `XL`

- **Do:** FND-010 and [Decision 9](ARCHITECTURE.md#decision-9-one-identity-per-person-with-a-learner-id).
  Stage 1: a stable learner id on every new record beside the email. Stage 2: reads
  move to the id, with a backfill. Stage 3: one account per person with memberships.
- **Problem · value:** The email key is behind the fix-first items and does not fit
  children without an email.
- **Use · or:** In-house in stages; Better Auth at stage 3 · or stay on email keys
  with the SEC fixes.
- **Needs · effort · risks:** SEC-001, SEC-002, SEC-007, DATA-003 · XL · a migration
  across every collection, so run old and new keys side by side for a release.
- **Done when · tests · measure:** No query joins by email · the permission suite ·
  collections keyed by email: 0.

### - [ ] ENT-001 · Single sign-on and roster sync `P4` `L`

- **Do:** Sign in with a school's Google or Microsoft account; rosters from OneRoster
  CSV, then from an aggregator that covers Irish and UK school systems.
- **Problem · value:** Larger schools will not type rosters or manage another
  password.
- **Use · or:** Wonde; Google and Microsoft sign-in · or CSV import only (it exists).
- **Needs · effort · risks:** DATA-001, a customer · L · each system has its quirks.
- **Done when · tests · measure:** A pilot school signs in and syncs · integration
  tests with recorded data · time to onboard a school.

### - [ ] ENT-002 · Google Classroom and LTI `P4` `L`

- **Do:** Share a task to Google Classroom; launch Learnigo from a school's learning
  system with LTI 1.3 and send a result back.
- **Problem · value:** Schools want Learnigo inside the tools they already use.
- **Use · or:** The Classroom API; ltijs (needs Node 24) · or a share link.
- **Needs · effort · risks:** ENT-001 · L · certification costs for LTI.
- **Done when · tests · measure:** A task appears in a test Classroom and a result
  returns · integration tests · tasks launched from outside.

### - [ ] ENT-003 · Staff second factor, policies, audit exports `P4` `M`

- **Do:** FND-014. A second factor for school staff, on the pattern already used for
  platform staff. School-level policies in one place. Audit log export.
- **Problem · value:** Standard questions in a larger school's review.
- **Use · or:** The TOTP code in `server/services/staffAuth.js`; passkeys later.
- **Needs · effort · risks:** SEC-007 · M · lock-outs, so provide recovery codes.
- **Done when · tests · measure:** A school can require a second factor · integration
  tests · staff accounts with a second factor.

### - [ ] ENT-004 · Documented API, webhooks, exports `P4` `M`

- **Do:** Generate API documentation from the schemas for `/api/v1`. Outbound webhooks
  from the outbox, signed. Export of learning records (xAPI) and questions (QTI) on
  request.
- **Problem · value:** `/api/v1` exists with no documentation.
- **Use · or:** zod-openapi with Scalar · or hand-written documentation.
- **Needs · effort · risks:** QA-003, OPS-004 · M · a public contract is a promise to
  keep.
- **Done when · tests · measure:** Documentation is published and matches the code ·
  a contract test · API keys in active use.

### - [ ] ENT-005 · Scale-out `P4` `L`

- **Do:** The API stateless on two or more machines; rollups in a job; the AI worker
  on its own machine; a load test that plays 500 learners at once; one database
  cluster when the organisation record has a single source.
- **Problem · value:** One server is one point of failure and one ceiling.
- **Use · or:** Kamal 2 with containers · or a larger single server, for a while.
- **Needs · effort · risks:** OPS-003, OPS-004, DATA-002, DATA-003 · L · cost.
- **Done when · tests · measure:** The load test passes with a machine removed · the
  load test · 95th-percentile response under load.

### - [ ] ENT-006 · Certificates and an accessibility statement `P4` `M`

- **Do:** A published accessibility statement against WCAG 2.2 AA with known gaps;
  the UK's Cyber Essentials; an outside penetration test; a privacy seal if a buyer
  values one.
- **Problem · value:** Paperwork that larger buyers require.
- **Use · or:** UX-003's results and CMP-002's documents · or answer each buyer's
  questionnaire by hand.
- **Needs · effort · risks:** UX-003, CMP-002, SEC-004–007 · M · fees.
- **Done when · tests · measure:** The statement is published and the certificate is
  held · none · procurement reviews passed.

### - [ ] ENT-007 · Store apps `P4` `M`

- **Do:** Package the installable web app for Google Play first, then the Apple App
  Store if a buyer needs it. Meet each store's rules for children's apps: a parental
  gate on links out, no third-party analytics, approved SDKs only.
- **Problem · value:** Some families and schools only look in a store.
- **Use · or:** Bubblewrap for Play; Capacitor for iOS · or the web app alone.
- **Needs · effort · risks:** SPD-007 · M · rejection as "a wrapped website", so the
  app must work offline and feel native.
- **Done when · tests · measure:** Listed in one store · the store's own review ·
  installs.

---

## P5: experiments

Each has a small first step and a reason to stop. None blocks anything above.

### - [ ] MOON-001 · A reading coach on the device `P5` `XL`

- **Do:** The child reads a short reviewed text aloud. A model on the device follows
  along, lights up the word they are on, and afterwards shows the words to practise.
  First step: English, three texts, on the reference Chromebook.
- **Problem · value:** Reading aloud with feedback is what struggling readers need
  most. The free products send the voice to the cloud and cover few languages.
- **Use · or:** The model from AIX-003 with forced alignment against the known text ·
  or a cloud service with children's models, which breaks the privacy promise.
- **Needs · effort · risks:** AIX-003, AIX-004 · XL · accuracy on young children and
  speech differences. Stop if it cannot follow a fluent child on the reference device.
- **Done when · tests · measure:** A child can read a text with the highlight
  following · recorded-reading tests · agreement with a teacher's own count of words
  read correctly.

### - [ ] MOON-002 · AI Teacher fully in the browser `P5` `L`

- **Do:** Run search over the reviewed packs and the voice in the browser, so the AI
  Teacher works offline and costs nothing to serve. No language model at first.
- **Problem · value:** The server's speech and search are the scaling cost.
- **Use · or:** transformers.js for embeddings; the pre-made voice files · or stay on
  the server.
- **Needs · effort · risks:** SPD-007, SPD-009, AIX-001 · L · download size. Stop if
  the first load of the feature passes 30 MB.
- **Done when · tests · measure:** A reviewed lesson plays with the network off · an
  offline browser test · server requests per AI Teacher session.

### - [ ] MOON-003 · Move together `P5` `L`

- **Do:** Two devices play the same camera game. Each sends only its stick-figure
  points, never video. A grown-up on each side approves the session. First step: two
  tabs on one network.
- **Problem · value:** Movement games are solitary. A grandparent in another country
  could play along, with nothing but dots leaving either home.
- **Use · or:** WebRTC data channels · or turn-taking through the existing buddy
  rounds.
- **Needs · effort · risks:** AIX-005, the Together switches · L · network delay, and
  body points are still personal data. Stop if delay passes about 200 ms on ordinary
  home connections.
- **Done when · tests · measure:** Two devices finish a game together · a two-client
  test · sessions finished.

### - [ ] MOON-004 · A reading ruler that follows the eyes `P5` `L`

- **Do:** Estimate which line the child is looking at and highlight it. A reading aid
  only.
- **Problem · value:** Keeping one's place is hard for some readers.
- **Use · or:** MediaPipe's face landmarks · or a ruler that follows the finger or the
  pointer, which is simple and already possible.
- **Needs · effort · risks:** UX-003's reading ruler · L · webcam accuracy is probably
  too low, and the evidence for eye tracking comes from laboratory equipment. Never
  present it as screening. Stop if it cannot tell adjacent lines apart.
- **Done when · tests · measure:** It picks the right line 9 times in 10 on the
  reference devices · recorded-video tests · that hit rate.

### - [ ] MOON-005 · Air-writing `P5` `M`

- **Do:** The trace engine already follows a finger. Compare the path with the letter's
  correct strokes and show where to start and which way to go.
- **Problem · value:** Letter formation gets no feedback today.
- **Use · or:** Path matching against stroke templates · or a recognition model.
- **Needs · effort · risks:** AIX-005 · M · tracking jitter. Stop if a correct letter
  is rejected more than 1 time in 10.
- **Done when · tests · measure:** Five letters give useful feedback · tests with
  recorded paths · correct letters accepted.

### - [ ] MOON-006 · An engine that tunes itself `P5` `L`

- **Do:** Replace hand-chosen thresholds with ones learned from data, choosing the
  next activity by a bandit that keeps each child in their best band. Run an opt-in
  research programme with a university so the method and results are published.
- **Problem · value:** The engine's numbers are educated guesses.
- **Use · or:** A reimplementation of the published ZPDES method · or keep tuning by
  hand from AIX-006's comparisons.
- **Needs · effort · risks:** AIX-006, CMP-003, thousands of active learners · L ·
  the EU AI Act lists systems that steer learning as high-risk from 2 December 2027:
  take legal advice first.
- **Done when · tests · measure:** A trial against the current engine is reported ·
  replay tests · skills mastered per learning week.

### - [ ] MOON-007 · The child's drawing comes alive `P5` `L`

- **Do:** The child holds a drawing up to the camera; it is cut out on the device and
  appears as a sticker in their world.
- **Problem · value:** Children make nothing in Learnigo. Making is the strongest form
  of ownership.
- **Use · or:** On-device segmentation · or drawing on screen with a finger.
- **Needs · effort · risks:** LOOP-004 · L · a child could show anything to a camera;
  the image must stay on the device and be visible only to them and their grown-ups.
  Stop if that cannot be guaranteed.
- **Done when · tests · measure:** A drawing becomes a sticker with no upload · a
  network test · stickers made.
