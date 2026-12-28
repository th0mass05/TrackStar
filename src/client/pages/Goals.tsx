import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { FieldDef } from '../../shared/module.ts';
import { formatDate, today } from '../../shared/dates.ts';
import { formatNumber, unitBeside } from '../dashboard/format.ts';
import { fetchDaily, withSums, type DailyRow } from '../dashboard/useDailyValues.ts';
import '../goals/goals.css';
import { isMet, outlook, PRESETS, standing, type Direction, type Goal, type Milestone } from '../goals/goals.ts';
import { fetchHistory, fieldsIn, strengthHistory, type Dated } from '../goals/useStandings.ts';
import { useTraining } from '../gym/useTraining.ts';
import { fetchTargets, type Targets } from '../targets.ts';
import { useModules } from '../useModules.tsx';

interface Loaded {
  /** Today's answers, keyed "module/field". */
  now: Map<string, unknown>;
  targets: Targets;
  history: Map<string, Dated>;
}

async function load(goals: Goal[]): Promise<Loaded> {
  const from = goals.map((g) => g.created.slice(0, 10)).sort()[0] ?? today();
  const [daily, targets, history] = await Promise.all([
    fetchDaily(today(), today()),
    fetchTargets(today()),
    fetchHistory(goals.flatMap((g) => fieldsIn(g.milestones)), from),
  ]);
  const rows: DailyRow[] = withSums(daily.rows, daily.sums);
  return { now: new Map(rows.map((r) => [`${r.module_id}/${r.field_id}`, r.value])), targets, history };
}

export function Goals() {
  const { goals } = useModules();
  return (
    <>
      <h1>Goals</h1>
      {goals.length > 0 && <Current />}
      <h2>Add a goal</h2>
      <ul className="rows links">
        {PRESETS.map((p) => <li key={p.id}><Link to={`/goals/new/${p.id}`}>{p.title}</Link></li>)}
        <li><Link to="/goals/new/custom">Make your own goal</Link></li>
      </ul>
    </>
  );
}

function Current() {
  const { goals } = useModules();
  const training = useTraining();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    load(goals.map((g) => g.goal)).then(
      (data) => {
        if (current) setLoaded(data);
      },
      (error: unknown) => {
        console.error('Loading goals failed', error);
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [goals, attempt]);

  if (failed || training.failed) {
    return (
      <div className="empty" role="alert">
        <p>Couldn’t load your progress.</p>
        <button type="button" onClick={() => { setAttempt((n) => n + 1); training.retry(); }}>Try again</button>
      </div>
    );
  }
  if (!loaded || !training.data) return <p className="empty">Loading…</p>;
  return goals.map(({ id, goal }) => <GoalCard key={id} id={id} goal={goal} loaded={loaded} training={training.data!} />);
}

function GoalCard({ id, goal, loaded, training }: { id: string; goal: Goal; loaded: Loaded; training: NonNullable<ReturnType<typeof useTraining>['data']> }) {
  const { items } = useModules();
  const fields = useMemo(() => new Map<string, FieldDef>(items.flatMap(({ def }) => Object.entries(def.fields).map(([f, field]) => [`${def.id}/${f}`, field] as const))), [items]);
  // A goal's module may have been switched off or deleted since.
  const tracked = new Set(items.filter((i) => i.on).map((i) => i.def.id));
  const daily = goal.daily.flatMap(({ of, direction }) => {
    const field = fields.get(of);
    const target = loaded.targets.get(of);
    return field && typeof target === 'number' && tracked.has(of.split('/')[0]!) ? [{ of, direction, field, target }] : [];
  });
  return (
    <section className="goal" aria-label={goal.title}>
      <div className="group-head">
        <h2>{goal.title}</h2>
        <Link to={`/goals/${id}`} className="muted">Edit<span className="sr-only"> {goal.title}</span></Link>
      </div>
      {goal.milestones.map((m, i) => <Progress key={i} milestone={m} goal={goal} field={fields.get(m.of)} loaded={loaded} training={training} />)}
      {daily.length > 0 && (
        <>
          <h3>Today</h3>
          <ul className="rows">
            {daily.map((d) => <DailyLine key={d.of} {...d} value={loaded.now.get(d.of)} />)}
          </ul>
        </>
      )}
      {goal.milestones.length + daily.length === 0 && <p className="muted">No targets set. <Link to={`/goals/${id}`}>Set some</Link></p>}
    </section>
  );
}

function DailyLine({ field, direction, target, value }: { field: FieldDef; direction: Direction; target: number; value: unknown }) {
  const logged = typeof value === 'number' || typeof value === 'boolean';
  const met = logged && isMet(direction, Number(value), target);
  const unit = unitBeside(field) && ` ${field.unit}`;
  let text: string;
  if (field.type === 'boolean') text = logged ? (value ? 'Yes' : 'No') : `Goal: ${target ? 'yes' : 'no'}`;
  else {
    const goal = { 'at-least': '', 'at-most': 'at most ', 'close-to': 'about ' }[direction] + formatNumber(target) + unit;
    text = logged ? `${formatNumber(Number(value))} of ${goal}` : `Goal: ${goal}`;
  }
  return (
    <li className="daily-line">
      <span>{field.label}</span>
      <span className={met ? undefined : 'muted'}>
        {text}
        {met && (
          <>
            <span className="sr-only">, met</span>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.500l3.500 3.500 6.500-7.500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </>
        )}
      </span>
    </li>
  );
}

function Progress({ milestone: m, goal, field, loaded, training }: { milestone: Milestone; goal: Goal; field: FieldDef | undefined; loaded: Loaded; training: Parameters<typeof strengthHistory>[0] }) {
  const strength = m.kind === 'strength' ? strengthHistory(training, m.of) : null;
  if (!strength && !field) return null;
  const unit = strength?.unit ?? field!.unit ?? '';
  const label = strength ? `${m.of}${strength.unit === 'kg' ? ', estimated 1RM' : ', best set'}` : m.kind === 'total' ? `${field!.label}, in total` : field!.label;
  const amount = (n: number) => `${formatNumber(n, 1)}${unit && ` ${unit}`}`;
  const at = standing(m.kind, strength?.values ?? loaded.history.get(m.of) ?? [], goal.created.slice(0, 10));
  const view = at && outlook(at, m.target, m.by, today());
  const late = view && !view.reached && m.by !== null && m.by < today();
  return (
    <div className="milestone">
      <p><span>{label}</span><strong>{amount(m.target)}</strong></p>
      <div className="bar" aria-hidden="true"><span style={{ inlineSize: `${(view?.done ?? 0) * 100}%` }} /></div>
      <p className="muted">
        <span>{!at ? 'Not logged yet' : view!.reached ? `Reached, now ${amount(at.now)}` : `Now ${amount(at.now)}`}</span>
        <span>
          {view && !view.reached && `${amount(view.left)} to go`}
          {view?.perWeek != null && `, ${amount(Math.abs(view.perWeek))} a week`}
          {m.by && !view?.reached && (late ? `, was due ${formatDate(m.by, true)}` : `${view ? ' ' : ''}by ${formatDate(m.by, true)}`)}
        </span>
      </p>
    </div>
  );
}
