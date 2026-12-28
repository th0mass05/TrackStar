import { Link } from 'react-router';
import '../dashboard/dashboard.css';

/** The way in to packages and modules. It is all a new user sees. */
export function NewLink() {
  return (
    <Link to="/new" className="box new">
      <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M3 8h10M8 3v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      New
    </Link>
  );
}
