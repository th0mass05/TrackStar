import { useState, type ReactNode } from 'react';
import type { Item, Package } from '../catalogue.ts';
import { isCustom } from '../customModules.ts';
import { useModules } from '../useModules.tsx';
import { ModuleForm } from './ModuleForm.tsx';

/** Every module under the package it comes in, then the rest. */
export function groupItems(items: Item[], packages: Package[]): { name: string; items: Item[] }[] {
  return [
    ...packages.filter((p) => !p.custom).map((p) => ({ name: p.name, items: items.filter((i) => i.packageId === p.id) })),
    { name: 'Other', items: items.filter((i) => i.packageId === null && !isCustom(i.def.id)) },
    { name: 'Made by you', items: items.filter((i) => isCustom(i.def.id)) },
  ].filter((g) => g.items.length > 0);
}

export function ItemToggle({ item, checked, disabled, onChange, children }: {
  item: Item;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <li>
      <label className="toggle">
        {item.name}
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      </label>
      {children}
    </li>
  );
}

/** Ticks modules from the full list, or makes a new one that starts out ticked. Nothing else is saved here. */
export function ModulePicker({ chosen, onChange }: { chosen: Set<string>; onChange: (key: string, on: boolean) => void }) {
  const { items, packages } = useModules();
  const [making, setMaking] = useState(false);
  return (
    <>
      {making ? (
        <ModuleForm
          autoFocus
          onCancel={() => setMaking(false)}
          onCreated={(key) => {
            onChange(key, true);
            setMaking(false);
          }}
        />
      ) : (
        <button type="button" onClick={() => setMaking(true)}>Make a new module</button>
      )}
      {groupItems(items, packages).map((group) => (
        <section key={group.name} aria-label={group.name}>
          <h3>{group.name}</h3>
          <ul className="rows">
            {group.items.map((item) => <ItemToggle key={item.key} item={item} checked={chosen.has(item.key)} onChange={(on) => onChange(item.key, on)} />)}
          </ul>
        </section>
      ))}
    </>
  );
}
