# Lunch Together: system documentation

A one-page web app where office colleagues form teams, vote if they are having lunch (either just counting themselves in or choosing Full / Half portions), and see the portions their team gets and what each voter owes.

- **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Mongoose · MongoDB Atlas · Lucide icons · Vercel
- **Pages:** exactly one (`/`). No admin area, no login screen.

---

## 1. Daily timeline (Asia/Colombo, UTC+05:30)

| Time | Phase | What is allowed |
|---|---|---|
| before 08:30 | **Upcoming** | Page is viewable and shows a countdown ("Opens in hh:mm:ss"). Creating/joining teams and voting are **rejected** by the server. |
| 08:30:00 – 10:29:59 | **Open** | Create team, join team, vote and **withdraw** votes. |
| 10:30:00 onwards | **Closed** | Everything is read-only. "Voting Closed" is shown. Teams, members and votes are frozen so the per-person cost is final. |

* The **server clock is the only authority**. The countdown in the browser is cosmetic: it is aligned to the server's time, and even if someone changes their PC clock, every API call is re-checked on the server (`now >= closingTime` ⇒ closed, exactly at 10:30:00.000).
* There is **one shared session per Colombo calendar day**. It is created automatically by the first request of the day and stored in MongoDB with its `openingTime` and `closingTime`.
* Change the times in [`lib/config.ts`](lib/config.ts) (`OPEN_HOUR/OPEN_MINUTE`, `CLOSE_HOUR/CLOSE_MINUTE`). Changes apply from the next day's session (today's already-stored times are kept).

## 2. Food and prices (central config)

[`lib/config.ts`](lib/config.ts) is the single place to change them.

| Option | Price | Serves |
|---|---|---|
| Full | Rs. 350 | 3 people |
| Half | Rs. 300 | 2 people |

## 3. How a user uses it

1. Open the site. Before 08:30 you only see the countdown.
2. **Create a team** (your name + team name) *or* **join a team** (your name + pick one from the list). You can only be in one team per day.
3. The **voting section** appears. Pick one:
   * **Count me in**: you don't pick portions; your team's headcount decides them (section 4).
   * **Choose Full / Half**: set how many Full and Half portions you want with the − / + buttons.

   Press **Vote**. Until 10:30 you can change your choice (**Update My Vote**) or press **Withdraw My Vote** (and vote again).
4. **Team cards** (visible to everyone) show members and who has voted (with the portions they chose, if any), the assigned Full/Half portions, total cost, servings vs. voters (spare servings) and the **contribution per voter**.
5. The **Voting Status** card shows how many have voted and, for all teams together, the Full and Half portion counts and the **total money collected**.
6. The page refreshes itself every 10 seconds, so other people's changes appear automatically.

## 4. Calculations (always per team, never combined)

Code: [`lib/calc.ts`](lib/calc.ts), tested in `test/calc.test.ts`.

```
Voters          = team members who voted
Chosen          = sum of the Full / Half portions voters chose ("Count me in" votes choose 0 / 0)
Uncovered       = max(0, voters − (chosen Full × 3 + chosen Half × 2))
Full, Half      = chosen + the cheapest mix that feeds the uncovered voters
Team total      = Full × 350 + Half × 300
Per voter       = Team total / voters        (members who did not vote pay nothing)
Spare servings  = Full × 3 + Half × 2 − voters
```

If nobody chooses portions, a team simply gets the cheapest mix for its voters:

| Voters | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Portions | 1H | 1H | 1F | 2H | 1F+1H | 2F | 1F+2H | 2F+1H | 3F | 2F+2H |
| Total (Rs.) | 300 | 300 | 350 | 600 | 650 | 700 | 950 | 1000 | 1050 | 1300 |

Example: **Team A (5 voters, all "Count me in"): 1 Full + 1 Half = Rs. 650, Rs. 130.00 each. Team B (3 voters, one chose 1 Half): that Half feeds 2, the 3rd is topped up with 1 Half = 2 Half, Rs. 600, Rs. 200.00 each.** Portions someone chooses are always ordered, even if they feed more people than voted (the spare servings are shown). Each team uses only its own votes.
A vote is one record per member (voting again updates it, withdrawing deletes it). Portions and costs are recalculated on every read (nothing is cached or stored), and follow the prices/servings in `lib/config.ts`.

## 5. Identity and security

No passwords. After you create/join a team the server sets a random **httpOnly cookie** (`lt_token`, 256-bit, 24 h, `SameSite=Lax`, `Secure` in production). Only its SHA-256 **hash** is stored in the database. Your name alone never authorizes anything:

* Votes are always saved for the member identified by the **cookie**; any member/team id in a request body is ignored, so nobody can change someone else's vote.
* Inputs are validated on the server: names are Unicode-normalized, control/zero-width/invisible characters and `<>` are removed, whitespace collapsed, max 40 characters; a vote body must be `{"vote": true}` (optionally with `full` and `half`, whole numbers 0–50, `MAX_QTY` in `lib/config.ts`) or `{"vote": false}`; ids must be valid ObjectIds; bodies must be `application/json` and under 2 KB (this also blocks cross-site form posts).
* Name uniqueness is case-insensitive and ignores look-alike width/invisible tricks (`Amal`, `ＡＭＡＬ`, `Am​al` are the same person).
* The MongoDB connection string only exists in server-side environment variables. It is never sent to the browser and is **not in git** (`.env*` is git-ignored; only the empty `.env.example` is committed).

Known limits (by design, to stay simple): if someone clears their cookies after joining they cannot re-claim their name that day; there is no rate limiting (add Vercel's WAF/Firewall rules if the site is ever public); look-alike letters from *other alphabets* (e.g. Cyrillic "о" vs Latin "o") are not folded because that would break legitimate Sinhala/Tamil names.

## 6. Database (MongoDB Atlas, database `lunch`)

| Collection | Fields | Indexes |
|---|---|---|
| `votingsessions` | `date` (YYYY-MM-DD), `openingTime`, `closingTime`, `timezone`, `status` | unique `date`; TTL on `closingTime` |
| `teams` | `name`, `normalizedName`, `sessionId`, `createdAt` | unique (`sessionId`,`normalizedName`); TTL on `createdAt` |
| `members` | `name`, `normalizedName`, `teamId`, `sessionId`, `tokenHash`, `createdAt` | unique (`sessionId`,`normalizedName`) ⇒ one team per person per day; TTL on `createdAt` |
| `logs` | `t`, `event`, `data` (see section 7) | TTL on `t` |
| `votes` | `memberId`, `teamId`, `sessionId`, `full`, `half` (chosen portions; 0 or absent = "Count me in"), `updatedAt` (the record existing = voted) | unique `memberId` ⇒ one vote per member; `sessionId`; TTL on `updatedAt` |

Indexes are built automatically before the first request (`lib/db.ts`). The unique indexes are what make duplicates impossible even when two requests arrive at the same instant.

### Storage-saving: automatic clean-up after 2 weeks

Atlas free tier is small, so **all data (including the audit log) is deleted automatically 14 days after it was created** (`RETENTION_DAYS` in `lib/config.ts`). This uses MongoDB **TTL indexes**, so MongoDB itself removes expired documents roughly every minute. No cron job, no admin button and nothing to run on Vercel. Other savings: a vote is one tiny record (withdrawing deletes it), only a hash of the cookie token, no derived totals (computed on read), and only the indexes that are needed.
Changing `RETENTION_DAYS` later requires dropping the old TTL indexes in Atlas (or `collMod`), because MongoDB keeps the TTL value an index was created with.

## 7. Audit log

Every important action is logged (`lib/log.ts`). Each event is one JSON line with a UTC time `t`, Sri Lanka time `local`, the `event` name, details, and the caller's `ip`.

| Event | Logged when | Key details |
|---|---|---|
| `session_created` | first request of the day creates the day's session | date, opens, closes |
| `session_closed` | first request after 10:30 marks the session closed | date |
| `team_created` | a team is created | team, by |
| `member_joined` | someone joins (or creates) a team | name, team, createdTeam |
| `vote_submitted` | a member votes (a repeat of the same vote is not logged) | member, teamId, full, half |
| `vote_updated` | a member changes their chosen portions | member, teamId, full, half, previous |
| `vote_withdrawn` | a member withdraws their vote | member, teamId |
| `join_rejected` | refused: not open yet / closed / already in a team / name taken / team name taken | reason, name |
| `vote_rejected` | refused: not open yet / closed / not joined | reason |

Invalid-input rejections (malformed body) are printed but **not** stored in MongoDB, so junk traffic cannot fill the database. Cookies, tokens and the connection string are never logged (checked by `test/e2e.test.ts`). Page polling (`GET /api/state`) is not logged.

**Where to read it**

1. **Vercel:** project → **Logs** (or `vercel logs --follow` in a terminal). Search for an event name such as `vote_submitted` or a person's name. Vercel keeps runtime logs only for a limited time (depends on your plan).
2. **MongoDB (14 days):** the `logs` collection. Export it to a readable file on your PC with `npm run logs` (all 14 days) or `npm run logs -- 2` (last 2 days). Output: `logs/export-YYYY-MM-DD.log`, e.g.
   `2026-12-22 08:41:03  member_joined    name="Amal" team="Team A"`
3. **Local file:** when you run the app on your own computer it also appends to `logs/lunch.log` (Vercel's disk is read-only, so this is skipped there). The `logs/` folder is git-ignored.

Logging never breaks a request: if the log write fails it is reported to the console and the request carries on.

## 8. Code map

```
app/page.tsx              The single page (client component): header/countdown, create-join, voting, progress, teams
app/TeamCard.tsx          One team card
app/layout.tsx            Fonts (next/font) + html shell
app/globals.css           Tailwind v4 theme tokens ported from lunch_together.html
app/icon.svg              Favicon
app/api/state/route.ts    GET  current session + teams + "me"
app/api/join/route.ts     POST create team (+ first member) or join team
app/api/vote/route.ts     POST vote / withdraw my vote
lib/config.ts             Prices, serving sizes, open/close times, retention
lib/calc.ts               Team portions: chosen portions + cheapest mix for uncovered voters, team cost
lib/db.ts                 Cached Mongoose connection (reused across serverless invocations)
lib/models.ts             Schemas + indexes (unique + TTL)
lib/session.ts            Daily session (phase logic), cookie identity, name sanitizing
lib/state.ts              Builds the JSON the page shows
lib/log.ts                Audit log (stdout/Vercel, local file, MongoDB)
lib/http.ts               JSON body reader (content-type + size guard), error helper
scripts/export-logs.ts    `npm run logs`: MongoDB logs -> logs/export-*.log
test/                     calc, e2e (real API + MongoDB) and TTL tests
```

API summary (all JSON):

| Endpoint | Body | Success | Errors |
|---|---|---|---|
| `GET /api/state` | none | session (`phase`, times), `me`, `teams[]` | 500 |
| `POST /api/join` | `{name, teamId}` or `{name, teamName}` | full state + cookie | 400 invalid, 403 not open/closed, 409 already in a team / name or team name taken |
| `POST /api/vote` | `{vote: true}`, `{vote: true, full, half}` or `{vote: false}` | full state | 400 invalid, 401 not joined, 403 not open/closed |

## 9. Run, test, deploy

```bash
npm install
cp .env.example .env.local       # fill MONGODB_URI (never commit this file)
npm run dev                      # http://localhost:3000
npm test                         # calculation unit tests
npm run lint && npx tsc --noEmit
npm run build
```

Integration tests use a throw-away database called `lunch_test` and refuse to run against any other:

```bash
MONGODB_DB=lunch_test npx next start -p 3100        # after npm run build
MONGODB_DB=lunch_test node --env-file=.env.local --experimental-strip-types test/e2e.test.ts
MONGODB_DB=lunch_test node --env-file=.env.local --experimental-strip-types test/ttl.test.ts   # ~1-2 min
```

To look at the app outside 08:30–10:30 use a demo DB with an open session:
`MONGODB_DB=lunch_demo node --env-file=.env.local --experimental-strip-types test/seed-demo.ts` then `MONGODB_DB=lunch_demo npm run dev`.

### MongoDB Atlas

1. Create a free cluster and a database user (Database Access).
2. Network Access: allow `0.0.0.0/0` (Vercel's IPs change).
3. Connect → Drivers → copy the connection string.

### Vercel

1. Import the GitHub repo at vercel.com/new (Framework: Next.js, default settings).
2. Project → Settings → Environment Variables: add `MONGODB_URI` (the Atlas string). Optional: `MONGODB_DB` (default `lunch`). Set them for Production (and Preview if used).
3. Deploy. Tip: pick the Vercel function region closest to your Atlas region.
