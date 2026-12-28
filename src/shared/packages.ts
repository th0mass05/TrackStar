/** Ready-made sets of modules. A module joins one by naming it in its `parts`. Shown in this order. */
export const PACKAGES = [
  { id: 'sleep', name: 'Sleep' },
  { id: 'fitness', name: 'Fitness' },
  { id: 'nutrition', name: 'Nutrition' },
  { id: 'supplements', name: 'Supplements' },
  { id: 'substances', name: 'Substances' },
  { id: 'learning', name: 'Learning' },
  { id: 'spending', name: 'Spending' },
  { id: 'money', name: 'Money' },
] as const;
export type PackageId = (typeof PACKAGES)[number]['id'];
