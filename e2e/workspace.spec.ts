import { expect, test } from '@playwright/test';

test('brand themes persist and diagram object icons stay distinct', async ({ page }, testInfo) => {
  await page.emulateMedia({colorScheme: 'light'});
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('.brand-logo').evaluate((image: HTMLImageElement) => image.decode());
  await expect(page.locator('.environment-canvas canvas').first()).toBeVisible();
  const iconCount = await page.locator('.environment-canvas').evaluate(element => {
    const angular = (window as unknown as {ng: {getComponent: (host: Element) => {graph: import('cytoscape').Core}}}).ng;
    const graph = angular.getComponent(element.closest('app-environment-diagram')!).graph;
    return new Set(graph.nodes().map(node => node.data('icon'))).size;
  });
  expect(iconCount).toBeGreaterThanOrEqual(4);
  await page.screenshot({path: testInfo.outputPath('theme-light.png')});
  await page.getByRole('button', {name: 'Switch to dark mode', exact: true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('.brand-logo').evaluate((image: HTMLImageElement) => image.decode());
  await expect(page.locator('.brand-logo')).toHaveAttribute('src', 'assets/meshquark-logo-dark.png');
  await page.screenshot({path: testInfo.outputPath('theme-dark.png')});
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', {name: 'Switch to light mode', exact: true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test('Fabric selection isolates inventories and notifications', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Select Fabric').selectOption('development');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('development-eu');
  await expect(page.locator('tbody')).not.toContainText('production-eu');
  await page.getByRole('button', {name: 'Notifications', exact: true}).click();
  await expect(page.getByText("You're all caught up.")).toBeVisible();
  await page.getByRole('button', {name: 'Notifications', exact: true}).click();
  await page.getByLabel('Select Fabric').selectOption('production');
  await expect(page.locator('tbody tr')).toHaveCount(5);
});

test('sidebar pages, profile, and mobile layout work', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Fabric overview'})).toBeVisible();
  await expect(page.locator('.environment-canvas canvas').first()).toBeVisible();
  expect(await page.locator('lucide-icon svg path').count()).toBeGreaterThan(10);
  await page.screenshot({path: testInfo.outputPath('overview.png'), fullPage: true});
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', {name: 'Open navigation'}).click();
  }
  await page.getByRole('button', {name: 'Private DNS', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Private DNS', exact: true})).toBeVisible();
  await expect(page.locator('tbody')).toContainText('internal.meshquark.net');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.getByRole('button', {name: /Alex Morgan/}).click();
  await expect(page.getByText('alex.morgan@meshquark.net')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('network dialog traps focus and Escape restores the trigger', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', {name: 'Create network', exact: true});
  await trigger.click();
  const dialog = page.getByRole('dialog', {name: 'Create network'});
  await expect(dialog).toBeVisible();
  for (let index = 0; index < 12; index++) await page.keyboard.press('Tab');
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('environment objects expose contextual actions and details', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Browse objects', {exact: false}).click();
  await expect(page.getByRole('button', {name: 'Actions for recovery-eu', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Actions for production-us', exact: true}).click();
  const popup = page.getByRole('dialog', {name: 'production-us actions'});
  await expect(popup.getByRole('button', {name: 'Review drift'})).toBeVisible();
  await popup.getByRole('button', {name: 'View details'}).click();
  await expect(page.getByRole('dialog', {name: 'production-us', exact: true})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name: 'Actions for europe-to-americas', exact: true}).click();
  const tunnelPopup = page.getByRole('dialog', {name: 'europe-to-americas actions'});
  await expect(tunnelPopup.getByText('Tunnel', {exact: true})).toBeVisible();
  await tunnelPopup.getByRole('button', {name: 'Open connectivity', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Connectivity', exact: true})).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('environment selection, zoom, and Fabric isolation work', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('.environment-canvas canvas').first()).toBeVisible();
  const initialZoom = await page.locator('.zoom-label').innerText();
  await page.getByRole('button', {name: 'Zoom in', exact: true}).click();
  await expect(page.locator('.zoom-label')).not.toHaveText(initialZoom);
  await page.getByRole('button', {name: 'Fit view', exact: true}).click();
  await page.getByText('Browse objects', {exact: false}).click();
  await page.getByRole('button', {name: 'Actions for europe-hub', exact: true}).click();
  await page.getByRole('button', {name: 'Highlight relationships', exact: true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', {name: 'Fit view', exact: true}).click();
  await page.getByRole('button', {name: 'Actions for london-office', exact: true}).click();
  const popup = page.getByRole('dialog', {name: 'london-office actions'});
  await expect(popup).toBeVisible();
  const bounds = await popup.boundingBox();
  const viewport = page.viewportSize()!;
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
  await page.keyboard.press('Escape');
  await expect(popup).not.toBeVisible();
  await page.getByLabel('Select Fabric').selectOption('development');
  await expect(page.getByRole('button', {name: 'Actions for development-eu', exact: true})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Actions for europe-hub', exact: true})).toHaveCount(0);
  await page.getByRole('button', {name: 'Actions for development-eu', exact: true}).click();
  await expect(page.getByRole('dialog', {name: 'development-eu actions'})).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({path: testInfo.outputPath('development-environment.png'), fullPage: true});
});

test('rendered environment nodes open their own action popup', async ({ page }, testInfo) => {
  await page.goto('/');
  const canvas = page.locator('.environment-canvas');
  await expect(canvas.locator('canvas').first()).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  await page.screenshot({path: testInfo.outputPath('environment-canvas.png')});
  const rendered = await canvas.evaluate(element => {
    const angular = (window as unknown as {ng: {getComponent: (host: Element) => {graph: import('cytoscape').Core}}}).ng;
    const graph = angular.getComponent(element.closest('app-environment-diagram')!).graph;
    const node = graph.nodes().filter(item => item.data('label').startsWith('production-eu\n')).first();
    let paintedSamples = 0;
    for (const layer of Array.from(element.querySelectorAll('canvas'))) {
      const pixels = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height).data;
      for (let index = 3; index < pixels.length; index += 64) if (pixels[index]) paintedSamples++;
    }
    return {position: node.renderedPosition(), paintedSamples};
  });
  expect(rendered.paintedSamples).toBeGreaterThan(100);
  await canvas.click({position: rendered.position});
  const popup = page.getByRole('dialog', {name: 'production-eu actions'});
  await expect(popup).toBeVisible();
  await popup.getByRole('button', {name: 'View details'}).click();
  await expect(page.getByRole('dialog', {name: 'production-eu', exact: true})).toBeVisible();
});

test('topology excludes administrative objects and limits wheel zoom', async ({ page }, testInfo) => {
  await page.goto('/');
  const canvas = page.locator('.environment-canvas');
  await expect(canvas.locator('canvas').first()).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const state = await canvas.evaluate(element => {
    const angular = (window as unknown as {ng: {getComponent: (host: Element) => {graph: import('cytoscape').Core}}}).ng;
    const graph = angular.getComponent(element.closest('app-environment-diagram')!).graph;
    return {kinds: [...new Set(graph.nodes().map(node => node.data('kind')))], colors: [...new Set(graph.nodes().map(node => node.style('background-color')))], zoom: graph.zoom()};
  });
  expect(state.kinds.sort()).toEqual(['Gateway', 'Hub', 'Network', 'Site']);
  expect(state.colors).toHaveLength(4);
  const initialLabel = await page.locator('.zoom-label').innerText();
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.wheel(0, -1200);
  await expect(page.locator('.zoom-label')).not.toHaveText(initialLabel);
  const zoom = await canvas.evaluate(element => {
    const angular = (window as unknown as {ng: {getComponent: (host: Element) => {graph: import('cytoscape').Core}}}).ng;
    return angular.getComponent(element.closest('app-environment-diagram')!).graph.zoom();
  });
  expect(zoom / state.zoom).toBeGreaterThan(1);
  expect(zoom / state.zoom).toBeLessThan(1.1);
  await page.getByRole('button', {name: 'Fit view', exact: true}).click();
  await page.locator('.diagram-object-list summary').click();
  await page.getByRole('button', {name: 'Actions for production-eu', exact: true}).click();
  const popup = page.getByRole('dialog', {name: 'production-eu actions'});
  await expect(popup.locator('.diagram-network-context')).toContainText('Azure Production');
  await expect(popup.locator('.diagram-network-context')).toContainText('West Europe');
  await page.keyboard.press('Escape');
  await page.screenshot({path: testInfo.outputPath('readable-topology.png')});
});