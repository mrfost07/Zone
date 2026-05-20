import type { FastifyInstance } from 'fastify';
import { issueChallenge } from '../../lib/pow.js';

/**
 * Captcha routes — minimalist PoW-based challenge so we can apply friction to anonymous
 * pin creation without depending on third-party trackers.
 *
 * GET /api/captcha/challenge -> { challenge, difficulty, expiresAt }
 * Verification happens inline at consuming routes (e.g. pin create) rather than on a
 * dedicated /verify endpoint, so a successful verify can't be replayed independently of
 * the protected action.
 */
export async function captchaRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/api/captcha/challenge',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async () => issueChallenge(),
  );
}
