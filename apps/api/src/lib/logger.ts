import type { LoggerOptions } from 'pino';
import { env } from './env.js';

/**
 * Pino logger configuration consumed by Fastify.
 * In development we use pino-pretty for readability;
 * in production we emit structured JSON for log shippers.
 *
 * PII redaction: hash any IP/email/user-agent fields routed through `req` logs upstream.
 */
export const loggerConfig: LoggerOptions =
  env.NODE_ENV === 'development'
    ? {
        level: env.API_LOG_LEVEL,
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'HH:MM:ss.l', ignore: 'pid,hostname' },
        },
      }
    : {
        level: env.API_LOG_LEVEL,
        redact: {
          paths: ['req.headers.cookie', 'req.headers.authorization', 'req.headers["x-forwarded-for"]'],
          remove: true,
        },
      };
