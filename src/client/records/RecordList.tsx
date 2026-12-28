import { useEffect, useId, useRef, useState } from 'react';
import type { CollectionDef, FieldValue, ModuleDef } from '../../shared/module.ts';
import { addDays } from '../../shared/dates.ts';
import { parseNumber, rangeHint } from '../checkin/questions.ts';
import type { DayExtras } from '../checkin/useDayExtras.ts';
import { formatNumber } from '../dashboard/format.ts';
import { fetchRecords, type RecordRow } from './records.ts';

interface Props {
  def: ModuleDef;
  collectionId: string;
  date: string;
  extras: DayExtras;
}

/** A record in a few words: its text, then its first number. */
export function describe(collection: CollectionDef, record: RecordRow): { name: string; amount: string } {
  const fields = Object.entries(collection.fields);
  const [amountId, amount] = fields.find(([, f]) => f.type === 'number')!;
  const value = record.data[amountId];
  return {
    name: fields.filter(([, f]) => f.type === 'text').map(([id]) => record.data[id]).filter(Boolean).join(', '),
    amount: typeof value === 'number' ? [formatNumber(value), amount.unit].filter(Boolean).join(' ') : '',
  };
}

/** The day's records of one kind, with a form to add or change one. */
export function RecordList({ def, collectionId, date, extras }: Props) {
  const collection = def.collections![collectionId]!;
  const [open, setOpen] = useState<RecordRow | 'new' | null>(null);
  const records = extras.records.filter((r) => r.module_id === def.id && r.collection_id === collectionId);

  return (
    <div className="records" role="group" aria-label={collection.label}>
      <div className="row">
        <span>{collection.label}</span>
        {open === null && <button type="button" className="quiet" onClick={() => setOpen('new')}>Add {collection.singular}</button>}
      </div>
      {records.length > 0 && (
        <ul>
          {records.map((record) => {
            const { name, amount } = describe(collection, record);
            return (
              <li key={record.id}>
                <button type="button" className="quiet" aria-label={`Edit ${name}`} onClick={() => setOpen(record)}>
                  <span>{name}</span><span>{amount}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open && (
        <RecordForm
          key={open === 'new' ? 'new' : open.id}
          collection={collection}
          of={{ module_id: def.id, collection_id: collectionId }}
          date={date}
          record={open === 'new' ? null : open}
          extras={extras}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function RecordForm({ collection, of, date, record, extras, onClose }: {
  collection: CollectionDef;
  of: { module_id: string; collection_id: string };
  date: string;
  record: RecordRow | null;
  extras: DayExtras;
  onClose: () => void;
}) {
  const id = useId();
  const fields = Object.entries(collection.fields);
  const [text, setText] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map(([key]) => [key, String(record?.data[key] ?? '')])));
  const [earlier, setEarlier] = useState<RecordRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    // Only for suggestions, so the form works without them.
    fetchRecords(addDays(date, -180), date, of).then((rows) => setEarlier(rows.reverse()), (e: unknown) => console.error('Loading suggestions failed', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function type(key: string, value: string) {
    const next = { ...text, [key]: value };
    // The first field names the thing, so one logged before brings its other details back.
    const same = key === fields[0]![0] && collection.fields[key]!.type === 'text' &&
      earlier.find((r) => String(r.data[key] ?? '').toLowerCase() === value.trim().toLowerCase());
    if (same) for (const [other] of fields) if (next[other]!.trim() === '') next[other] = String(same.data[other] ?? '');
    setText(next);
    setError(null);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (failure) {
      console.error('Saving a record failed', failure);
      setError('Couldn’t save that. Try again.');
      setBusy(false);
    }
  }

  function submit() {
    const data: Record<string, FieldValue> = {};
    for (const [key, field] of fields) {
      const typed = text[key]!.trim();
      if (!typed && !field.required) continue;
      if (!typed) return setError(`${field.label} is missing.`);
      const value = field.type === 'number' ? parseNumber(field, typed) : typed;
      if (value === null) return setError(`${field.label}: ${rangeHint(field)}`);
      data[key] = value;
    }
    const unchanged = record && fields.every(([key]) => record.data[key] === data[key]);
    // Saving without a change keeps an estimate marked as one.
    void run(async () => {
      if (!unchanged) await extras.saveRecord(record?.id ?? null, { ...of, date, data, source: 'measured' });
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) submit();
      }}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <div className="record-fields">
        {fields.map(([key, field], i) => (
          <label key={key} className="text-field">
            <span>{field.label}{field.unit && <span className="muted"> {field.unit}</span>}{!field.required && <span className="muted"> optional</span>}</span>
            <input
              ref={i === 0 ? first : undefined}
              value={text[key]}
              autoComplete="off"
              maxLength={80}
              inputMode={field.type === 'number' ? 'decimal' : undefined}
              list={field.type === 'text' ? `${id}-${key}` : undefined}
              onChange={(event) => type(key, event.target.value)}
            />
            {field.type === 'text' && (
              <datalist id={`${id}-${key}`}>
                {[...new Set(earlier.map((r) => r.data[key]).filter(Boolean))].slice(0, 100).map((v) => <option key={String(v)} value={String(v)} />)}
              </datalist>
            )}
          </label>
        ))}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="editor-actions">
        {record && <button type="button" className="quiet danger" disabled={busy} onClick={() => void run(() => extras.removeRecord(record))}>Delete</button>}
        <button type="button" className="quiet" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}
