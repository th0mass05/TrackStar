import { useId } from 'react';
import { CHARTS, COLOURS, type Box, type ChartKind, type Colour } from './boxes.ts';
import { ChartIcon } from './ChartIcon.tsx';

interface Props {
  box: Box;
  defaultTitle: string;
  weekly: boolean;
  /** Drawn by its module, so it has no graph type. `plain` ones have no colour either. */
  custom?: { plain?: boolean };
  canMoveEarlier: boolean;
  canMoveLater: boolean;
  onChange: (change: Partial<Box>) => void;
  onColourAll: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onDone: () => void;
}

function colourName(colour: Colour): string {
  return colour === 'mono' ? 'black or white' : colour;
}

export function BoxEditor({ box, defaultTitle, weekly, custom, canMoveEarlier, canMoveLater, onChange, onColourAll, onMove, onRemove, onDone }: Props) {
  const id = useId();
  const hasTimeline = !custom && box.chart !== 'histogram' && box.chart !== 'number';
  return (
    <div className="editor">
      {!custom && <fieldset>
        <legend>Graph type</legend>
        <div className="choices">
          {(Object.keys(CHARTS) as ChartKind[]).map((kind) => (
            <label key={kind} className="choice">
              <input type="radio" name={`${id}-chart`} checked={box.chart === kind} onChange={() => onChange({ chart: kind })} />
              <span className="series-ink"><ChartIcon kind={kind} /></span>
              {CHARTS[kind]}
            </label>
          ))}
        </div>
        {box.chart === 'histogram' && <p className="muted hint">Counts how many days fell in each range.</p>}
      </fieldset>}

      {!custom?.plain && <fieldset>
        <legend>Colour: {colourName(box.colour)}</legend>
        <div className="swatches">
          {COLOURS.map((colour) => (
            <label key={colour} className="swatch" data-colour={colour} title={colourName(colour)}>
              <input
                type="radio"
                name={`${id}-colour`}
                aria-label={colourName(colour)}
                checked={box.colour === colour}
                onChange={() => onChange({ colour })}
              />
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9" /></svg>
            </label>
          ))}
        </div>
        <button type="button" className="apply-all" onClick={onColourAll}>Apply to all boxes</button>
      </fieldset>}

      <label className="text-field">
        Name
        <input
          type="text"
          maxLength={40}
          value={box.title}
          placeholder={defaultTitle}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </label>

      <div className="checks">
        {hasTimeline && !weekly && (
          <label>
            <input type="checkbox" checked={box.average} onChange={(event) => onChange({ average: event.target.checked })} />
            Show 7-day average line
          </label>
        )}
        <label className="wide-only">
          <input type="checkbox" checked={box.wide} onChange={(event) => onChange({ wide: event.target.checked })} />
          Full width
        </label>
      </div>

      <div className="editor-actions">
        <button type="button" disabled={!canMoveEarlier} onClick={() => onMove(-1)}>Move earlier</button>
        <button type="button" disabled={!canMoveLater} onClick={() => onMove(1)}>Move later</button>
        <button type="button" className="danger" onClick={onRemove}>Remove box</button>
        <button type="button" className="primary" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
