import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { addDays, isDate, today } from '../../shared/dates.ts';
import { BoxCard, LEAD_DAYS } from '../dashboard/BoxCard.tsx';
import { BoxEditor } from '../dashboard/BoxEditor.tsx';
import { COLOURS, metricsOf, moveBox, newBox, type Box, type Metric } from '../dashboard/boxes.ts';
import { useDailyValues } from '../dashboard/useDailyValues.ts';
import { useDashboard } from '../dashboard/useDashboard.ts';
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
  const { enabled } = useModules();
  const { boxes, loadFailed, reload, update, saveState, retrySave } = useDashboard();
  const { from, to, preset, setPreset, setCustom } = usePeriod();
  const { data, status, retry } = useDailyValues(addDays(from, -LEAD_DAYS), to);
  const [includeEstimates, setIncludeEstimates] = useState(true);
  const [asTable, setAsTable] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<{ box: Box; index: number; title: string } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const scrollTo = useRef<string | null>(null);

  // Keep a box in view after it moves or is added.
  useEffect(() => {
    if (!scrollTo.current) return;
    grid.current?.querySelector(`[data-box="${CSS.escape(scrollTo.current)}"]`)?.scrollIntoView({ block: 'nearest' });
    scrollTo.current = null;
  }, [boxes]);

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

  const metrics = new Map(enabled.flatMap(metricsOf).map((m) => [`${m.moduleId}/${m.fieldId}`, m]));
  const metricFor = (box: Box) => metrics.get(`${box.moduleId}/${box.fieldId}`);
  const visible = (boxes ?? []).filter(metricFor);

  function edit(id: string, change: Partial<Box>) {
    update((all) => all.map((b) => (b.id === id ? { ...b, ...change } : b)));
  }

  function focusEdit(id: string) {
    grid.current?.querySelector<HTMLElement>(`[data-box="${CSS.escape(id)}"] header button`)?.focus();
  }

  function remove(box: Box, metric: Metric) {
    setRemoved({ box, index: boxes!.indexOf(box), title: box.title.trim() || metric.title });
    setEditing(null);
    update((all) => all.filter((b) => b.id !== box.id));
  }

  function add(metric: Metric) {
    const def = enabled.find((m) => m.id === metric.moduleId)!;
    const sibling = boxes!.find((b) => b.moduleId === metric.moduleId);
    const unused = COLOURS.find((c) => !boxes!.some((b) => b.colour === c));
    const box = newBox(metric, def, sibling?.colour ?? unused ?? 'blue');
    scrollTo.current = box.id;
    setAdding(false);
    setEditing(box.id);
    update((all) => [...all, box]);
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
          <label><input type="checkbox" checked={includeEstimates} onChange={(e) => setIncludeEstimates(e.target.checked)} /> Include estimates</label>
          <label><input type="checkbox" checked={asTable} onChange={(e) => setAsTable(e.target.checked)} /> Show as tables</label>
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
      {removed && (
        <p role="status" className="notice">
          Removed “{removed.title}”. Its data is kept.{' '}
          <button
            type="button"
            onClick={() => {
              update((all) => all.toSpliced(removed.index, 0, removed.box));
              setRemoved(null);
            }}
          >
            Undo
          </button>
        </p>
      )}

      {metrics.size === 0 ? (
        <p className="empty">
          None of your modules have numbers to chart. <Link to="/settings">Turn on a module</Link> such as Bodyweight or Steps.
        </p>
      ) : (
        <>
          {boxes && visible.length === 0 && <p className="empty">Your dashboard has no boxes. Add one to start.</p>}
          <div ref={grid} className="grid" aria-busy={status === 'loading'}>
            {(!boxes || !data) && status !== 'failed' && [0, 1, 2, 3].map((i) => <div key={i} className="box skeleton" />)}
            {data && visible.map((box, i) => {
              const metric = metricFor(box)!;
              return (
                <BoxCard
                  key={box.id}
                  box={box}
                  metric={metric}
                  data={data}
                  from={from}
                  to={to}
                  includeEstimates={includeEstimates}
                  asTable={asTable}
                  editing={editing === box.id}
                  onEdit={() => setEditing(editing === box.id ? null : box.id)}
                  editor={
                    <BoxEditor
                      box={box}
                      defaultTitle={metric.title}
                      weekly={metric.weekly}
                      canMoveEarlier={i > 0}
                      canMoveLater={i < visible.length - 1}
                      onChange={(change) => edit(box.id, change)}
                      onMove={(by) => {
                        scrollTo.current = box.id;
                        update((all) => moveBox(all, box.id, by, (b) => metricFor(b) !== undefined));
                      }}
                      onRemove={() => remove(box, metric)}
                      onDone={() => {
                        setEditing(null);
                        focusEdit(box.id);
                      }}
                    />
                  }
                />
              );
            })}
          </div>

          {boxes && (
            <div className="add">
              <button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)}>
                {adding ? 'Cancel' : 'Add a box'}
              </button>
              {adding && (
                <ul>
                  {[...metrics.values()].map((metric) => (
                    <li key={`${metric.moduleId}/${metric.fieldId}`}>
                      <button type="button" onClick={() => add(metric)}>
                        {metric.field.label}
                        {metric.field.label !== metric.moduleName && <small className="muted">{metric.moduleName}</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
