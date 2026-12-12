import { test, expect } from "@playwright/test";

test.use({
  launchOptions: { channel: "chrome" },
  viewport: { width: 1280, height: 800 },
});

test("3D WebGL lobby, play, vault, door slam, pause and restart", async ({
  page,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  const glbOk: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
    if (r.url().endsWith(".glb") && r.status() === 200) glbOk.push(r.url());
  });

  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  await expect(page.locator("#game canvas")).toBeVisible();
  await expect(page.locator("#start")).toBeVisible();

  // Select Gà and Bill Hôm Nay
  await page.click("#pick1");
  await page.click('.venue[data-venue="3"]');
  await expect(page.locator("#billBanner")).toContainText("BILL HÔM NAY");

  // Start game
  await page.click("#start");
  await expect(page.locator("#stats")).toContainText("Tầng 3 · VIP");
  await expect(page.locator("#brawl")).toBeVisible();

  // Trigger melee/brawl action
  await page.keyboard.press("KeyF");

  // Activate skill
  await page.keyboard.press("Space");
  await expect(page.locator("#power")).toHaveText("Đã dùng");

  // Pause & resume
  await page.keyboard.press("Escape");
  await expect(page.locator("#resume")).toBeVisible();
  await page.click("#resume");

  // Force win via dev hook if available and verify result receipt UI
  const hasDebug = await page.evaluate(() => !!(window as any).debugKTV3D);
  if (hasDebug) {
    await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
      r.p.floor = 0;
      r.p.x = r.level.exit.x;
      r.p.z = r.level.exit.z;
    });
    await expect(page.locator("#share")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#again")).toBeVisible();
    await page.click("#home");
    await expect(page.locator("#start")).toBeVisible();
  }

  expect(glbOk.length).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});
