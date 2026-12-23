# Lunch Together

One-page team lunch voting: create or join a team, vote if you're having lunch; each team's Full/Half portions are assigned from its vote count, and the cost is split among the voters.
Voting window: **08:30 – 10:30 Sri Lanka time**. Data is auto-deleted after 14 days.

**Full documentation: [SYSTEM.md](SYSTEM.md)** (how it works, calculations, security, database, deployment).

```bash
npm install
cp .env.example .env.local   # set MONGODB_URI, never commit it
npm run dev
```
