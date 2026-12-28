import { Link } from 'react-router';
import { useModules } from '../useModules.tsx';

export function Today() {
  const { enabled } = useModules();
  return (
    <>
      <h1>Today</h1>
      {enabled.length === 0 ? (
        <p className="empty">
          Nothing is being tracked. <Link to="/settings">Turn on a module</Link> to start.
        </p>
      ) : (
        <>
          <p>Your check-in will ask about:</p>
          <ul className="rows">
            {enabled.map((module) => (
              <li key={module.id}>{module.name}</li>
            ))}
          </ul>
          <p className="muted">The check-in hasn’t been built yet, so nothing can be logged.</p>
        </>
      )}
    </>
  );
}
