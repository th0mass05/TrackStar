import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { addDays, formatDate, isDate, today } from '../../shared/dates.ts';
import { BoxCard, LEAD_DAYS } from '../dashboard/BoxCard.tsx';
import { BoxFrame } from '../dashboard/BoxFrame.tsx';
import { BoxEditor } from '../dashboard/BoxEditor.tsx';
import { customsOf, metricsOf, moveBox, newBox, newCustomBox, type Box, type Custom, type Metric } from '../dashboard/boxes.ts';
import { ChecklistBox } from '../dashboard/ChecklistBox.tsx';
import { NewLink } from '../packages/NewLink.tsx';
import { ValueList } from '../dashboard/ValueList.tsx';
import { YesNoBox } from '../dashboard/YesNoBox.tsx';
import { EntryForm } from '../dashboard/EntryForm.tsx';
import { formatNumber } from '../dashboard/format.ts';
import { useDailyValues, type DailyRow } from '../dashboard/useDailyValues.ts';
import { useDashboard } from '../dashboard/useDashboard.ts';
import { widgetComponent } from '../dashboard/widgets.ts';
import { useModules } from '../useModules.tsx';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '1 year' },
];

/** The period lives in the address, so refresh and Back keep it. */
function usePeriod() {
  const [params, setParams] = useSearchParams();
  const customFrom = params.get('from');
  const customTo = params.get('to');
  const custom = isDate(customFrom) && isDate(customTo) && customFrom <= customTo && addDays(customFrom, 1830) > customTo;
  const preset = RANGES.find((r) => String(r.days) === params.get('days'))?.days ?? 30;
  const to = custom ? customTo : today();
  return {
    from: custom ? customFrom : addDays(to, 1 - preset),
    to,
    preset: custom ? null : preset,
    setPreset: (days: number) => setParams({ days: String(days) }, { replace: true }),
    setCustom: (from: string, until: string) => setParams({ from, to: until }, { replace: true }),
  };
}

export function Dashboard() {
  const { enabled, optionsOf } = useModules();
  const { boxes, loadFailed, reload, update, saveState, retrySave } = useDashboard();
  const { from, to, preset, setPreset, setCustom } = usePeriod();
  const { data, status, save, remove: removeValue, retry } = useDailyValues(addDays(from, -LEAD_DAYS), to);
  const [asTable, setAsTable] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ message: string; action: () => void | Promise<void> } | null>(null);
  /** `opened` changes on every click, so the form starts afresh. */
  const [entry, setEntry] = useState<{ boxId: string; date: string; x: number | null; opened: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const scrollTo = useRef<string | null>(null);

  // Keep a box in view after it moves or is added.
  useEffect(() => {
    if (!scrollTo.current) return;
    grid.current?.querySelector(`[data-box="${CSS.escape(scrollTo.current)}"]`)?.scrollIntoView({ block: 'nearest' });
    scrollTo.current = null;
  }, [boxes]);

  if (enabled.length === 0) return <NewLink />;

  if (loadFailed) {
    return (
      <>
        <h1>Dashboard</h1>
        <div className="empty" role="alert">
          <p>Couldn’t load your dashboard. Check your connection, then try again.</p>
          <button type="button" onClick={() => void reload()}>Try again</button>
        </div>
      </>
    );
  }

  const metrics = new Map(enabled.flatMap((def) => metricsOf(def, optionsOf(def.id))).map((m) => [`${m.moduleId}/${m.fieldId}`, m]));
  const metricFor = (box: Box) => metrics.get(`${box.moduleId}/${box.fieldId}`);
  const customs = new Map(enabled.flatMap(customsOf).map((c) => [c.key, c]));
  const customFor = (box: Box) => customs.get(`${box.moduleId}/${box.fieldId}`);
  const isShown = (box: Box) => metricFor(box) !== undefined || customFor(box) !== undefined;
  const visible = (boxes ?? []).filter(isShown);
  const lastDay = to < today() ? to : today();

  function edit(id: string, change: Partial<Box>) {
    update((all) => all.map((b) => (b.id === id ? { ...b, ...change } : b)));
  }

  function focusEdit(id: string) {
    grid.current?.querySelector<HTMLElement>(`[data-box="${CSS.escape(id)}"] .edit`)?.focus();
  }

  function remove(box: Box, defaultTitle: string) {
    const index = boxes!.indexOf(box);
    setUndo({
      message: `Removed “${box.title.trim() || defaultTitle}”. Its data is kept.`,
      action: () => update((all) => all.toSpliced(index, 0, box)),
    });
    setEditing(null);
    update((all) => all.filter((b) => b.id !== box.id));
  }

  function closeEntry() {
    const { boxId, x } = entry!;
    setEntry(null);
    const opener = x === null ? '.add-value' : '.chart';
    grid.current?.querySelector<HTMLElement>(`[data-box="${CSS.escape(boxId)}"] ${opener}`)?.focus({ preventScroll: true });
  }

  function entryForm(metric: Metric) {
    if (!entry || !data) return null;
    const { date } = entry;
    const rowOn = (day: string) =>
      data.rows.find((r) => r.date === day && r.module_id === metric.moduleId && r.field_id === metric.fieldId);
    return (
      <EntryForm
        key={entry.opened}
        field={metric.field}
        date={date}
        min={from}
        max={lastDay}
        x={entry.x}
        valueOn={(day) => {
          const value = rowOn(day)?.value;
          return typeof value === 'number' ? value : null;
        }}
        canDelete={rowOn(date) !== undefined && !rowOn(date)!.calculated}
        onDate={(next) => setEntry({ ...entry, date: next })}
        onSave={async (value) => {
          const row: DailyRow = { date, module_id: metric.moduleId, field_id: metric.fieldId, value, source: 'measured' };
          // Saving without a change keeps an estimate marked as one.
          if (rowOn(date)?.value !== value) await save(row);
          closeEntry();
        }}
        onDelete={async () => {
          const row = rowOn(date)!;
          await removeValue(row);
          setUndo({
            message: `Deleted ${metric.field.label.toLowerCase()} ${formatNumber(row.value as number)} on ${formatDate(date)}.`,
            action: () => save(row),
          });
          closeEntry();
        }}
        onClose={closeEntry}
      />
    );
  }

  function add(metric: Metric) {
    const def = enabled.find((m) => m.id === metric.moduleId)!;
    const sibling = boxes!.find((b) => b.moduleId === metric.moduleId);
    show(newBox(metric, def, sibling?.colour ?? 'blue'));
  }

  function show(box: Box) {
    scrollTo.current = box.id;
    setEditing(box.id);
    update((all) => [...all, box]);
  }

  function editorFor(box: Box, i: number, of: Metric | Custom) {
    const title = 'widget' in of ? of.widget.title : of.title;
    return (
      <BoxEditor
        box={box}
        defaultTitle={title}
        weekly={'everyDays' in of && of.everyDays > 1}
        custom={'widget' in of ? of.widget : of.display === 'chart' ? undefined : { plain: of.display !== 'calendar' }}
        canMoveEarlier={i > 0}
        canMoveLater={i < visible.length - 1}
        onChange={(change) => edit(box.id, change)}
        onColourAll={() => {
          const before = new Map(boxes!.map((b) => [b.id, b.colour]));
          update((all) => all.map((b) => ({ ...b, colour: box.colour })));
          setUndo({
            message: 'Changed the colour of every box.',
            action: () => update((all) => all.map((b) => ({ ...b, colour: before.get(b.id) ?? b.colour }))),
          });
        }}
        onMove={(by) => {
          scrollTo.current = box.id;
          update((all) => moveBox(all, box.id, by, isShown));
        }}
        onRemove={() => remove(box, title)}
        onDone={() => {
          setEditing(null);
          focusEdit(box.id);
        }}
      />
    );
  }

  return (
    <div className="dashboard">
      <div className="title-row">
        <h1>Dashboard</h1>
        <p role="status" className="muted">{saveState === 'saving' && 'Saving…'}</p>
      </div>

      <div className="filters">
        <fieldset className="segmented">
          <legend className="sr-only">Period</legend>
          {RANGES.map(({ days, label }) => (
            <label key={days}>
              <input type="radio" name="period" checked={preset === days} onChange={() => setPreset(days)} />
              {label}
            </label>
          ))}
          <label>
            <input type="radio" name="period" checked={preset === null} onChange={() => setCustom(from, to)} />
            Custom
          </label>
        </fieldset>
        {preset === null && (
          <div className="custom-dates">
            <label>From <input type="date" value={from} max={to} onChange={(e) => isDate(e.target.value) && e.target.value <= to && setCustom(e.target.value, to)} /></label>
            <label>To <input type="date" value={to} min={from} max={today()} onChange={(e) => isDate(e.target.value) && e.target.value >= from && setCustom(from, e.target.value)} /></label>
          </div>
        )}
        <div className="checks">
          <label><input type="checkbox" checked={asTable} onChange={(e) => setAsTable(e.target.checked)} /> Table</label>
        </div>
      </div>

      {saveState === 'failed' && (
        <p role="alert" className="notice error">
          Your last change isn’t saved. <button type="button" onClick={retrySave}>Try again</button>
        </p>
      )}
      {status === 'failed' && (
        <p role="alert" className="notice error">
          Couldn’t load your data for this period. <button type="button" onClick={retry}>Try again</button>
        </p>
      )}
      {undo && (
        <p role="status" className="notice floating">
          {undo.message}{' '}
          <button
            type="button"
            onClick={async () => {
              try {
                await undo.action();
                setUndo(null);
              } catch {
                setUndo({ ...undo, message: 'Couldn’t undo that. Check your connection, then try again.' });
              }
            }}
          >
            Undo
          </button>
          <button type="button" className="quiet" onClick={() => setUndo(null)}>Dismiss</button>
        </p>
      )}

      <div ref={grid} className="grid" aria-busy={status === 'loading'}>
        {(!boxes || !data) && status !== 'failed' && [0, 1, 2, 3].map((i) => <div key={i} className="box skeleton" />)}
        {data && visible.map((box, i) => {
          const metric = metricFor(box);
          const custom = customFor(box);
          const frame = {
            box,
            editing: editing === box.id,
            onEdit: () => setEditing(editing === box.id ? null : box.id),
            editor: editorFor(box, i, metric ?? custom!),
          };
          if (!metric) {
            const Widget = widgetComponent(box.moduleId, box.fieldId)!;
            return (
              <BoxFrame key={box.id} {...frame} title={box.title.trim() || custom!.widget.title}>
                <Widget box={box} onChange={(change) => edit(box.id, change)} asTable={asTable} from={from} to={to} />
              </BoxFrame>
            );
          }
          if (metric.display !== 'chart') {
            return (
              <BoxFrame key={box.id} {...frame} title={box.title.trim() || metric.title}>
                {metric.display === 'calendar' && <YesNoBox metric={metric} />}
                {metric.display === 'list' && <ValueList metric={metric} rows={data.rows} from={from} />}
                {metric.display === 'checklist' && <ChecklistBox metric={metric} rows={data.rows} to={lastDay} options={optionsOf(metric.moduleId)} />}
              </BoxFrame>
            );
          }
          return (
            <BoxCard
              key={box.id}
              {...frame}
              metric={metric}
              data={data}
              from={from}
              to={to}
              asTable={asTable}
              entryDate={entry?.boxId === box.id ? entry.date : null}
              onEntry={(date, x) =>
                setEntry({ boxId: box.id, date: date > lastDay ? lastDay : date, x, opened: (entry?.opened ?? 0) + 1 })
              }
              entryForm={entry?.boxId === box.id && entryForm(metric)}
            />
          );
        })}
        {boxes && data && <NewLink />}
      </div>
      {boxes && data && (
        <details className="more-boxes">
          <summary>Add a box for something you already track</summary>
          <ul>
            {[...customs.values()].map((custom) => (
              <li key={custom.key}>
                <button type="button" onClick={() => show(newCustomBox(custom))}>{custom.widget.title}</button>
              </li>
            ))}
            {[...metrics.values()].map((metric) => (
              <li key={`${metric.moduleId}/${metric.fieldId}`}>
                <button type="button" onClick={() => add(metric)}>{metric.field.label}</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
