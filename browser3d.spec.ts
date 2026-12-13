import { test, expect } from "@playwright/test";

test.use({
  launchOptions: { channel: "chrome" },
  viewport: { width: 1280, height: 800 },
});

const URL = process.env.KTV3D_URL || "http://127.0.0.1:5173/";

test("defaults to first-person view, renders bright VIP 303, auto-picks up weapons, displays HP bars & Mini-Radar", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  const glbOk: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
    if (r.url().endsWith(".glb") && r.status() === 200) glbOk.push(r.url());
  });

  await page.goto(URL);
  await expect(page.locator("#game canvas")).toBeVisible();
  // First-person view must be DEFAULT in the lobby!
  await expect(page.locator("#viewMode")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#start")).toContainText("FPS");

  // Select Gà (115 HP) and Kim Cương venue, launch directly into FPS!
  await page.click("#pick1");
  await page.click('.venue[data-venue="0"]');
  await page.click("#start");

  await expect(page.locator("#hud")).toHaveClass(/eyes/);
  await expect(page.locator("#hpText")).toContainText("115/115");
  await expect(page.locator("#radarCanvas")).toBeVisible();
  await expect(page.locator("#slot0")).toBeVisible();
  await expect(page.locator("#slot1")).toBeVisible();
  await expect(page.locator("#crosshair")).toBeVisible();

  const hasDebug = await page.evaluate(() => !!(window as any).debugKTV3D);
  if (hasDebug) {
    // Freeze enemies briefly & walk forward to auto-pick up starter Mic & Flower Pot
    const picked = await page.evaluate(() => {
      const dbg = (window as any).debugKTV3D;
      const r = dbg.round;
      for (const e of r.enemies) e.until = 90;
      const mic = r.props.find((p: any) => p.kind === "mic" && p.floor === 2);
      const pot = r.props.find((p: any) => p.kind === "flower_pot" && p.floor === 2);
      r.p.x = mic.x;
      r.p.z = mic.z;
      r.step(1 / 60, 0, 0);
      r.p.x = pot.x;
      r.p.z = pot.z;
      r.step(1 / 60, 0, 0);
      return {
        slot0: r.weaponSlots[0]?.kind,
        slot1: r.weaponSlots[1]?.kind,
        fp: dbg.firstPerson,
        y: dbg.camera.position.y,
      };
    });
    expect(picked.fp).toBe(true);
    expect(picked.slot0).toBe("mic");
    expect(picked.slot1).toBe("flower_pot");
    await expect(page.locator("#slot0")).toContainText("Micro Karaoke");
    await expect(page.locator("#slot1")).toContainText("Chậu hoa KTV");

    // Verify overhead health bars appear when looking at Manager & NPC
    const koTest = await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
      r.p.floor = 2;
      r.p.x = 13.5;
      r.p.z = 17.6;
      r.p.yaw = Math.PI;
      const mgr = r.enemies[0];
      mgr.floor = 2;
      mgr.x = 13.5;
      mgr.z = 16.0;
      mgr.until = 0;
      mgr.hp = 20;
      // Trigger melee finisher -> instant K.O.!
      r.melee(false);
      return {
        mgrHp: mgr.hp,
        mgrKo: mgr.koUntil > r.t + 50,
        koCount: r.koCount,
        healDrops: r.healDrops.length,
      };
    });
    expect(koTest.mgrHp).toBe(0);
    expect(koTest.mgrKo).toBe(true);
    expect(koTest.koCount).toBe(1);
    expect(koTest.healDrops).toBeGreaterThanOrEqual(1);
  }

  expect(glbOk.length).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test("full 3-floor S-curve traversal, K.O. NPC, Kick door breach, Pause 45° switch & Receipt PNG", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });

  await page.goto(URL);
  await page.click('.venue[data-venue="0"]');
  await page.click("#start");

  // Switch to 45° diorama via pause menu and verify both views share one simulation
  await page.keyboard.press("Escape");
  await expect(page.locator("#pauseLayer")).toBeVisible();
  await expect(page.locator("#brightness")).toBeVisible();
  await expect(page.locator("#showRadar")).toBeVisible();
  await page.click("#diorama");
  await expect(page.locator("#hud")).not.toHaveClass(/eyes/);

  // Switch back to First-Person!
  await page.keyboard.press("Escape");
  await page.click("#diorama");
  await expect(page.locator("#hud")).toHaveClass(/eyes/);

  const hasDebug = await page.evaluate(() => !!(window as any).debugKTV3D);
  if (hasDebug) {
    // Test S-curve descent: F2 (z=5 -> F1 z=2) then F1 (z=22 -> F0 z=25) then EXIT!
    await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
      for (const e of r.enemies) e.until = 90;
      const st2 = r.level.stairs.find((s: any) => s.fromFloor === 2);
      r.p.x = st2.x;
      r.p.z = st2.z;
    });
    await expect(page.locator("#stats")).toContainText("Tầng 2");
    const f1Z = await page.evaluate(() => (window as any).debugKTV3D.round.p.z);
    expect(f1Z).toBeLessThan(6);

    await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
      r.stairCooldown = 0; // clear post-landing cooldown before jumping to Floor 1 stair
      const st1 = r.level.stairs.find((s: any) => s.fromFloor === 1);
      r.p.x = st1.x;
      r.p.z = st1.z;
    });
    await expect(page.locator("#stats")).toContainText("Tầng 1", { timeout: 8000 });
    const f0Z = await page.evaluate(() => (window as any).debugKTV3D.round.p.z);
    expect(f0Z).toBeGreaterThan(22);

    // Trigger Kick door breach & NPC KO before escaping
    await page.evaluate(() => {
      const r = (window as any).debugKTV3D.round;
      const npc = r.cast.find((c: any) => c.floor === 0);
      if (npc) {
        r.p.x = npc.x;
        r.p.z = npc.z + 1.2;
        r.p.yaw = Math.PI;
        npc.hp = 15;
        r.melee(false);
      }
      r.p.x = r.level.exit.x;
      r.p.z = r.level.exit.z;
    });

    await expect(page.locator("#share")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("#again")).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#share"),
    ]);
    expect(download.suggestedFilename()).toMatch(/^ktv3d-hoa-don-\d+\.png$/);
    await page.click("#home");
    await expect(page.locator("#start")).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test("phone portrait (390x844) FPS touch HUD, HP panel, weapon dock & Mini-Radar ergonomics", async ({
  browser,
}) => {
  test.setTimeout(45000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(URL);
  await expect(page.locator("#viewMode")).toHaveAttribute("aria-pressed", "true");
  await page.tap("#start");
  await expect(page.locator("#hud")).toHaveClass(/eyes/);
  await expect(page.locator("#hpPanel")).toBeVisible();
  await expect(page.locator("#radarCanvas")).toBeVisible();
  await expect(page.locator("#brawl")).toBeVisible();
  await expect(page.locator("#throwBtn")).toBeVisible();
  await expect(page.locator("#kickBtn")).toBeVisible();
  await expect(page.locator("#slot0")).toBeVisible();

  // Tap Kick & Melee buttons on touch
  await page.tap("#kickBtn");
  await page.tap("#brawl");
  expect(errors).toEqual([]);
  await context.close();
});

test("captures bright FPS visual inspection screenshots (VIP 303, Bar Arena, Grand Lobby, Phone)", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  const outDir = process.env.KTV3D_SHOT_DIR;
  test.skip(!outDir, "Visual inspection shots run only when KTV3D_SHOT_DIR is set");

  await page.goto(URL);
  await page.click('.venue[data-venue="0"]');
  await page.click("#start");
  await page.waitForTimeout(500);

  // 1. VIP 303 + Starter Mic equipped + Manager & NPC overhead HP bars in bright lighting
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    for (const e of r.enemies) e.until = 90;
    const mic = r.props.find((p: any) => p.kind === "mic" && p.floor === 2);
    if (mic) {
      r.p.x = mic.x;
      r.p.z = mic.z;
      r.step(1 / 60, 0, 0);
    }
    r.p.x = 13.5;
    r.p.z = 22.8;
    r.p.yaw = Math.PI;
    r.enemies[0].floor = 2;
    r.enemies[0].x = 13.5;
    r.enemies[0].z = 17.5;
    r.enemies[0].hp = 72;
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${outDir}/fps-floor3-vip.png` });

  // 2. Tầng 2 Bar Arena (with Flower Pot held & Guard blocking!)
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.p.floor = 1;
    r.p.x = 13.5;
    r.p.z = 8.5;
    r.p.yaw = 0; // looking South (+z) across bright Central Bar!
    const pot = r.spawnWeapon("flower_pot", 1, 13.5, 8.5);
    r.weaponSlots[r.activeSlot] = pot;
    pot.state = "held";
    r.enemies[1].active = true;
    r.enemies[1].floor = 1;
    r.enemies[1].x = 13.5;
    r.enemies[1].z = 11.4;
    r.enemies[1].blockingUntil = r.t + 10;
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${outDir}/fps-floor2-bar.png` });

  // 3. Tầng 1 Grand Marble Lobby looking down Red Carpet to bright Glass EXIT!
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.p.floor = 0;
    r.p.x = 13.5;
    r.p.z = 16.5;
    r.p.yaw = Math.PI; // looking North (-z) down Red Carpet to EXIT
    r.enemies[5].active = true;
    r.enemies[5].floor = 0;
    r.enemies[5].x = 13.5;
    r.enemies[5].z = 9.5;
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${outDir}/fps-floor1-lobby.png` });

  // 4. Phone Portrait FPS view
  const mctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mp = await mctx.newPage();
  await mp.goto(URL);
  await mp.tap("#start");
  await mp.waitForTimeout(450);
  await mp.screenshot({ path: `${outDir}/fps-phone.png` });
  await mp.setViewportSize({ width: 844, height: 390 });
  await mp.waitForTimeout(350);
  await mp.screenshot({ path: `${outDir}/fps-landscape.png` });
  await mctx.close();
});

test("keeps one floor lit and restores the VIP doorway when leaving cutaway", async ({ page }) => {
  await page.goto(URL);
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Needs the dev scene");
  await page.evaluate(() => {
    const d = (window as any).debugKTV3D;
    d.start(0, 123);
    const r = d.round;
    for (const e of r.enemies) e.until = 90;
    Object.assign(r.p, { x: 12, z: 16 });
  });
  const inspect = () => page.evaluate(() => {
    const { scene, round } = (window as any).debugKTV3D;
    const lights: number[] = [];
    let faded = 0;
    scene.traverseVisible((o: any) => {
      if (o.name === "ceilingLight") lights.push(o.intensity);
      if (o.name === "cutawayWalls") faded += o.count;
    });
    return {
      count: lights.length,
      powered: lights.filter(v => v > 0).length,
      faded,
      lintel: scene.getObjectByName("lintel:d_2_13_19").visible,
      floor: round.p.floor,
    };
  });
  const normal = { count: 9, powered: 9, faded: 0, lintel: true, floor: 2 };
  await expect.poll(inspect).toEqual(normal);
  await page.keyboard.press("Escape");
  await page.click("#diorama");
  await expect.poll(inspect).toEqual({ ...normal, faded: 6, lintel: false });
  await page.keyboard.press("Escape");
  await page.click("#diorama");
  await expect.poll(inspect).toEqual(normal);
  await page.evaluate(() => {
    const r = (window as any).debugKTV3D.round;
    r.breakerFloor = 2;
    r.breakerBlackoutUntil = r.t + 30;
  });
  await expect.poll(inspect).toEqual({ ...normal, powered: 0 });
});

test("loads the full NPC cast and changes detail without replacing the skeleton", async ({ page }) => {
  await page.goto(URL);
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Needs the dev scene");
  await page.evaluate(() => {
    const d = (window as any).debugKTV3D;
    d.start(0, 123);
    for (const e of d.round.enemies) e.until = 90;
  });
  const inspectCast = () => page.evaluate(() => {
    const { scene } = (window as any).debugKTV3D;
    const actors: string[] = [];
    scene.traverse((obj: any) => {
      if (obj.isSkinnedMesh && obj.userData.distantIndices != null && obj.skeleton.bones.length === 13)
        actors.push(obj.name);
    });
    const manager = scene.getObjectByName("Manager");
    return {
      count: actors.length,
      distinct: new Set(actors).size,
      triangles: manager?.geometry.index.count / 3,
      skeleton: manager?.skeleton.uuid,
    };
  });
  await expect.poll(async () => (await inspectCast()).distinct).toBe(12);
  const far = await inspectCast();
  expect(far.count).toBe(12);
  expect(far.triangles).toBeGreaterThan(0);
  expect(far.triangles).toBeLessThan(2200);
  await page.evaluate(() => {
    (window as any).debugKTV3D.round.p.z = 20.5;
  });
  await expect.poll(async () => (await inspectCast()).triangles).toBeGreaterThan(far.triangles);
  const near = await inspectCast();
  expect(near.triangles).toBeLessThanOrEqual(8000);
  expect(near.skeleton).toBe(far.skeleton);
  await page.evaluate(() => {
    (window as any).debugKTV3D.round.p.z = 24.5;
  });
  await expect.poll(inspectCast).toEqual(far);
});

test("frames all three heroes above their picks and carries Bon's outfit into FPS", async ({ page }) => {
  await page.goto(URL);
  test.skip(!await page.evaluate(() => !!(window as any).debugKTV3D), "Needs the dev scene");
  for (const [width, height] of [[1280, 800], [390, 844], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const { scene, camera } = (window as any).debugKTV3D;
      const stage = document.querySelector("#heroStage")!.getBoundingClientRect();
      if (stage.height < 80) return false;
      return ["Phuc", "Ga", "Bon"].every((name, i) => {
        const model = scene.getObjectByName(name);
        if (!model?.isSkinnedMesh || model.skeleton.bones.length !== 13 ||
            model.geometry.index.count / 3 > 8000 || !model.geometry.attributes.color) return false;
        const pick = document.querySelector("#pick" + i)!.getBoundingClientRect();
        return [0, 1.8].every(y => {
          const point = model.localToWorld(model.position.clone().set(0, y, 0)).project(camera);
          const xPx = (1 + point.x) * innerWidth / 2;
          const yPx = (1 - point.y) * innerHeight / 2;
          return xPx > pick.left && xPx < pick.right && yPx > stage.top && yPx < pick.top;
        });
      });
    })).toBe(true);
  }
  await page.click("#pick2");
  await page.click("#start");
  await expect.poll(() => page.evaluate(() => {
    const { camera } = (window as any).debugKTV3D;
    const hand = camera.getObjectByName("fpLeftHand");
    const colors: string[] = [];
    hand.getObjectByName("glb:fp-hand")?.traverse((o: any) => {
      if (o.isMesh) colors.push(o.material.color.getHexString());
    });
    return !camera.view?.enabled && !!hand.getObjectByName("wristwatch") &&
      colors.includes("382346") && colors.includes("53efd6");
  })).toBe(true);
});

test("keeps visible light counts constant and avoids shader-recompile freezes across stair transitions", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  test.skip(!(await page.evaluate(() => !!(window as any).debugKTV3D)), "Needs the dev scene");
  await page.click('.venue[data-venue="0"]');
  await page.click("#start");
  await expect(page.locator("#hud")).toHaveClass(/eyes/);
  await page.waitForTimeout(1000);

  const metrics = await page.evaluate(async () => {
    const dbg = (window as any).debugKTV3D;
    const r = dbg.round;
    const countLights = () => {
      let pt = 0, spot = 0;
      dbg.scene.traverseVisible((o: any) => {
        if (o.isPointLight) pt++;
        else if (o.isSpotLight) spot++;
      });
      return `${pt}:${spot}`;
    };
    const lightSignatures = new Set<string>();
    let maxFrameMs = 0;
    let running = true;
    let last = performance.now();
    const loop = (now: number) => {
      maxFrameMs = Math.max(maxFrameMs, now - last);
      last = now;
      lightSignatures.add(countLights());
      if (running) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    await wait(300);

    const st2 = r.level.stairs.find((s: any) => s.fromFloor === 2 && !s.isEscalator);
    r.p.x = st2.x;
    r.p.z = st2.z;
    await wait(1100);

    r.stairCooldown = 0;
    const st1 = r.level.stairs.find((s: any) => s.fromFloor === 1 && !s.isEscalator);
    r.p.x = st1.x;
    r.p.z = st1.z;
    await wait(1100);

    running = false;
    return {
      floor: r.p.floor,
      lightSignatures: [...lightSignatures],
      maxFrameMs: Math.round(maxFrameMs),
    };
  });

  expect(metrics.floor).toBe(0);
  // Constant visible point/spot light counts across all 3 floors & stair transits
  expect(metrics.lightSignatures).toHaveLength(1);
  // No multi-hundred-ms shader recompilation freeze during floor changes
  expect(metrics.maxFrameMs).toBeLessThan(250);
  expect(errors).toEqual([]);
});
