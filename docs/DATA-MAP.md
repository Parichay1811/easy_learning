# Data map

Every MongoDB collection Learnigo keeps, why it exists, how a record is found (its key), which
database holds it, how long it is kept, and what happens to it when a person or organisation is
erased. Written for CMP-001 (December 2026) by walking `server/models/**`.

**For the owner to confirm:** the periods marked **NEW** were chosen in CMP-001, and the
**Open questions** at the end need a decision. Nothing that already had a limit was shortened.

## How to read this

- **Database.** `main` is `MONGODB_URI` (the default mongoose connection), `admin` is
  `ADMIN_MONGODB_URI` (`server/db/adminDb.js`), `superadmin` is `SUPERADMIN_MONGODB_URI`
  (`server/db/superAdminDb.js`). The three are joined by email strings and ids in application code.
- **Key.** How records are looked up. "email" means the learner's email, lower-case. A
  "role key" is `"<role>:<id>"`, for example `parent:64f…`. A learner's role key uses their email
  (`student:ana@example.com`) or, for settings, their account id.
- **Kept.** "TTL" means MongoDB deletes the record itself (a TTL index). "Job" means the daily
  job `retention.sweep` (`server/services/consoleJobs.js`, periods in `server/config/retention.js`).
  "Until erased" means it stays until the person or organisation asks for deletion.
- **On erasure.** What `server/services/dataRights.js` (learners) and
  `server/services/erasure/accounts.js` (parents, teachers, admins, staff, organisations) do:
  **delete**, **anonymise** (the record stays for somebody else but loses the person's name,
  email, ids and free text) or **pseudonymise** (the person's email or id is replaced by
  `erased-<random>`; never derived from the email, so it cannot be guessed back).

## How erasure works

1. A parent asks for a child's account to be deleted (privacy centre), or a parent, teacher,
   school admin or staff member asks for their own account to be deleted, or the admin who runs
   an organisation asks for the organisation to be deleted (`POST /api/account/deletion`).
   This creates a `DataRequest` (`kind: 'delete'`, `subjectType`, `subjectId`, `dueAt` = 30 days).
2. During the 30 days the person can cancel. The super admin queue approves it.
3. The daily job `dataRights.erase` (or `scripts/process-data-requests.js --apply`, or the
   console's "Run deletion" once the date has passed) runs the cascade for that subject.
4. Straight after the cascade, the **"what remains" check** (`server/services/erasure/remains.js`)
   looks in every collection of the three databases that can hold that kind of subject, with
   the emails, account ids, role keys, organisation ids and support-chat ids read **before**
   the cascade. The result (collection names and counts only) is stored on the request as
   `proof`. The request is marked done only when every count is 0. When something is left it
   stays `processing` with a note naming the collections, and it gets its subject's email and
   id back so the next run (daily job or "Run deletion") can erase and check again.
5. The super admin queue shows the same check for every subject type, learners, parents,
   teachers, school admins, staff and organisations (an organisation's request may have no
   email: it is checked by the organisation's ids), and refuses "Mark done" (`409 DATA_REMAINS`)
   while anything remains. Once a request is pseudonymised it is judged by its stored `proof`:
   looking up the pseudonym would only find the records kept on purpose under it.
6. The `DataRequest` stays as the proof of what was done, under a pseudonym. The queue's audit
   events (`data_rights.view`, `.processing`, `.done`, `.rejected`, `.export_download`) record
   `targetType` = the subject type and `targetId` = the account or organisation id (a learner's
   account id, the first teacher or staff row; the request id when there is none), never an email.

There is **no legal hold** in Learnigo. What the law makes us keep (invoices) is kept under a
pseudonym, so it no longer holds the subject and does not block a request. If a legal hold is
ever needed, it has to be added to the check in `remains.js` explicitly.

The check's list of fields per collection follows this map. Fields are typed so a person's other
accounts are not mistaken for the one being erased (a teacher's email is looked for in teacher
rows, not in a school's admin or parent rows, which may be the same person's other account).
Not checked, because they never hold a customer: `counters`, `sitevisitdays`, `staffs`,
`staffsessions`, superadmin `jobruns`, `platformweeks`, `incidents`, `planoverrides`.

`server/test/integration/erasure.test.js` builds a world where every model mentions a learner,
a parent, a teacher and an organisation (and a school admin and staff member), erases each, then
reads every document of every collection in all three databases looking for their email, ids
and sign-in ids. Before each erasure it also checks that the queue's "what remains" check flags
exactly the collections that scan finds, and after it that the stored proof is clean; a request
cannot be closed early, and a cascade that leaves data behind keeps the request open. It also
fails when a new model is added that the test does not seed or explicitly declare as unable to
hold that kind of person, so a new collection cannot be forgotten. A new collection that can
hold a person also needs a line in `remains.js` (the before-erasure comparison fails otherwise).

## Learner data (main database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| `users` (User) | Email and password sign-in for learners | email | Until erased | Learner: delete. Google learners have no row: Firebase holds their sign-in, we hold nothing beyond the data below |
| `managedlearners` (ManagedLearner) | Young children with a login code and picture password | email (`ml-<id>@managed.learnigo.invalid`) | Until erased | Learner: delete. Parent: erased with the child if this parent was their only way in (no other guardian, no school). Organisation: erased if no family follows them, else detached from the school. `createdById` pseudonymised when the creator is erased |
| `studentanswers` (StudentAnswer) | Every raw answer: question, what the child typed, right or not, time | email | **NEW: 2 years (TTL on `timestamp`)** | Learner: delete |
| `studentrounds` (StudentRound) | Stars per round | email | Until erased (small; feeds lifetime stars) | Learner: delete |
| `studentactivities` (StudentActivity) | Minutes and sessions per day | email + date | Until erased (rollup) | Learner: delete |
| `studentachievements` (StudentAchievement) | Badges earned | email + badge | Until erased | Learner: delete |
| `arsessions` (ARSession) | Camera-game rounds with movement measures (never images) | email | **NEW: 2 years (TTL on `startedAt`)** | Learner: delete |
| `learnerdays` (LearnerDay) | Daily rollups for charts | email + date | Until erased (rollup, no answers) | Learner: delete |
| `learningevents` (LearningEvent) | Raw events behind the rollups | email | TTL 2 years (already) | Learner: delete. Organisation: `orgId` removed |
| `learnerprofiles` (LearnerProfile) | Adaptive-learning levels and settings | email | Until erased | Learner: delete |
| `skillmasteries` (SkillMastery) | Per-skill mastery state | email + skill | Until erased | Learner: delete |
| `learningdecisions` (LearningDecision) | Why the engine changed a level | email | TTL 180 days (already) | Learner: delete |
| `puppystates` (PuppyState) | The puppy's story progress | email | Until erased | Learner: delete |
| `playerstates` (PlayerState) | XP kept from the old count | email | Until erased | Learner: delete |
| `playercards` (PlayerCard) | Nickname card other learners see | email | Until erased | Learner: delete |
| `socialawards` (SocialAward) | Ribbons and trophies from learning together | email | Until erased | Learner: delete |
| `shortsinterests` (ShortsInterest) | Shorts the learner liked and watched | email | Until erased | Learner: delete |
| `friendships` (Friendship) | Two learners who are friends | both emails | Unanswered: TTL at `expiresAt`; active: until erased | Learner: delete. Adult who approved: `approvals.byId` pseudonymised |
| `buddymatches` (BuddyMatch) | A round two learners play | both emails | TTL at `expiresAt` | Learner: delete |
| `peercheers` (PeerCheer) | Preset cheers between learners | from/to email | TTL 90 days (already) | Learner: delete |
| `teammatches` (TeamMatch) | Class quests and team matches | org, group, member emails | Until the organisation is erased | Learner: leaves every team. Teacher: creator set to none. Organisation: delete |
| `linkcodes` (LinkCode) | One-time code a learner gives a parent | email | TTL 24 hours (already) | Learner: delete |
| `idempotencykeys` (IdempotencyKey) | Replies to requests the app may send twice | `<email>|<route>|<id>` | TTL 72 hours (already) | Learner: delete |
| `emailcodes` (EmailCode) | Sign-up, verify and reset codes | email | TTL at `expiresAt` (already) | Anyone: delete |

## Families (main database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| `parentaccounts` (ParentAccount) | A parent's account | uid (Google), email | Until erased | Parent: delete |
| `children` (Child) | A parent's link to a learner, with settings and consent history | parentId, learner email | Until erased | Learner: every link deleted. Parent: their links deleted; on other guardians' rows `invitedByParentId` cleared and their email in `consentHistory.by` pseudonymised |
| `cheers` (Cheer) | A parent's sticker, message or voice note to the child | learner email, parent id | Until erased | Learner or parent: delete |
| `guardianinvites` (GuardianInvite) | A guardian inviting a co-guardian | learner email, invitee email | Until erased (valid 14 days; see open questions) | Learner, inviting parent or invited email: delete |
| `reportshares` (ReportShare) | A read-only link to one report | parent id, learner email | Until erased (valid 7 days; see open questions) | Learner or parent: delete |
| `linkrequests` (LinkRequest) | "Connect with me" between people | from/to email, from id, org | TTL at `purgeAt` (74 days, already) | Anyone involved: delete. Organisation: requests into it deleted |

## Messages, notifications and consent (main database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| `threads` (Thread) | A conversation between two adults, maybe about a child | participant role keys, org | Until erased | A participant: the thread is deleted with its messages, reports and attachment files. Learner: `childId`, `studentId`, `childName` cleared (the adults keep their conversation). Organisation: delete |
| `messages` (Message) | Messages; attachments in `server/private/message-attachments` | thread | Until erased | With the thread (files deleted from disk) |
| `classnotes` (ClassNote) | A teacher's message to a learner, and the learner's ready-made reply | learner email, tutor, org | TTL 180 days | Learner, teacher or organisation: delete |
| `messageflags` (MessageFlag) | Abuse reports on messages | message, reporter/sender role keys | Until erased | With the thread, or when the reporter or sender is erased |
| `announcements` (Announcement) | One-to-many posts from staff | author role key, org | Until erased | Teacher: author pseudonymised ("Former teacher"). Organisation: delete |
| `announcementreceipts` (AnnouncementReceipt) | A recipient's copy and read receipt | role key | Until erased | Recipient: delete. Organisation: delete |
| `notifications` (Notification) | Bell notifications | role key | TTL 180 days (already) | Recipient: delete |
| `notificationprefs` (NotificationPref) | How an account wants to hear about things | role key | Until erased | Owner: delete |
| `outboxes` (Outbox) | Every email sent or queued | recipient email | TTL 90 days (already) | Recipient: delete |
| `jobruns` (comms JobRun) | Scheduler locks, "digest sent" marks, run log | recipient role key | TTL 400 days for sends and runs (already) | Recipient: their send marks deleted |
| `consentrecords` (comms ConsentRecord) | Who consented to what for which learner | learner email | Until erased (proof of consent) | Learner: delete. Adult who gave it: `byId`/`byName` pseudonymised. Parent: `childId` cleared. Organisation: `orgId`, `studentId` cleared |
| `datarequests` (DataRequest) | Export and delete requests; the proof afterwards (`proof`: the "what remains" check, counts only) | subject email / type / id (email optional for grown-ups and organisations) | Kept as proof (see open questions) | Subject and requester pseudonymised; never deleted |
| `auditevents` (AuditEvent) | Hash-chained log of sensitive actions | actor, target, org | Kept (see open questions) | Events mentioning the person keep their action and time; the email, ids and uid in them become a pseudonym and `redactedAt` is set. The chain check accepts redacted events at their stored hash and still checks every link |
| `apikeys` (ApiKey) | Organisation API keys (hash only) | org | Until revoked or the organisation is erased | Organisation: delete. Admin: `createdBy` pseudonymised |

## Content (main database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| 12 question banks (`readenglishes` … `writesciences`) | Bank questions and teacher-made questions | question id, org | Kept | Teacher: `submittedBy` cleared, `authorName` "Former teacher". Organisation: its own questions, their history and their picture files deleted |
| `questionrevisions` (QuestionRevision) | A question before an edit | question id | Kept | Teacher: `editedBy` pseudonymised. Organisation: deleted with its questions |
| `counters` (Counter) | Sequence numbers | name | Kept | No personal data |
| `sitevisitdays` (SiteVisitDay) | Website visit totals per day | date + page | Kept | No personal data (counts only) |

## Schools (admin database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| `organizations` (Organization) | A school or Solo workspace | id, admin uid | Until erased | Organisation: delete (logo file deleted if stored on our server) |
| `orgadmins` (OrgAdmin) | School admin sign-in (also how staff sign in) | uid, email | Until erased | Admin: delete (an admin who runs an organisation must delete the organisation instead). Staff: their sign-in row deleted. Organisation: delete |
| `orgstaffs` (OrgStaff) | Coordinator, office, viewer roles | org + email | Until erased | Staff: delete. Organisation: delete. The admin who invited them: `invitedBy` pseudonymised |
| `tutors` (Tutor) | A teacher in one workspace | org + email, uid | Until erased | Teacher: every row deleted; groups, pupils and the school's records let go of them. Organisation: its rows deleted (the person keeps other workspaces) |
| `teacherprofiles` (TeacherProfile) | A teacher's profile and public page | org + tutor | Until erased | Teacher or organisation: delete |
| `students` (Student) | The school's roster row for a pupil | org + email | While the school has the pupil | Learner: **anonymised and kept** ("Deleted learner", no email, external id, age, accommodations or links) so the school's counts stay right. Organisation: delete |
| `parents` (Parent) | The school's list of parents | org + email | Until erased | Parent: rows with their email deleted. Organisation: delete |
| `parentinvites` (ParentInvite) | Invitations the school sent to parents | org + parent | Until erased | Parent or organisation: delete |
| `batches` (Batch) | Groups and classes | org | Until erased | Learner, teacher: removed from it. Organisation: delete |
| `teachernotes` (TeacherNote) | A teacher's private note about a pupil | org + tutor + student | Until erased | Learner, teacher or organisation: delete |
| `studentmoves` (StudentMove) | Class moves, promotions, leaving | org + student | Until erased | Learner or organisation: delete. Admin who made it: `by` pseudonymised |
| `consentrecords` (admin ConsentRecord) | Consent a school recorded per pupil | org + student | Until erased | Learner or organisation: delete. Admin: `recordedBy` pseudonymised |
| `importsessions` (ImportSession) | An uploaded roster waiting to be imported | org | TTL 24 hours (already) | Anyone it lists: delete. Organisation: delete |
| `orgunits`, `academicyears`, `subjects`, `orgpolicies` | The school's structure, calendar, subjects, settings | org | Until the organisation is erased | Organisation: delete |
| `tests` (Test) | Tests and practice sets | org + owner | Until erased | Teacher: kept by the school as "Former teacher". Organisation: delete |
| `testassignments` (TestAssignment) | Who a test is for | org + test | Until erased | Learner: removed from it. Teacher: owner pseudonymised. Organisation: delete |
| `testattempts` (TestAttempt) | A pupil's go at a test | test + student email | Until erased | Learner: **anonymised and kept**: scores and per-question marks stay, the email becomes a pseudonym, the name "Deleted learner", typed answers, the teacher's comments, accommodations and the event log are removed. Teacher: `markedBy` pseudonymised. Organisation: delete |
| `questioncollections` (QuestionCollection) | A teacher's question sets | org + owner | Until erased | Teacher: owner pseudonymised. Organisation: delete |

## The super admin's side (superadmin database)

| Collection | Why | Key | Kept | On erasure |
|---|---|---|---|---|
| `organizations` (superadmin Organization) | The console's copy of each organisation | `adminOrgId` | Until erased | Organisation: delete |
| `subscriptions` (Subscription) | Plans and invoices | owner type + id | Kept (tax law, see open questions) | Parent or organisation: owner pseudonymised, invoices kept |
| `contactmessages` (ContactMessage) | The contact form; attachments in `server/uploads/contact-attachments` | email | **NEW: 2 years (job `retention.sweep`, file deleted too)** | Sender: delete with the file and the support desk's notes |
| `parentchatmessages` (ParentChatMessage) | A parent's chat with Learnigo support | parent uid | Until erased (see open questions) | Parent: delete |
| `chatmessages` (ChatMessage) | An organisation admin's chat with support | admin uid | Until erased (see open questions) | Admin or organisation: delete |
| `supportthreads` (SupportThread) | Assignment, tags and notes on support conversations | kind + ref | Until erased | With the conversation it belongs to |
| `actordays` (ActorDay) | "Signed in on this day" per account | role + id | Until erased (see open questions) | The account: delete. Organisation: rows for it deleted |
| `sessionrevocations` (SessionRevocation) | "Sign out everywhere" marks | role + id | Until erased | The account: delete |
| `viewassessions` (ViewAsSession) | Staff "view as" sessions | target, org | Until erased | The target or organisation: delete |
| `questionuploadbatches` (QuestionUploadBatch) | Question sheets teachers uploaded; files in `server/uploads/question-uploads` | org, teacher | Until erased | Teacher: pseudonymised. Organisation: delete with the files. Admin reviewer: pseudonymised |
| `publicquestionsubmissions` (PublicQuestionSubmission) | Questions offered to the public bank | org, teacher | Kept by the content team | Teacher or organisation: author and organisation pseudonymised |
| `featureflags` (FeatureFlag) | Feature switches, also per organisation | key | Kept | Organisation: its switch removed |
| `globalsettings` (GlobalSettings) | Platform settings (e.g. last health score per organisation) | key | Kept | Organisation: its entries removed |
| `staffs`, `staffsessions` (Staff, StaffSession) | Learnigo staff and their console sessions | email | Staff: until removed; sessions TTL 30 days after expiry (already) | Not customers; not covered by customer erasure |
| `jobruns` (superadmin JobRun) | Background job runs | job | TTL 30 days (already) | Counts only |
| `platformweeks` (PlatformWeek) | Weekly return and learning figures for the console (OPS-008) | week | No limit (a row per week) | Counts only; no email or id |
| `incidents`, `planoverrides` | Status page and plan catalogue | id | Kept | No customer data |

## Outside MongoDB

| Where | What | Kept | On erasure |
|---|---|---|---|
| `server/uploads/contact-attachments` | Contact form attachments | With their message (2 years) | Deleted with the message |
| `server/private/message-attachments` | Message attachments | With their message | Deleted with the thread |
| `server/uploads/question-uploads`, `question-images` | Teachers' question sheets and pictures | With the upload / question | Deleted with the organisation |
| `server/uploads/avatars` | Admin photos, organisation logos stored locally | With the account | Deleted with the admin, teacher or organisation |
| Cloudinary (`org-logos`) | Organisation logos when Cloudinary is configured | Until removed | **Not deleted automatically** (would need a Cloudinary API call): remove by hand from the console's logo URL |
| `server/ai-assistant/data/asks.jsonl` and the assistant's recent-questions list | For each AI Teacher question: the lesson, how it was answered, how long it took. **Never the words the child typed** | 30 days | **Not touched**: it does not record who asked (the API never passes the learner to the assistant), so there is nothing to find by a person |
| `server/ai-assistant/data/todos.json`, corrections | Titles of the articles that answered where no lesson exists (never the question), with counts; staff's spelling corrections | 30 days after last asked; corrections until removed | Not linked to anyone |
| Stripe | Customers and payments, when Stripe is configured | Stripe's rules | `stripeCustomerId` stays on the pseudonymised subscription; delete the Stripe customer by hand if wanted |

## Choices made in CMP-001 (please confirm)

1. **Raw answers (`studentanswers`): 2 years**, the same as the raw event log (`learningevents`),
   which was already 2 years. Parents' question review and the learning engine read recent
   answers (weeks to months); the long view comes from `learnerdays` and `skillmasteries`, which
   are kept. Raw answers are the most detailed record of a child we keep (what they typed), so
   they should not outlive the event log.
2. **Camera rounds (`arsessions`): 2 years.** Same reasoning. Consequence: the camera-game
   journey (levels cleared) is rebuilt from these rows, so a child who has not played for two
   years and comes back on a new device starts that journey again.
3. **Contact messages: 2 years** after they were sent, with their attachment file and the
   support desk's notes, by the daily job.
4. **First deploy:** MongoDB builds the two TTL indexes when the server starts and then deletes
   rows older than 2 years straight away. Check how many that is before deploying:
   `db.studentanswers.countDocuments({ timestamp: { $lt: <2 years ago> } })` and
   `db.arsessions.countDocuments({ startedAt: { $lt: <2 years ago> } })`.
5. **A learner's school records are anonymised, not deleted:** the roster row and test attempts
   stay with scores only, so a class's results do not change when one child leaves.
6. **Adults' work stays with the school** under "Former teacher": tests, assignments, question
   sets, questions, past marking and announcements.
7. **Invoices are kept** under a pseudonym (tax law), for parents and organisations.
8. **A child a parent created** (picture login) with no other guardian and no school is erased
   with that parent; every other child keeps their account.
9. **Conversations** are deleted when either adult is erased (both sides' messages).
10. Changing a TTL period later needs the old index dropped first (MongoDB refuses a second
    TTL index on the same field with another period).

## Open questions for the owner

- **No limit yet** on: `auditevents`, `datarequests`, `actordays`, `parentchatmessages`,
  `chatmessages`, `consentrecords`, `studentrounds`, `studentactivities`, `learnerdays`,
  `skillmasteries` and expired `guardianinvites` / `reportshares` (they stop working at
  `expiresAt` but are never removed). These were left as they are on purpose (be conservative);
  each needs a period chosen.
- **`OrgPolicy.retentionYears`** ("data kept after a student leaves", default 2) is shown to
  schools but nothing enforces it yet. A job that erases a school's leavers after that period
  would make the setting true.
- **Google learners' sign-in days** (`actordays`) are keyed by their Firebase uid, which we
  cannot find from their email. They hold no email or name, but stay after the learner is
  erased unless the uid is known (`eraseLearner(email, { ids: [uid] })` accepts it).
- **Names in grown-ups' own records**: a child's first name can appear inside a parent's or
  teacher's bell notifications and emails (they expire after 180 and 90 days) and in a parent's
  own message text. The erasure removes the child's email and ids everywhere, not every mention
  of a first name in other people's writing.
