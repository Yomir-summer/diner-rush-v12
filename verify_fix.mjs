import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  const list = await page.evaluate(() => {
    const arr = Array.from(document.querySelectorAll('h3')).filter(x => x.textContent?.includes('扩建餐厅'));
    return arr.map(h => {
      const r = h.getBoundingClientRect();
      return {
        text: h.textContent,
        top: r.top, left: r.left, width: r.width, height: r.height,
        color: getComputedStyle(h).color,
        cls: h.className,
        inlineStyle: h.getAttribute('style')
      };
    });
  });
  console.log('所有扩建餐厅h3:', JSON.stringify(list, null, 2));
  await page.screenshot({ path: 'shop_no_icons.png', fullPage: false });
  await browser.close();
})();
