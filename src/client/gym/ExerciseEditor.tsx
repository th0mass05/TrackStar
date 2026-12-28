import { changeSet, isValid, LOADS, nextSet, type DraftExercise, type DraftSet, type LoadType } from './training.ts';

interface Props {
  name: string;
  exercise: DraftExercise;
  onChange: (exercise: DraftExercise) => void;
  onRemove: () => void;
}

export function ExerciseEditor({ name, exercise, onChange, onRemove }: Props) {
  const { sets } = exercise;
  const setAt = (index: number, set: DraftSet) => onChange({ ...exercise, sets: sets.map((s, i) => (i === index ? set : s)) });
  let working = 0;

  return (
    <section className="exercise" aria-label={name}>
      <div className="exercise-head">
        <h2>{name}</h2>
        <button
          type="button"
          className="quiet"
          aria-label={`Remove ${name}`}
          onClick={() => {
            if (!sets.some((s) => s.done) || confirm(`Remove ${name} and its sets?`)) onRemove();
          }}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </div>
      {sets.length > 0 && (
        <div className="set-row muted">
          <span>Set</span>
          <select
            aria-label={`How the weight is counted for ${name}`}
            value={exercise.loadType}
            onChange={(event) => onChange({ ...exercise, loadType: event.target.value as LoadType })}
          >
            {Object.entries(LOADS).map(([id, load]) => <option key={id} value={id}>{load.label} kg</option>)}
          </select>
          <span>Reps</span>
          <span />
        </div>
      )}
      {sets.map((set, i) => {
        if (!set.warmup) working++;
        const label = set.warmup ? 'W' : String(working);
        return (
          <div key={i} className={`set-row${set.done ? ' done' : ''}`}>
            <button type="button" className="quiet" aria-label={`Set ${i + 1}, warm-up`} aria-pressed={set.warmup} onClick={() => setAt(i, { ...set, warmup: !set.warmup })}>
              {label}
            </button>
            <input
              inputMode="decimal"
              autoComplete="off"
              aria-label={`${name} set ${i + 1} weight`}
              placeholder="–"
              value={set.weight}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setAt(i, changeSet(set, { weight: event.target.value }))}
            />
            <input
              inputMode="numeric"
              autoComplete="off"
              aria-label={`${name} set ${i + 1} reps`}
              placeholder="–"
              value={set.reps}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setAt(i, changeSet(set, { reps: event.target.value }))}
            />
            <input
              type="checkbox"
              aria-label={`${name} set ${i + 1} done`}
              checked={set.done}
              disabled={!isValid(set)}
              onChange={(event) => setAt(i, { ...set, done: event.target.checked })}
            />
          </div>
        );
      })}
      <button type="button" className="quiet add-set" onClick={() => onChange({ ...exercise, noSets: false, sets: [...sets, nextSet(sets)] })}>Add set</button>
    </section>
  );
}
