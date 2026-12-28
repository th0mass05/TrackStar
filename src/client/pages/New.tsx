import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import '../checkin/checkin.css';
import type { Item } from '../catalogue.ts';
import { isCustom } from '../customModules.ts';
import '../dashboard/dashboard.css';
import { ModuleOptions } from '../ModuleOptions.tsx';
import { BackLink } from '../packages/BackLink.tsx';
import { ModuleForm } from '../packages/ModuleForm.tsx';
import { groupItems, ItemToggle } from '../packages/ModulePicker.tsx';
import { useModules } from '../useModules.tsx';

/** Packages to add, then every module on its own. */
export function New() {
  const { items, packages, setItems, deleteModule } = useModules();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOn = new Map(items.map((i) => [i.key, i.on]));
  const anyOn = items.some((i) => i.on);

  async function run(name: string, action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      console.error('Changing a module failed', failure);
      setError(`Couldn’t save the change to ${name}. Try again.`);
    } finally {
      setBusy(false);
    }
  }

  /** A module's options sit under the last of its parts that is on. */
  const showsOptions = (item: Item, group: Item[]) => group.findLast((i) => i.def.id === item.def.id && i.on) === item;

  return (
    <>
      <div className="title-row">
        <h1>New</h1>
        {anyOn && <Link to="/" className="button primary">Done</Link>}
      </div>

      <h2>Packages</h2>
      <p className="muted">You can change any package. Switch off the modules you don’t want, now or later.</p>
      <ul className="rows links">
        {packages.map((p) => {
          const on = p.items.filter((key) => isOn.get(key)).length;
          const count = `${p.items.length} ${p.items.length === 1 ? 'module' : 'modules'}`;
          return (
            <li key={p.id}>
              <Link to={p.custom ? `/new/package/${p.id}` : `/new/${p.id}`}>
                {p.name}
                <span className="muted">{on > 0 ? `${on} of ${count} on` : count}</span>
              </Link>
            </li>
          );
        })}
        <li><Link to="/new/package">Make your own package</Link></li>
      </ul>

      <h2>All modules</h2>
      <p className="muted">Switch on single modules. Switching one off keeps its data.</p>
      <p><Link to="/new/module" className="button">Make your own module</Link></p>
      {error && <p role="alert" className="notice floating error">{error}</p>}
      {groupItems(items, packages).map((group) => (
        <section key={group.name} aria-label={`${group.name} modules`}>
          <h3>{group.name}</h3>
          <ul className="rows">
            {group.items.map((item) => (
              <ItemToggle key={item.key} item={item} checked={item.on} disabled={busy} onChange={(on) => void run(item.name, () => setItems(new Map([[item.key, on]])))}>
                {isCustom(item.def.id) && (
                  <button
                    type="button"
                    className="quiet danger delete-module"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`Delete ${item.name} and everything logged in it? This can’t be undone.`)) void run(item.name, () => deleteModule(item.def.id));
                    }}
                  >
                    Delete<span className="sr-only"> {item.name}</span>
                  </button>
                )}
                {showsOptions(item, group.items) && (
                  <ModuleOptions def={item.def} on={group.items.filter((i) => i.def.id === item.def.id && i.on).map((i) => i.partId)} />
                )}
              </ItemToggle>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function NewModule() {
  const navigate = useNavigate();
  const close = () => void navigate('/new');
  return (
    <>
      <BackLink to="/new">New</BackLink>
      <h1>Your own module</h1>
      <ModuleForm autoFocus onCreated={close} onCancel={close} />
    </>
  );
}
