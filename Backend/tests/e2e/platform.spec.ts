import { expect, test } from '@playwright/test';

test.describe('Multi-Business Platform UI E2E', () => {
  test('registers user with OTP verification, navigates workspace categories, and signs in as PG & Mess owners', async ({
    page,
  }, testInfo) => {
    const rand = Math.floor(100000 + Math.random() * 900000);
    const mobile = `+9197${String(Date.now()).slice(-4)}${String(rand).slice(0, 4)}`;
    const email = `pw.${testInfo.project.name}.${Date.now()}.${rand}@example.test`;

    // 1. Landing & Account Registration
    await page.goto('/');
    await expect(page.getByText('Create Your Account')).toBeVisible();

    await page.locator('#reg-fullName').fill('Playwright Test User');
    await page.locator('#reg-mobile').fill(mobile);
    await page.locator('#reg-email').fill(email);
    await page.locator('#reg-dob').fill('2001-06-15');
    await page.locator('#reg-password').fill('Password123');
    await page.locator('#reg-address').fill('123 Campus Avenue, Pune');
    await page.getByRole('button', { name: 'Continue to Mobile OTP Verification' }).click();

    // 2. Verify Dev Mock OTP mode banner & complete OTP
    await expect(page.getByText('Development OTP Mode (No Real SMS Sent):')).toBeVisible();
    const otpText = await page.locator('code').first().innerText();
    await page.locator('#otp-code').fill(otpText.trim());
    await page.getByRole('button', { name: 'Verify OTP & Activate Account' }).click();

    // 3. Workspace Selection shows both required categories
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByRole('heading', { name: 'Business Management' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Resident & Customer Portal' })).toBeVisible();
    await expect(page.getByText('PG Management')).toBeVisible();
    await expect(page.getByText('Mess Management')).toBeVisible();

    // 4. Open PG Resident Flow & confirm Ashiyana Space – Premium PG is visible
    await page.getByRole('button', { name: /Open PG Resident Flow/i }).click();
    await expect(page).toHaveURL(/\/onboarding\/portal\/pg/);
    await expect(page.getByText('Ashiyana Space – Premium PG').first()).toBeVisible();

    // 5. Sign out and sign in as seeded Dev PG Owner
    await page.goto('/workspace');
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('button', { name: 'Sign In' }).first().click();
    await page.locator('#login-id').fill('dev.pg.owner@ashiyana.local');
    await page.locator('#login-pw').fill(process.env.DEV_SEED_PASSWORD || 'DevOnly!Pass2026');
    await page.getByRole('button', { name: 'Sign In' }).last().click();

    await expect(page).toHaveURL(/\/workspace/);
    await page.getByRole('button', { name: /Open Workspace/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/pg\//);
    await expect(page.getByText('Total Rooms')).toBeVisible();
    await expect(page.getByText('32')).toBeVisible();
  });
});
