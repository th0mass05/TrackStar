import { useState } from 'react';
import { Link } from 'react-router';
import { isLight, setLight } from '../theme.ts';
import { supabase } from '../supabase.ts';

export function Settings() {
  const [light, setLightState] = useState(isLight);
  return (
    <>
      <h1>Settings</h1>
      <ul className="rows">
        <li><Link to="/new">Packages and modules</Link></li>
        <li>
          <label className="toggle">
            Light theme
            <input
              type="checkbox"
              checked={light}
              onChange={(event) => {
                setLight(event.target.checked);
                setLightState(event.target.checked);
              }}
            />
          </label>
        </li>
      </ul>
      <p>
        <button type="button" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>Log out</button>
      </p>
    </>
  );
}
