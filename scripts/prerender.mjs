/* eslint-env node */
// Prerenders the built SPA in dist/ into static HTML files, one per route.
// Replaces react-snap: serves dist/ with `vite preview`, renders each route in
// headless Chromium (Playwright), follows same-origin links and in-browser
// redirects, then writes <route>/index.html. Config: "prerender" in package.json.
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { preview } from "vite";
import { chromium } from "playwright";

const DIST = path.resolve("dist");
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const { include = ["/"], viewport = { width: 480, height: 850 } } = pkg.prerender ?? {};

// Keep the unrendered shell around as 200.html (same as react-snap did). On a
// rerun, 200.html already holds the shell, so restore index.html from it instead.
const shell = path.join(DIST, "200.html");
const index = path.join(DIST, "index.html");
if (existsSync(shell)) await copyFile(shell, index);
else await copyFile(index, shell);

const server = await preview({ logLevel: "warn", preview: { port: 0, open: false } });
const origin = new URL(server.resolvedUrls.local[0]).origin;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport });

const normalize = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const isPage = (p) => !/\.[a-z0-9]+$/i.test(p) || p.endsWith(".html");
const queue = [...new Set(["/", ...include, "/404.html"].map(normalize))];
const seen = new Set(queue);
const rendered = new Map();
const errors = [];

const enqueue = (p) => {
  p = normalize(p);
  if (!seen.has(p) && isPage(p)) {
    seen.add(p);
    queue.push(p);
  }
};

try {
  while (queue.length) {
    const route = queue.shift();
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(`${route}: ${err.message}`));
    await page.goto(origin + route, { waitUntil: "networkidle" });

    const finalPath = new URL(page.url()).pathname;
    if (normalize(finalPath) !== route) {
      console.log(`↪ ${route} redirected to ${finalPath}`);
      enqueue(finalPath);
    }

    const links = await page.$$eval("a[href]", (as) => as.map((a) => a.href));
    for (const href of links) {
      const url = new URL(href);
      if (url.origin === origin) enqueue(url.pathname);
    }

    rendered.set(route, "<!doctype html>" + (await page.evaluate(() => document.documentElement.outerHTML)));
    console.log(`✓ ${route}`);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}

if (errors.length) {
  console.error(`Page errors during prerender:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}

// Write only after crawling, so every route was rendered from the original shell.
for (const [route, html] of rendered) {
  const file = route.endsWith(".html") ? route : path.join(route, "index.html");
  const out = path.join(DIST, file);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, html);
}
console.log(`Prerendered ${rendered.size} routes.`);
