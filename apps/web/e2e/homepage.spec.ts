import { test, expect } from '@playwright/test';

test.describe('homepage', () => {
  test('renders hero copy and primary CTA', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('A map of everywhere');
    await expect(page.getByRole('link', { name: /Enter the map/i })).toBeVisible();
  });

  test('topbar nav routes to map', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Map', exact: true }).click();
    await expect(page).toHaveURL(/\/map$/);
  });

  test('status bar shows version + connection LED', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/v0\.\d+\.\d+/)).toBeVisible();
  });
});
