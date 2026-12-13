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

  // Use the dev hook to reach each entrance, then let the game handle descent.
  const hasDebug = await page.evaluate(() => !!(window as any).debugKTV3D);
  if (hasDebug) {
    for (const floor of [2, 1]) {
      await page.evaluate((floor) => {
        const r = (window as any).debugKTV3D.round;
        const entrance = r.level.stairs.find((s: { fromFloor: number }) => s.fromFloor === floor);
        Object.assign(r.p, { x: entrance.x, z: entrance.z });
      }, floor);
      await expect(page.locator("#stats")).toContainText(`Tầng ${floor} ·`);
      const z = await page.evaluate(() => (window as any).debugKTV3D.round.p.z);
      expect(z).toBeGreaterThan(floor === 2 ? 17 : 15);
    }
    // Jump to the exit to check the result receipt UI.
    await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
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


test("desktop eye view, mouse lock, movement, pause and retry", async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  const locked = () => page.evaluate(() => document.pointerLockElement?.id === "game");
  const state = () => page.evaluate(() => {
    const { round: r, camera } = (window as any).debugKTV3D;
    return { x: r.p.x, z: r.p.z, yaw: r.p.yaw, pitch: camera.rotation.x,
      y: camera.position.y, actions: r.meleeCount + r.throwCount + Number(!!r.heldProp) };
  });
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await expect.poll(locked).toBe(true);
  await page.evaluate(() => {
    // Isolate the camera from capture while testing input.
    for (const e of (window as any).debugKTV3D.round.enemies) e.until = 90;
  });
  await expect.poll(async () => (await state()).y).toBeCloseTo(10.02);
  expect((await state()).actions).toBe(0);
  await page.mouse.move(700, 640);
  await expect.poll(async () => (await state()).yaw).not.toBe(Math.PI);
  const look = await state();
  expect(look.pitch).not.toBe(0);
  await page.keyboard.down("d");
  await expect.poll(async () => (await state()).x).toBeGreaterThan(look.x);
  await page.keyboard.press("Escape");
  await expect(page.locator("#resume")).toBeVisible();
  await expect.poll(locked).toBe(false);
  const stopped = await state();
  expect(stopped.yaw).toBe(look.yaw);
  await page.click("#resume");
  await expect.poll(locked).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await state()).actions).toBe(1);
  expect((await state()).x).toBe(stopped.x);
  await page.keyboard.up("d");
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator("#resume")).toBeVisible();
  await page.click("#resume");
  await expect.poll(locked).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator("#resume")).toBeVisible();
  await expect.poll(locked).toBe(false);
  await page.click("#resume");
  await expect.poll(locked).toBe(true);
  await page.evaluate(() => { (window as any).debugKTV3D.round.clock = 0; });
  await expect(page.locator("#again")).toBeVisible();
  await expect.poll(locked).toBe(false);
  await page.click("#again");
  await expect.poll(locked).toBe(true);
  await expect.poll(async () => (await state()).pitch).toBe(0);
  expect((await state()).actions).toBe(0);
  await page.keyboard.press("Escape");
  await page.click("#back");
  await expect(page.locator("#viewMode")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(locked).toBe(false);
  expect(errors).toEqual([]);
});


test("denied mouse lock keeps the round available in the diorama", async ({ page }) => {
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error("denied"));
  });
  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  await page.click("#viewMode");
  await page.click("#start");
  await expect(page.locator("#lockHint")).toContainText("Chưa khóa");
  await page.click("#diorama");
  await expect(page.locator("#stick")).toBeHidden();
  await expect(page.locator("#pauseLayer")).toBeHidden();
  await expect(page.locator("#stats")).toContainText("Tầng 3");
});

test("eye camera stays with the player at walls, doors, vaults and landings", async ({ page }) => {
  test.setTimeout(45000);
  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForFunction(() => document.pointerLockElement?.id === "game");

  // Place the player just before each feature, then use the regular input path.
  const position = (x: number, z: number) => page.evaluate(([x, z]) => {
    const r = (window as any).debugKTV3D.round;
    for (const e of r.enemies) e.until = 90;
    Object.assign(r.p, { x, z, yaw: Math.PI });
  }, [x, z]);
  const cameraError = () => page.evaluate(() => {
    const { round: r, camera: c } = (window as any).debugKTV3D;
    return Math.hypot(c.position.x - r.p.x, c.position.y - r.worldY - 1.62, c.position.z - r.p.z);
  });
  await position(8, 18);
  await page.keyboard.down("w");
  await page.waitForFunction(() => (window as any).debugKTV3D.round.p.z < 16.85);
  await page.keyboard.up("w");
  expect(await page.evaluate(() => (window as any).debugKTV3D.camera.position.z)).toBeGreaterThan(16.77);
  expect(await cameraError()).toBeCloseTo(0);

  await position(10, 17.4);
  await page.keyboard.down("w");
  await page.waitForFunction(() => (window as any).debugKTV3D.round.p.z < 15.5);
  await page.keyboard.up("w");
  expect(await cameraError()).toBeCloseTo(0);

  await position(4, 20);
  await page.keyboard.press("v");
  await page.waitForFunction(() => {
    const { round: r, camera: c } = (window as any).debugKTV3D;
    return r.p.yOffset > 0.6 && Math.abs(c.position.y - r.worldY - 1.62) < 0.001;
  });
  await page.waitForFunction(() => (window as any).debugKTV3D.round.p.yOffset === 0);

  await position(3, 4.3);
  await page.keyboard.down("w");
  await page.waitForFunction(() => (window as any).debugKTV3D.round.p.floor === 1);
  await page.keyboard.up("w");
  expect(await cameraError()).toBeCloseTo(0);
  await page.keyboard.press("Escape");
  await page.click("#diorama");
  await expect(page.locator("#stick")).toBeHidden();
  await expect(page.locator("#stats")).toContainText("Tầng 2");
  expect(await page.evaluate(() => (window as any).debugKTV3D.camera.fov)).toBe(36);
});

for (const [width, height] of [[390, 844], [844, 390]]) {
  test(`touch joystick, look and action are independent at ${width}×${height}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    try {
      await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
      test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
      await expect(page.locator("#viewMode")).toBeVisible({ timeout: 2500 });
      await page.tap("#viewMode");
      await page.tap("#start");
      await expect(page.locator("#stick")).toBeVisible();
      await expect(page.locator(".actions")).not.toContainText(/Shift|Space|· [FE]/);
      await page.evaluate(() => {
        for (const e of (window as any).debugKTV3D.round.enemies) e.until = 90;
      });
      const client = await page.context().newCDPSession(page);
      type Finger = { id: number; x: number; y: number };
      const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...touchPoints: Finger[]) =>
        client.send("Input.dispatchTouchEvent", { type, touchPoints });
      const pad = (await page.locator("#stick").boundingBox())!;
      const action = (await page.locator("#power").boundingBox())!;
      const move = { id: 1, x: pad.x + pad.width / 2, y: pad.y + 10 };
      const look = { id: 2, x: width * 0.55, y: height * 0.48 };
      const skill = { id: 3, x: action.x + 15, y: action.y + 15 };
      const state = () => page.evaluate(() => {
        const r = (window as any).debugKTV3D.round;
        return { z: r.p.z, yaw: r.p.yaw, skill: r.skillReady, actions: r.meleeCount + r.throwCount + Number(!!r.heldProp) };
      });
      await touch("touchStart", move);
      await touch("touchStart", move, look);
      look.x += 35;
      await touch("touchMove", move, look);
      await touch("touchStart", move, look, skill);
      await expect.poll(async () => (await state()).skill).toBe(false);
      const moving = await state();
      expect(moving.yaw).toBeLessThan(Math.PI);
      expect(moving.actions).toBe(0);
      // CDP takes the IDs being lifted for touchEnd.
      await touch("touchEnd", skill);
      look.x -= 20;
      await touch("touchMove", move, look);
      await expect.poll(async () => (await state()).yaw).toBeGreaterThan(moving.yaw);
      await expect.poll(async () => (await state()).z).toBeLessThan(moving.z);
      await touch("touchCancel");
      const stopped = await state();
      await page.waitForTimeout(180);
      expect(await state()).toEqual(stopped);
      // Exercise a contextual interaction while moving sideways and turning.
      await page.evaluate(() => {
        const r = (window as any).debugKTV3D.round;
        Object.assign(r.p, { x: 10, z: 17.2, yaw: Math.PI });
        r.dash = 0;
      });
      await expect(page.locator("#use")).toBeVisible();
      await expect(page.locator("#use")).toHaveText("Sập cửa");
      const use = (await page.locator("#use").boundingBox())!;
      const sideways = { id: 1, x: pad.x + pad.width * 0.59, y: pad.y + pad.height / 2 };
      await touch("touchStart", sideways);
      await touch("touchStart", sideways, look);
      look.x += 10;
      await touch("touchMove", sideways, look);
      await touch("touchStart", sideways, look, { id: 3, x: use.x + 16, y: use.y + 16 });
      await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.slams)).toBe(1);
      await page.setViewportSize({ width: height, height: width });
      await page.waitForFunction(() => (window as any).debugKTV3D.round.p.moving === false);
      await touch("touchEnd");
      await page.setViewportSize({ width, height });
      await page.tap("#pause");
      await page.locator("#sensitivity").fill("150");
      await page.locator("#reduceMotion").check();
      await page.tap("#resume");
      const beforeLook = await state();
      await touch("touchStart", look);
      look.x += 20;
      await touch("touchMove", look);
      await expect.poll(async () => (await state()).yaw).toBeCloseTo(beforeLook.yaw - 30 * Math.PI / 390, 2);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await expect(page.locator("#resume")).toBeVisible();
      await touch("touchEnd");
      await page.reload();
      await page.tap("#help");
      await expect(page.locator("#sensitivity")).toHaveValue("150");
      await expect(page.locator("#reduceMotion")).toBeChecked();
    } finally {
      await page.close();
    }
  });
}

for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
  test(`walk from VIP 303 into the corridor at ${width}×${height}`, async ({ browser }) => {
    const touch = width !== 1280;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    try {
      await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
      test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
      const select = (id: string) => touch ? page.tap(id) : page.click(id);
      await select('.venue[data-venue="0"]');
      await select("#viewMode");
      await select("#start");
      const client = await page.context().newCDPSession(page);
      if (touch) {
        const pad = (await page.locator("#stick").boundingBox())!;
        await client.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: pad.x + pad.width / 2, y: pad.y + 12 }],
        });
      } else {
        await page.waitForFunction(() => document.pointerLockElement?.id === "game");
        await page.keyboard.down("w");
      }
      await page.waitForFunction(() => (window as any).debugKTV3D.round.p.z <= 15.16);
      if (touch) await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up("w");
      const pose = await page.evaluate(() => {
        const { round: r, camera } = (window as any).debugKTV3D;
        return [r.p.floor, r.p.x, r.p.z, camera.position.y, r.meleeCount];
      });
      expect(pose[0]).toBe(2);
      expect(pose[1]).toBeCloseTo(10);
      expect(pose[2]).toBeGreaterThan(13.5);
      expect(pose[3]).toBeCloseTo(10.02);
      expect(pose[4]).toBe(0);
      if (touch) await page.tap("#use");
      else await page.keyboard.press("e");
      await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.slams)).toBe(1);
    } finally {
      await page.close();
    }
  });
}

test("W05 metric furniture, receipt, table break and skinned hand deformation", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  const glbUrls: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
    if (r.url().endsWith(".glb") && r.status() === 200) glbUrls.push(r.url());
  });

  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForFunction(() => {
    const assets = (window as any).debugKTV3D.assets;
    return assets.loadedMetricAssets.has("vip-booth") && assets.loadedMetricAssets.has("vip-table");
  });

  // Verify metric 1:1 attachment in VIP 303 and receipt preservation
  const vipCheck = await page.evaluate(() => {
    const scene = (window as any).debugKTV3D.scene;
    const booth = scene.getObjectByName("vipBooth");
    const table = scene.getObjectByName("vipBillTable");
    const boothGlb = booth?.getObjectByName("glb:vip-booth");
    const boothFallback = booth?.getObjectByName("fallback");
    const tableAnchor = table?.getObjectByName("modelAnchor");
    const tableGlb = tableAnchor?.getObjectByName("glb:vip-table");
    const tableFallback = table?.getObjectByName("fallback");
    // Direct mesh child of vipBillTable is the receipt stand
    const receipt = table?.children.find((c: any) => c.isMesh);
    return {
      boothLoaded: !!boothGlb,
      boothScale: boothGlb ? [boothGlb.scale.x, boothGlb.scale.y, boothGlb.scale.z] : null,
      boothFallbackVisible: boothFallback?.visible,
      tableLoaded: !!tableGlb,
      tableScale: tableGlb ? [tableGlb.scale.x, tableGlb.scale.y, tableGlb.scale.z] : null,
      tableFallbackVisible: tableFallback?.visible,
      receiptVisible: receipt?.visible,
      tableVisibleBefore: table?.visible,
    };
  });
  expect(vipCheck.boothLoaded).toBe(true);
  expect(vipCheck.boothScale).toEqual([1, 1, 1]);
  expect(vipCheck.boothFallbackVisible).toBe(false);
  expect(vipCheck.tableLoaded).toBe(true);
  expect(vipCheck.tableScale).toEqual([1, 1, 1]);
  expect(vipCheck.tableFallbackVisible).toBe(false);
  expect(vipCheck.receiptVisible).toBe(true);
  expect(vipCheck.tableVisibleBefore).toBe(true);

  // Break the VIP bill table via real melee next to it and verify table + receipt vanish together
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    Object.assign(r.p, { x: 9.2, z: 19.8, yaw: -Math.PI * 0.75 });
    for (const e of r.enemies) e.until = 90;
    r.melee();
  });
  await expect.poll(() =>
    page.evaluate(() => (window as any).debugKTV3D.scene.getObjectByName("vipBillTable")?.visible),
  ).toBe(false);

  // Load and verify the skinned first-person sample hand rig deformation
  const handCheck = await page.evaluate(async () => {
    const { assets } = (window as any).debugKTV3D;
    const gltf = await assets.loadMetricAsset("fp-hand");
    if (!gltf) return null;
    const root = gltf.scene;
    let skinned: any = null;
    root.traverse((o: any) => {
      if (o.isSkinnedMesh && !skinned) skinned = o;
    });
    if (!skinned) return { hasSkin: false };
    const clipNames = (gltf.animations ?? []).map((c: any) => c.name).sort();
    const posAttr = skinned.geometry.attributes.position;
    // Find fingertip vertex (minimum Z in glTF +Y-up space)
    let tipIdx = 0;
    let minZ = Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const z = posAttr.getZ(i);
      if (z < minZ) {
        minZ = z;
        tipIdx = i;
      }
    }
    const samplePose = (clipName: string) => {
      const clip = gltf.animations.find((c: any) => c.name === clipName);
      // Read bone rotation from clip tracks at end of clip and apply to skeleton
      root.updateMatrixWorld(true);
      skinned.skeleton.pose();
      const tracks = clip.tracks as any[];
      for (const tr of tracks) {
        const [nodeName, prop] = tr.name.split(".");
        const node = root.getObjectByName(nodeName);
        if (!node || prop !== "quaternion") continue;
        const n = tr.values.length;
        node.quaternion.set(tr.values[n - 4], tr.values[n - 3], tr.values[n - 2], tr.values[n - 1]);
      }
      root.updateMatrixWorld(true);
      skinned.skeleton.update();
      const v = { x: posAttr.getX(tipIdx), y: posAttr.getY(tipIdx), z: posAttr.getZ(tipIdx) };
      // Use Three's own Vector3 class from node.position constructor
      const vec = nodePosClone(skinned.position, v.x, v.y, v.z);
      skinned.applyBoneTransform(tipIdx, vec);
      return [vec.x, vec.y, vec.z];
    };
    const nodePosClone = (p: any, x: number, y: number, z: number) => p.clone().set(x, y, z);
    const reach = samplePose("Reach");
    const grab = samplePose("Grab");
    const disp = Math.hypot(grab[0] - reach[0], grab[1] - reach[1], grab[2] - reach[2]);
    return {
      hasSkin: true,
      bones: skinned.skeleton.bones.length,
      clipNames,
      disp,
    };
  });
  expect(handCheck?.hasSkin).toBe(true);
  expect(handCheck?.bones).toBe(12);
  expect(handCheck?.clipNames).toEqual(["Grab", "Idle", "Reach"]);
  expect(handCheck?.disp).toBeGreaterThan(0.03);
  expect(glbUrls.some((u) => u.endsWith("/vip-booth.glb"))).toBe(true);
  expect(glbUrls.some((u) => u.endsWith("/vip-table.glb"))).toBe(true);
  expect(glbUrls.some((u) => u.endsWith("/fp-hand.glb"))).toBe(true);
  expect(errors).toEqual([]);
});


test("W05 missing furniture GLB keeps procedural fallback visible", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.route("**/models/vip-*.glb", (route) => route.fulfill({ status: 404, body: "" }));

  await page.goto(process.env.KTV3D_URL || "http://localhost:5173/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  // Give failed GLB fetches a moment to settle
  await page.waitForTimeout(400);

  const fallbackCheck = await page.evaluate(() => {
    const scene = (window as any).debugKTV3D.scene;
    const booth = scene.getObjectByName("vipBooth");
    const table = scene.getObjectByName("vipBillTable");
    return {
      boothGlb: !!booth?.getObjectByName("glb:vip-booth"),
      boothFallbackVisible: booth?.getObjectByName("fallback")?.visible,
      tableGlb: !!table?.getObjectByName("modelAnchor")?.getObjectByName("glb:vip-table"),
      tableFallbackVisible: table?.getObjectByName("fallback")?.visible,
      receiptVisible: table?.children.find((c: any) => c.isMesh)?.visible,
    };
  });
  expect(fallbackCheck.boothGlb).toBe(false);
  expect(fallbackCheck.boothFallbackVisible).toBe(true);
  expect(fallbackCheck.tableGlb).toBe(false);
  expect(fallbackCheck.tableFallbackVisible).toBe(true);
  expect(fallbackCheck.receiptVisible).toBe(true);
  expect(pageErrors).toEqual([]);
});

test("W06 VIP 303 practical lighting and bloom-free grounded first-person view", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForTimeout(250);

  const check = await page.evaluate(() => {
    const scene = (window as any).debugKTV3D.scene;
    let visiblePropRings = 0;
    let vipLights = 0;
    scene.traverse((o: any) => {
      if (o.name === "propRing" && o.visible) visiblePropRings++;
      if (o.isPointLight && o.parent?.children?.length > 20 && o.visible) vipLights++;
    });
    return { visiblePropRings, vipLights };
  });
  expect(check.visiblePropRings).toBe(0);
  expect(check.vipLights).toBeGreaterThanOrEqual(5);
  expect(errors).toEqual([]);
});


test("W07 first-person hands animate idle, reach, door, vault, shove and prevent accidental bucket pickup", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForFunction(() => (window as any).debugKTV3D.fpHandsLoaded === true);

  await page.evaluate(() => {
    for (const e of (window as any).debugKTV3D.round.enemies) e.until = 90;
  });

  // 1. Idle at spawn
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("idle");

  // 2. Stand next to VIP beer bucket -> Reach state; pressing F shoves without picking up bucket; pressing E picks it up
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    const b = r.props.find((pr: any) => pr.floor === 2 && pr.kind === "beer_bucket");
    Object.assign(r.p, { x: b.x, z: b.z + 0.45, yaw: Math.PI });
  });
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("reach");
  await expect(page.locator("#brawl")).toContainText("Đập / Xô");
  await expect(page.locator("#use")).toContainText("Nhặt Xô đá bia");
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => {
    const d = (window as any).debugKTV3D;
    return [d.round.meleeCount, d.round.heldProp === null, d.fpHandState];
  })).toEqual([1, true, "shove"]);

  // Pick up bucket via E
  await page.keyboard.press("KeyE");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.heldProp?.kind)).toBe("beer_bucket");
  // Throw it to clear hands
  await page.keyboard.press("KeyF");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.heldProp)).toBeNull();

  // 3. Door reach & door slam hand state
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    Object.assign(r.p, { x: 10, z: 17.2, yaw: Math.PI });
  });
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("reach");
  await page.keyboard.press("KeyE");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("door");

  // 4. Vault hand state over bill table
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    Object.assign(r.p, { x: 8.5, z: 20.0, yaw: Math.PI });
    r.doorAnimUntil = 0;
  });
  await page.keyboard.press("KeyV");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("vault");

  // 5. Pause freezes hand state & restart resets cleanly to idle
  await page.keyboard.press("Escape");
  await expect(page.locator("#resume")).toBeVisible();
  await page.click("#resume");
  await page.evaluate(() => { (window as any).debugKTV3D.round.clock = 0; });
  await expect(page.locator("#again")).toBeVisible();
  await page.click("#again");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.fpHandState)).toBe("idle");
  expect(errors).toEqual([]);
});


test("W08 skinned manager model loads with clips and directional contact respects walls/doors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForFunction(() => (window as any).debugKTV3D.assets.loadedIds.has(9));

  const mgrCheck = await page.evaluate(() => {
    const scene = (window as any).debugKTV3D.scene;
    let skinnedCount = 0;
    let maxBones = 0;
    scene.traverse((o: any) => {
      if (o.isSkinnedMesh && o.skeleton?.bones?.length >= 13) {
        skinnedCount++;
        maxBones = Math.max(maxBones, o.skeleton.bones.length);
      }
    });
    const r = (window as any).debugKTV3D.round;
    const mgr = r.enemies[0];
    // Place manager behind player and shove -> must remain unaffected
    Object.assign(r.p, { floor: 2, x: 10, z: 18, yaw: Math.PI });
    Object.assign(mgr, { floor: 2, x: 10, z: 19.2, active: true, until: 0 });
    r.meleeCd = 0;
    r.melee();
    const behindUnaffected = mgr.until === 0;
    // Place manager directly in front and shove -> must stagger
    Object.assign(mgr, { floor: 2, x: 10, z: 16.9, active: true, until: 0 });
    r.meleeCd = 0;
    r.melee();
    const frontHit = mgr.until > r.t;
    return { skinnedCount, maxBones, behindUnaffected, frontHit };
  });
  expect(mgrCheck.skinnedCount).toBeGreaterThanOrEqual(1);
  expect(mgrCheck.maxBones).toBeGreaterThanOrEqual(13);
  expect(mgrCheck.behindUnaffected).toBe(true);
  expect(mgrCheck.frontHit).toBe(true);
  expect(errors).toEqual([]);
});


test("W09 bill reveal, muffled karaoke, muted approach cue and clean reset after capture", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");

  // Mute audio first to prove scene remains understandable muted
  await page.click("#sound");
  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");

  // 1. Bill reveal visible muted
  await expect(page.locator("#toast")).toContainText("18.680.000Đ");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.audio.muted)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.audio.muffle)).toBeCloseTo(0.15, 2);

  // 2. Step into corridor -> karaoke muffles through walls & directional approach caption appears muted
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    Object.assign(r.p, { floor: 2, x: 10, z: 14.8, yaw: Math.PI });
    r.expire = 0; // let approach caption show immediately
    Object.assign(r.enemies[0], { floor: 2, x: 10, z: 11.2, active: true, until: 0 });
  });
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.audio.muffle)).toBeCloseTo(0.85, 2);
  await expect(page.locator("#toast")).toContainText("Quản lý đang tới");

  // 3. Simulate capture twice -> lose screen -> retry resets cleanly
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.rescued = true;
    r.rescueUntil = 0;
    Object.assign(r.enemies[0], { floor: 2, x: r.p.x, z: r.p.z, active: true, until: 0 });
  });
  await expect(page.locator("#again")).toBeVisible({ timeout: 5000 });
  await page.click("#again");
  await expect.poll(() => page.evaluate(() => {
    const d = (window as any).debugKTV3D;
    return [d.round.end, d.round.p.floor, Math.round(d.round.p.z), d.round.meleeCount, d.round.damageBill, d.fpHandState];
  })).toEqual(["", 2, 21, 0, 0, "idle"]);
  expect(errors).toEqual([]);
});

test("W16 Tầng 1 lobby EXIT visible, win receipt PNG download matches damage, timeout and replay work", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");

  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");

  // 1. Smash VIP bill table to record 5,000,000Đ damage
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    for (const e of r.enemies) e.until = 90;
    Object.assign(r.p, { floor: 2, x: 9.2, z: 19.8, yaw: -Math.PI * 0.75 });
    r.melee();
  });
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.damageBill)).toBeGreaterThanOrEqual(5_000_000);

  // 2. Enter Tầng 1 lobby down the carpet -> EXIT & rain-lit street visible before reachable
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    Object.assign(r.p, { floor: 0, x: 9.5, z: 12.5, yaw: Math.PI });
  });
  await page.waitForTimeout(150);
  const lobbyCheck = await page.evaluate(() => {
    const scene = (window as any).debugKTV3D.scene;
    const exitSign = scene.getObjectByName("lobbyExitSign");
    const street = scene.getObjectByName("rainStreetBackdrop");
    const r = (window as any).debugKTV3D.round;
    return {
      exitVisible: !!exitSign && exitSign.parent?.visible === true,
      streetVisible: !!street && street.parent?.visible === true,
      stillPlaying: r.end === "",
    };
  });
  expect(lobbyCheck).toEqual({ exitVisible: true, streetVisible: true, stillPlaying: true });

  // 3. Reach EXIT -> Win result screen shows recorded damage & PNG receipt downloads cleanly
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.p.x = r.level.exit.x;
    r.p.z = r.level.exit.z;
  });
  await expect(page.locator("#share")).toBeVisible({ timeout: 5000 });
  await expect(page.locator("main")).toContainText("5.000.000Đ");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#share"),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ktv3d-hoa-don-\d+\.png$/);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(chunk as Buffer);
  const png = Buffer.concat(chunks);
  expect(png.length).toBeGreaterThan(5000);
  expect(png.subarray(0, 4).toString("hex")).toBe("89504e47"); // Valid PNG header

  // 4. Replay -> Timeout -> Replay works cleanly
  await page.click("#again");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.damageBill)).toBe(0);
  await page.evaluate(() => { (window as any).debugKTV3D.round.clock = 0; });
  await expect(page.locator("#again")).toBeVisible({ timeout: 5000 });
  await expect(page.locator("main")).toContainText("Hết giờ");
  await page.click("#again");
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.round.end)).toBe("");
  expect(errors).toEqual([]);
});

test("W18 repeated restarts dispose GPU resources cleanly and stay under triangle budget", async ({ page }) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");

  await page.click('.venue[data-venue="0"]');
  await page.click("#viewMode");
  await page.click("#start");
  await page.waitForFunction(() => (window as any).debugKTV3D.fpHandsLoaded === true);
  await page.waitForTimeout(250);
  // Wait for first warm restart so all cached GLB templates are loaded, then restart 3 more times
  await page.evaluate(() => { (window as any).debugKTV3D.round.clock = 0; });
  await expect(page.locator("#again")).toBeVisible({ timeout: 5000 });
  await page.click("#again");
  await page.waitForTimeout(250);
  const first = await page.evaluate(() => (window as any).debugKTV3D.renderInfo);

  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { (window as any).debugKTV3D.round.clock = 0; });
    await expect(page.locator("#again")).toBeVisible({ timeout: 5000 });
    await page.click("#again");
    await page.waitForTimeout(150);
  }
  const after = await page.evaluate(() => (window as any).debugKTV3D.renderInfo);
  expect(after.triangles).toBeLessThan(40000);
  // Bounded GPU geometry count across repeated restarts (accounts for lazy caching of remaining NPC GLBs)
  expect(after.geometries).toBeLessThan(320);
  expect(after.textures).toBeLessThanOrEqual(first.textures + 4);
  expect(errors).toEqual([]);
});

test("Indie Mastery: cold open, 5 venues, Heat modal, skinned cast, CCTV snapshot & Viral Receipt 2.0", async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.KTV3D_URL || "http://127.0.0.1:5179/");
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Requires Vite dev hooks");

  // 1. Select new Đế Vương Penthouse venue (data-venue="5") and toggle Heat modifiers
  await page.click('.venue[data-venue="5"]');
  await expect(page.locator("#billBanner")).toContainText("128.880.000Đ");
  await page.click("#heatBtn");
  await page.locator('input[data-heat="drunk"]').check();
  await page.click("#close");
  await expect(page.locator("#heatBtn")).toContainText("×1.35");

  // 2. Start round -> Diegetic Cold Open shows immediately & hides on movement
  await page.click("#start");
  await expect(page.locator("#coldOpen")).toBeVisible();
  await expect(page.locator("#coldOpen")).toContainText("47.000Đ");
  await page.keyboard.down("KeyW");
  await expect(page.locator("#coldOpen")).toBeHidden({ timeout: 2500 });
  await page.keyboard.up("KeyW");

  // 3. Verify newly authored skinned cast models (hero-0, enemy-10, enemy-11) have real 13-bone skeletons
  await page.waitForFunction(() => (window as any).debugKTV3D.assets.loadedIds.has(0));
  const skinCheck = await page.evaluate(async () => {
    const { assets } = (window as any).debugKTV3D;
    const results: Record<string, number> = {};
    for (const [id, key] of [[0, "hero-0"], [1, "hero-1"], [2, "hero-2"], [10, "enemy-10"], [11, "enemy-11"]] as const) {
      const gltf = await assets.loadMetricAsset(key);
      let bones = 0;
      gltf?.scene?.traverse((o: any) => {
        if (o.isSkinnedMesh && o.skeleton) bones = Math.max(bones, o.skeleton.bones.length);
      });
      results[`id_${id}`] = bones;
    }
    return results;
  });
  expect(Object.values(skinCheck).every((b) => b === 13)).toBe(true);

  // 4. Smash VIP table -> triggers CCTV Snapshot capture -> Escape -> Verify Grade Badge, Polaroid preview & Receipt PNG
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    for (const e of r.enemies) e.until = 90;
    Object.assign(r.p, { floor: 2, x: 9.2, z: 19.8, yaw: -Math.PI * 0.75 });
    r.melee();
  });
  await expect.poll(() => page.evaluate(() => (window as any).debugKTV3D.hasCCTVSnapshot)).toBe(true);
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.p.floor = 0;
    r.p.x = r.level.exit.x;
    r.p.z = r.level.exit.z;
  });
  await expect(page.locator(".gradeBadge")).toBeVisible({ timeout: 5000 });
  await expect(page.locator(".cctvPreview")).toBeVisible();
  await expect(page.locator("#copyLink")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#share"),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ktv3d-hoa-don-\d+\.png$/);
  expect(errors).toEqual([]);
});
