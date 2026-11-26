import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('network planning validates CIDRs and reads back safe defaults', async ({ page }, testInfo) => {
  await page.getByRole('button', {name: 'Create network', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Create network'});
  await dialog.getByLabel('Network name').fill('analytics-eu');
  await dialog.getByLabel('Address range').fill('10.20.0.0/16');
  await dialog.getByRole('button', {name: 'Add to plan'}).click();
  await expect(dialog.getByRole('alert')).toContainText('overlaps');
  await dialog.getByLabel('Address range').fill('10.23.0.1/16');
  await dialog.getByRole('button', {name: 'Add to plan'}).click();
  await expect(dialog.getByRole('alert')).toContainText('aligned IPv4 CIDR');
  await dialog.getByLabel('Address range').fill('192.168.0.0/16');
  await dialog.getByRole('button', {name: 'Add to plan'}).click();
  await expect(dialog.getByRole('alert')).toContainText('inside the selected address pool');
  await dialog.getByLabel('Address range').fill('10.23.0.0/16');
  await dialog.getByRole('button', {name: 'Add to plan'}).click();
  await expect(page.getByRole('heading', {name: 'Networks', exact: true}).first()).toBeVisible();
  await page.getByRole('textbox', {name: 'Search networks'}).fill('analytics-eu');
  await page.getByRole('button', {name: 'analytics-eu 0 subnets'}).click();
  const details = page.getByRole('dialog', {name: 'analytics-eu'});
  await expect(details.locator('.status')).toHaveText('Planned');
  await expect(details.locator('.detail-list')).toContainText('10.23.0.0/16');
  await expect(details.locator('.detail-list')).toContainText('Internet egressnone');
  await page.keyboard.press('Escape');
  await expect(details).not.toBeVisible();
  if (testInfo.project.name === 'mobile') await page.getByRole('button', {name: 'Open navigation'}).click();
  await page.getByRole('button', {name: 'Overview', exact: true}).click();
  await page.locator('.diagram-object-list summary').click();
  await expect(page.getByRole('button', {name: 'Actions for analytics-eu', exact: true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', {name: 'analytics-eu 0 subnets'})).toHaveCount(0);
});

test('search, status, and provider filters compose and reset', async ({ page }) => {
  await page.getByRole('textbox', {name: 'Search networks'}).fill('production-');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.getByLabel('Network status').selectOption('drifted');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('production-us');
  await page.getByRole('button', {name: 'Filters', exact: true}).click();
  await page.getByRole('button', {name: 'Azure', exact: true}).click();
  await expect(page.getByText('No networks found')).toBeVisible();
  await page.getByRole('button', {name: 'Reset filters', exact: true}).first().click();
  await expect(page.locator('tbody tr')).toHaveCount(5);
});

test('network export contains only the selected Fabric', async ({ page }) => {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Export', exact: true}).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('meshquark-production-networks.json');
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(exported.fabric).toBe('fabric-production');
  expect(exported.networks).toHaveLength(5);
  expect(exported.networks.every((network: {fabric: string}) => network.fabric === 'fabric-production')).toBe(true);
});