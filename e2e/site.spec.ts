import { test, expect } from '@playwright/test';
import repeaters from '../src/data/brandmeister.json' with { type: 'json' };
import aredn from '../src/data/aredn.json' with { type: 'json' };
import event from '../src/data/event.json' with { type: 'json' };

test('repeater snapshot works without JavaScript', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`${baseURL}/voice`);
  await page.locator('#bm > summary').click();
  await expect(page.locator('#bm-body tr')).toHaveCount(repeaters.count);
  await page.close();
});

test('map assets wait for expansion and table and markers use the same search', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.route('**/api/brandmeister', (route) => route.fulfill({ json: repeaters }));
  await page.route('**/tile.openstreetmap.org/**', (route) => route.abort());
  await page.goto('/voice');
  await page.waitForLoadState('networkidle');
  expect(requests.filter((url) => /leaflet|repeater-map|tile.openstreetmap/.test(url))).toEqual([]);
  await page.locator('#bm > summary').click();
  await expect(page.locator('#bm-map')).toHaveClass(/leaflet-container/);
  const callsign = repeaters.repeaters[0].callsign;
  await page.locator('#bm-q').fill(callsign);
  await expect(page.locator('#bm-body tr')).toHaveCount(1);
  await expect(page.locator('#bm-map .leaflet-interactive')).toHaveCount(1);
  await page.locator('#bm-map .leaflet-interactive').click();
  await expect(page.locator('.leaflet-popup-content')).toContainText(callsign);
  const popup = await page.locator('.leaflet-popup-content').boundingBox();
  expect(popup?.height).toBeLessThan(250);
});

test('AREDN keeps the current search when live data arrives', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/aredn', async (route) => {
    await pending;
    await route.fulfill({ json: aredn });
  });
  await page.goto('/aredn');
  await page.locator('#ar > summary').click();
  await page.locator('#ar-q').fill('no-matching-node');
  release();
  await expect(page.locator('#ar-source')).toContainText('Live');
  await expect(page.locator('#ar-q')).toHaveValue('no-matching-node');
  await expect(page.locator('#ar-shown')).toHaveText('0');
});

test('event update waits until close, and removes a missing RSVP link', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/event', async (route) => {
    await pending;
    await route.fulfill({ json: { hasEvent: true, id: event.id, name: 'Updated meetup', startsAtShort: '9/10' } });
  });
  await page.goto('/');
  await page.locator('[data-event-trigger]').click();
  const updated = page.waitForResponse('**/api/event');
  release();
  await updated;
  await expect(page.locator('[data-evt="name"]')).not.toHaveText('Updated meetup');
  await page.locator('#evt button:visible').click();
  await page.locator('[data-event-trigger]').click();
  await expect(page.locator('[data-evt="name"]')).toHaveText('Updated meetup');
  await expect(page.locator('[data-evt="link"]')).toBeHidden();
  await expect(page.locator('[data-evt="link"]')).not.toHaveAttribute('href');
});

test('metrics requests wait for expansion and failed responses show an error', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/metrics?**', (route) => {
    requests++;
    return route.fulfill({ status: 502, json: { error: 'upstream unavailable' } });
  });
  await page.goto('/mesh');
  await page.waitForLoadState('networkidle');
  expect(requests).toBe(0);
  await page.locator('.n-toggle').first().click();
  await expect(page.locator('.n-err').first()).toBeVisible();
  expect(requests).toBe(1);
});

test('temperature chart selects the requested node and renders its values', async ({ page }) => {
  await page.route('**/api/metrics?**', (route) => {
    const node = new URL(route.request().url()).searchParams.get('node');
    return route.fulfill({ json: {
      metric: 'soc_temp', unit: 'C', hours: 24, kind: 'gauge', label: 'SoC temperature',
      series: [
        { node: 'another-node', points: [{ t: 1788600000, v: 99 }] },
        { node, points: [{ t: 1788600000, v: 40, lo: 39, hi: 41 }, { t: 1788600900, v: 45, lo: 44, hi: 46 }] },
      ],
    } });
  });
  await page.goto('/mesh');
  await page.locator('.n-toggle').first().click();
  await expect(page.locator('.n-tv').first()).toContainText('45.0');
  await expect(page.locator('.n-tsc')).toBeVisible();
  await page.locator('.n-data summary').click();
  await expect(page.locator('.n-dt tbody tr')).toHaveCount(2);
});

test('temperature shows a spinner until the response arrives', async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/metrics?**', async (route) => {
    await held;
    const node = new URL(route.request().url()).searchParams.get('node');
    return route.fulfill({ json: {
      metric: 'soc_temp', unit: 'C', hours: 24, kind: 'gauge', label: 'SoC temperature',
      series: [{ node, points: [{ t: 1788600000, v: 40, lo: 39, hi: 41 }] }],
    } });
  });
  await page.goto('/mesh');
  await page.locator('.n-toggle').first().click();
  const loading = page.locator('.n-loading').first();
  await expect(loading).toBeVisible();
  await expect(loading).toHaveAttribute('role', 'status');
  await expect(loading.locator('.n-spinner')).toBeVisible();
  release();
  await expect(page.locator('.n-tsc')).toBeVisible();
  await expect(page.locator('.n-loading')).toHaveCount(0);
});

test('no-event response clears the meetup, while failure and malformed JSON preserve it', async ({ page }) => {
  for (const response of [{ status: 502, json: { error: 'offline' } }, { json: null }, { json: { hasEvent: false } }]) {
    await page.route('**/api/event', (route) => route.fulfill(response));
    const updated = page.waitForResponse('**/api/event');
    await page.goto('/');
    await updated;
    await page.locator('[data-event-trigger]').click();
    if (response.json && 'hasEvent' in response.json) {
      await expect(page.locator('[data-evt="empty"]')).toBeVisible();
      await expect(page.locator('[data-evt="event"]')).toBeHidden();
    } else {
      await expect(page.locator('[data-evt="name"]')).toHaveText(event.name);
    }
    await page.unroute('**/api/event');
  }
});

test('email becomes a link, but the served HTML never holds the whole address', async ({ page, browser, baseURL }) => {
  const address = ['info', 'okdmranddigital.org'].join('@');
  const response = await page.goto('/about');
  expect(await response!.text()).not.toContain(address);
  await expect(page.locator(`a[href="mailto:${address}"]`)).toHaveCount(2);

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(`${baseURL}/about`);
  await expect(noScript.locator('footer')).toContainText('info at okdmranddigital dot org');
  await noScript.close();
});
