/**
 * Vocabulary of the sync protocol.
 *
 * These describe the wire format between device and server, not stored columns,
 * so they live here rather than in the Prisma schema.
 */
export enum SyncEntity {
  SPACE = 'SPACE',
  INSTANCE = 'INSTANCE',
  INSTANCE_SETTINGS = 'INSTANCE_SETTINGS',
  PREFERENCES = 'PREFERENCES',
}

export enum SyncOperation {
  UPSERT = 'UPSERT',
  DELETE = 'DELETE',
}

export enum ConflictResolution {
  /** The server value was newer, so the client change was discarded. */
  SERVER_WON = 'SERVER_WON',
  /** The client change was newer and overwrote the server value. */
  CLIENT_WON = 'CLIENT_WON',
  /** Different fields changed on each side; both were kept. */
  MERGED = 'MERGED',
  /** The row was deleted elsewhere; deletion always wins over an edit. */
  TOMBSTONE_WON = 'TOMBSTONE_WON',
}
