// Run only with a disposable local database and a seeded test administrator.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function run() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, CHROMIUM_PATH } = process.env;
  assert.ok(
    ADMIN_EMAIL && ADMIN_PASSWORD,
    'Provide local test ADMIN_EMAIL and ADMIN_PASSWORD.',
  );
  const browser = await chromium.launch({
    executablePath: CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    await page.goto('http://localhost:4200/admin');
    const email = page.locator('[formcontrolname=email]');
    const password = page.locator('[formcontrolname=password]');
    const submit = page.locator('button[type=submit]');
    await email.fill(ADMIN_EMAIL);
    const loginUrl = page.url();
    assert.equal(new URL(loginUrl).searchParams.get('returnUrl'), '/admin');

    await page.route('**/api/v1/auth/login', (route) => route.abort(), {
      times: 1,
    });
    await password.fill('dummy');
    await submit.click();
    await page
      .locator('.signin-error')
      .filter({ hasText: 'Cannot reach' })
      .waitFor();
    await submit.click();
    await page
      .locator('.signin-error')
      .filter({ hasText: 'incorrect' })
      .waitFor();
    assert.equal(page.url(), loginUrl);
    assert.equal(await email.inputValue(), ADMIN_EMAIL);
    await password.fill(ADMIN_PASSWORD);
    await submit.click();
    await page.locator('.admin-dashboard').waitFor();
    await page.reload();
    await page.locator('.admin-dashboard').waitFor();
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.waitForURL('http://localhost:4200/');
    await page.goto('http://localhost:4200/admin');
    await email.waitFor();
    assert.equal(new URL(page.url()).pathname, '/login');
    console.log('Admin sign-in, retry, reload and logout passed.');
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
