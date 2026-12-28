import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDays, daysBetween, formatDate, today } from '../../shared/dates.ts';
import type { WidgetProps } from '../../client/dashboard/widgets.ts';
import { Calendar } from '../../client/dashboard/Calendar.tsx';
import { Chart } from '../../client/dashboard/Chart.tsx';
import { useAnswers, YesNo } from '../../client/dashboard/YesNoBox.tsx';
import { formatNumber } from '../../client/dashboard/format.ts';
import { readDraft } from '../../client/gym/draftStore.ts';
import '../../client/gym/gym.css';
import { formatSet, groupSets, LOADS, progressFor, type Session } from '../../client/gym/training.ts';
import { useTraining } from '../../client/gym/useTraining.ts';
import { useModules } from '../../client/useModules.tsx';

type Training = NonNullable<ReturnType<typeof useTraining>['data']>;

/** Loads the sessions for a box, and covers the time before they arrive. */
function withTraining(Content: (props: WidgetProps & { training: Training }) => ReactNode) {
  return function TrainingBox(props: WidgetProps) {
    const { data, failed, retry } = useTraining();
    if (failed) {
      return (
        <div className="box-empty" role="alert">
          <p>Couldn’t load your sessions.</p>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      );
    }
    return data ? <Content {...props} training={data} /> : <div className="box-empty" />;
  };
}

const year = (date: string) => date.slice(0, 4);
const shortDate = (date: string) => formatDate(date, year(date) !== year(today()));

function LogLink({ date }: { date?: string }) {
  return <Link to={`/workout/new${date ? `?date=${date}` : ''}`}>{readDraft('new') ? 'Continue session' : 'Log session'}</Link>;
}

// --- Attendance ---

function whenOf(s: Session): string {
  return [s.start_time?.slice(0, 5), s.duration_min !== null && `${s.duration_min} min`].filter(Boolean).join(', ');
}

const Attendance = withTraining(({ training }) => {
  const { answers, error, answer, retry } = useAnswers('training', 'attended');
  const logsSets = useModules().items.some((i) => i.key === 'training/sets' && i.on);
  const byDay = Map.groupBy(training.sessions, (s) => s.date);
  if (!answers) {
    return <div className="box-empty">{error && <><p role="alert">{error}</p><button type="button" onClick={retry}>Try again</button></>}</div>;
  }
  return (
    <>
      <Calendar
        emptyLabel="not logged"
        dayOf={(date) => {
          const sessions = byDay.get(date);
          if (sessions) return { done: true, label: sessions.map((s) => [s.session_type, whenOf(s)].filter(Boolean).join(', ')).join('; ') };
          const went = answers.get(date);
          return went === undefined ? undefined : { done: went, label: went ? 'Went' : 'Didn’t go' };
        }}
      >
        {(date) => byDay.get(date)?.map((s) => (
          <span key={s.id}><Link to={`/workout/${s.id}`}>{s.session_type}</Link> <span className="muted">{whenOf(s)}</span></span>
        )) ?? (
          <>
            <span>{formatDate(date)}</span>
            {logsSets && answers.get(date) && <LogLink date={date} />}
            <YesNo value={answers.get(date)} onAnswer={(value) => void answer(date, value)} />
          </>
        )}
      </Calendar>
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
});

// --- Strength ---

const openHint = (logged: boolean) => (logged ? 'Click to open' : null);

const Strength = withTraining(({ training, box, onChange, asTable }) => {
  const navigate = useNavigate();
  const counts = new Map<number, number>();
  for (const s of training.sessions) {
    for (const e of s.training_session_exercises) {
      if (e.training_sets.length > 0) counts.set(e.exercise_id, (counts.get(e.exercise_id) ?? 0) + 1);
    }
  }
  const done = training.exercises.filter((e) => counts.has(e.id));
  // Until one is chosen, the exercise done most often.
  const exercise = done.find((e) => e.id === box.exerciseId) ??
    done.toSorted((a, b) => counts.get(b.id)! - counts.get(a.id)!)[0];
  const progress = exercise && progressFor(training.sessions, exercise.id);
  if (!progress) return <div className="box-empty"><p>Nothing logged</p><LogLink /></div>;

  const byReps = progress.loadType === 'bodyweight';
  const unit = byReps ? 'reps' : LOADS[progress.loadType].unit;
  const label = byReps ? 'Best set' : 'Estimated 1RM';
  const scored = progress.days.filter((d) => d.score !== null);
  const latest = scored[0];

  // Up to a year, and never so short that one point fills the graph.
  const byDate = new Map(scored.toReversed().map((d) => [d.date, d]));
  const last = latest?.date ?? today();
  const oldest = scored.map((d) => d.date).filter((d) => d >= addDays(last, -364)).at(-1) ?? last;
  const first = oldest < addDays(last, -29) ? oldest : addDays(last, -29);

  return (
    <>
      <select
        className="pick-exercise"
        aria-label="Exercise"
        value={exercise.id}
        onChange={(event) => onChange({ exerciseId: Number(event.target.value) })}
      >
        {done.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      {!latest ? (
        <div className="box-empty"><p>No weights logged</p></div>
      ) : (
        <>
          <p className="figure"><strong>{formatNumber(latest.score!, 1)}</strong> {unit} {byReps ? 'best set' : 'estimated 1RM'}</p>
          <p className="muted caption">Best {formatNumber(progress.record!.score!, 1)}, {shortDate(progress.record!.date)}</p>
          {asTable ? (
            <div className="table-scroll" tabIndex={0} role="region" aria-label={`${exercise.name} values`}>
              <table>
                <thead><tr><th scope="col">Date</th><th scope="col">Best set</th><th scope="col">{label}</th></tr></thead>
                <tbody>
                  {scored.map((d, i) => (
                    <tr key={`${d.sessionId}-${i}`}>
                      <th scope="row">{formatDate(d.date, true)}</th>
                      <td>{formatSet(d.best!)}</td>
                      <td>{formatNumber(d.score!, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Chart
              kind="line"
              dots
              label={`${exercise.name}, ${label}`}
              field={{ label, type: 'number', unit }}
              days={daysBetween(first, last).map((date) => ({
                date,
                value: byDate.get(date)?.score ?? null,
                estimated: byDate.get(date)?.best?.source === 'estimated',
              }))}
              average={null}
              target={null}
              maxGap={365}
              selected={null}
              pickHint={openHint}
              onPick={(date) => {
                const day = byDate.get(date);
                if (day) void navigate(`/workout/${day.sessionId}`);
              }}
            />
          )}
        </>
      )}
    </>
  );
});

// --- Logged sets ---

const LoggedSets = withTraining(({ training }) => {
  const names = new Map(training.exercises.map((e) => [e.id, e.name]));
  if (training.sessions.length === 0) return <div className="box-empty"><p>Nothing logged</p><LogLink /></div>;
  return (
    <>
      <p className="log-link"><LogLink /></p>
      <div className="table-scroll logged" tabIndex={0} role="region" aria-label="Logged sets, newest first">
        <table>
          <thead className="sr-only"><tr><th scope="col">Exercise</th><th scope="col">Sets, kg × reps</th></tr></thead>
          {training.sessions.map((s) => (
            <tbody key={s.id}>
              <tr className="session">
                <th scope="rowgroup"><Link to={`/workout/${s.id}`}>{s.session_type}</Link></th>
                <td>{shortDate(s.date)}</td>
              </tr>
              {s.training_session_exercises.map((e) => (
                <tr key={e.position}>
                  <th scope="row">
                    {names.get(e.exercise_id) ?? 'Archived exercise'}
                    {(e.load_type === 'per_dumbbell' || e.load_type === 'per_side') && (
                      <span className="muted"> {LOADS[e.load_type].label.toLowerCase()}</span>
                    )}
                  </th>
                  <td>
                    {groupSets(e.training_sets).map((group) => (
                      <div key={group.text} className={group.warmup ? 'muted' : undefined}>{group.text}</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
});

export const widgets = { attendance: Attendance, strength: Strength, sets: LoggedSets };
