import { Link } from 'react-router';
import type { FieldValue, ModuleDef } from '../../shared/module.ts';
import { addDays } from '../../shared/dates.ts';
import { isCustom } from '../customModules.ts';
import { formatNumber } from '../dashboard/format.ts';
import { GymRow } from '../gym/GymRow.tsx';
import { RecordList } from '../records/RecordList.tsx';
import type { Targets } from '../targets.ts';
import { useModules } from '../useModules.tsx';
import { ChecklistInput, ChoiceInput, NumberInput, ScaleInput, TextInput, TimeInput, YesNoInput } from './inputs.tsx';
import type { Section } from './progress.ts';
import { itemsOf, withDerived } from './questions.ts';
import type { Day } from './useDay.ts';
import type { DayExtras } from './useDayExtras.ts';

interface Props {
  section: Section;
  day: Day;
  extras: DayExtras;
  targets: Targets;
  date: string;
  isToday: boolean;
}

/** One package's modules for the day, a row for each thing to log. */
export function PackageSection({ section, day, extras, targets, date, isToday }: Props) {
  const { optionsOf } = useModules();

  // Questions still blank that can be copied, with what the day before held.
  const copies = section.asked
    .filter(({ def, question: q }) => q.sameAsYesterday && Object.values(day.entries(def.id, q.fields)).every((e) => (e?.value ?? null) === null))
    .flatMap(({ def, question: q }) => {
      const patch = Object.entries(day.entries(def.id, q.fields, addDays(date, -1))).flatMap(([id, e]) => (e && e.value !== null ? [[id, e] as const] : []));
      return patch.length > 0 ? [{ id: def.id, patch: Object.fromEntries(patch) }] : [];
    });

  function row(def: ModuleDef, id: string) {
    const field = def.fields[id]!;
    // The module's other fields too, as one may be worked out from the rest.
    const entries = day.entries(def.id, Object.keys(def.fields));
    const value = entries[id]?.value ?? undefined;
    const skipped = entries[id]?.value === null;
    const onChange = (next: FieldValue | undefined) => {
      const patch = withDerived(def, entries, { [id]: next });
      // A value typed here is a measured one. Clearing it counts as never answered.
      day.update(def.id, Object.fromEntries(Object.entries(patch).map(([key, v]) => [key, { value: v, source: 'measured' as const }])));
    };
    const props = { field, skipped, onChange };
    const items = itemsOf(field, optionsOf(def.id));
    const goal = targets.get(`${def.id}/${id}`);
    const goalNote = typeof goal === 'number' ? `goal ${formatNumber(goal)}` : undefined;
    switch (field.type) {
      case 'number':
        return <NumberInput key={id} {...props} goal={goalNote} value={value as number | undefined} last={day.last(def.id, id) as number | undefined} />;
      case 'scale':
        return <ScaleInput key={id} {...props} value={value as number | undefined} />;
      case 'time':
        return <TimeInput key={id} {...props} value={value as string | undefined} />;
      case 'text': {
        // Its name shows only while it's empty. That is enough for Notes, but not for one the user made.
        const named = isCustom(def.id);
        return (
          <div key={id}>
            {named && <h3>{def.name}</h3>}
            <TextInput {...props} named={named} value={value as string | undefined} />
          </div>
        );
      }
      case 'boolean': {
        const fixed = def.id === 'training' && extras.sessions.length > 0;
        return <YesNoInput key={id} label={field.label} disabled={fixed} skipped={skipped} onChange={onChange} value={value as boolean | undefined} />;
      }
      case 'choice':
        return <ChoiceInput key={id} {...props} items={items} value={value as string | undefined} />;
      case 'checklist':
        return (
          <div key={id} role="group" aria-label={field.label}>
            {section.name !== def.name && <h3>{field.label}</h3>}
            <ChecklistInput items={items} skipped={skipped} onChange={onChange} value={value as Record<string, boolean> | undefined} />
          </div>
        );
    }
  }

  return (
    <section className="group" aria-label={section.name}>
      <div className="group-head">
        <h2 tabIndex={-1}>{section.name}</h2>
        {copies.length > 0 && (
          <button
            type="button"
            className="quiet"
            onClick={(event) => {
              for (const { id, patch } of copies) day.update(id, patch);
              // This button is about to disappear.
              event.currentTarget.parentElement?.querySelector('h2')?.focus();
            }}
          >
            {isToday ? 'Same as yesterday' : 'Same as day before'}
          </button>
        )}
      </div>
      {section.asked.map(({ def, question: q }) => {
        if (q.sessions) return <GymRow key={`${def.id}/${q.id}`} date={date} sessions={extras.sessions} />;
        if (q.collection) return <RecordList key={`${def.id}/${q.id}`} def={def} collectionId={q.collection} date={date} extras={extras} />;
        return q.fields.map((id) => row(def, id));
      })}
      {section.needsSetup.map(({ name, packageId }) => (
        <div key={name} className="row"><span>{name}</span><Link className="muted" to={`/new/${packageId ?? ''}`}>Choose what to log</Link></div>
      ))}
    </section>
  );
}
