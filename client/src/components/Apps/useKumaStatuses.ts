import axios from 'axios';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';

import { State } from '../../store/reducers';
import { applyAuth } from '../../utility';

export type KumaStatus = 'up' | 'down' | 'pending' | 'maintenance' | 'unknown';

type AppStatuses = Partial<Record<number, KumaStatus>>;

function isKumaStatus(value: unknown): value is KumaStatus {
  return value === 'up' || value === 'down' || value === 'pending' ||
    value === 'maintenance' || value === 'unknown';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseStatuses(value: unknown): AppStatuses {
  if (!isRecord(value)) return {};

  const statuses: AppStatuses = {};
  for (const [id, status] of Object.entries(value)) {
    if (/^[1-9]\d*$/.test(id) && isKumaStatus(status)) {
      statuses[Number(id)] = status;
    }
  }
  return statuses;
}

export function useKumaStatuses(): AppStatuses {
  const token = useSelector((state: State) => state.auth.token);
  const [statuses, setStatuses] = useState<AppStatuses>({});

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    setStatuses({});

    async function refresh() {
      try {
        const response = await axios.get<{ data: unknown }>('/api/apps/kuma-status', {
          headers: applyAuth(),
          signal: controller.signal,
          timeout: 8000,
        });
        if (!controller.signal.aborted) setStatuses(parseStatuses(response.data.data));
      } catch {
        if (!controller.signal.aborted) {
          setStatuses((previous) => {
            const unknown: AppStatuses = {};
            for (const id of Object.keys(previous)) unknown[Number(id)] = 'unknown';
            return unknown;
          });
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 30_000);
      }
    }

    refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [token]);

  return statuses;
}
