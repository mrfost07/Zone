import type { FastifyInstance, FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

/**
 * Centralized error mapper.
 *
 * Goals:
 *  - Never leak stack traces to clients in production.
 *  - Always include the request id so users can quote it when reporting issues.
 *  - Convert Zod validation errors into a stable 400 shape.
 *  - Treat unknown errors as 500 with a generic message; full details go to the audit log.
 */
export async function registerErrorMapper(app: FastifyInstance): Promise<void> {
  app.setErrorHandler(handleError);
  app.setNotFoundHandler((req, reply) => {
    reply.code(404).send({
      error: 'NotFound',
      message: 'route not found',
      requestId: req.id,
    });
  });
}

function handleError(
  err: FastifyError,
  req: FastifyRequest,
  reply: FastifyReply,
): void {
  const requestId = req.id;

  if (err instanceof ZodError) {
    reply.code(400).send({
      error: 'ValidationError',
      message: 'request did not match the schema',
      issues: err.issues.map((i) => ({ path: i.path, code: i.code, message: i.message })),
      requestId,
    });
    return;
  }

  if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    // 4xx: pass the message through (Fastify-sensible already produces clean messages).
    reply.code(err.statusCode).send({
      error: err.name || 'ClientError',
      message: err.message,
      requestId,
    });
    return;
  }

  // 5xx — log with full context, respond with a stable generic message.
  req.log.error({ err, requestId }, 'unhandled error');
  reply.code(err.statusCode ?? 500).send({
    error: 'InternalError',
    message: 'something went wrong on our end',
    requestId,
  });
}
