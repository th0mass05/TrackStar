import { useId, useState, type ReactNode } from 'react';
import type { FieldDef, FieldValue } from '../../shared/module.ts';
import { unitBeside } from '../dashboard/format.ts';
import { parseNumber, rangeHint, stepValue } from './questions.ts';

interface InputProps<T extends FieldValue> {
  field: FieldDef;
  value: T | undefined;
  skipped: boolean;
  onChange: (value: T | undefined) => void;
}

export function NumberInput({ field, value, skipped, last, goal, onChange }: InputProps<number> & { last: number | undefined; goal?: string }) {
  const id = useId();
  // What's being typed, kept until it is a number the field allows.
  const [draft, setDraft] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const invalid = draft !== null && draft.trim() !== '' && parseNumber(field, draft) === null;
  const showError = invalid && checked;
  const note = [unitBeside(field), goal].filter(Boolean).join(', ');
  // Nothing sensible to count from, e.g. a first bodyweight.
  const mustType = value === undefined && last === undefined && (field.min ?? 0) > 0;

  function type(text: string) {
    setDraft(text);
    setChecked(false);
    if (text.trim() === '') onChange(undefined);
    const n = parseNumber(field, text);
    if (n !== null) onChange(n);
  }
  function step(by: -1 | 1) {
    setDraft(null);
    onChange(stepValue(field, value, last, by));
  }

  return (
    <>
      <div className="row">
        <label htmlFor={id}>
          {field.label}
          {note && <span className="muted"> {note}</span>}
        </label>
        <div className="stepper">
          <button type="button" aria-label={`Decrease ${field.label}`} disabled={mustType} onClick={() => step(-1)}><Sign /></button>
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            placeholder={skipped ? 'Skipped' : '–'}
            value={draft ?? value ?? ''}
            aria-invalid={showError}
            aria-describedby={showError ? `${id}-error` : undefined}
            onFocus={(event) => event.target.select()}
            onChange={(event) => type(event.target.value)}
            onBlur={() => (invalid ? setChecked(true) : setDraft(null))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
          <button type="button" aria-label={`Increase ${field.label}`} disabled={mustType} onClick={() => step(1)}><Sign plus /></button>
        </div>
      </div>
      {showError && <p id={`${id}-error`} className="error" role="alert">Not saved. {rangeHint(field)}</p>}
    </>
  );
}

function Sign({ plus = false }: { plus?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d={plus ? 'M3 8h10M8 3v10' : 'M3 8h10'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** A row of options where tapping the chosen one clears it. */
function Pills<T extends number | boolean>({ label, note, skipped, disabled, options, value, onChange }: {
  label: string;
  note?: ReactNode;
  skipped: boolean;
  disabled?: boolean;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <div className="row" role="group" aria-label={label}>
      <span>
        {label}
        {(note ?? skipped) && <span className="muted"> {note ?? 'Skipped'}</span>}
      </span>
      <div className="pills">
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={value === option.value}
            disabled={disabled}
            onClick={() => onChange(value === option.value ? undefined : option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ScaleInput({ field, value, skipped, onChange }: InputProps<number>) {
  const min = field.min ?? 1;
  const scores = Array.from({ length: (field.max ?? 5) - min + 1 }, (_, i) => ({ value: min + i, label: String(min + i) }));
  // Imported scores can fall between two buttons, so show those as text.
  const between = value !== undefined && !scores.some((s) => s.value === value);
  return <Pills label={field.label} note={between ? value : undefined} skipped={skipped} options={scores} value={value} onChange={onChange} />;
}

const YES_NO = [{ value: true, label: 'Yes' }, { value: false, label: 'No' }];

export function YesNoInput({ label, ...props }: { label: string; skipped: boolean; disabled?: boolean; value: boolean | undefined; onChange: (value: boolean | undefined) => void }) {
  return <Pills label={label} options={YES_NO} {...props} />;
}

export function ChecklistInput({ items, value, skipped, onChange }: Omit<InputProps<Record<string, boolean>>, 'field'> & { items: string[] }) {
  function set(item: string, answer: boolean | undefined) {
    const next = { ...value };
    if (answer === undefined) delete next[item];
    else next[item] = answer;
    onChange(Object.keys(next).length > 0 ? next : undefined);
  }
  return items.map((item) => (
    <YesNoInput key={item} label={item} skipped={skipped} value={value?.[item]} onChange={(answer) => set(item, answer)} />
  ));
}

export function TimeInput({ field, value, skipped, onChange }: InputProps<string>) {
  return (
    <label className="row">
      <span>{field.label}{skipped && <span className="muted"> Skipped</span>}</span>
      <input type="time" value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)} />
    </label>
  );
}

export function ChoiceInput({ field, items, value, skipped, onChange }: InputProps<string> & { items: string[] }) {
  return (
    <label className="row">
      <span>{field.label}</span>
      <select value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
        <option value="">{skipped ? 'Skipped' : '–'}</option>
        {items.map((item) => <option key={item}>{item}</option>)}
      </select>
    </label>
  );
}

export function TextInput({ field, value, skipped, named, onChange }: InputProps<string> & { named: boolean }) {
  return (
    <textarea
      aria-label={field.label}
      placeholder={named ? (skipped ? 'Skipped' : '–') : skipped ? `${field.label} skipped` : field.label}
      rows={1}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || undefined)}
    />
  );
}
