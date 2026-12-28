import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import '../checkin/checkin.css';
import '../dashboard/dashboard.css';
import { ModuleOptions } from '../ModuleOptions.tsx';
import { BackLink } from '../packages/BackLink.tsx';
import { ItemToggle, ModulePicker } from '../packages/ModulePicker.tsx';
import type { Package } from '../catalogue.ts';
import { useModules } from '../useModules.tsx';

/** What a ready-made package holds, with a switch for each module. */
export function PackagePage() {
  const { packageId } = useParams();
  const { packages } = useModules();
  const found = packages.find((p) => p.id === packageId && !p.custom);
  if (!found) return <p className="empty">That package doesn’t exist. <Link to="/new">See all packages</Link></p>;
  return <Contents key={found.id} of={found} />;
}

function Contents({ of }: { of: Package }) {
  const navigate = useNavigate();
  const { items: all, setItems } = useModules();
  const items = all.filter((i) => of.items.includes(i.key));
  const started = items.some((i) => i.on);
  // Everything is on to begin with; after that, what the user chose.
  const [chosen, setChosen] = useState(() => new Set(items.filter((i) => i.on || !started).map((i) => i.key)));
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function save() {
    setState('busy');
    try {
      await setItems(new Map(items.map((i) => [i.key, chosen.has(i.key)])));
      void navigate('/new');
    } catch (error) {
      console.error('Saving a package failed', error);
      setState('failed');
    }
  }

  const defs = [...new Set(items.map((i) => i.def))];
  return (
    <>
      <BackLink to="/new">New</BackLink>
      <h1>{of.name}</h1>
      <p className="muted">Switch off anything you don’t want. You can change this later.</p>
      <ul className="rows">
        {items.map((item) => (
          <ItemToggle
            key={item.key}
            item={item}
            checked={chosen.has(item.key)}
            onChange={(on) => setChosen(on ? new Set([...chosen, item.key]) : new Set([...chosen].filter((k) => k !== item.key)))}
          />
        ))}
      </ul>
      {defs.map((def) => (
        <ModuleOptions key={def.id} def={def} on={items.filter((i) => i.def === def && chosen.has(i.key)).map((i) => i.partId)} />
      ))}
      {state === 'failed' && <p role="alert" className="error">Couldn’t save that. Try again.</p>}
      <p className="actions">
        <button type="button" className="primary" disabled={state === 'busy' || (!started && chosen.size === 0)} onClick={() => void save()}>
          {state === 'busy' ? 'Saving…' : started ? 'Save' : `Add ${of.name.toLowerCase()}`}
        </button>
      </p>
    </>
  );
}

/** Makes or changes a package of the user's own. */
export function CustomPackagePage() {
  const { packageId } = useParams();
  const { packages } = useModules();
  const existing = packages.find((p) => p.id === packageId && p.custom) ?? null;
  if (packageId && !existing) return <p className="empty">That package doesn’t exist. <Link to="/new">See all packages</Link></p>;
  return <PackageForm key={packageId ?? 'new'} existing={existing} />;
}

function PackageForm({ existing }: { existing: Package | null }) {
  const navigate = useNavigate();
  const { packages, items, savePackage, deleteRow } = useModules();
  const [title, setTitle] = useState(existing?.name ?? '');
  // Its modules that were switched off since stay unticked, so that saving doesn't bring them back.
  const [chosen, setChosen] = useState(() => new Set(existing?.items.filter((key) => items.some((i) => i.key === key && i.on))));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = title.trim();
  const duplicate = packages.some((p) => p.id !== existing?.id && p.name.toLowerCase() === name.toLowerCase());

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      void navigate('/new');
    } catch (failure) {
      console.error('Saving a package failed', failure);
      setError('Couldn’t save that. Try again.');
      setBusy(false);
    }
  }

  return (
    <>
      <BackLink to="/new">New</BackLink>
      <h1>{existing ? existing.name : 'Your own package'}</h1>
      <label className="text-field">
        Title
        <input maxLength={40} autoComplete="off" value={title} aria-invalid={duplicate} onChange={(event) => setTitle(event.target.value)} />
      </label>
      {duplicate && <p className="error" role="alert">There’s already a package called that.</p>}
      <h2>Modules</h2>
      <p className="muted">These move to this package on Today. Leaving one out doesn’t switch it off.</p>
      <ModulePicker
        chosen={chosen}
        onChange={(key, on) => setChosen((now) => (on ? new Set([...now, key]) : new Set([...now].filter((k) => k !== key))))}
      />
      {error && <p role="alert" className="error">{error}</p>}
      <div className="save-bar">
        {existing && (
          <button
            type="button"
            className="quiet danger"
            disabled={busy}
            onClick={() => {
              if (confirm(`Delete the ${existing.name} package? Its modules and their data stay.`)) void run(() => deleteRow(existing.id));
            }}
          >
            Delete package
          </button>
        )}
        <button type="button" className="primary" disabled={!name || duplicate || chosen.size === 0 || busy} onClick={() => void run(() => savePackage(existing?.id ?? null, name, [...chosen]))}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </>
  );
}
