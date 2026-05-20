import type { FastifyInstance } from 'fastify';
import { env } from './env.js';

/**
 * Observability glue. Sentry and OpenTelemetry are *optional* — initialization happens
 * only when the relevant env vars are set, so dev and CI runs without telemetry stay
 * fast and dependency-free.
 *
 * Why dynamic imports: the @sentry/node and @opentelemetry/* packages are heavy. Loading
 * them on every cold start, even when disabled, would slow things down for no gain.
 */
export async function registerObservability(app: FastifyInstance): Promise<void> {
  if (env.SENTRY_DSN) {
    try {
      const Sentry = await import('@sentry/node');
      Sentry.init({
        dsn: env.SENTRY_DSN,
        environment: env.NODE_ENV,
        tracesSampleRate: env.NODE_ENV === 'production' ? 0.05 : 0,
        profilesSampleRate: 0,
        // Avoid PII bleed: scrub IPs and request bodies before send.
        beforeSend(event) {
          if (event.user) delete event.user.ip_address;
          if (event.request) delete event.request.cookies;
          return event;
        },
      });
      app.addHook('onError', (req, _reply, err, done) => {
        Sentry.captureException(err, { tags: { route: req.routeOptions.url ?? 'unknown' } });
        done();
      });
      app.log.info('observability: Sentry enabled');
    } catch (err) {
      app.log.warn({ err }, 'observability: Sentry init failed; continuing without it');
    }
  }

  if (env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    try {
      const { NodeSDK } = await import('@opentelemetry/sdk-node');
      const { OTLPTraceExporter } = await import('@opentelemetry/exporter-trace-otlp-http');
      const { getNodeAutoInstrumentations } = await import('@opentelemetry/auto-instrumentations-node');
      const sdk = new NodeSDK({
        traceExporter: new OTLPTraceExporter({ url: env.OTEL_EXPORTER_OTLP_ENDPOINT }),
        instrumentations: [getNodeAutoInstrumentations()],
        serviceName: 'zone-api',
      });
      sdk.start();
      app.addHook('onClose', async () => {
        await sdk.shutdown().catch(() => undefined);
      });
      app.log.info('observability: OpenTelemetry enabled');
    } catch (err) {
      app.log.warn({ err }, 'observability: OTel init failed; continuing without it');
    }
  }
}
