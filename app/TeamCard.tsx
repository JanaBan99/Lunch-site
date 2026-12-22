import type { AppState } from '@/lib/state';
import { lkr, lkr2 } from '@/lib/config';

type Team = AppState['teams'][number];

export default function TeamCard({ team, meId, myTeam }: { team: Team; meId?: string; myTeam: boolean }) {
  const n = team.members.length;
  const ordered = team.full + team.half > 0;
  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
      <div className="flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <h3 className="font-title text-title-lg uppercase truncate">{team.name}</h3>
            {myTeam && <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-95 text-light-primary font-label text-label-sm">Your Team</span>}
          </div>
          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums shrink-0">{n} {n === 1 ? 'Member' : 'Members'}</span>
        </header>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Members</span>
          <ul className="divide-y divide-light-surface-container">
            {team.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-gutter-sm py-gutter-xs">
                <span className="font-body text-body-md break-all">{m.name}{m.id === meId ? ' (You)' : ''}</span>
                <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full shrink-0 ${m.voted ? 'bg-primary-95 text-light-primary' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
                  <span className={`w-2 h-2 rounded-full ${m.voted ? 'bg-light-primary' : 'bg-light-outline'}`} aria-hidden />
                  <span className="font-label text-label-sm">{m.voted ? 'Voted ✓' : 'Not voted'}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
        <Row k="Food order" v={`${team.full} Full + ${team.half} Half`} />
        <Row k="Total food cost" v={lkr(team.total)} />
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant">Serving capacity</span>
          <span className="font-label text-label-lg tabular-nums text-right">
            {team.capacity} for {n}{' '}
            {!ordered ? <span className="text-light-on-surface-variant">· no food yet</span>
              : team.diff < 0 ? <span className="text-light-error">· short by {-team.diff}</span>
              : team.diff > 0 ? <span className="text-light-primary">· {team.diff} extra</span>
              : <span className="text-light-primary">· exact fit</span>}
          </span>
        </div>

        <div className="rounded-ctl bg-secondary-95 p-gutter-md flex items-baseline justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-light-secondary">Individual contribution</span>
          <div className="text-right">
            <span className="font-headline text-headline-lg text-light-secondary tabular-nums">{lkr2(team.perPerson)}</span>
            <span className="font-body text-body-sm text-light-secondary"> per person</span>
          </div>
        </div>
      </div>
    </article>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-center justify-between gap-gutter-sm">
    <span className="font-body text-body-sm text-light-on-surface-variant">{k}</span>
    <span className="font-label text-label-lg tabular-nums">{v}</span>
  </div>
);
