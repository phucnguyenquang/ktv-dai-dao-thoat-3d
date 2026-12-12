import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  FLOOR_HEIGHT,
  FLOORS,
  GRID_D,
  GRID_W,
  type Door3D,
} from "./level3d";
import {
  buildClubEnvMap,
  createClubMaterials,
  type ClubMaterials,
} from "./materials";
import {
  assetRegistry,
  createCharacterRig,
  createPickupMesh,
  updateRigAnimation,
  type AnimState,
  type CharacterRig,
} from "./assets";
import type { Actor3D, Prop3D, Round3D, Sim3DFX } from "./sim3d";

interface WallEntry {
  mesh: THREE.Mesh;
  floor: number;
  x: number;
  z: number;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
}

interface Wave3D {
  mesh: THREE.Mesh;
  maxR: number;
  life: number;
  max: number;
}

export class ClubRenderer3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private envRT: THREE.WebGLRenderTarget;
  private mats: ClubMaterials | null = null;

  private worldGroup = new THREE.Group();
  private floorGroups: THREE.Group[] = [];
  private wallEntries: WallEntry[] = [];
  private doorPivots = new Map<string, THREE.Group>();
  private tableGroups = new Map<string, THREE.Group>();
  private deviceGroups = new Map<string, THREE.Group>();
  private propMeshes = new Map<string, THREE.Group>();
  private hazardMeshes = new Map<string, THREE.Group>();
  private trolleyMeshes = new Map<string, THREE.Group>();
  private aimReticle!: THREE.Mesh;
  private actorRigs = new Map<Actor3D, CharacterRig>();
  private lobbyRigs: CharacterRig[] = [];
  private itemMeshes = new Map<Actor3D, THREE.Group>();
  private capMeshes: THREE.Group[] = [];
  private droppedShoeMesh!: THREE.Mesh;
  private guideArrow!: THREE.Mesh;
  private trapMesh!: THREE.Mesh;
  private lureGroup!: THREE.Group;

  // Lighting
  private ambientLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private floorLights: THREE.PointLight[] = [];
  private guardSpot!: THREE.SpotLight;
  private guardSpotTarget = new THREE.Object3D();
  private phoneSpot!: THREE.SpotLight;
  private phoneSpotTarget = new THREE.Object3D();

  // Juice state
  private camPos = new THREE.Vector3(10, 18, 32);
  private camLook = new THREE.Vector3(10, 8, 20);
  private shakeTimer = 0;
  private shakePower = 0;
  private particles: Particle3D[] = [];
  private waves: Wave3D[] = [];
  private particleGeo = new THREE.SphereGeometry(0.09, 6, 6);
  private waveGeo = new THREE.RingGeometry(0.82, 1, 32);

  private isMobile: boolean;
  private reducedMotion: boolean;
  private lobbyAngle = 0;

  constructor(container: HTMLElement) {
    this.isMobile = window.innerWidth < 768;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1.5 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090616);
    this.scene.fog = new THREE.FogExp2(0x0b071a, 0.015);

    this.envRT = buildClubEnvMap(this.renderer);
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.5,
      120,
    );

    if (!this.isMobile) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.55,
        0.45,
        0.72,
      );
      this.composer.addPass(this.bloom);
    }

    this.setupLights();
    this.scene.add(this.worldGroup);
  }

  private setupLights() {
    this.ambientLight = new THREE.HemisphereLight(0xa5b8ff, 0x261233, 0.95);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffe6c8, 1.45);
    this.dirLight.position.set(16, 28, 22);
    this.dirLight.castShadow = true;
    const shadowSize = this.isMobile ? 1024 : 2048;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 70;
    const d = 22;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // Guard 3D SpotLight flashlight
    this.guardSpot = new THREE.SpotLight(0xffe988, 9, 12, Math.PI / 5, 0.45, 1.3);
    this.guardSpot.castShadow = !this.isMobile;
    this.guardSpot.visible = false;
    this.scene.add(this.guardSpot, this.guardSpotTarget);
    this.guardSpot.target = this.guardSpotTarget;

    // Player phone LED SpotLight during blackout
    this.phoneSpot = new THREE.SpotLight(0xd9f7ff, 12, 13, Math.PI / 3.2, 0.6, 1.1);
    this.phoneSpot.visible = false;
    this.scene.add(this.phoneSpot, this.phoneSpotTarget);
    this.phoneSpot.target = this.phoneSpotTarget;
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  /** Build a lively 3D VIP room backdrop for the lobby screen */
  mountLobby(map: number) {
    this.clearWorld();
    this.mats = createClubMaterials(map);
    const m = this.mats;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 14), m.floorVip);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 0.4), m.wall);
    wallBack.position.set(0, 2, -6.8);
    this.worldGroup.add(wallBack);

    const neon = new THREE.Mesh(new THREE.BoxGeometry(11, 0.12, 0.12), m.neonPrimary);
    neon.position.set(0, 3.3, -6.5);
    this.worldGroup.add(neon);

    const neon2 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 0.12), m.neonAccent);
    neon2.position.set(0, 0.35, -6.5);
    this.worldGroup.add(neon2);

    // Velvet U-sofa & glass table
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(6, 0.9, 1.4), m.velvet);
    sofa.position.set(0, 0.45, -4.5);
    sofa.castShadow = true;
    sofa.receiveShadow = true;
    this.worldGroup.add(sofa);

    const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.6, 1.6), m.glass);
    table.position.set(0, 0.3, -2);
    this.worldGroup.add(table);

    // 3 hero rigs standing in the VIP suite
    this.lobbyRigs = [];
    for (let i = 0; i < 3; i++) {
      const rig = createCharacterRig(i);
      rig.root.position.set((i - 1) * 1.9, 0, -0.2);
      this.worldGroup.add(rig.root);
      this.lobbyRigs.push(rig);
      void assetRegistry.attachModel(rig, i);
    }

    const pt = new THREE.PointLight(0xff52b8, 8, 18);
    pt.position.set(-4, 3.2, -2);
    const pt2 = new THREE.PointLight(0x46e6ff, 8, 18);
    pt2.position.set(4, 3.2, -2);
    this.worldGroup.add(pt, pt2);
  }

  renderLobby(dt: number) {
    this.lobbyAngle += dt * 0.22;
    for (let i = 0; i < this.lobbyRigs.length; i++) {
      updateRigAnimation(this.lobbyRigs[i], "Idle", dt, false, this.lobbyAngle, i, this.reducedMotion);
    }
    const x = Math.sin(this.lobbyAngle) * 2.5;
    this.camera.position.set(x, 5.2, 8.5);
    this.camera.lookAt(0, 1.2, -2.5);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private clearWorld() {
    while (this.worldGroup.children.length) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.floorGroups = [];
    this.wallEntries = [];
    this.doorPivots.clear();
    this.tableGroups.clear();
    this.deviceGroups.clear();
    this.propMeshes.clear();
    this.hazardMeshes.clear();
    this.trolleyMeshes.clear();
    this.actorRigs.clear();
    this.lobbyRigs = [];
    this.itemMeshes.clear();
    this.capMeshes = [];
    this.particles = [];
    this.waves = [];
    this.floorLights.forEach((l) => this.scene.remove(l));
    this.floorLights = [];
    this.mats?.dispose();
    this.mats = null;
  }

  mountRound(round: Round3D) {
    this.clearWorld();
    this.mats = createClubMaterials(round.map);
    const m = this.mats;

    // Create 3 floor groups stacked vertically
    for (let f = 0; f < FLOORS; f++) {
      const fg = new THREE.Group();
      fg.position.y = f * FLOOR_HEIGHT;
      this.floorGroups.push(fg);
      this.worldGroup.add(fg);

      const floorMat =
        f === 2 ? m.floorVip : f === 1 ? m.floorKaraoke : m.floorLobby;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(GRID_W, 0.25, GRID_D),
        floorMat,
      );
      slab.position.set((GRID_W - 1) / 2, -0.125, (GRID_D - 1) / 2);
      slab.receiveShadow = true;
      fg.add(slab);

      // Floor 0 red-velvet carpet runner straight to EXIT
      if (f === 0) {
        const carpet = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.03, 14),
          m.carpetRed,
        );
        carpet.position.set(9.5, 0.015, 7);
        carpet.receiveShadow = true;
        fg.add(carpet);

        // Glowing EXIT portal arch
        const exitArch = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.32, 0.25),
          m.neonExit,
        );
        exitArch.position.set(9.5, 2.8, 0.3);
        fg.add(exitArch);
      }

      // Neon crown molding along back wall
      const neonBar = new THREE.Mesh(
        new THREE.BoxGeometry(GRID_W - 2, 0.1, 0.1),
        f === 2 ? m.neonAccent : m.neonPrimary,
      );
      neonBar.position.set((GRID_W - 1) / 2, 2.85, 0.55);
      fg.add(neonBar);

      // Ambient colored club point light per floor
      const pt = new THREE.PointLight(
        f === 2 ? 0xff70b8 : f === 1 ? 0x42e8ff : 0xffe4a8,
        7,
        24,
      );
      pt.position.set(10, f * FLOOR_HEIGHT + 3.2, 12);
      this.scene.add(pt);
      this.floorLights.push(pt);
    }

    // Obstacles (walls, vaultable sofas/tables/ropes, bar counters, pillars)
    const wallGeo = new THREE.BoxGeometry(1, 3.0, 1);
    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.46, 3.2, 16);

    for (const o of round.level.obstacles) {
      const fg = this.floorGroups[o.floor];
      const cx = o.x + (o.w - 1) / 2;
      const cz = o.z + (o.d - 1) / 2;

      if (o.kind === "wall") {
        const mesh = new THREE.Mesh(wallGeo, m.wall);
        mesh.position.set(cx, 1.5, cz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        fg.add(mesh);
        this.wallEntries.push({ mesh, floor: o.floor, x: o.x, z: o.z });
      } else if (o.kind === "pillar") {
        const mesh = new THREE.Mesh(pillarGeo, m.brass);
        mesh.position.set(cx, 1.6, cz);
        mesh.castShadow = true;
        fg.add(mesh);
      } else if (o.kind === "sofa") {
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.08, 0.52, o.d - 0.12),
          m.velvet,
        );
        base.position.set(cx, 0.26, cz);
        base.castShadow = true;
        base.receiveShadow = true;
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.08, 0.42, 0.22),
          m.velvet,
        );
        back.position.set(cx, 0.62, cz - 0.32);
        back.castShadow = true;
        // Subtle brass highlight strip signaling vaultability
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.12, 0.05, 0.05),
          m.brass,
        );
        trim.position.set(cx, 0.84, cz - 0.32);
        fg.add(base, back, trim);
      } else if (o.kind === "table") {
        const tg = new THREE.Group();
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.12, 0.08, o.d - 0.14),
          m.glass,
        );
        top.position.set(cx, 0.58, cz);
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(o.w * 0.5, 0.54, 0.3),
          m.brass,
        );
        leg.position.set(cx, 0.27, cz);
        leg.castShadow = true;
        tg.add(top, leg);
        fg.add(tg);
        this.tableGroups.set(o.id, tg);
      } else if (o.kind === "bar") {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.05, o.height, o.d - 0.05),
          m.doorWood,
        );
        body.position.set(cx, o.height / 2, cz);
        body.castShadow = true;
        body.receiveShadow = true;
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(o.w + 0.06, 0.08, o.d + 0.06),
          m.brass,
        );
        top.position.set(cx, o.height + 0.02, cz);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.1, 0.07, 0.06),
          m.neonPrimary,
        );
        strip.position.set(cx, o.height - 0.15, cz + o.d / 2);
        fg.add(body, top, strip);
      } else if (o.kind === "rope") {
        // Velvet stanchion posts + rope
        for (const px of [o.x, o.x + o.w - 1]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.12, 0.85, 10),
            m.brass,
          );
          post.position.set(px, 0.425, cz);
          post.castShadow = true;
          fg.add(post);
        }
        const rope = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, o.w - 0.8, 10),
          m.ropeVelvet,
        );
        rope.rotation.z = Math.PI / 2;
        rope.position.set(cx, 0.68, cz);
        fg.add(rope);
      }
    }

    // Hinged 3D Doors
    for (const d of round.level.doors) {
      this.addDoorMesh(d, m);
    }

    // Interactive Environment Devices (Electrical Breakers & KTV Speakers)
    for (const dev of round.level.devices) {
      const fg = this.floorGroups[dev.floor];
      const g = new THREE.Group();
      g.position.set(dev.x, 0, dev.z);
      if (dev.kind === "breaker") {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.72, 0.26),
          new THREE.MeshStandardMaterial({ color: 0x3b4458, roughness: 0.4, metalness: 0.6 }),
        );
        box.position.y = 1.45;
        box.castShadow = true;
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 0.28),
          new THREE.MeshStandardMaterial({ color: 0xffdf45, emissive: 0xffc82b, emissiveIntensity: 1.5 }),
        );
        led.position.y = 1.55;
        g.add(box, led);
      } else {
        const cab = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 1.25, 0.52),
          new THREE.MeshStandardMaterial({ color: 0x161224, roughness: 0.5, metalness: 0.3 }),
        );
        cab.position.y = 0.625;
        cab.castShadow = true;
        const woofer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16),
          new THREE.MeshStandardMaterial({ color: 0xff4ea6, emissive: 0xff2a95, emissiveIntensity: 1.1 }),
        );
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(0, 0.82, 0.26);
        const woofer2 = woofer.clone();
        woofer2.position.y = 0.38;
        g.add(cab, woofer, woofer2);
      }
      fg.add(g);
      this.deviceGroups.set(dev.id, g);
    }

    // Throwable KTV Props
    for (const pr of round.props) {
      const pm = this.createPropMesh(pr);
      pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + 0.32, pr.z);
      this.worldGroup.add(pm);
      this.propMeshes.set(pr.id, pm);
    }

    // Throw target reticle
    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffdf45,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.aimReticle.rotation.x = -Math.PI / 2;
    this.aimReticle.visible = false;
    this.worldGroup.add(this.aimReticle);

    // Stairs & Escalators
    for (const st of round.level.stairs) {
      const fg = this.floorGroups[st.fromFloor];
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.14, 1.5),
        st.isEscalator ? m.neonPrimary : m.stairMetal,
      );
      pad.position.set(st.x, 0.07, st.z);
      fg.add(pad);

      // Glowing downward chevron beacon at stair entrance
      const sign = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.55, 4),
        st.isEscalator && st.escalatorDir === 1 ? m.neonAccent : m.neonExit,
      );
      sign.rotation.x = Math.PI;
      sign.position.set(st.x, 2.1, st.z);
      fg.add(sign);
    }

    // Pickups
    for (const item of round.items) {
      const mesh = createPickupMesh(item.id);
      mesh.position.set(item.x, item.floor * FLOOR_HEIGHT + 0.55, item.z);
      this.worldGroup.add(mesh);
      this.itemMeshes.set(item, mesh);
    }

    // Beer caps pool
    for (let i = 0; i < 3; i++) {
      const cm = createPickupMesh(17);
      cm.visible = false;
      this.worldGroup.add(cm);
      this.capMeshes.push(cm);
    }

    // Dropped slipper mesh
    this.droppedShoeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.42),
      new THREE.MeshStandardMaterial({
        color: 0xfff0b8,
        emissive: 0xffc83b,
        emissiveIntensity: 0.45,
      }),
    );
    this.droppedShoeMesh.visible = false;
    this.worldGroup.add(this.droppedShoeMesh);

    // Floating mint guide arrow
    this.guideArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.55, 4),
      m.neonExit,
    );
    this.guideArrow.rotation.x = Math.PI / 2;
    this.worldGroup.add(this.guideArrow);

    // Accountant receipt tripwire strip
    this.trapMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.04, 0.35),
      new THREE.MeshStandardMaterial({
        color: 0xfff2c9,
        emissive: 0xffd27a,
        emissiveIntensity: 0.4,
      }),
    );
    this.trapMesh.visible = false;
    this.worldGroup.add(this.trapMesh);

    // Bon money lure stack
    this.lureGroup = new THREE.Group();
    const billMat = new THREE.MeshStandardMaterial({
      color: 0x65ef7c,
      emissive: 0x2ec956,
      emissiveIntensity: 0.6,
    });
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.15), billMat);
      b.position.set(Math.cos(i) * 0.7, 0.06 + (i % 3) * 0.04, Math.sin(i) * 0.7);
      b.rotation.y = i * 0.8;
      this.lureGroup.add(b);
    }
    this.lureGroup.visible = false;
    this.worldGroup.add(this.lureGroup);

    // Actors (Hero, Pursuers, NPCs) — attach Phase 2 rigged GLB models via AssetRegistry
    for (const a of [round.p, ...round.enemies, ...round.cast]) {
      const rig = createCharacterRig(a.id);
      this.worldGroup.add(rig.root);
      this.actorRigs.set(a, rig);
      void assetRegistry.attachModel(rig, a.id);
    }

    // Snap camera immediately to hero on Floor 2
    const py = round.worldY;
    this.camPos.set(round.p.x + 8, py + 11.5, round.p.z + 11.5);
    this.camLook.set(round.p.x, py + 1.0, round.p.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private addDoorMesh(d: Door3D, m: ClubMaterials) {
    const fg = this.floorGroups[d.floor];
    const pivot = new THREE.Group();
    pivot.position.set(d.x - 0.48, 0, d.z);
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 2.55, 0.12),
      d.isStaff ? m.doorStaff : m.doorWood,
    );
    leaf.position.set(0.48, 1.275, 0);
    leaf.castShadow = true;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.24, 0.18),
      m.brass,
    );
    handle.position.set(0.84, 1.15, 0);
    pivot.add(leaf, handle);
    pivot.rotation.y = d.angle;
    fg.add(pivot);
    this.doorPivots.set(d.id, pivot);
  }

  private createPropMesh(pr: Prop3D): THREE.Group {
    const g = new THREE.Group();
    if (pr.kind === "beer_bucket") {
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.36, 12),
        new THREE.MeshStandardMaterial({ color: 0xc9d7e8, roughness: 0.25, metalness: 0.85 }),
      );
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: 0x3bd46b, emissive: 0x166832, emissiveIntensity: 0.4, roughness: 0.15 }),
      );
      bottle.position.set(0.06, 0.18, 0);
      bottle.rotation.z = -0.2;
      g.add(bucket, bottle);
    } else if (pr.kind === "fruit_tray") {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.26, 0.08, 14),
        new THREE.MeshStandardMaterial({ color: 0xf0c96a, roughness: 0.3, metalness: 0.7 }),
      );
      const melon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xff5a7a, emissive: 0x70152a, emissiveIntensity: 0.35 }),
      );
      melon.position.set(0, 0.12, 0);
      g.add(plate, melon);
    } else if (pr.kind === "shisha") {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 0.36, 12),
        new THREE.MeshStandardMaterial({ color: 0x9b5de5, emissive: 0x5c24a8, emissiveIntensity: 0.5, roughness: 0.2 }),
      );
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8),
        new THREE.MeshStandardMaterial({ color: 0xf4c857, metalness: 0.85, roughness: 0.2 }),
      );
      stem.position.y = 0.28;
      g.add(base, stem);
    } else {
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.22, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xfff5e4, emissive: 0x554433, emissiveIntensity: 0.25, roughness: 0.7 }),
      );
      g.add(basket);
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.4, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffdf45,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.26;
    ring.name = "propRing";
    g.add(ring);
    return g;
  }

  spawnFX(list: Sim3DFX[]) {
    for (const ev of list) {
      if (ev.kind === "table_break") {
        const tg = this.tableGroups.get(ev.obstacleId);
        if (tg) tg.visible = false;
      } else if (ev.kind === "shake" && !this.reducedMotion) {
        this.shakeTimer = Math.max(this.shakeTimer, ev.ms / 1000);
        this.shakePower = Math.max(this.shakePower, ev.power * 35);
      } else if (ev.kind === "burst" && !this.reducedMotion) {
        const count = ev.count ?? 10;
        const mat = new THREE.MeshBasicMaterial({ color: ev.color });
        for (let i = 0; i < count; i++) {
          const mesh = new THREE.Mesh(this.particleGeo, mat);
          mesh.position.set(ev.x, ev.floor * FLOOR_HEIGHT + 0.8, ev.z);
          this.worldGroup.add(mesh);
          const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
          const spd = 2.2 + Math.random() * 3.0;
          const max = 0.4 + Math.random() * 0.25;
          this.particles.push({
            mesh,
            vx: Math.cos(ang) * spd,
            vy: 2.5 + Math.random() * 2.5,
            vz: Math.sin(ang) * spd,
            life: max,
            max,
          });
        }
      } else if (ev.kind === "wave" && !this.reducedMotion) {
        const mesh = new THREE.Mesh(
          this.waveGeo,
          new THREE.MeshBasicMaterial({
            color: ev.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
          }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(ev.x, ev.floor * FLOOR_HEIGHT + 0.12, ev.z);
        this.worldGroup.add(mesh);
        this.waves.push({ mesh, maxR: ev.radius, life: 0.45, max: 0.45 });
      }
    }
  }

  /** Project a 3D world point to 2D screen pixels for HUD comic speech bubbles / popups */
  projectToScreen(floor: number, x: number, yOff: number, z: number) {
    const v = new THREE.Vector3(x, floor * FLOOR_HEIGHT + yOff, z);
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1,
    };
  }

  update(round: Round3D, dt: number, ix: number, iz: number) {
    const t = round.t;
    const p = round.p;

    // 1. Multi-floor visibility: hide floors strictly above the player so ceiling never blocks view
    for (let f = 0; f < FLOORS; f++) {
      this.floorGroups[f].visible = f <= p.floor;
    }

    // 2. Auto Wall-Cutaway: fade walls directly in front of the player (+z, +x toward camera)
    if (this.mats) {
      for (const w of this.wallEntries) {
        if (w.floor !== p.floor) continue;
        const inFront =
          w.z >= p.z - 0.2 &&
          w.z <= p.z + 4.5 &&
          w.x >= p.x - 2.2 &&
          w.x <= p.x + 4.5;
        w.mesh.material = inFront ? this.mats.wallCutaway : this.mats.wall;
      }
    }

    // 3. Hinged 3D Doors animation (+ rattle when slammed)
    for (const d of round.level.doors) {
      const piv = this.doorPivots.get(d.id);
      if (!piv) continue;
      const rattle =
        d.state === "slammed" && d.lockedUntil > t && !this.reducedMotion
          ? Math.sin(t * 42) * 0.04
          : 0;
      piv.rotation.y = d.angle + rattle;
    }

    // 4. Blackout ("Cúp điện" / Electrical Breaker) vs Normal PBR Lighting
    const blackout = round.isBlackout;
    this.ambientLight.intensity = blackout ? 0.08 : 0.95;
    this.dirLight.intensity = blackout ? 0.04 : 1.45;
    this.floorLights.forEach((l, f) => {
      l.intensity = blackout ? 0 : f === p.floor ? 8 : 2;
    });
    this.phoneSpot.visible = blackout;
    if (blackout) {
      const py = p.floor * FLOOR_HEIGHT + 1.4;
      this.phoneSpot.position.set(p.x, py + 0.8, p.z);
      this.phoneSpotTarget.position.set(
        p.x + Math.sin(p.yaw) * 4.5,
        p.floor * FLOOR_HEIGHT,
        p.z + Math.cos(p.yaw) * 4.5,
      );
    }

    // Guard 3D SpotLight flashlight
    const guard = round.enemies[1];
    const showGuardLight =
      guard &&
      guard.active &&
      guard.until <= t &&
      round.guardBlindUntil <= t &&
      guard.floor === p.floor;
    this.guardSpot.visible = showGuardLight;
    if (showGuardLight) {
      const gy = guard.floor * FLOOR_HEIGHT + 1.25;
      this.guardSpot.position.set(guard.x, gy, guard.z);
      this.guardSpotTarget.position.set(
        guard.x + Math.sin(guard.yaw) * 5.5,
        guard.floor * FLOOR_HEIGHT,
        guard.z + Math.cos(guard.yaw) * 5.5,
      );
      this.guardSpot.color.setHex(
        round.guardAlertUntil > t ? 0xff4566 : 0xffe988,
      );
    }

    // 5. Actors animation & positioning (GLB AnimationMixer or procedural fallback)
    for (const [a, rig] of this.actorRigs) {
      const show = a.active && a.floor <= p.floor;
      rig.root.visible = show;
      if (!show) continue;
      rig.root.position.set(a.x, a.floor * FLOOR_HEIGHT + a.yOffset, a.z);
      rig.root.rotation.y = a.yaw;

      const stunned = a.id >= 9 && a.until > t;
      let anim: AnimState = a.moving ? "Run" : "Idle";
      if (a === p) {
        if (round.vaultEnd > t) anim = "Vault";
        else if (round.slide > t) anim = "Slip";
        else if (round.meleeAnimUntil > t) anim = "Slam";
      } else if (stunned) {
        anim = "Stunned";
      } else if (a.id >= 3 && a.id <= 8 && a.panicUntil > t) {
        anim = "Panic";
      }

      updateRigAnimation(rig, anim, dt, a.moving, t, a.id, this.reducedMotion);

      if (a === p) {
        rig.rightShoe.visible = !round.missingShoe;
        rig.apron.visible = round.apron > t;
        rig.body.rotation.z =
          !rig.glbLoaded && round.slide > t
            ? 0.9
            : round.missingShoe && a.moving && !this.reducedMotion
              ? Math.sin(t * 14) * 0.12
              : 0;
      }

      rig.stunStars.visible = stunned;
      if (stunned) rig.stunStars.rotation.y = t * 5;
      if (a.id >= 3 && a.id <= 8) {
        rig.root.scale.setScalar(a.used ? 0.88 : 1);
        rig.ring.visible = !a.used && a.panicUntil <= t;
      }
    }

    // 5b. Environment Devices (dim when used), Props, Aim Reticle, Hazards & Trolleys
    for (const dev of round.level.devices) {
      const g = this.deviceGroups.get(dev.id);
      if (g) {
        g.scale.setScalar(dev.used ? 0.82 : 1);
        g.rotation.z = dev.used ? 0.18 : 0;
      }
    }

    for (const pr of round.props) {
      const pm = this.propMeshes.get(pr.id);
      if (!pm) continue;
      const show = pr.state !== "broken" && pr.floor <= p.floor;
      pm.visible = show;
      if (!show) continue;
      const ring = pm.getObjectByName("propRing");
      if (ring) ring.visible = pr.state === "ground";
      if (pr.state === "ground") {
        const bob = this.reducedMotion ? 0 : Math.sin(t * 3.5 + pr.x) * 0.06;
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + 0.3 + bob, pr.z);
        pm.rotation.set(0, t * 1.1, 0);
      } else if (pr.state === "held") {
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + pr.yOffset, pr.z);
        pm.rotation.set(0, p.yaw, 0);
      } else if (pr.state === "thrown") {
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + pr.yOffset, pr.z);
        pm.rotation.x += dt * 12;
        pm.rotation.y += dt * 8;
      }
    }

    if (round.heldProp) {
      const aim = round.getThrowTarget();
      this.aimReticle.visible = true;
      this.aimReticle.position.set(aim.x, p.floor * FLOOR_HEIGHT + 0.08, aim.z);
      (this.aimReticle.material as THREE.MeshBasicMaterial).color.setHex(
        aim.locked ? 0xff4e88 : 0xffdf45,
      );
      this.aimReticle.scale.setScalar(1 + Math.sin(t * 10) * 0.1);
    } else {
      this.aimReticle.visible = false;
    }

    // Sync Hazards (puddles & 3D smoke clouds)
    const activeHazIds = new Set(round.hazards.map((h) => h.id));
    for (const [id, mesh] of this.hazardMeshes) {
      if (!activeHazIds.has(id)) {
        this.worldGroup.remove(mesh);
        this.hazardMeshes.delete(id);
      }
    }
    for (const h of round.hazards) {
      let hm = this.hazardMeshes.get(h.id);
      if (!hm) {
        hm = new THREE.Group();
        if (h.kind === "puddle") {
          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(h.radius, h.radius, 0.03, 20),
            new THREE.MeshStandardMaterial({
              color: 0x5be3ff,
              emissive: 0x1b7fa3,
              emissiveIntensity: 0.45,
              roughness: 0.08,
              transparent: true,
              opacity: 0.72,
            }),
          );
          disc.position.y = 0.02;
          hm.add(disc);
        } else {
          // Billowing translucent shisha smoke cloud
          const smMat = new THREE.MeshStandardMaterial({
            color: 0xdcc7ff,
            emissive: 0x6f42b8,
            emissiveIntensity: 0.35,
            transparent: true,
            opacity: 0.48,
            roughness: 0.9,
          });
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2;
            const puff = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), smMat);
            puff.position.set(Math.cos(ang) * 0.9, 0.85 + (k % 2) * 0.35, Math.sin(ang) * 0.9);
            hm.add(puff);
          }
        }
        this.worldGroup.add(hm);
        this.hazardMeshes.set(h.id, hm);
      }
      hm.visible = h.floor <= p.floor;
      hm.position.set(h.x, h.floor * FLOOR_HEIGHT, h.z);
      if (h.kind === "smoke" && !this.reducedMotion) {
        hm.rotation.y = t * 0.6;
      }
    }

    // Sync Runaway Trolleys
    const activeTrIds = new Set(round.trolleys.map((tr) => tr.id));
    for (const [id, mesh] of this.trolleyMeshes) {
      if (!activeTrIds.has(id)) {
        this.worldGroup.remove(mesh);
        this.trolleyMeshes.delete(id);
      }
    }
    for (const tr of round.trolleys) {
      let tm = this.trolleyMeshes.get(tr.id);
      if (!tm) {
        tm = new THREE.Group();
        const cart = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.65, 0.95),
          new THREE.MeshStandardMaterial({ color: 0xe6c36e, metalness: 0.75, roughness: 0.25 }),
        );
        cart.position.y = 0.45;
        cart.castShadow = true;
        tm.add(cart);
        this.worldGroup.add(tm);
        this.trolleyMeshes.set(tr.id, tm);
      }
      tm.visible = tr.floor <= p.floor;
      tm.position.set(tr.x, tr.floor * FLOOR_HEIGHT, tr.z);
      tm.rotation.y = Math.atan2(tr.vx, tr.vz);
    }

    // 6. Pickups, Caps, Slipper, Guide Arrow, Traps
    for (const [item, mesh] of this.itemMeshes) {
      mesh.visible = !item.used && item.floor <= p.floor;
      if (mesh.visible && !this.reducedMotion) {
        mesh.rotation.y = t * 2.2 + item.x;
        mesh.position.y =
          item.floor * FLOOR_HEIGHT + 0.55 + Math.sin(t * 4 + item.z) * 0.12;
      }
    }
    this.capMeshes.forEach((cm, i) => {
      const cap = round.caps[i];
      cm.visible = !!cap && !cap.used && cap.floor <= p.floor;
      if (cap && cm.visible) {
        cm.position.set(cap.x, cap.floor * FLOOR_HEIGHT + 0.4, cap.z);
        cm.rotation.y = t * 4;
      }
    });
    this.droppedShoeMesh.visible =
      !!round.droppedShoe && round.droppedShoe.floor <= p.floor;
    if (round.droppedShoe) {
      this.droppedShoeMesh.position.set(
        round.droppedShoe.x,
        round.droppedShoe.floor * FLOOR_HEIGHT + 0.08,
        round.droppedShoe.z,
      );
    }

    this.trapMesh.visible =
      !!round.billTrap &&
      round.billTrapUntil > t &&
      round.billTrap.floor <= p.floor;
    if (round.billTrap) {
      this.trapMesh.position.set(
        round.billTrap.x,
        round.billTrap.floor * FLOOR_HEIGHT + 0.04,
        round.billTrap.z,
      );
    }

    this.lureGroup.visible =
      round.lure > t && round.lurePos.floor <= p.floor;
    if (this.lureGroup.visible) {
      this.lureGroup.position.set(
        round.lurePos.x,
        round.lurePos.floor * FLOOR_HEIGHT,
        round.lurePos.z,
      );
      this.lureGroup.rotation.y = t * 1.6;
    }

    // Guide arrow pointing toward next stair or EXIT
    if (round.guide) {
      const ang = Math.atan2(round.guide.x - p.x, round.guide.z - p.z);
      const bob = this.reducedMotion ? 0 : Math.sin(t * 6) * 0.1;
      this.guideArrow.position.set(
        p.x + Math.sin(ang) * (1.2 + bob),
        p.floor * FLOOR_HEIGHT + 0.45,
        p.z + Math.cos(ang) * (1.2 + bob),
      );
      this.guideArrow.rotation.set(Math.PI / 2, 0, -ang);
    }

    // 7. Particles & Shockwaves
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      } else {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 9.5 * dt;
        pt.mesh.scale.setScalar(pt.life / pt.max);
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.worldGroup.remove(w.mesh);
        (w.mesh.material as THREE.Material).dispose();
        this.waves.splice(i, 1);
      } else {
        const prog = 1 - w.life / w.max;
        w.mesh.scale.setScalar(Math.max(0.05, w.maxR * prog));
        (w.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - prog;
      }
    }

    // 8. Smooth 45° Diorama Camera with directional look-ahead & micro shake
    const py = p.floor * FLOOR_HEIGHT + p.yOffset * 0.4;
    const lx = this.reducedMotion ? 0 : Math.max(-1, Math.min(1, ix)) * 1.4;
    const lz = this.reducedMotion ? 0 : Math.max(-1, Math.min(1, iz)) * 1.4;
    const desiredLook = new THREE.Vector3(p.x + lx, py + 0.9, p.z + lz);
    const desiredPos = new THREE.Vector3(
      p.x + lx + 8.2,
      py + 11.4,
      p.z + lz + 11.4,
    );

    const smooth = this.reducedMotion ? 1 : Math.min(1, dt * 6.5);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth);

    this.camera.position.copy(this.camPos);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      this.camera.position.x += (Math.random() - 0.5) * this.shakePower;
      this.camera.position.y += (Math.random() - 0.5) * this.shakePower;
    }
    this.camera.lookAt(this.camLook);

    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
