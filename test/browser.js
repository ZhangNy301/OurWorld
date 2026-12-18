import { chromium } from "playwright";
import { start } from "../server/index.js";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "ow-browser-"));
const app = start({ dir, port: 0 });
await once(app.server, "listening");
const url = "http://127.0.0.1:" + app.server.address().port;
const b = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await b.newPage({ viewport: { width: 900, height: 580 } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (/Shader Error|VALIDATE_STATUS|gl\.getProgramInfoLog/i.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });
  await page.goto(url);
  await page.fill("[name=name]", "林野");
  await page.fill("[name=password]", "test-account-only");
  await page.fill("[name=invite]", app.store.invite(true));
  await page.click("form button");
  await page.waitForSelector("#hud");
  await page.waitForSelector("#life");
  await page.waitForSelector("#puppy");
  await page.keyboard.press("t");
  await page.waitForFunction(() =>
    document.getElementById("puppy").textContent.includes("等我"),
  );
  await page.keyboard.press("b");
  await page.waitForSelector(".stash");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".stash", { state: "hidden" });
  await page.keyboard.press("v");
  await page.waitForSelector("#reticle");
  await page.keyboard.press("F8");
  await page.fill("[name=title]", "桥梁");
  await page.fill("[name=body]", "木桥跨过河");
  await page.click("#idea button");
  await page.waitForSelector("article");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await page.waitForSelector("#atlas");
  await page.goto(url + "/admin");
  await page.waitForSelector("article");
  assert.match(await page.innerText("article"), /桥梁/);
  assert.deepEqual(errors, []);
  console.log(
    "Browser passed: signup, 3D HUD, shared puppy, satchel, camera, F8, map, admin.",
  );
} finally {
  await b.close();
  app.stop();
  rmSync(dir, { recursive: true, force: true });
}
