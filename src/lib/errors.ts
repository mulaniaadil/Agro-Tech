import type { TFunction } from 'i18next';
import { ApiError } from '@/lib/api';

/** Turn any thrown value into a message the farmer can act on, in their language. */
export function apiErrorMessage(err: unknown, t: TFunction): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return t('errors.offline');
    if (err.status === 503) return `${t('errors.unavailable')} ${err.message}`;
    return err.message;
  }
  return err instanceof Error ? err.message : t('errors.unknown');
}
