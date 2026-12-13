import type { ClientProfile, ClientStatus } from './clientProfile';

/** Dot colour per status (list and status tab). */
export const STATUS_DOT: Record<ClientStatus, string> = {
  active: 'bg-emerald-500',
  suspended: 'bg-amber-500',
  cancelled: 'bg-stone-400',
};

export type StatusFilter = 'all' | ClientStatus;
export const STATUS_FILTERS: readonly StatusFilter[] = ['all', 'active', 'suspended', 'cancelled'];

interface StatusSource {
  subscription_status: string | null;
  profile: Pick<ClientProfile, 'status'> | null;
}

/** The back-office status; shops without a record yet count as active or suspended by their subscription. */
export function clientStatusOf(client: StatusSource): ClientStatus {
  if (client.profile) return client.profile.status;
  return client.subscription_status === 'active' ? 'active' : 'suspended';
}

export function filterClientsByStatus<T extends StatusSource>(clients: readonly T[], filter: StatusFilter): T[] {
  return filter === 'all' ? [...clients] : clients.filter((client) => clientStatusOf(client) === filter);
}

export function countByStatus(clients: readonly StatusSource[]): Record<StatusFilter, number> {
  return clients.reduce<Record<StatusFilter, number>>(
    (counts, client) => {
      const status = clientStatusOf(client);
      return { ...counts, [status]: counts[status] + 1 };
    },
    { all: clients.length, active: 0, suspended: 0, cancelled: 0 },
  );
}
