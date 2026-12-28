import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FieldDef } from '../../shared/module.ts';
import { unitOf } from './format.ts';

interface Props {
  field: FieldDef;
  date: string;
  /** Only days whose data is loaded, so an existing value can't be overwritten unseen. */
  min: string;
  max: string;
  valueOn: (date: string) => number | null;
  canDelete: boolean;
  /** Centre of the clicked day in pixels, or null to sit at the right-hand edge. */
  x: number | null;
  onDate: (date: string) => void;
  onSave: (value: number) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function EntryForm({ field, date, min, max, valueOn, canDelete, x, onDate, onSave, onDelete, onClose }: Props) {
  const existing = valueOn(date);
  const [text, setText] = useState(existing === null ? '' : String(existing));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
    form.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  async function attempt(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError('Couldn’t save that. Check your connection, then try again.');
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(text);
    const low = field.min ?? -Infinity;
    const high = field.max ?? Infinity;
    if (text.trim() === '' || !Number.isFinite(value)) setError('Type a number.');
    else if (value < low || value > high) {
      setError(high === Infinity ? `Type ${low} or more.` : `Type a number from ${low} to ${high}.`);
    } else void attempt(() => onSave(value));
  }

  return (
    <form
      ref={form}
      className="entry"
      noValidate
      style={x === null ? { right: 0 } : { left: `clamp(0px, ${x}px - 8rem, 100% - 16rem)` }}
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <label>
        {field.label} ({unitOf(field)})
        <input
          ref={input}
          type="number"
          inputMode="decimal"
          step="any"
          value={text}
          aria-invalid={error !== null}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <label>
        Date
        <input
          type="date"
          value={date}
          min={min}
          max={max}
          required
          onChange={(event) => {
            const next = event.target.value;
            if (!next || next < min || next > max) return;
            const value = valueOn(next);
            setText(value === null ? '' : String(value));
            setError(null);
            onDate(next);
          }}
        />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="entry-actions">
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onClose}>Cancel</button>
        {canDelete && (
          <button type="button" className="danger" disabled={busy} onClick={() => void attempt(onDelete)}>Delete</button>
        )}
      </div>
    </form>
  );
}
