import { useState } from 'react';
import { supabase } from '../supabase.ts';
import { useModules } from '../useModules.tsx';

export function Settings() {
  const { all, setEnabled } = useModules();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: string, name: string, enabled: boolean) {
    setSaving(id);
    setError(null);
    try {
      await setEnabled(id, enabled);
    } catch {
      setError(`Couldn’t save the change to ${name}. Try again.`);
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <h1>Settings</h1>
      <h2>Modules</h2>
      <p className="muted">Turning a module off hides it everywhere. Its data is kept.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <ul className="rows">
        {all.map(({ def, enabled }) => (
          <li key={def.id}>
            <label className="toggle">
              <span>
                {def.name}
                <small className="muted">{def.description}</small>
              </span>
              <input
                type="checkbox"
                checked={enabled}
                disabled={saving !== null}
                onChange={(event) => void toggle(def.id, def.name, event.target.checked)}
              />
            </label>
          </li>
        ))}
      </ul>
      <h2>Account</h2>
      <p>
        <button type="button" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>Log out</button>
      </p>
    </>
  );
}
