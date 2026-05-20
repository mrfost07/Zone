import type { FastifyBaseLogger } from 'fastify';

/**
 * Audit log — separates security-relevant events (auth, pin create/delete, rate-limit hits,
 * report submissions) from generic request logs. Sinks to the regular pino logger today;
 * a dedicated stream / SIEM ship can be added later without touching call sites.
 *
 * Discipline: only structured fields, never free-form messages. Never include raw bodies,
 * cookies, IPs, or emails — only ids and event names.
 */
export type AuditEvent =
  | 'auth.anonymous.created'
  | 'auth.login'
  | 'auth.logout'
  | 'pin.created'
  | 'pin.deleted'
  | 'pin.updated'
  | 'chat.sent'
  | 'chat.rate_limited'
  | 'room.created'
  | 'rate_limit.hit'
  | 'request.error';

interface AuditFields {
  event: AuditEvent;
  userId?: string;
  pinId?: string;
  roomId?: string | null;
  requestId?: string;
  status?: number;
  reason?: string;
}

export class AuditLog {
  constructor(private readonly logger: FastifyBaseLogger) {}

  emit(fields: AuditFields): void {
    this.logger.info({ audit: true, ...fields }, fields.event);
  }
}
