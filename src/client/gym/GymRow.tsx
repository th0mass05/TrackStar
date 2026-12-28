import { Link } from 'react-router';
import type { DaySession } from '../checkin/useDayExtras.ts';
import { readDraft } from './draftStore.ts';

/** The day's gym sessions on the Today page, or a link to log one. */
export function GymRow({ date, sessions }: { date: string; sessions: DaySession[] }) {
  return (
    <div className="row">
      <span>Sets</span>
      <span className="gym-links">
        {sessions.map((s) => <Link key={s.id} to={`/workout/${s.id}`}>{s.session_type}</Link>)}
        {sessions.length === 0 && (
          <Link to={`/workout/new?date=${date}`}>{readDraft('new')?.date === date ? 'Continue' : 'Log sets'}</Link>
        )}
      </span>
    </div>
  );
}
