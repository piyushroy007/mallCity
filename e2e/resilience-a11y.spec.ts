import { expect, test } from '@playwright/test';
import { USER_ROLES } from '@mallcity/shared';
import { attachApiFixturesIfOffline, createTestJwt } from './fixtures/mock-api';

test.describe('MC-064 Operations, Resilience & Accessibility (Q05–Q06)', () => {
  test('E2E-Q05: exposes skip-to-content keyboard focus jump, landmarks, reduced motion, and transient error recovery', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await attachApiFixturesIfOffline(page);

    const analyticsPayloads: Array<Record<string, unknown>> = [];
    page.on('request', (req) => {
      if (req.url().endsWith('/api/v1/logs/events') && req.method() === 'POST') {
        try {
          analyticsPayloads.push(req.postDataJSON() as Record<string, unknown>);
        } catch {
          // ignore malformed test payload
        }
      }
    });

    await page.goto('/');
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();

    // First Tab reaches skip-to-content link and pressing Enter focuses main landmark
    await page.keyboard.press('Tab');
    const skipLink = page.locator('a.skip-link');
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    // Verify sanitized analytics payloads omit raw query/PII fields
    expect(analyticsPayloads.some((p) => 'q' in p || 'email' in p)).toBe(false);

    // Transient backend failure on mall overview recovers cleanly with Retry
    let failOnce = true;
    await page.route('**/api/v1/mall/ambience-mall*', async (route) => {
      if (failOnce) {
        failOnce = false;
        return route.fulfill({
          status: 503,
          json: { message: 'Temporary database outage' },
        });
      }
      return route.fallback();
    });

    await page.goto('/malls/ambience-mall');
    await expect(page.getByRole('heading', { name: 'Unable to load mall' })).toBeVisible();
    await expect(page.getByText('Temporary database outage')).toBeVisible();

    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('heading', { name: 'Ambience Mall', exact: true })).toBeVisible();
  });

  test('E2E-Q06: surfaces live API readiness, request latency, and sanitized analytics counts on Admin Dashboard', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    const token = createTestJwt({
      userId: 'admin-ops-1',
      email: 'admin@mallcity.com',
      role: USER_ROLES.ADMIN,
      expOffsetSeconds: 3600,
    });
    await page.addInitScript((authToken: string) => {
      localStorage.setItem('authToken', authToken);
      localStorage.setItem(
        'currentUser',
        JSON.stringify({
          id: 'admin-ops-1',
          name: 'Admin User',
          username: 'admin',
          email: 'admin@mallcity.com',
          role: 'admin',
        }),
      );
    }, token);

    await page.goto('/admin');
    await expect(page.getByText('Operations & Telemetry')).toBeVisible();
    await expect(page.getByText('DB: connected')).toBeVisible();
    await expect(page.getByText(/Requests:\s*\d+/)).toBeVisible();
    await expect(page.getByText(/p95:\s*[\d.]+ms/)).toBeVisible();
    await expect(page.getByText(/Events:\s*\d+/)).toBeVisible();
  });
});
