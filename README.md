# Lunch Together

One-page team lunch voting: create or join a team, vote if you're having lunch and either choose your Full/Half portions or let your team's headcount decide them; the cost is split among each team's voters.
Voting window: **08:30 – 10:30 Sri Lanka time**. Data is auto-deleted after 14 days.

**Full documentation: [SYSTEM.md](SYSTEM.md)** (how it works, calculations, security, database, deployment).

```bash
npm install
cp .env.example .env.local   # set MONGODB_URI, never commit it
npm run dev
```
