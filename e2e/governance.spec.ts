import { expect, test } from '@playwright/test';

test('a policy owner can approve without applying firewall rules', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'Notifications', exact: true}).click();
  await page.getByRole('button', {name: /Approvals waiting/}).click();
  await page.getByRole('button', {name: 'Allow monitoring to shared services', exact: true}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('One target policy. Owner: Alex Morgan.')).toBeVisible();
  await dialog.getByRole('button', {name: 'Approve request', exact: true}).click();
  const row = page.getByRole('row').filter({hasText: 'Allow monitoring to shared services'});
  await expect(row.locator('.status')).toHaveText('Approved');
  await expect(page.getByRole('status')).toContainText('No rules applied');
  await page.getByRole('button', {name: 'Allow monitoring to shared services', exact: true}).click();
  await expect(page.getByRole('dialog').getByRole('button', {name: 'Approve request'})).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('rejecting a request leaves a tracked rejected state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'Notifications', exact: true}).click();
  await page.getByRole('button', {name: /Approvals waiting/}).click();
  await page.getByRole('button', {name: 'Connect data replication', exact: true}).click();
  await page.getByRole('button', {name: 'Reject', exact: true}).click();
  const row = page.getByRole('row').filter({hasText: 'Connect data replication'});
  await expect(row.locator('.status')).toHaveText('Rejected');
  await expect(page.getByRole('status')).toContainText('FR-023 rejected');
});