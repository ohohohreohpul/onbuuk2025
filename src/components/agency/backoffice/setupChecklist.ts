/** Setup checklist of a client shop, each step checked from data the shop already has. */

export type SetupStep = 'profile' | 'services' | 'team' | 'widget';

export interface SetupFacts {
  has_logo: boolean;
  services_count: number;
  specialists_count: number;
  has_hours: boolean;
  online_bookings: number;
}

export interface SetupItem {
  step: SetupStep;
  isDone: boolean;
  /** Where the step is done inside the shop's admin. */
  adminPath: string;
}

export function setupChecklist(facts: SetupFacts): SetupItem[] {
  return [
    { step: 'profile', isDone: Boolean(facts.has_logo), adminPath: '/admin?view=settings&tab=profile' },
    { step: 'services', isDone: Number(facts.services_count) > 0, adminPath: '/admin?view=services' },
    {
      step: 'team',
      isDone: Number(facts.specialists_count) > 0 && Boolean(facts.has_hours),
      adminPath: '/admin?view=specialists',
    },
    { step: 'widget', isDone: Number(facts.online_bookings) > 0, adminPath: '/admin?view=settings&tab=widget' },
  ];
}

export const setupProgress = (items: readonly SetupItem[]): { done: number; total: number } =>
  ({ done: items.filter((item) => item.isDone).length, total: items.length });
