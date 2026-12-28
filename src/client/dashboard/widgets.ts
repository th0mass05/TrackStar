import type { ComponentType } from 'react';
import type { Box } from './boxes.ts';

/** What a module's own dashboard box is given. The frame around it is drawn by the dashboard. */
export interface WidgetProps {
  box: Box;
  onChange: (change: Partial<Box>) => void;
  asTable: boolean;
  /** The period chosen at the top of the dashboard. */
  from: string;
  to: string;
}

const found = import.meta.glob<Record<string, ComponentType<WidgetProps>>>('../../modules/*/widgets.tsx', {
  eager: true,
  import: 'widgets',
});

/** The component for a custom widget, from its module's widgets.tsx. */
export function widgetComponent(moduleId: string, widgetId: string): ComponentType<WidgetProps> | undefined {
  return found[`../../modules/${moduleId}/widgets.tsx`]?.[widgetId];
}
