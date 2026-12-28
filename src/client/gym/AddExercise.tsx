import { useId, useState } from 'react';
import { LOADS, MUSCLES, type Exercise, type LoadType } from './training.ts';

interface Props {
  exercises: Exercise[];
  onAdd: (exercise: Exercise) => void;
  onCreate: (name: string, muscle: string, loadType: LoadType) => Promise<Exercise>;
}

/** Finds an exercise by name. A name that isn't in the library asks two questions, then joins it. */
export function AddExercise({ exercises, onAdd, onCreate }: Props) {
  const listId = useId();
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [muscle, setMuscle] = useState('');
  const [load, setLoad] = useState<LoadType>('barbell');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = text.trim();
  const match = exercises.find((e) => e.name.toLowerCase() === name.toLowerCase());
  const muscles = [...new Set([...MUSCLES, ...exercises.map((e) => e.main_muscle)])];

  function add(exercise: Exercise) {
    onAdd(exercise);
    setText('');
    setCreating(false);
    setMuscle('');
  }
  async function submit() {
    if (match) return add(match);
    if (!creating) return setCreating(true);
    if (!muscle) return;
    setBusy(true);
    setFailed(false);
    try {
      add(await onCreate(name, muscle, load));
    } catch (error) {
      console.error('Adding the exercise failed', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="add-exercise"
      onSubmit={(event) => {
        event.preventDefault();
        if (name && !busy) void submit();
      }}
    >
      <div className="inline-form">
        <input
          list={listId}
          aria-label="Exercise"
          placeholder="Add exercise"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setCreating(false);
          }}
        />
        <datalist id={listId}>{exercises.map((e) => <option key={e.id} value={e.name} />)}</datalist>
        <button type="submit" disabled={!name || busy || (creating && !muscle)}>{creating ? 'Create' : 'Add'}</button>
      </div>
      {creating && !match && (
        <div className="inline-form">
          <select aria-label="Main muscle" value={muscle} onChange={(event) => setMuscle(event.target.value)}>
            <option value="" disabled>Main muscle</option>
            {muscles.map((m) => <option key={m} value={m}>{m[0]!.toUpperCase() + m.slice(1)}</option>)}
          </select>
          <select aria-label="How the weight is counted" value={load} onChange={(event) => setLoad(event.target.value as LoadType)}>
            {Object.entries(LOADS).map(([id, l]) => <option key={id} value={id}>{l.label}</option>)}
          </select>
        </div>
      )}
      {failed && <p role="alert" className="error">Couldn’t add that exercise. Try again.</p>}
    </form>
  );
}
