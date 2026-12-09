const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_CORE_PATH || 'C:/Users/13229/.codex/skills/browser-qa/node_modules/playwright-core');

const site = process.env.G1_SITE_URL?.replace(/\/$/, '');
const port = process.env.G1_QA_PORT || '8798';
const base = site || `http://127.0.0.1:${port}`;
const output = process.env.QA_SCREENSHOT_DIR || path.resolve('work/g1-kiosk-portrait');

async function run() {
  const server = site ? null : spawn(process.execPath, ['tools/serve.cjs'], {env: {...process.env, PORT: port}, stdio: ['ignore', 'pipe', 'inherit']});
  let browser;
  try {
    if (server) await new Promise((resolve, reject) => {server.stdout.once('data', resolve); server.once('error', reject);});
    browser = await chromium.launch({executablePath: process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    const page = await browser.newPage({viewport: {width: 1080, height: 1920}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => Object.defineProperty(visualViewport, 'height', {get: () => 1800, configurable: true}));
    await page.goto(base + '/demos/g1/');
    await page.waitForSelector('body[data-g1-layout=ready][data-ready=true]');
    await page.locator('[data-family="髋"]').tap();

    async function checkLayout(mode, height, controls) {
      const dock = await page.locator('.kb-dock').boundingBox();
      const panel = await page.locator('.observation-panel').boundingBox();
      assert(dock.y + dock.height <= height && panel.y + panel.height <= dock.y,
        `${mode} must fit above the physical cutoff at ${height}px: ${JSON.stringify({dock, panel})}`);
      const visibleOverlays = await page.locator('#student-balance, #student-coach, .kb-status, .viewer-toolbar, .kb-credit').evaluateAll(nodes => nodes
        .filter(node => node.getClientRects().length)
        .map(node => ({id: node.id || node.className, ...node.getBoundingClientRect().toJSON()})));
      visibleOverlays.sort((a, b) => a.top - b.top);
      for (const [index, overlay] of visibleOverlays.slice(1).entries()) {
        const previous = visibleOverlays[index];
        assert(previous.bottom <= overlay.top + 1, `${previous.id} overlaps ${overlay.id} in ${mode}`);
      }
      for (const selector of controls) {
        const box = await page.locator(selector).boundingBox();
        assert(box && box.y >= panel.y && box.y + box.height <= panel.y + panel.height + 1,
          `${mode} must show ${selector} without scrolling: ${JSON.stringify({box, panel})}`);
      }
      fs.mkdirSync(output, {recursive: true});
      await page.screenshot({path: path.join(output, `${mode}-${height}.png`), scale: 'css'});
    }

    await checkLayout('model', 1800, ['#knee-angle', '.limit-labels', '#student-reset']);
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', {get: () => 1660, configurable: true});
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.locator('[data-kb-mode=challenge]').tap();
    await page.locator('[data-family="腰"]').tap();
    await page.locator('[data-tab=blocks]').tap();
    await checkLayout('blocks', 1660, ['#knee-angle', '#student-tabs', '#student-blocks', '#student-overlay']);
    await page.locator('#student-blocks button').filter({hasText: '鞠躬'}).tap();
    await page.locator('[data-tab=frames]').tap();
    await page.locator('#student-example').tap();
    await checkLayout('frames', 1660, ['#student-frames', '#student-check', '#student-frame-result']);
    assert.deepEqual(errors, []);
    console.log('Passed portrait visual viewport, overlap, visible workbench controls and touch checks.');
  } finally {
    await browser?.close();
    server?.kill();
  }
}

run().catch(error => {console.error(error); process.exitCode = 1;});
