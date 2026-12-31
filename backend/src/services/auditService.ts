import crypto from 'node:crypto';
import type { DatabaseState, UserRole } from '../types/models.js';

export function recordAudit(
  state: DatabaseState,
  params: {
    actorId: string | null;
    actorName: string;
    actorRole: UserRole | 'system';
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    ipAddress?: string | null;
  }
) {
  state.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId || null,
    summary: params.summary,
    ipAddress: params.ipAddress || null,
    createdAt: new Date().toISOString(),
  });
}
