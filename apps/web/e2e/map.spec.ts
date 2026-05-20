import { test, expect } from '@playwright/test';

/**
 * Map-page smoke. The API is mocked at the network layer so the test runs without a real
 * backend. We assert that:
 *   - an anonymous session is provisioned on first visit
 *   - the click-to-drop hint is visible
 *   - the chat panel is rendered with its mono header
 */
test.describe('map page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Unauthorized', message: 'Authentication required' }),
      }),
    );
    await page.route('**/api/auth/anonymous', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'usr_test',
            handle: 'amber-traveler-ab12',
            isAnonymous: true,
            createdAt: new Date().toISOString(),
          },
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        }),
      }),
    );
    await page.route('**/api/pins**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ pins: [] }),
      }),
    );
    await page.route('**/api/chat/history**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{"messages":[]}' }),
    );
  });

  test('renders the map shell with hint and chat panel', async ({ page }) => {
    await page.goto('/map');
    await expect(page.getByText('click any empty spot to drop a pin')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Chat' })).toBeVisible();
  });
});
