import { useId, useState } from 'react';
import type { ModuleDef, OptionValue } from '../shared/module.ts';
import { useModules } from './useModules.tsx';

/** Options that no page uses yet. Remove one from here when it is used. */
const NOT_USED_YET = new Set(['nutrition/useBuffer', 'nutrition/bufferKcal']);

/** A module's own options, saved as they're changed. `on` = the parts that are ticked. */
export function ModuleOptions({ def, on }: { def: ModuleDef; on: string[] }) {
  const { savedOptionsOf, setOptions } = useModules();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const options = savedOptionsOf(def.id);
  const shown = on.length === 0 ? [] : Object.entries(def.options ?? {})
    .filter(([id, option]) => !NOT_USED_YET.has(`${def.id}/${id}`) && (option.needs ?? []).every((part) => on.includes(part)));
  if (shown.length === 0) return null;

  /** Resolves to whether it was saved. */
  async function set(id: string, value: OptionValue): Promise<boolean> {
    setBusy(true);
    setFailed(false);
    try {
      await setOptions(def.id, { [id]: value });
      return true;
    } catch (error) {
      console.error('Saving an option failed', error);
      setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="options">
      {shown.map(([id, option]) => {
        if (option.type === 'list') {
          return <ListOption key={id} label={option.label} items={options[id] as string[]} disabled={busy} onChange={(items) => set(id, items)} />;
        }
        // Number options have no editor until one is in use.
        return option.type === 'boolean' && (
          <label key={id} className="toggle">
            {option.label}
            <input type="checkbox" checked={options[id] === true} disabled={busy} onChange={(event) => void set(id, event.target.checked)} />
          </label>
        );
      })}
      {failed && <p role="alert" className="error">Couldn’t save that. Try again.</p>}
    </div>
  );
}

function ListOption({ label, items, disabled, onChange }: { label: string; items: string[]; disabled: boolean; onChange: (items: string[]) => Promise<boolean> }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const name = draft.trim();
  const duplicate = items.some((item) => item.toLowerCase() === name.toLowerCase());

  return (
    <div>
      <h3>{label} to log</h3>
      <ul aria-label={label}>
        {items.map((item) => (
          <li key={item} className="rows-item">
            {item}
            <button type="button" className="quiet" aria-label={`Remove ${item}`} disabled={disabled} onClick={() => void onChange(items.filter((i) => i !== item))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!name || duplicate) return;
          void onChange([...items, name]).then((saved) => {
            if (saved) setDraft('');
          });
        }}
      >
        <input
          aria-label={`Add to ${label}`}
          aria-describedby={duplicate ? id : undefined}
          placeholder="Name"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" disabled={disabled || !name || duplicate}>Add</button>
      </form>
      {duplicate && <small id={id} className="muted">{name} is already in the list.</small>}
    </div>
  );
}
