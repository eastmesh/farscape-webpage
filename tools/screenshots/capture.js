// Capture every theme style x colour scheme of the real Farscape UI.
const { chromium } = require('playwright');
const out = process.argv[2], only = process.argv[3];
const STYLES = ['modern','original','logic','logic-vivid','mixer','studio80','capsule','block','leaf','wire','ticket'];
const SCHEMES = ['standard','aurora','field','amber','ember','tidepool','topo','paper','blueprint','contrast'].flatMap(s => [s + '-dark', s + '-light']);
const URL = 'http://127.0.0.1:8876/';
async function setTheme(p, style, scheme) {
  await p.evaluate(([t, s]) => {
    for (const [id, v] of [['themeStyle', t], ['colorScheme', s]]) {
      const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, [style, scheme]);
}
async function run(mode) {
  const b = await chromium.launch();
  const phone = mode === 'phone';
  const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
  // The site's screenshots use Settings → Messages → "Use timeline bubble colours in Chat".
  await ctx.addInitScript(() => { try { localStorage.setItem('chatBubbleColors', 'on'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(URL); await p.waitForTimeout(3500);
  if (mode === 'chat' || phone) { await p.click('#chatTab'); await p.waitForTimeout(1000); }
  if (phone) { // open the Public conversation from the list
    const item = p.locator('text=Public').first(); if (await item.isVisible()) { await item.click(); await p.waitForTimeout(800); }
  }
  if (mode === 'settings') { await p.click('#radioButton'); await p.waitForTimeout(800); await p.click('[data-settings-tab="appearance"]'); await p.waitForTimeout(800); }
  for (const style of STYLES) for (const scheme of SCHEMES) {
    await setTheme(p, style, scheme);
    if (!phone) await p.mouse.move(640, 798);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${mode}--${style}--${scheme}.png` });
  }
  await b.close();
}
(async () => { await Promise.all((only ? only.split(',') : ['timeline','chat','phone']).map(run)); })();
