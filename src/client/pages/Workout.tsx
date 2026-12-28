import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { isDate, today } from '../../shared/dates.ts';
import { AddExercise } from '../gym/AddExercise.tsx';
import { readDraft, writeDraft } from '../gym/draftStore.ts';
import { ExerciseEditor } from '../gym/ExerciseEditor.tsx';
import '../gym/gym.css';
import { countDone, draftOf, emptyDraft, prefill, prefillExercise, sessionTypes, type Draft, type Session } from '../gym/training.ts';
import { deleteSession, saveSession, useTraining } from '../gym/useTraining.ts';

export function Workout() {
  const { id = 'new' } = useParams();
  const training = useTraining();
  const { data, failed, retry } = training;
  if (failed) {
    return (
      <div className="empty" role="alert">
        <p>Couldn’t load your sessions.</p>
        <button type="button" onClick={retry}>Try again</button>
      </div>
    );
  }
  if (!data) return <p className="empty">Loading…</p>;
  const session = data.sessions.find((s) => String(s.id) === id) ?? null;
  if (id !== 'new' && !session) {
    return <p className="empty">That session doesn’t exist. <Link to="/dashboard">Dashboard</Link></p>;
  }
  return <Editor key={id} id={id} session={session} data={data} addExercise={training.addExercise} />;
}

interface EditorProps {
  id: string;
  session: Session | null;
  data: NonNullable<ReturnType<typeof useTraining>['data']>;
  addExercise: ReturnType<typeof useTraining>['addExercise'];
}

function Editor({ id, session, data, addExercise }: EditorProps) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const asked = params.get('date');
  const [draft, setDraft] = useState<Draft>(
    () => readDraft(id) ?? (session ? draftOf(session) : emptyDraft(isDate(asked) && asked <= today() ? asked : today())),
  );
  const [changed, setChanged] = useState(() => readDraft(id) !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(change: Partial<Draft> | ((current: Draft) => Partial<Draft>)) {
    setChanged(true);
    setDraft((current) => {
      const next = { ...current, ...(typeof change === 'function' ? change(current) : change) };
      writeDraft(id, next);
      return next;
    });
  }
  function leave() {
    writeDraft(id, null);
    // Back to where it was opened from, or Today if this was the first page.
    if ((window.history.state as { idx?: number } | null)?.idx) void navigate(-1);
    else void navigate('/');
  }
  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      leave();
    } catch (e) {
      console.error(failure, e);
      setError(failure);
      setBusy(false);
    }
  }

  if (!draft.type) {
    const choose = (type: string) => update({ type, exercises: prefill(data.sessions, type) });
    return (
      <div className="gym">
        <h1>Log session</h1>
        <div className="types">
          {sessionTypes(data.sessions).map((type) => <button key={type} type="button" onClick={() => choose(type)}>{type}</button>)}
        </div>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            const type = String(new FormData(event.currentTarget).get('type')).trim();
            if (type) choose(type);
          }}
        >
          <input name="type" aria-label="Another type" placeholder="Other" autoComplete="off" />
          <button type="submit">Start</button>
        </form>
      </div>
    );
  }

  const done = countDone(draft);
  const durationOk = draft.duration === '' || /^[1-9]\d{0,3}$/.test(draft.duration);
  // A visit can be saved without exercises, but not with a list that nobody ticked.
  const canSave = changed && !busy && durationOk && draft.type.trim() !== '' &&
    (done > 0 || draft.exercises.every((e) => e.noSets));

  return (
    <div className="gym">
      <div className="title-row">
        <h1>{draft.type}</h1>
        <input
          type="date"
          aria-label="Date"
          max={today()}
          value={draft.date}
          onChange={(event) => {
            if (isDate(event.target.value) && event.target.value <= today()) update({ date: event.target.value });
          }}
        />
      </div>

      {draft.exercises.map((exercise) => (
        <ExerciseEditor
          key={exercise.key}
          name={data.exercises.find((e) => e.id === exercise.exerciseId)?.name ?? 'Archived exercise'}
          exercise={exercise}
          onChange={(next) => update({ exercises: draft.exercises.map((e) => (e.key === exercise.key ? next : e)) })}
          onRemove={() => update({ exercises: draft.exercises.filter((e) => e.key !== exercise.key) })}
        />
      ))}

      <AddExercise
        exercises={data.exercises}
        onCreate={addExercise}
        // A new exercise takes a moment to create, so add it to the list as it is by then.
        onAdd={(exercise) => update((d) => ({ exercises: [...d.exercises, prefillExercise(data.sessions, exercise)] }))}
      />

      <details>
        <summary>Details</summary>
        <label className="row">Type<input value={draft.type} maxLength={40} onChange={(e) => update({ type: e.target.value || ' ' })} /></label>
        <label className="row">Start time<input type="time" value={draft.startTime} onChange={(e) => update({ startTime: e.target.value })} /></label>
        <label className="row">
          Minutes
          <input inputMode="numeric" placeholder="–" value={draft.duration} aria-invalid={!durationOk} onChange={(e) => update({ duration: e.target.value.trim() })} />
        </label>
        <textarea aria-label="Notes" placeholder="Notes" rows={1} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
        {session && (
          <button
            type="button"
            className="quiet danger"
            disabled={busy}
            onClick={() => {
              if (confirm('Delete this session and all its sets?')) void run(() => deleteSession(session.id), 'Couldn’t delete the session. Try again.');
            }}
          >
            Delete session
          </button>
        )}
      </details>

      <div className="save-bar">
        {error && <p role="alert" className="error">{error}</p>}
        {changed && (
          <button
            type="button"
            className="quiet"
            disabled={busy}
            onClick={() => {
              if (confirm(session ? 'Discard your changes?' : 'Discard this session?')) leave();
            }}
          >
            Discard
          </button>
        )}
        <button type="button" className="primary" disabled={!canSave} onClick={() => void run(() => saveSession(draft, session?.id ?? null), 'Couldn’t save. Your session is kept on this device, so try again.')}>
          {busy ? 'Saving…' : done > 0 ? `Save ${done} ${done === 1 ? 'set' : 'sets'}` : 'Save'}
        </button>
      </div>
    </div>
  );
}
