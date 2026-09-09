import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const root = path.resolve("dist");
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url, "http://localhost").pathname,
  );
  const relative = pathname.replace(/^\/preview\//, "") || "index.html";
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    const mime =
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".wasm": "application/wasm",
        ".svg": "image/svg+xml",
      }[path.extname(file)] || "application/octet-stream";
    response.writeHead(200, { "Content-Type": mime }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const address = `http://127.0.0.1:${server.address().port}/preview/`;
  await page.goto(address);
  await page.waitForFunction(
    () => document.querySelector("[data-field-detail]")?.textContent.length > 0,
  );
  assert.equal(await page.evaluate(() => "__AUTOWIND__" in window), false);
  for (const file of [
    "draco_decoder.js",
    "draco_wasm_wrapper.js",
    "draco_decoder.wasm",
  ]) {
    const response = await page.request.get(`${address}decoders/draco/${file}`);
    assert.equal(response.status(), 200);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Production subdirectory, worker and local decoder assets passed",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
