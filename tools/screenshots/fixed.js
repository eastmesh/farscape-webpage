const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch();
  let p = await b.newPage({ viewport: { width: 758, height: 1024 } });
  await p.goto('http://127.0.0.1:8876/eink'); await p.waitForTimeout(2500);
  await p.screenshot({ path: out + '/eink.png' });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p = await c.newPage();
  await p.goto('http://127.0.0.1:8876/lite'); await p.waitForTimeout(2000);
  await p.screenshot({ path: out + '/lite.png' });
  const first = p.locator('a').filter({ hasText: 'Public' }).first();
  if (await first.count()) { await first.click(); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/lite-chat.png' }); }
  await b.close();
})();
