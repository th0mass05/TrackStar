import { useState } from 'react';
import { FREQUENCIES, TYPES, type CustomType } from '../customModules.ts';
import { useModules } from '../useModules.tsx';

/** Makes a module of the user's own. `onCreated` gets its item key. */
export function ModuleForm({ autoFocus = false, onCreated, onCancel }: { autoFocus?: boolean; onCreated: (key: string) => void; onCancel: () => void }) {
  const { items, addModule } = useModules();
  const [title, setTitle] = useState('');
  const [everyDays, setEveryDays] = useState(1);
  const [type, setType] = useState<CustomType>('number');
  const [unit, setUnit] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = title.trim();
  const duplicate = items.some((i) => i.name.toLowerCase() === name.toLowerCase());

  async function create() {
    setBusy(true);
    setFailed(false);
    try {
      onCreated(await addModule({ title: name, everyDays, type, unit: type === 'number' ? unit.trim() : '' }));
    } catch (error) {
      console.error('Adding the module failed', error);
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <form
      className="stack new-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (name && !duplicate && !busy) void create();
      }}
    >
      <label className="text-field">
        Title
        <input autoFocus={autoFocus} maxLength={40} autoComplete="off" value={title} aria-invalid={duplicate} onChange={(event) => setTitle(event.target.value)} />
      </label>
      {duplicate && <p className="error" role="alert">There’s already a module called that.</p>}
      <label className="text-field">
        How often
        <select value={everyDays} onChange={(event) => setEveryDays(Number(event.target.value))}>
          {FREQUENCIES.map(([days, label]) => <option key={days} value={days}>{label}</option>)}
        </select>
      </label>
      <label className="text-field">
        Value
        <select value={type} onChange={(event) => setType(event.target.value as CustomType)}>
          {Object.entries(TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {type === 'number' && (
        <label className="text-field">
          Unit
          <input maxLength={12} autoComplete="off" placeholder="Optional" value={unit} onChange={(event) => setUnit(event.target.value)} />
        </label>
      )}
      {failed && <p className="error" role="alert">Couldn’t add that. Try again.</p>}
      <div className="editor-actions">
        <button type="button" className="quiet" onClick={onCancel}>Cancel</button>
        <button type="submit" className="primary" disabled={!name || duplicate || busy}>{busy ? 'Adding…' : 'Add'}</button>
      </div>
    </form>
  );
}
