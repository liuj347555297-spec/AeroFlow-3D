import { chromium } from 'playwright';

async function takeScreenshots() {
  const browser = await chromium.launch({
    executablePath: 'C:\\Users\\hongh\\AppData\\Local\\ms-playwright\\chromium-1208\\chrome-win64\\chrome.exe'
  });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  console.log('Taking screenshot: home.png');
  await page.goto('http://localhost:5174/');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'screenshots/home.png', fullPage: true });

  console.log('Taking screenshot: wheels.png');
  await page.goto('http://localhost:5174/#/wheels');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/wheels.png', fullPage: true });

  console.log('Taking screenshot: knowledge.png');
  await page.goto('http://localhost:5174/#/knowledge');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/knowledge.png', fullPage: true });

  await browser.close();
  console.log('All screenshots taken!');
}

takeScreenshots().catch(console.error);
