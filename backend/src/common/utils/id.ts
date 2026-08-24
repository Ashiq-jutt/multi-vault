import { uuidv7 } from 'uuidv7';

/**
 * UUID v7 everywhere: time-ordered so B-tree indexes stay dense, but still
 * random enough not to leak row counts or creation rates.
 */
export const newId = (): string => uuidv7();

/** Opaque on-device storage partition key for an instance. */
export const partitionKeyFor = (instanceId: string): string =>
  `mv_${instanceId.replace(/-/g, '').toLowerCase()}`;
