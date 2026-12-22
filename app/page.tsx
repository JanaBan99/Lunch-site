'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { UtensilsCrossed, Soup, CalendarDays, Clock, Users, UserPlus, PlusCircle, Minus, Plus, CheckCircle2, BadgeCheck } from 'lucide-react';
import type { AppState } from '@/lib/state';
import { FOOD, lkr } from '@/lib/config';
import TeamCard from './TeamCard';

const input = 'w-full rounded-ctl border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary';
const btn = 'inline-flex items-center justify-center gap-gutter-sm px-gutter-lg h-10 rounded-ctl bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg';
const pad = (n: number) => String(n).padStart(2, '0');

export default function Home() {
  const [state, setState] = useState<AppState | null>(null);
  const [skew, setSkew] = useState(0); // server time - browser time
  const [clock, setClock] = useState(0); // browser time, refreshed every second
  const initFor = useRef('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [name, setName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [qty, setQty] = useState({ full: 1, half: 0 });
  const [saved, setSaved] = useState('');

  const apply = useCallback((s: AppState) => {
    setState(s); setSkew(s.session.now - Date.now()); setClock(Date.now());
    // Start the quantity pickers from the user's saved vote (once per user).
    if (s.me && initFor.current !== s.me.memberId) {
      initFor.current = s.me.memberId;
      if (s.me.vote) setQty({ full: s.me.vote.fullQuantity, half: s.me.vote.halfQuantity });
    }
  }, []);
  const load = useCallback(() => fetch('/api/state').then((r) => r.json()).then((s) => !s.error && apply(s)).catch(() => {}), [apply]);

  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setClock(Date.now()), 1000); return () => clearInterval(t); }, []);

  async function send(path: string, body: object, ok?: string) {
    setBusy(true); setError(''); setSaved('');
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { setError(j.error || 'Something went wrong.'); load(); } else { apply(j); if (ok) setSaved(ok); }
    } catch { setError('Network error. Please try again.'); }
    setBusy(false);
  }

  if (!state) return <p className="p-gutter-xl text-center text-light-on-surface-variant">Loading…</p>;

  const t = clock + skew; // server-aligned time; the server still re-checks every request
  const secsTo = (iso: string) => Math.max(0, Math.floor((new Date(iso).getTime() - t) / 1000));
  const hms = (n: number) => `${pad(Math.floor(n / 3600))}:${pad(Math.floor((n % 3600) / 60))}:${pad(n % 60)}`;
  const closed = t >= new Date(state.session.closingTime).getTime();
  const upcoming = !closed && t < new Date(state.session.openingTime).getTime();
  const open = !closed && !upcoming;
  const { me, teams } = state;
  const myTeam = teams.find((t) => t.id === me?.teamId);
  const selTeam = teamId || teams[0]?.id || '';
  const people = teams.reduce((s, t) => s + t.members.length, 0);
  const voted = teams.reduce((s, t) => s + t.members.filter((m) => m.voted).length, 0);
  const cost = qty.full * FOOD.full.price + qty.half * FOOD.half.price;
  const dateLabel = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(clock + skew));
  const parts = [qty.full && `${qty.full} Full`, qty.half && `${qty.half} Half`].filter(Boolean).join(', ') || 'No portions selected';

  const step = (k: 'full' | 'half', d: number) => { setSaved(''); setQty((q) => ({ ...q, [k]: Math.max(0, Math.min(50, q[k] + d)) })); };

  return (
    <div className="max-w-5xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-lg md:py-gutter-xl flex flex-col gap-section">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-md pb-gutter-lg border-b border-light-outline-variant">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-secondary-95 text-light-secondary"><UtensilsCrossed size={20} /></span>
            <h1 className="font-display text-display-lg-mobile md:text-display-lg">Lunch Together</h1>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">Let&apos;s decide what&apos;s for lunch.</p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm md:justify-end">
          <Pill icon={<CalendarDays size={16} />}><span className="font-label text-label-md tabular-nums">{dateLabel}</span></Pill>
          <Pill icon={<Clock size={16} className="text-light-secondary" />}>
            <span className="font-mono text-mono-md tabular-nums">
              {closed ? 'Voting closed' : upcoming ? `Opens in ${hms(secsTo(state.session.openingTime))}` : `Closes in ${hms(secsTo(state.session.closingTime))}`}
            </span>
          </Pill>
          <span role="status" className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${closed ? 'bg-light-error-container text-light-on-error-container' : upcoming ? 'bg-secondary-95 text-light-secondary' : 'bg-primary-95 text-light-primary'}`}>
            <span className={`w-2 h-2 rounded-full ${closed ? 'bg-light-error' : upcoming ? 'bg-light-secondary' : 'bg-light-primary'}`} aria-hidden />
            <span className="font-label text-label-md">{closed ? 'Voting Closed' : upcoming ? 'Opens 8:30 AM' : 'Voting Open · closes 10:30 AM'}</span>
          </span>
        </div>
      </header>

      <main className="flex flex-col gap-section">
        {error && <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm font-body text-body-md">{error}</div>}

        {/* Create / Join */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md">{me ? 'Your Team' : 'Join or Create a Team'}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">{me ? (closed ? 'Voting has ended.' : 'You are in. Vote below.') : 'Pick your team before placing your lunch vote.'}</p>
            </div>
            {me && myTeam && (
              <div className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary-95 border border-light-outline-variant text-light-primary max-w-full min-w-0">
                <Users size={18} className="shrink-0" /><span className="font-label text-label-lg min-w-0 break-all">{me.name} — <span className="uppercase">{myTeam.name}</span></span>
              </div>
            )}
          </div>

          {!me && !open && <p className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg font-body text-body-md">{upcoming ? 'Voting opens at 8:30 AM (Sri Lanka time). Come back then to create or join a team.' : 'Voting is closed for today. Teams can no longer be created or joined.'}</p>}

          {!me && open && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
              <div className="inline-flex p-gutter-xs rounded-ctl bg-light-surface-container-low border border-light-outline-variant self-start" role="group" aria-label="Team action">
                {(['join', 'create'] as const).map((m) => (
                  <button key={m} aria-pressed={mode === m} type="button" onClick={() => setMode(m)}
                    className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-lg transition-colors ${mode === m ? 'bg-light-surface-container-lowest shadow-sm' : 'text-light-on-surface-variant hover:text-light-on-surface'}`}>
                    {m === 'join' ? 'Join a Team' : 'Create a Team'}
                  </button>
                ))}
              </div>
              <form className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-end"
                onSubmit={(e) => { e.preventDefault(); send('/api/join', mode === 'join' ? { name, teamId: selTeam } : { name, teamName }); }}>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">Your name</span>
                  <input className={input} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kasun" />
                </label>
                {mode === 'join' ? (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">Select existing team</span>
                    <select className={input} required value={selTeam} onChange={(e) => setTeamId(e.target.value)}>
                      {teams.length === 0 && <option value="">No teams yet. Create one!</option>}
                      {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.members.length} {t.members.length === 1 ? 'member' : 'members'})</option>)}
                    </select>
                  </label>
                ) : (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">Team name</span>
                    <input className={input} required maxLength={40} value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="e.g. Team C" />
                  </label>
                )}
                <button type="submit" disabled={busy || (mode === 'join' && !selTeam)} className={btn}>
                  {mode === 'join' ? <><UserPlus size={18} />Join Team</> : <><PlusCircle size={18} />Create Team</>}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Voting (only once in a team) */}
        {me && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-gutter-xs">
              <h2 className="font-headline text-headline-md">Vote for Today&apos;s Lunch</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">{closed ? 'Voting closed at 10:30 AM.' : 'Choose your portions and submit before 10:30 AM.'}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
              {(['full', 'half'] as const).map((k) => (
                <article key={k} className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
                  <div className="relative h-32 bg-secondary-95 flex items-center justify-center text-light-secondary">
                    <Soup size={k === 'full' ? 64 : 48} strokeWidth={1.5} aria-hidden />
                    <span className="absolute top-gutter-md left-gutter-md inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-95 text-light-secondary border border-light-outline-variant">
                      <Users size={14} /><span className="font-label text-label-sm">Serves {FOOD[k].serves} people</span>
                    </span>
                  </div>
                  <div className="p-gutter-lg flex flex-col gap-gutter-md flex-1 justify-between">
                    <div className="flex items-start justify-between gap-gutter-md">
                      <h3 className="font-title text-title-lg uppercase">{FOOD[k].label} portion</h3>
                      <span className="font-headline text-headline-md text-light-secondary tabular-nums">{lkr(FOOD[k].price)}</span>
                    </div>
                    <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
                      <span className="font-label text-label-md text-light-on-surface-variant">Quantity</span>
                      <div className="inline-flex items-center gap-gutter-sm">
                        <button type="button" aria-label={`Decrease ${k} quantity`} disabled={!open} onClick={() => step(k, -1)} className="inline-flex items-center justify-center w-9 h-9 rounded-ctl bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container"><Minus size={18} /></button>
                        <span aria-live="polite" className="w-8 text-center font-title text-title-lg tabular-nums">{qty[k]}</span>
                        <button type="button" aria-label={`Increase ${k} quantity`} disabled={!open} onClick={() => step(k, 1)} className="inline-flex items-center justify-center w-9 h-9 rounded-ctl bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container"><Plus size={18} /></button>
                      </div>
                    </footer>
                  </div>
                </article>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md shadow-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md tabular-nums">{closed && !me.vote ? 'You did not submit a vote.' : `${closed ? 'Your vote' : 'Selected'}: ${parts} (${lkr(cost)})`}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">{closed ? 'Votes can no longer be changed.' : 'You can update your vote anytime before 10:30 AM.'}</span>
              </div>
              <button type="button" disabled={busy || !open} onClick={() => send('/api/vote', { fullQuantity: qty.full, halfQuantity: qty.half }, `Vote saved: ${parts}.`)} className={`${btn} h-11 px-gutter-xl`}>
                <CheckCircle2 size={20} />{me.vote ? 'Update My Vote' : 'Submit My Vote'}
              </button>
            </div>
            {saved && <div role="status" className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary-95 border border-light-outline-variant text-light-primary font-body text-body-md"><BadgeCheck size={20} />{saved}</div>}
          </section>
        )}

        {/* Progress */}
        {people > 0 && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg">Voting Status</h2>
              <div className="flex items-center gap-gutter-md">
                <span className="font-label text-label-lg text-light-primary tabular-nums">{voted} out of {people} employees have voted</span>
                <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">{people - voted} pending</span>
              </div>
            </div>
            <div className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden" role="progressbar" aria-label="Employees who have voted" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((voted / people) * 100)}>
              <div className="h-full rounded-full bg-light-primary transition-all duration-200" style={{ width: `${(voted / people) * 100}%` }} />
            </div>
          </section>
        )}

        {/* Teams */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md">Teams</h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">Costs split evenly per team</span>
          </div>
          {teams.length === 0
            ? <p className="font-body text-body-md text-light-on-surface-variant">No teams yet. Create the first one above.</p>
            : <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">{teams.map((t) => <TeamCard key={t.id} team={t} meId={me?.memberId} myTeam={t.id === me?.teamId} />)}</div>}
        </section>
      </main>
    </div>
  );
}

function Pill({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant">{icon}<span className="text-light-on-surface">{children}</span></div>;
}
