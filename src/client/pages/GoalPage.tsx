import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { addDays, isDate, today } from '../../shared/dates.ts';
import { parseNumber, rangeHint } from '../checkin/questions.ts';
import '../dashboard/dashboard.css';
import { formatNumber, unitBeside, unitOf } from '../dashboard/format.ts';
import '../goals/goals.css';
import { DIRECTIONS, PRESETS, type Direction, type Goal, type Milestone, type Preset } from '../goals/goals.ts';
import { fieldsIn, strengthHistory, useHistory } from '../goals/useStandings.ts';
import { useTraining } from '../gym/useTraining.ts';
import { BackLink } from '../packages/BackLink.tsx';
import { ItemToggle, ModulePicker } from '../packages/ModulePicker.tsx';
import { fetchTargets, fieldsOf, saveTargets, targetable, type Targets } from '../targets.ts';
import { useModules } from '../useModules.tsx';

const CUSTOM: Preset = { id: 'custom', title: '', items: [] };

/** Sets up a goal: what to track, then the daily goals, then what to reach later. */
export function GoalPage() {
  const { id, preset: presetId } = useParams();
  const { goals } = useModules();
  const preset = presetId === 'custom' ? CUSTOM : PRESETS.find((p) => p.id === presetId);
  const existing = goals.find((g) => g.id === id);
  const [targets, setTargets] = useState<Targets | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    fetchTargets(today()).then(setTargets, (error: unknown) => {
      console.error('Loading daily goals failed', error);
      setFailed(true);
    });
  }, [attempt]);

  if (!preset && !existing) return <p className="empty">That goal doesn’t exist. <Link to="/goals">See your goals</Link></p>;
  if (failed) {
    return (
      <div className="empty" role="alert">
        <p>Couldn’t load your daily goals.</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </div>
    );
  }
  if (!targets) return <p className="empty">Loading…</p>;
  return <Form key={id ?? presetId} id={existing?.id ?? null} goal={existing?.goal ?? null} preset={preset ?? CUSTOM} targets={targets} />;
}

/** A future goal while it's being typed. `what` = "kind:of", or blank until chosen. */
interface Row {
  key: string;
  what: string;
  exercise: string;
  target: string;
  by: string;
}

const blankRow = (what = ''): Row => ({ key: crypto.randomUUID(), what, exercise: '', target: '', by: '' });
const toRow = (m: Milestone): Row => ({
  key: crypto.randomUUID(),
  what: m.kind === 'strength' ? 'strength:' : `${m.kind}:${m.of}`,
  exercise: m.kind === 'strength' ? m.of : '',
  target: String(m.target),
  by: m.by ?? '',
});

function Form({ id, goal, preset, targets }: { id: string | null; goal: Goal | null; preset: Preset; targets: Targets }) {
  const navigate = useNavigate();
  const { items, goals, saveGoal, deleteRow } = useModules();
  const training = useTraining();
  const listId = useId();
  const suggested = goal?.items ?? preset.items;
  const [title, setTitle] = useState(goal?.title ?? preset.title);
  const [chosen, setChosen] = useState(() => new Set(suggested));
  const [picking, setPicking] = useState(suggested.length === 0);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [directions, setDirections] = useState<Record<string, Direction>>(() => ({
    ...preset.directions,
    ...Object.fromEntries(goal?.daily.map((d) => [d.of, d.direction]) ?? []),
  }));
  const [rows, setRows] = useState<Row[]>(() =>
    goal ? goal.milestones.map(toRow) : preset.milestone ? [blankRow(`${preset.milestone.kind}:${preset.milestone.of}`)] : []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tracked = items.filter((i) => chosen.has(i.key));
  // What the suggestions leave out is behind a button, except anything already added.
  const shortList = items.filter((i) => suggested.includes(i.key) || chosen.has(i.key));
  const daily = targetable(tracked);
  // Numbers already in use as daily goals show as they are, so it's clear that this changes them.
  const amountOf = (key: string) => amounts[key] ?? (typeof targets.get(key) === 'number' ? String(targets.get(key)) : '');
  const directionOf = (d: (typeof daily)[number]) => directions[d.key] ?? d.target.direction;

  const aims = fieldsOf(tracked).flatMap(({ key, field }) => {
    const latest = { value: `latest:${key}`, label: field.label, field };
    const total = { value: `total:${key}`, label: `${field.label}, in total`, field };
    return field.aim ? { latest: [latest], total: [total], either: [latest, total] }[field.aim] : [];
  });
  const canLift = tracked.some((i) => i.key === 'training/sets' || i.key === 'training/strength');
  const usable = (row: Row) => (row.what === 'strength:' ? canLift : aims.some((a) => a.value === row.what));

  const weightRow = rows.find((r) => r.what === 'latest:bodyweight/weight');
  const weights = useHistory(weightRow ? fieldsIn([{ kind: 'latest', of: 'bodyweight/weight', target: 0, by: null }]) : [], today());
  const weightNow = weights?.get('bodyweight/weight')?.at(-1)?.value;

  function choose(key: string, on: boolean) {
    setChosen((now) => (on ? new Set([...now, key]) : new Set([...now].filter((k) => k !== key))));
  }
  const editRow = (key: string, change: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      void navigate('/goals');
    } catch (failure) {
      console.error('Saving a goal failed', failure);
      setError('Couldn’t save that. Try again.');
      setBusy(false);
    }
  }

  function save() {
    if (!title.trim()) return setError('Give the goal a title.');
    if (tracked.length === 0) return setError('Choose at least one module to track.');

    const changed: Targets = new Map();
    const kept: Goal['daily'] = [];
    for (const d of daily) {
      const typed = amountOf(d.key).trim();
      const value = typed === '' ? null : parseNumber(d.field, typed);
      if (typed !== '' && value === null) return setError(`${d.field.label}: ${rangeHint(d.field)}`);
      if (value !== null) kept.push({ of: d.key, direction: directionOf(d) });
      if (value !== (targets.get(d.key) ?? null)) changed.set(d.key, value);
    }

    const milestones: Milestone[] = [];
    for (const row of rows) {
      if (!usable(row) || (row.target.trim() === '' && !row.by && !row.exercise.trim())) continue;
      const split = row.what.indexOf(':');
      const kind = row.what.slice(0, split) as Milestone['kind'];
      const of = kind === 'strength' ? row.exercise.trim() : row.what.slice(split + 1);
      if (!of) return setError('Choose an exercise for your strength goal.');
      const field = aims.find((a) => a.value === row.what)?.field;
      // A total can pass what one day allows.
      const target = parseNumber(kind === 'latest' ? field! : { label: '', type: 'number', min: 0 }, row.target);
      if (target === null || (kind !== 'latest' && target === 0)) {
        return setError(`${field?.label ?? of}: ${kind === 'latest' ? rangeHint(field!) : 'Type a number above 0.'}`);
      }
      if (row.by && (!isDate(row.by) || (!goal && row.by <= today()))) return setError('Choose a date after today.');
      milestones.push({ kind, of, target, by: row.by || null });
    }

    void run(async () => {
      await saveTargets(changed);
      await saveGoal(id, {
        title: title.trim(), items: tracked.map((i) => i.key), daily: kept, milestones,
        created: goal?.created ?? `${today()} ${Date.now()}`,
      });
    });
  }

  return (
    <>
      <BackLink to="/goals">Goals</BackLink>
      <h1>{goal ? 'Edit goal' : preset.title || 'Your own goal'}</h1>
      <label className="text-field">
        Title
        <input maxLength={60} autoComplete="off" value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>

      <h2>What to track</h2>
      <p className="muted">Ticked modules are switched on when you save.</p>
      {picking ? <ModulePicker chosen={chosen} onChange={choose} /> : (
        <>
          <ul className="rows">
            {shortList.map((item) => <ItemToggle key={item.key} item={item} checked={chosen.has(item.key)} onChange={(on) => choose(item.key, on)} />)}
          </ul>
          <button type="button" onClick={() => setPicking(true)}>Add other modules</button>
        </>
      )}

      <h2>Daily goals</h2>
      <p className="muted">Leave any blank.</p>
      {daily.length === 0 ? <p className="muted">Nothing you’ve chosen can have a daily goal.</p> : (
        <ul className="rows goal-rows">
          {daily.map((d) => (
            <li key={d.key}>
              <span>{d.field.label}{unitBeside(d.field) && <span className="muted"> {d.field.unit}</span>}</span>
              {d.field.type === 'boolean' ? (
                <select aria-label={`${d.field.label}, daily goal`} value={amountOf(d.key)} onChange={(event) => setAmounts({ ...amounts, [d.key]: event.target.value })}>
                  <option value="">No goal</option>
                  <option value="1">Yes</option>
                  <option value="0">No</option>
                </select>
              ) : (
                <span className="goal-inputs">
                  <select aria-label={`${d.field.label}, at least or at most`} value={directionOf(d)} onChange={(event) => setDirections({ ...directions, [d.key]: event.target.value as Direction })}>
                    {Object.entries(DIRECTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <input
                    aria-label={`${d.field.label}, daily goal`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="–"
                    value={amountOf(d.key)}
                    onChange={(event) => setAmounts({ ...amounts, [d.key]: event.target.value })}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <h2>Future goals</h2>
      <p className="muted">What you want to reach, and by when. The date is optional.</p>
      {rows.map((row, i) => usableOrBlank(row) && (
        <fieldset key={row.key} className="future">
          <legend className="sr-only">Future goal {i + 1}</legend>
          <label className="text-field">
            Reach
            <select value={row.what} onChange={(event) => editRow(row.key, { what: event.target.value })}>
              <option value="">Choose</option>
              {aims.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              {canLift && <option value="strength:">Strength in an exercise</option>}
            </select>
          </label>
          {row.what === 'strength:' && (
            <label className="text-field">
              Exercise
              <input list={listId} autoComplete="off" value={row.exercise} onChange={(event) => editRow(row.key, { exercise: event.target.value })} />
            </label>
          )}
          <label className="text-field">
            {targetLabel(row)}
            <input inputMode="decimal" autoComplete="off" value={row.target} onChange={(event) => editRow(row.key, { target: event.target.value })} />
          </label>
          <label className="text-field">
            By
            <input type="date" min={addDays(today(), 1)} value={row.by} onChange={(event) => editRow(row.key, { by: event.target.value })} />
          </label>
          <button type="button" className="quiet" onClick={() => setRows(rows.filter((r) => r.key !== row.key))}>Remove<span className="sr-only"> future goal {i + 1}</span></button>
          {row === weightRow && <Pace now={weightNow} row={row} />}
        </fieldset>
      ))}
      <datalist id={listId}>{training.data?.exercises.map((e) => <option key={e.id} value={e.name} />)}</datalist>
      {aims.length > 0 || canLift
        ? <button type="button" onClick={() => setRows([...rows, blankRow(aims.length === 1 && !canLift ? aims[0]!.value : '')])}>Add a future goal</button>
        : <p className="muted">Nothing you’ve chosen can have a future goal.</p>}

      {error && <p role="alert" className="error">{error}</p>}
      <div className="save-bar">
        {id && goal && (
          <button
            type="button"
            className="quiet danger"
            disabled={busy}
            onClick={() => {
              if (!confirm(`Delete the goal ${goal.title}? Its daily goals end too. Your modules and data stay.`)) return;
              const shared = new Set(goals.filter((g) => g.id !== id).flatMap((g) => g.goal.daily.map((d) => d.of)));
              void run(async () => {
                await saveTargets(new Map(goal.daily.filter((d) => !shared.has(d.of)).map((d) => [d.of, null])));
                await deleteRow(id);
              });
            }}
          >
            Delete goal
          </button>
        )}
        <button type="button" className="primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save goal'}</button>
      </div>
    </>
  );

  function usableOrBlank(row: Row) {
    return row.what === '' || usable(row);
  }
  function targetLabel(row: Row): string {
    if (row.what !== 'strength:') {
      const field = aims.find((a) => a.value === row.what)?.field;
      return ['Target', field && unitOf(field)].filter(Boolean).join(', ');
    }
    const unit = training.data ? strengthHistory(training.data, row.exercise).unit : 'kg';
    return unit === 'kg' ? 'Estimated 1RM, kg' : 'Reps in one set';
  }
}

/** What a weight goal asks for each week. */
function Pace({ now, row }: { now: number | undefined; row: Row }) {
  const target = parseNumber({ label: '', type: 'number', min: 20, max: 300 }, row.target);
  const weeks = isDate(row.by) ? (Date.parse(row.by) - Date.parse(today())) / 604_800_000 : 0;
  if (now === undefined || target === null || weeks <= 0 || target === now) return null;
  const pace = (target - now) / weeks;
  return (
    <p className="muted" role="status">
      From {formatNumber(now, 1)} kg now, that’s {formatNumber(Math.abs(pace), 2)} kg {pace < 0 ? 'down' : 'up'} a week.
      {pace < -1 && ' Losing 0.5 to 1 kg a week is the usual advice, so a later date would be safer.'}
    </p>
  );
}
