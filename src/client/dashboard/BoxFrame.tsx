import type { ReactNode } from 'react';
import type { Box } from './boxes.ts';

interface Props {
  box: Box;
  title: string;
  editing: boolean;
  onEdit: () => void;
  editor: ReactNode;
  /** A button to show before the edit one. */
  action?: ReactNode;
  children: ReactNode;
}

export function BoxFrame({ box, title, editing, onEdit, editor, action, children }: Props) {
  return (
    <section
      className={`box${box.wide ? ' wide' : ''}${editing ? ' editing' : ''}`}
      data-colour={box.colour}
      data-box={box.id}
      aria-label={title}
    >
      <header>
        <h2>{title}</h2>
        {action}
        <button type="button" className="quiet edit" aria-expanded={editing} onClick={onEdit}>
          <span className="sr-only">{editing ? 'Close' : 'Edit'} {title}</span>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
            <circle cx="3" cy="8" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="13" cy="8" r="1.25" />
          </svg>
        </button>
      </header>
      <div className="box-body">{children}</div>
      {editing && editor}
    </section>
  );
}
