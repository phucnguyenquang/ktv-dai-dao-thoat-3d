import * as THREE from "three";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  FLOOR_HEIGHT,
  VIP_ROOM,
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
import { clubBills, allClubBills, type Actor3D, type GhostSample, type Prop3D, type Round3D, type Sim3DFX } from "./sim3d";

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
  private vipFixtures = new THREE.Group();
  private floor2Fixtures = new THREE.Group();
  private floor1Fixtures = new THREE.Group();
  private vipBox = new THREE.BoxGeometry();
  private vipFace = new THREE.PlaneGeometry();
  private bottleGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.24, 8);
  private bottleNeckGeo = new THREE.CylinderGeometry(0.015, 0.03, 0.08, 8);
  private discoGeo = new THREE.IcosahedronGeometry(0.28, 1);
  private rainGeo = new THREE.BoxGeometry(0.018, 0.36, 0.018);
  private vinylGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14);
  private discoBalls: THREE.Mesh[] = [];
  private discoSpots: THREE.PointLight[] = [];
  private rainDrops: THREE.Mesh[] = [];
  private djPlatters: THREE.Mesh[] = [];
  private ghostGroup: THREE.Group | null = null;
  private ghostTrace: GhostSample[] = [];
  private fpDynamicFovOffset = 0;
  private fpRoll = 0;
  // Live CCTV snapshot buffer captured synchronously right after WebGL render
  private pendingSnapshot: { label: string; floor: number; t: number } | null = null;
  lastSnapshotCanvas: HTMLCanvasElement | null = null;
  lastSnapshotLabel = "";
  private wallEntries: WallEntry[] = [];
  private furnitureEntries: { group: THREE.Group; floor: number; x: number; z: number }[] = [];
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
  private inRound = false;

  // W07 First-person forearms & hands rig mounted to camera
  private fpHandsRoot = new THREE.Group();
  private fpRightPivot = new THREE.Group();
  private fpLeftPivot = new THREE.Group();
  private fpMixers: THREE.AnimationMixer[] = [];
  private fpActions: Map<string, THREE.AnimationAction>[] = [];
  private fpCurrentClip = "";
  private fpTargetPos = new THREE.Vector3();
  fpHandState: "idle" | "reach" | "door" | "vault" | "shove" = "idle";
  fpHandsLoaded = false;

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
    this.scene.add(this.camera);
    this.initFPHands();
  }

  private initFPHands() {
    this.fpHandsRoot.name = "fpHands";
    this.fpHandsRoot.visible = false;
    this.fpRightPivot.name = "fpRightHand";
    this.fpLeftPivot.name = "fpLeftHand";

    // Lightweight procedural fallback forearms in case fp-hand.glb is unavailable
    const makeFallback = (side: 1 | -1) => {
      const fb = new THREE.Group();
      fb.name = "fallback";
      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.038, 0.18, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x1b1726, roughness: 0.72 }),
      );
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(0, 0, 0.14);
      const palm = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.032, 0.11),
        new THREE.MeshStandardMaterial({ color: 0xd9a07c, roughness: 0.55 }),
      );
      palm.position.set(0, 0, -0.05);
      fb.add(sleeve, palm);
      fb.scale.x = side;
      return fb;
    };
    const rightFb = makeFallback(1);
    const leftFb = makeFallback(-1);
    this.fpRightPivot.add(rightFb);
    this.fpLeftPivot.add(leftFb);
    this.fpHandsRoot.add(this.fpRightPivot, this.fpLeftPivot);
    this.camera.add(this.fpHandsRoot);
    this.resetFPHands();

    void assetRegistry.loadMetricAsset("fp-hand").then((gltf) => {
      if (!gltf) return;
      const attach = (pivot: THREE.Group, fallback: THREE.Group, mirrorX: number) => {
        const clone = SkeletonUtils.clone(gltf.scene) as THREE.Group;
        clone.name = "glb:fp-hand";
        clone.scale.set(mirrorX, 1, 1);
        clone.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = false;
            o.receiveShadow = true;
            o.frustumCulled = false;
          }
        });
        const mixer = new THREE.AnimationMixer(clone);
        const actions = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations ?? []) {
          const act = mixer.clipAction(clip);
          if (clip.name !== "Idle") {
            act.setLoop(THREE.LoopOnce, 1);
            act.clampWhenFinished = true;
          }
          actions.set(clip.name, act);
        }
        actions.get("Idle")?.reset().play();
        fallback.visible = false;
        pivot.add(clone);
        this.fpMixers.push(mixer);
        this.fpActions.push(actions);
      };
      attach(this.fpRightPivot, rightFb, 1);
      attach(this.fpLeftPivot, leftFb, -1);
      this.fpCurrentClip = "Idle";
      this.fpHandsLoaded = true;
    });
  }

  private resetFPHands() {
    this.fpHandState = "idle";
    this.fpRightPivot.position.set(0.25, -0.24, -0.35);
    this.fpRightPivot.rotation.set(0.1, -0.18, 0.08);
    this.fpLeftPivot.position.set(-0.25, -0.27, -0.33);
    this.fpLeftPivot.rotation.set(0.08, 0.18, -0.08);
    this.playFPClip("Idle", true);
  }

  private playFPClip(clipName: string, immediate = false) {
    if (this.fpCurrentClip === clipName && !immediate) return;
    for (const actions of this.fpActions) {
      const next = actions.get(clipName) ?? actions.get("Idle");
      const prev = this.fpCurrentClip ? actions.get(this.fpCurrentClip) : undefined;
      if (next && (next !== prev || immediate)) {
        if (!immediate) prev?.fadeOut(0.1);
        else prev?.stop();
        next.reset();
        if (!immediate) next.fadeIn(0.1);
        next.play();
      }
    }
    this.fpCurrentClip = clipName;
  }

  private updateFPHands(round: Round3D, dt: number) {
    this.fpHandsRoot.visible = this.firstPerson && this.inRound;
    if (!this.fpHandsRoot.visible) return;

    const t = round.t;
    const p = round.p;
    const rm = this.reducedMotion;
    const bob = p.moving && !rm ? Math.sin(t * 10.5) * 0.014 : 0;
    const sway = !rm ? Math.sin(t * 2.4) * 0.006 : 0;

    // Default idle targets
    let rx = 0.25, ry = -0.24 + bob + sway, rz = -0.35;
    let rrx = 0.10, rry = -0.18, rrz = 0.08;
    let lx = -0.25, ly = -0.27 - bob + sway, lz = -0.33;
    let lrx = 0.08, lry = 0.18, lrz = -0.08;
    let state: typeof this.fpHandState = "idle";
    let clip = "Idle";

    if (round.vaultEnd > t) {
      // Both hands plant onto the table/sofa edge during the vault arc
      state = "vault";
      clip = "Grab";
      const prog = THREE.MathUtils.clamp((t - round.vaultStart) / Math.max(0.01, round.vaultEnd - round.vaultStart), 0, 1);
      const brace = Math.sin(prog * Math.PI);
      rx = 0.18; ry = -0.18 - brace * 0.05; rz = -0.38 - brace * 0.18;
      rrx = -0.34 * brace; rry = -0.12; rrz = 0.04;
      lx = -0.18; ly = -0.18 - brace * 0.05; lz = -0.38 - brace * 0.18;
      lrx = -0.34 * brace; lry = 0.12; lrz = -0.04;
    } else if (round.doorAnimUntil > t) {
      // Right hand grips and pulls the brass door lever handle
      state = "door";
      clip = "Grab";
      const prog = THREE.MathUtils.clamp(1 - (round.doorAnimUntil - t) / 0.34, 0, 1);
      const reach = Math.sin(prog * Math.PI);
      rx = 0.11 + prog * 0.12; ry = -0.14; rz = -0.40 - reach * 0.17;
      rrx = 0.14; rry = -0.32 + prog * 0.25; rrz = -0.12;
    } else if (round.meleeAnimUntil > t) {
      // Right hand shoves forward decisively
      state = "shove";
      clip = "Reach";
      const prog = THREE.MathUtils.clamp(1 - (round.meleeAnimUntil - t) / 0.24, 0, 1);
      const thrust = Math.sin(prog * Math.PI);
      rx = 0.15 - thrust * 0.05; ry = -0.16 + thrust * 0.04; rz = -0.36 - thrust * 0.22;
      rrx = 0.28 * thrust; rry = -0.22; rrz = 0.06;
    } else if (round.heldProp) {
      // Right hand holds the prop ready to throw
      state = "reach";
      clip = "Grab";
      rx = 0.22; ry = -0.19 + bob; rz = -0.43;
      rrx = 0.16; rry = -0.22; rrz = 0.05;
    } else if (round.nearDoor || round.nearProp || round.nearVault || round.nearTrolley) {
      // Contextual reach toward handle, prop or vaultable edge
      state = "reach";
      clip = "Reach";
      rx = 0.17; ry = -0.16 + sway; rz = -0.48;
      rrx = 0.22; rry = -0.26; rrz = 0.02;
      if (round.nearVault) {
        lx = -0.19; ly = -0.20 + sway; lz = -0.44;
        lrx = 0.14; lry = 0.22; lrz = -0.02;
      }
    }

    this.fpHandState = state;
    this.playFPClip(clip);

    const k = dt <= 0 ? 1 : 1 - Math.exp(-16 * dt);
    this.fpRightPivot.position.lerp(this.fpTargetPos.set(rx, ry, rz), k);
    this.fpRightPivot.rotation.set(
      THREE.MathUtils.lerp(this.fpRightPivot.rotation.x, rrx, k),
      THREE.MathUtils.lerp(this.fpRightPivot.rotation.y, rry, k),
      THREE.MathUtils.lerp(this.fpRightPivot.rotation.z, rrz, k),
    );
    this.fpLeftPivot.position.lerp(this.fpTargetPos.set(lx, ly, lz), k);
    this.fpLeftPivot.rotation.set(
      THREE.MathUtils.lerp(this.fpLeftPivot.rotation.x, lrx, k),
      THREE.MathUtils.lerp(this.fpLeftPivot.rotation.y, lry, k),
      THREE.MathUtils.lerp(this.fpLeftPivot.rotation.z, lrz, k),
    );
    for (const mixer of this.fpMixers) mixer.update(rm ? 0 : dt);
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
    this.updateProjection();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  /** Build a lively 3D VIP room backdrop for the lobby screen */
  mountLobby(map: number) {
    this.inRound = false;
    this.fpHandsRoot.visible = false;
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
    const frontKey = new THREE.PointLight(0xffe6c2, 10, 14);
    frontKey.position.set(0, 3.0, 3.4);
    this.worldGroup.add(pt, pt2, frontKey);
  }

  renderLobby(dt: number) {
    if (!this.reducedMotion) this.lobbyAngle += dt * 0.22;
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
    const sharedGeos = new Set<THREE.BufferGeometry>([
      this.vipBox,
      this.vipFace,
      this.bottleGeo,
      this.bottleNeckGeo,
      this.discoGeo,
      this.rainGeo,
      this.vinylGeo,
      this.particleGeo,
      this.waveGeo,
      this.ceiling.geometry,
    ]);
    // Collect GLB subtrees whose geometries/materials are shared with AssetRegistry cache
    const glbNodes = new Set<THREE.Object3D>();
    this.worldGroup.traverse((o) => {
      if (o.name.startsWith("glb:")) {
        o.traverse((child) => glbNodes.add(child));
      }
    });
    for (const rig of [...this.actorRigs.values(), ...this.lobbyRigs]) {
      if (rig.glbLoaded) {
        for (const ch of rig.body.children) {
          if (ch !== rig.fallbackGroup && ch !== rig.apron) {
            ch.traverse((child) => glbNodes.add(child));
          }
        }
      }
    }
    this.worldGroup.traverse((o) => {
      // Dispose cloned SkinnedMesh bone DataTextures (never shared with GLB template cache)
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        (o as THREE.SkinnedMesh).skeleton?.dispose();
      }
      if (glbNodes.has(o) || !(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat) mat.dispose();
      }
    });
    while (this.worldGroup.children.length) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.vipFixtures.clear();
    this.floor2Fixtures.clear();
    this.floor1Fixtures.clear();
    this.floorGroups = [];
    this.wallEntries = [];
    this.furnitureEntries = [];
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
    this.discoBalls = [];
    this.discoSpots = [];
    this.rainDrops = [];
    this.djPlatters = [];
    this.ghostGroup = null;
    this.floorLights.forEach((l) => this.scene.remove(l));
    this.floorLights = [];
    this.mats?.dispose();
    this.mats = null;
  }

  setGhostTrace(trace: GhostSample[]) {
    this.ghostTrace = trace;
  }

  resetCCTVSnapshot() {
    this.pendingSnapshot = null;
    this.lastSnapshotCanvas = null;
    this.lastSnapshotLabel = "";
  }

  requestCCTVSnapshot(label: string, floor: number, t: number) {
    this.pendingSnapshot = { label, floor, t };
  }

  private captureCCTVNow(info: { label: string; floor: number; t: number }) {
    try {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 196;
      const g = c.getContext("2d");
      if (!g) return;
      g.drawImage(this.renderer.domElement, 0, 0, c.width, c.height);
      // Gritty nightclub CCTV tint + scanlines + timestamp stamp
      g.fillStyle = "rgba(18, 42, 34, 0.28)";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "rgba(0, 0, 0, 0.22)";
      for (let y = 0; y < c.height; y += 3) g.fillRect(0, y, c.width, 1);
      // Corner brackets
      g.strokeStyle = "rgba(140, 255, 200, 0.85)";
      g.lineWidth = 2;
      for (const [cx, cy, dx, dy] of [
        [10, 10, 14, 14],
        [310, 10, -14, 14],
        [10, 186, 14, -14],
        [310, 186, -14, -14],
      ]) {
        g.beginPath();
        g.moveTo(cx + dx, cy);
        g.lineTo(cx, cy);
        g.lineTo(cx, cy + dy);
        g.stroke();
      }
      g.fillStyle = "#ff425b";
      g.beginPath();
      g.arc(24, 24, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#d8ffe8";
      g.font = "bold 12px monospace";
      const mins = Math.floor(info.t / 60);
      const secs = Math.floor(info.t % 60).toString().padStart(2, "0");
      g.fillText(`REC  CAM-0${3 - info.floor} · TANG ${info.floor + 1} · 01:4${mins}:${secs}`, 36, 28);
      g.fillStyle = "rgba(10, 18, 16, 0.72)";
      g.fillRect(10, 164, 300, 22);
      g.fillStyle = "#ffdf45";
      g.font = "bold 11px sans-serif";
      g.fillText(`★ ${info.label}`, 18, 179, 284);
      this.lastSnapshotCanvas = c;
      this.lastSnapshotLabel = info.label;
    } catch {
      /* Ignore readback errors if headless canvas tainted */
    }
  }

  mountRound(round: Round3D) {
    this.inRound = true;
    this.fpDynamicFovOffset = 0;
    this.fpRoll = 0;
    this.resetCCTVSnapshot();
    this.resetFPHands();
    this.clearWorld();
    this.mats = createClubMaterials(round.map);
    const m = this.mats;

    this.ceiling.material = m.ceilingMatte;
    this.ceiling.rotation.x = Math.PI / 2;
    this.worldGroup.add(this.ceiling);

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
        const sg = new THREE.Group();
        sg.position.set(cx, 0, cz);
        if (o.floor === 2 && o.x === 11 && o.z === 19) sg.name = "vipBooth";
        const fallback = new THREE.Group();
        fallback.name = "fallback";
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.08, 0.52, o.d - 0.12),
          m.velvet,
        );
        base.position.set(0, 0.26, 0);
        base.castShadow = true;
        base.receiveShadow = true;
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.08, 0.42, 0.22),
          m.velvet,
        );
        back.position.set(0, 0.62, -0.32);
        back.castShadow = true;
        // Subtle brass highlight strip signaling vaultability
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.12, 0.05, 0.05),
          m.brass,
        );
        trim.position.set(0, 0.84, -0.32);
        fallback.add(base, back, trim);
        sg.add(fallback);
        fg.add(sg);
        this.furnitureEntries.push({ group: sg, floor: o.floor, x: cx, z: cz });
        void assetRegistry.attachMetricModel(sg, "vip-booth", fallback, {
          scaleX: o.w / 3,
        });
      } else if (o.kind === "table") {
        const tg = new THREE.Group();
        if (o.floor === 2 && o.x === VIP_ROOM.billX && o.z === VIP_ROOM.billZ)
          tg.name = "vipBillTable";
        const fallback = new THREE.Group();
        fallback.name = "fallback";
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
        fallback.add(top, leg);
        const modelAnchor = new THREE.Group();
        modelAnchor.name = "modelAnchor";
        modelAnchor.position.set(cx, 0, cz);
        // Lived-in KTV table clutter inside a child Group (so receipt stays the direct Mesh child)
        const clutter = new THREE.Group();
        clutter.name = "ktvClutter";
        const bottleMat = new THREE.MeshStandardMaterial({
          color: 0x269948,
          roughness: 0.16,
          metalness: 0.1,
        });
        for (const [bx, bz] of [[-0.45, -0.14], [-0.34, 0.08]]) {
          const b = new THREE.Mesh(this.bottleGeo, bottleMat);
          b.position.set(cx + bx, 0.74, cz + bz);
          const neck = new THREE.Mesh(this.bottleNeckGeo, bottleMat);
          neck.position.set(cx + bx, 0.89, cz + bz);
          clutter.add(b, neck);
        }
        // Glowing mini KTV song-queue tablet on table
        const tablet = new THREE.Mesh(this.vipBox, m.neonPrimary);
        tablet.scale.set(0.24, 0.025, 0.16);
        tablet.position.set(cx + 0.12, 0.635, cz + 0.14);
        tablet.rotation.y = 0.25;
        clutter.add(tablet);
        tg.add(fallback, modelAnchor, clutter);
        fg.add(tg);
        this.tableGroups.set(o.id, tg);
        this.furnitureEntries.push({ group: tg, floor: o.floor, x: cx, z: cz });
        void assetRegistry.attachMetricModel(modelAnchor, "vip-table", fallback, {
          scaleX: o.w / 2,
        });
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

    this.buildVIP(this.floorGroups[2], m, allClubBills[round.map] ?? clubBills[0], round);
    this.buildFloor2Bar(this.floorGroups[1], m, round);
    this.buildFloor1Lobby(this.floorGroups[0], m);

    // Spinning mirrored KTV disco balls + sweeping lights on Tầng 3 & Tầng 2
    const discoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.95,
      emissive: 0x3b2c68,
      emissiveIntensity: 0.55,
      flatShading: true,
    });
    for (const [f, dx, dz, col, sc] of [
      [2, 10, 18.3, 0xff52b8, 0.65],
      [1, 9.5, 13.5, 0x42e8ff, 0.85],
    ] as const) {
      const ball = new THREE.Mesh(this.discoGeo, discoMat);
      ball.scale.setScalar(sc);
      ball.position.set(dx, 2.74, dz);
      this.floorGroups[f].add(ball);
      this.discoBalls.push(ball);
      const spot = new THREE.PointLight(col, 4.5, 9, 1.6);
      spot.position.set(dx, 2.35, dz);
      this.floorGroups[f].add(spot);
      this.discoSpots.push(spot);
    }

    // Animated falling Saigon rain streaks outside Tầng 1 glass EXIT
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xaee8ff,
      transparent: true,
      opacity: 0.45,
    });
    for (let i = 0; i < 16; i++) {
      const drop = new THREE.Mesh(this.rainGeo, rainMat);
      drop.position.set(6.8 + (i % 8) * 0.78, 0.5 + (i * 0.43) % 2.8, -1.1 - (i % 2) * 0.5);
      drop.rotation.z = 0.16;
      this.floorGroups[0].add(drop);
      this.rainDrops.push(drop);
    }

    // Translucent glowing Ghost Runner (for racing personal bests & shared #run= challenges)
    this.ghostGroup = new THREE.Group();
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x63fcff,
      transparent: true,
      opacity: 0.36,
      wireframe: false,
    });
    const gBody = new THREE.Mesh(this.vipBox, ghostMat);
    gBody.scale.set(0.42, 1.35, 0.28);
    gBody.position.y = 0.85;
    const gHead = new THREE.Mesh(this.discoGeo, ghostMat);
    gHead.scale.setScalar(0.68);
    gHead.position.y = 1.68;
    this.ghostGroup.add(gBody, gHead);
    this.ghostGroup.visible = false;
    this.worldGroup.add(this.ghostGroup);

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
      } else if (dev.kind === "dj") {
        // Interactive Vinahouse DJ Turntable Booth
        const deck = new THREE.Mesh(this.vipBox, m.doorWood);
        deck.scale.set(1.12, 1.05, 0.58);
        deck.position.y = 0.525;
        deck.castShadow = true;
        const eq = new THREE.Mesh(this.vipBox, m.neonPrimary);
        eq.scale.set(1.06, 0.12, 0.06);
        eq.position.set(0, 0.78, 0.29);
        const platterMat = new THREE.MeshStandardMaterial({
          color: 0x101322,
          emissive: 0x3cecff,
          emissiveIntensity: 0.9,
          roughness: 0.25,
          metalness: 0.65,
        });
        for (const px of [-0.28, 0.28]) {
          const pl = new THREE.Mesh(this.vinylGeo, platterMat);
          pl.position.set(px, 1.08, 0);
          g.add(pl);
          this.djPlatters.push(pl);
        }
        g.add(deck, eq);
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

    // Stairs & Escalators (physical steps + brass handrails + directional signage)
    for (const st of round.level.stairs) {
      const fg = this.floorGroups[st.fromFloor];
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.14, 1.5),
        st.isEscalator ? m.neonPrimary : m.stairMetal,
      );
      pad.position.set(st.x, 0.07, st.z);
      fg.add(pad);

      // Descending physical stair/escalator steps & handrails
      for (let s = 0; s < 5; s++) {
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(1.36, 0.12, 0.34),
          st.isEscalator ? m.stairMetal : m.doorWood,
        );
        tread.position.set(st.x, -0.18 * (s + 1), st.z - 0.55 - s * 0.32);
        fg.add(tread);
      }
      for (const side of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.85, 1.65),
          st.isEscalator ? m.neonPrimary : m.wornBrass,
        );
        rail.position.set(st.x + side, 0.45, st.z - 0.1);
        fg.add(rail);
      }

      // Glowing downward chevron beacon (hidden in first person via ceiling/signage)
      const sign = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.55, 4),
        st.isEscalator && st.escalatorDir === 1 ? m.neonAccent : m.neonExit,
      );
      sign.rotation.x = Math.PI;
      sign.position.set(st.x, 2.1, st.z);
      sign.name = "stairBeacon";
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

  /** Eye-level landmarks & Vietnamese architectural signage for Tầng 3. */
  private buildVIP(floor: THREE.Group, m: ClubMaterials, bill: number, round: Round3D) {
    const room = VIP_ROOM;
    const group = this.vipFixtures;
    group.clear();
    floor.add(group);
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipBox, mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const sign = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipFace, mat);
      mesh.scale.set(w, h, 1);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const warm = m.graphic(2, 2, g => {
      g.fillStyle = "#ffd39a";
      g.fillRect(0, 0, 2, 2);
    });
    // Recessed coffered ceiling, acoustic walls, worn brass and practical lights for VIP 303.
    const faceZ = room.doorZ + 0.5;
    const cx = room.doorX;
    const cy = room.ceiling;
    for (const side of [-1, 1]) {
      const edge = cx + side * 3.33;
      // Perimeter ceiling soffit & indirect warm cove strip
      box(edge, cy - 0.12, 19.5, 0.34, 0.24, 6, m.doorWood);
      box(edge - side * 0.15, cy - 0.126, 19.5, 0.055, 0.032, 5.98, warm);
      // Baseboard & worn brass chair/floor trim
      box(edge, 0.08, 19.5, 0.32, 0.16, 6, m.doorWood);
      box(edge, 0.17, 19.5, 0.325, 0.016, 6, m.wornBrass);
      // Front-wall burgundy acoustic panels & worn brass vertical inlays
      for (let i = 0; i < 4; i++) {
        const x = cx + side * (1.04 + i * 0.67);
        box(x, 1.43, faceZ + 0.02, 0.64, 2.67, 0.04, m.acousticBurgundy);
        box(x - side * 0.33, 1.43, faceZ + 0.04, 0.02, 2.67, 0.03, m.wornBrass);
      }
      // Side-wall burgundy acoustic panels (left x = 6.52, right x = 13.48)
      const sideWallX = cx + side * 3.47;
      for (let i = 0; i < 6; i++) {
        const pz = 17.0 + i * 0.96;
        box(sideWallX, 1.44, pz, 0.04, 2.52, 0.90, m.acousticBurgundy);
        box(sideWallX - side * 0.015, 1.44, pz - 0.48, 0.03, 2.52, 0.022, m.wornBrass);
      }
      // Side-wall warm practical sconce
      box(sideWallX - side * 0.05, 1.72, 19.4, 0.08, 0.88, 0.12, m.wornBrass);
      box(sideWallX - side * 0.09, 1.72, 19.4, 0.02, 0.72, 0.06, warm);
      // Door jambs, warm doorway wash & front sconces
      box(cx + side * 0.604, 1.29, faceZ, 0.19, 2.58, 0.15, m.doorWood);
      box(cx + side * 0.532, 1.29, faceZ + 0.08, 0.034, 2.58, 0.02, warm);
      box(cx + side * 1.5, 1.65, faceZ + 0.07, 0.12, 1.16, 0.1, m.wornBrass);
      box(cx + side * 1.5, 1.65, faceZ + 0.126, 0.065, 0.95, 0.02, warm);
      // Carpet-edge worn brass floor guide strips
      box(cx + side * 0.49, 0.018, 19.5, 0.022, 0.012, 6.2, m.wornBrass);
    }
    // Recessed ceiling acoustic baffles + brass downlight bezels across VIP 303
    for (let i = 0; i < 5; i++) {
      const bz = 17.2 + i * 1.1;
      box(cx, cy - 0.055, bz, 6.1, 0.07, 0.12, m.doorWood);
      box(cx, cy - 0.092, bz, 6.08, 0.012, 0.024, m.wornBrass);
    }
    for (const dx of [cx - 1.6, cx + 1.6]) {
      for (const dz of [18.0, 20.6]) {
        box(dx, cy - 0.02, dz, 0.22, 0.04, 0.22, m.wornBrass);
        box(dx, cy - 0.042, dz, 0.12, 0.012, 0.12, warm);
      }
    }
    // Doorway threshold brass strip
    box(cx, 0.015, room.doorZ, 1.0, 0.012, 0.12, m.wornBrass);
    box(cx, 2.78, room.doorZ, 1.4, 0.44, 1.12, m.doorWood);
    box(cx, 2.575, faceZ + 0.08, 1.12, 0.034, 0.02, warm);
    box(cx, 0.008, 19.5, 1, 0.016, 6, m.carpetRed);
    sign(cx, 2.77, faceZ + 0.07, 1.17, 0.29, m.graphic(512, 128, g => {
      g.fillStyle = "#210f17";
      g.fillRect(0, 0, 512, 128);
      g.fillStyle = "#ffe1a6";
      g.textAlign = "center";
      g.font = "bold 77px Georgia, serif";
      g.fillText("VIP   303", 256, 90);
    }));

    // A waveform and a time bar give the wall screen scale without external media.
    box(7.58, 1.68, 16.6, 1.66, 0.99, 0.14, m.wornBrass);
    sign(7.58, 1.68, 16.68, 1.6, 0.92, m.graphic(512, 288, g => {
      const gradient = g.createLinearGradient(0, 0, 512, 288);
      gradient.addColorStop(0, "#120e25");
      gradient.addColorStop(1, "#8d214b");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 512, 288);
      g.fillStyle = "#ffe4bf";
      g.font = "bold 21px sans-serif";
      g.fillText("KARAOKE     /     303", 30, 44);
      for (let i = 0; i < 75; i++) {
        const h = 6 + 48 * (1 + Math.sin(i * 0.26)) * Math.abs(Math.cos(i * 2.14));
        g.fillRect(31 + i * 6, 145 - h / 2, 3, h);
      }
      g.fillRect(30, 248, 332, 4);
      g.font = "20px monospace";
      g.fillText("03:03", 414, 255);
    }));

    // Centre the directional sign in the opening as seen from the VIP aisle.
    box(9.5, 2.79, 13, 2, 0.42, 1, m.wall);
    sign(10, 2.77, 13.51, 1.12, 0.265, m.graphic(512, 108, g => {
      g.fillStyle = "#074139";
      g.fillRect(0, 0, 512, 108);
      g.fillStyle = "#caffeb";
      g.font = "bold 53px sans-serif";
      g.textAlign = "center";
      g.fillText("↑  CẦU THANG", 256, 75);
    }));
    for (const z of [13.7, 15.3]) {
      box(9.5, 2.975, z, 17.8, 0.04, 0.055, m.neonPrimary);
    }
    // Warm practical lights inside VIP 303 + karaoke screen spill + cool corridor rim light
    const sconceDoor = new THREE.PointLight(0xffbe82, 7.5, 6.8, 1.6);
    sconceDoor.position.set(11.1, 2.35, 17.9);
    const sconceRear = new THREE.PointLight(0xffc992, 6.2, 6.4, 1.6);
    sconceRear.position.set(9.4, 2.4, 20.4);
    const screenSpill = new THREE.PointLight(0xd9548c, 5.8, 5.2, 1.6);
    screenSpill.position.set(7.75, 1.68, 17.5);
    const hall = new THREE.PointLight(0x72ddff, 8.5, 6.8, 1.5);
    hall.position.set(10, 2.55, 14.3);
    const hallDeep = new THREE.PointLight(0x5ac8ff, 6.5, 7.2, 1.5);
    hallDeep.position.set(10, 2.5, 11.4);
    const northGallery = new THREE.PointLight(0xffc992, 6.5, 9, 1.5);
    northGallery.position.set(10, 2.6, 6.0);
    const serviceGlow = new THREE.PointLight(0x4cf0c8, 5.5, 6.5, 1.5);
    serviceGlow.position.set(17, 2.5, 15.2);
    group.add(sconceDoor, sconceRear, screenSpill, hall, hallDeep, northGallery, serviceGlow);

    // W14 Tầng 3 Vietnamese wayfinding signage & service passage landmarks (no minimap needed)
    const makeSignPlate = (text: string, bg: string, fg: string) =>
      m.graphic(512, 112, (g) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, 512, 112);
        g.strokeStyle = fg;
        g.lineWidth = 4;
        g.strokeRect(6, 6, 500, 100);
        g.fillStyle = fg;
        g.textAlign = "center";
        g.font = "bold 46px sans-serif";
        g.fillText(text, 256, 74, 476);
      });

    // Adjacent VIP 301 & Staff service passage doors along z = 16
    const vip301X = round.map === 1 ? 3 : 5;
    sign(vip301X, 2.75, 15.46, 1.12, 0.25, makeSignPlate("VIP  301", "#210f17", "#ffe1a6")).rotation.y = Math.PI;
    sign(17, 2.75, 15.46, 1.24, 0.26, makeSignPlate("LỐI NHÂN VIÊN", "#083a34", "#9dffe4")).rotation.y = Math.PI;
    sign(3, 2.75, 9.54, 1.24, 0.26, makeSignPlate("LỐI TẮT NV", "#083a34", "#9dffe4"));

    // Dynamic junction sign at z = 9 pointing left/right to stairs & escalator
    const stF2 = round.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    const escF2 = round.level.stairs.find((s) => s.fromFloor === 2 && s.isEscalator)!;
    const juncText = stF2.x < escF2.x ? "← CẦU THANG   |   THANG CUỐN →" : "← THANG CUỐN   |   CẦU THANG →";
    sign(9, 2.75, 9.54, 1.85, 0.28, makeSignPlate(juncText, "#074139", "#caffeb"));
    sign(stF2.x, 2.65, 3.55, 1.35, 0.28, makeSignPlate("↓ CẦU THANG T2", "#074139", "#56ffb6"));
    sign(escF2.x, 2.65, 3.55, 1.45, 0.28, makeSignPlate("↑ THANG CUỐN", "#3a1026", "#ff9ec4"));

    // Gallery brass accent sconces along north corridor walls
    for (const sx of [4, 15]) {
      box(sx, 1.65, 9.52, 0.1, 0.9, 0.08, m.wornBrass);
      box(sx, 1.65, 9.57, 0.05, 0.72, 0.02, warm);
    }

    // Attach the bill to its breakable parent so it vanishes with the glass.
    const table = floor.getObjectByName("vipBillTable");
    if (!table) return;
    const receipt = new THREE.Mesh(this.vipFace, m.graphic(384, 512, g => {
      g.fillStyle = "#fff1ce";
      g.fillRect(0, 0, 384, 512);
      g.fillStyle = "#2b1721";
      g.textAlign = "center";
      g.font = "bold 39px sans-serif";
      g.fillText("KTV   /   303", 192, 77);
      g.font = "bold 26px sans-serif";
      g.fillText("HÓA ĐƠN", 192, 150);
      g.fillRect(28, 182, 328, 4);
      g.font = "bold 46px monospace";
      g.fillText(bill.toLocaleString("vi-VN") + "Đ", 192, 268, 348);
      g.fillStyle = "#ab253a";
      g.font = "bold 29px sans-serif";
      g.fillText("CHƯA THANH TOÁN", 192, 360);
      for (let i = 0; i < 46; i++) g.fillRect(51 + i * 6, 414, 1 + (i * 7) % 5, 51);
    }));
    receipt.position.set(room.billX + 1.27, room.tableHeight + 0.22, room.billZ - 0.19);
    receipt.scale.set(0.36, 0.48, 1);
    receipt.rotation.set(-0.42, 0.42, 0, "YXZ");
    table.add(receipt);
  }

  /** W15 Tầng 2 landmarks: loud central bar canopy, lit stair landings and quieter service corridor signage. */
  private buildFloor2Bar(floor: THREE.Group, m: ClubMaterials, round: Round3D) {
    const group = this.floor2Fixtures;
    group.clear();
    floor.add(group);
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipBox, mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const sign = (x: number, y: number, z: number, w: number, h: number, text: string, bg: string, fg: string) => {
      const mesh = new THREE.Mesh(
        this.vipFace,
        m.graphic(512, 112, (g) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, 512, 112);
          g.strokeStyle = fg;
          g.lineWidth = 4;
          g.strokeRect(6, 6, 500, 100);
          g.fillStyle = fg;
          g.textAlign = "center";
          g.font = "bold 44px sans-serif";
          g.fillText(text, 256, 72, 476);
        }),
      );
      mesh.scale.set(w, h, 1);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };

    // Central bar overhead canopy & glowing bottle display (bar sits at x=8..11, z=13..14)
    box(9.5, 2.72, 13.5, 4.2, 0.24, 2.2, m.doorWood);
    box(9.5, 2.58, 14.62, 4.1, 0.05, 0.05, m.neonAccent);
    box(9.5, 2.58, 12.38, 4.1, 0.05, 0.05, m.neonPrimary);
    sign(9.5, 2.72, 14.64, 2.4, 0.34, "BAR  TRUNG  TÂM  ·  TẦNG 2", "#1e0c24", "#ff9ee0");
    // Stylized lit bottle row on top of the bar counter
    for (let i = 0; i < 6; i++) {
      box(8.1 + i * 0.56, 1.54, 13.5, 0.1, 0.28, 0.1, i % 2 === 0 ? m.neonPrimary : m.neonAccent);
    }

    // Service corridor & descent signage
    sign(17, 2.72, 17.54, 1.24, 0.26, "LỐI NHÂN VIÊN", "#083a34", "#9dffe4");
    sign(2, 2.72, 10.54, 1.24, 0.26, "LỐI TẮT NV", "#083a34", "#9dffe4");
    const stF1 = round.level.stairs.find((s) => s.fromFloor === 1 && !s.isEscalator)!;
    const escF1 = round.level.stairs.find((s) => s.fromFloor === 1 && s.isEscalator)!;
    sign(stF1.x, 2.65, 3.55, 1.35, 0.28, "↓ CẦU THANG T1", "#074139", "#56ffb6");
    sign(escF1.x, 2.65, 3.55, 1.55, 0.28, "↓ THANG CUỐN T1", "#07344a", "#63f0ff");

    // Central bar vibrant lighting + lit Tầng 2 stair landings + quieter emerald service corridor
    const barPink = new THREE.PointLight(0xff4ca8, 9.5, 10, 1.5);
    barPink.position.set(9.5, 2.45, 14.8);
    const barCyan = new THREE.PointLight(0x46e6ff, 8.5, 10, 1.5);
    barCyan.position.set(9.5, 2.45, 11.8);
    const landingLight = new THREE.PointLight(0xffd098, 7.5, 11, 1.5);
    landingLight.position.set(10, 2.6, 20.5);
    const serviceDim = new THREE.PointLight(0x3ad9b4, 4.5, 7, 1.6);
    serviceDim.position.set(17, 2.5, 15.5);
    group.add(barPink, barCyan, landingLight, serviceDim);
  }

  /** W16 Tầng 1 Grand Lobby: reception desk, visible glass EXIT and rain-lit Saigon night street. */
  private buildFloor1Lobby(floor: THREE.Group, m: ClubMaterials) {
    const group = this.floor1Fixtures;
    group.clear();
    floor.add(group);
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipBox, mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const sign = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipFace, mat);
      mesh.scale.set(w, h, 1);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };

    // Reception desk overhead signage & glowing POS register (desk at x=13..16, z=3..4)
    sign(
      14.5,
      2.68,
      4.55,
      2.2,
      0.32,
      m.graphic(512, 112, (g) => {
        g.fillStyle = "#1c1218";
        g.fillRect(0, 0, 512, 112);
        g.strokeStyle = "#f2c95c";
        g.lineWidth = 4;
        g.strokeRect(6, 6, 500, 100);
        g.fillStyle = "#ffe6a8";
        g.textAlign = "center";
        g.font = "bold 44px sans-serif";
        g.fillText("LỄ TÂN  ·  THU NGÂN", 256, 72, 476);
      }),
    );
    box(14.5, 1.48, 3.6, 0.42, 0.34, 0.14, m.wornBrass);
    box(14.5, 1.48, 3.68, 0.34, 0.24, 0.02, m.neonExit);

    // Grand Glass EXIT frame (visible down the red carpet from z = 14 before reachable)
    for (const gx of [8.25, 10.75]) {
      box(gx, 1.45, 0.12, 0.16, 2.9, 0.22, m.wornBrass);
    }
    const exitSign = sign(
      9.5,
      2.66,
      0.26,
      2.4,
      0.38,
      m.graphic(512, 112, (g) => {
        g.fillStyle = "#063b2d";
        g.fillRect(0, 0, 512, 112);
        g.strokeStyle = "#56ffb6";
        g.lineWidth = 5;
        g.strokeRect(6, 6, 500, 100);
        g.fillStyle = "#d4ffec";
        g.textAlign = "center";
        g.font = "bold 52px sans-serif";
        g.fillText("LỐI RA  ·  EXIT", 256, 76, 476);
      }),
    );
    exitSign.name = "lobbyExitSign";
    // Translucent glass double-door panes slightly ajar inviting escape
    box(8.85, 1.25, 0.08, 0.95, 2.45, 0.04, m.glass);
    box(10.15, 1.25, 0.08, 0.95, 2.45, 0.04, m.glass);

    // Rain-lit Saigon night street mural visible through the glass EXIT
    const street = sign(
      9.5,
      1.6,
      -2.6,
      7.2,
      3.6,
      m.graphic(512, 256, (g) => {
        const sky = g.createLinearGradient(0, 0, 0, 256);
        sky.addColorStop(0, "#081024");
        sky.addColorStop(0.58, "#132240");
        sky.addColorStop(0.62, "#192030");
        sky.addColorStop(1, "#0b0e18");
        g.fillStyle = sky;
        g.fillRect(0, 0, 512, 256);
        // Distant neon streetlamp & taxi bokeh + wet asphalt reflections
        const bokeh: [number, number, number, string][] = [
          [110, 125, 26, "rgba(255,214,120,0.55)"],
          [235, 136, 18, "rgba(255,82,168,0.5)"],
          [310, 132, 22, "rgba(70,230,255,0.55)"],
          [405, 122, 28, "rgba(255,214,120,0.5)"],
        ];
        for (const [bx, by, br, col] of bokeh) {
          g.fillStyle = col;
          g.beginPath();
          g.arc(bx, by, br, 0, Math.PI * 2);
          g.fill();
          // Vertical wet-road reflection smear
          g.fillRect(bx - br * 0.35, 160, br * 0.7, 88);
        }
        // Diagonal rain streaks
        g.strokeStyle = "rgba(180,230,255,0.28)";
        g.lineWidth = 1.5;
        for (let i = 0; i < 65; i++) {
          const rx = (i * 47) % 512;
          const ry = (i * 31) % 240;
          g.beginPath();
          g.moveTo(rx, ry);
          g.lineTo(rx - 8, ry + 26);
          g.stroke();
        }
      }),
    );
    street.name = "rainStreetBackdrop";

    // Warm lobby chandelier lights + cool rain-lit exterior spill + lit Tầng 1 landing
    const lobbyWarm = new THREE.PointLight(0xffe1a6, 9, 13, 1.4);
    lobbyWarm.position.set(9.5, 2.75, 9.5);
    const exitSpill = new THREE.PointLight(0x63f0ff, 8.5, 9, 1.5);
    exitSpill.position.set(9.5, 2.4, 1.2);
    const landingLight = new THREE.PointLight(0xffd699, 7.5, 11, 1.5);
    landingLight.position.set(10, 2.6, 20.5);
    group.add(lobbyWarm, exitSpill, landingLight);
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
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.24, 0.14),
      m.wornBrass,
    );
    plate.position.set(0.84, 1.06, 0);
    const leverFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.028, 0.045),
      m.wornBrass,
    );
    leverFront.position.set(0.79, 1.08, 0.09);
    const leverBack = leverFront.clone();
    leverBack.position.z = -0.09;
    pivot.add(leaf, plate, leverFront, leverBack);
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
        if (tg) {
          tg.userData.broken = true;
          tg.visible = false;
        }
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
      } else if ((ev.kind === "zap" || ev.kind === "dj_drop") && !this.reducedMotion) {
        const col = ev.kind === "zap" ? 0x63fcff : 0xff52d9;
        const mesh = new THREE.Mesh(
          this.waveGeo,
          new THREE.MeshBasicMaterial({
            color: col,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
          }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(ev.x, ev.floor * FLOOR_HEIGHT + 0.16, ev.z);
        this.worldGroup.add(mesh);
        this.waves.push({ mesh, maxR: ev.kind === "dj_drop" ? 5.5 : 2.6, life: 0.52, max: 0.52 });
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

  // Only the eye camera needs a lid over the diorama when looking up.
  private ceiling = new THREE.Mesh(new THREE.PlaneGeometry(GRID_W, GRID_D));
  private firstPerson = false;

  setReducedMotion(enabled: boolean) {
    this.reducedMotion = enabled;
    if (enabled) this.shakeTimer = 0;
  }

  setFirstPerson(enabled: boolean) {
    this.firstPerson = enabled;
    this.ambientLight.intensity = 0.95;
    this.dirLight.intensity = 1.45;
    this.phoneSpot.visible = this.guardSpot.visible = false;
    this.updateProjection();
  }

  private updateProjection() {
    // Keep both edges of the centre aisle visible on narrow portrait screens.
    this.camera.fov = this.firstPerson
      ? THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.48 / this.camera.aspect)), 74, 94)
      : 36;
    this.camera.near = this.firstPerson ? 0.04 : 0.5;
    this.camera.updateProjectionMatrix();
  }

  update(round: Round3D, dt: number, ix: number, iz: number, pitch = 0) {
    const t = round.t;
    const p = round.p;

    this.vipFixtures.visible = this.firstPerson && p.floor === 2;
    this.floor2Fixtures.visible = this.firstPerson && p.floor === 1;
    this.floor1Fixtures.visible = this.firstPerson && p.floor === 0;
    for (const grp of [this.vipFixtures, this.floor2Fixtures, this.floor1Fixtures]) {
      if (!grp.visible) continue;
      for (const fixture of grp.children) {
        if (fixture instanceof THREE.Light ||
            (fixture instanceof THREE.Mesh && (fixture.material.isMeshBasicMaterial ||
              fixture.material === this.mats?.neonPrimary ||
              fixture.material === this.mats?.neonAccent))) {
          fixture.visible = !round.isBlackout;
        }
      }
    }
    this.ceiling.visible = this.firstPerson && !p.stairTransit;
    this.ceiling.position.set((GRID_W - 1) / 2, p.floor * FLOOR_HEIGHT + VIP_ROOM.ceiling, (GRID_D - 1) / 2);

    // 1. Multi-floor visibility: keep both floors visible during continuous stair transit so no floor vanishes
    const transit = p.stairTransit;
    for (let f = 0; f < FLOORS; f++) {
      this.floorGroups[f].visible = this.firstPerson
        ? f === p.floor || (!!transit && (f === transit.fromFloor || f === transit.toFloor))
        : f <= p.floor || (!!transit && f === transit.fromFloor);
    }

    // 1b. W18 Unseen-room furniture culling in first person (cuts hidden booths/tables outside current room)
    const insideVip303 =
      this.firstPerson && p.floor === 2 && p.z > 16.4 && p.x > 6.3 && p.x < 13.7;
    for (const fe of this.furnitureEntries) {
      if (fe.group.userData.broken) {
        fe.group.visible = false;
        continue;
      }
      if (!this.firstPerson) {
        fe.group.visible = true;
      } else if (fe.floor !== p.floor) {
        fe.group.visible = false;
      } else if (insideVip303) {
        fe.group.visible = fe.z >= 15.8 && fe.x >= 5.8 && fe.x <= 14.2;
      } else {
        fe.group.visible = Math.hypot(fe.x - p.x, fe.z - p.z) < 13.5;
      }
    }

    // 2. Auto Wall-Cutaway: fade walls directly in front of the player (+z, +x toward camera)
    if (this.mats) {
      for (const w of this.wallEntries) {
        if (w.floor !== p.floor) continue;
        const inFront = !this.firstPerson &&
          w.z >= p.z - 0.2 &&
          w.z <= p.z + 4.5 &&
          w.x >= p.x - 2.2 &&
          w.x <= p.x + 4.5;
        w.mesh.material = inFront ? this.mats.wallCutaway : this.mats.wall;
      }
    }

    // 3. Hinged 3D Doors animation (+ rattle when slammed & cold-open knock jiggle on VIP 303 door)
    for (const d of round.level.doors) {
      const piv = this.doorPivots.get(d.id);
      if (!piv) continue;
      let rattle =
        d.state === "slammed" && d.lockedUntil > t && !this.reducedMotion
          ? Math.sin(t * 42) * 0.04
          : 0;
      if (d.id === "d_2_10_16" && t < 2.2 && !this.reducedMotion && d.state === "open") {
        // Subtle knock vibration on VIP 303 doorway during the cold open
        const knockPulse = Math.max(0, Math.sin(t * 14)) * (1 - t / 2.2);
        rattle += knockPulse * 0.045;
      }
      piv.rotation.y = d.angle + rattle;
    }

    // 3b. Spinning Disco Balls, DJ Platters, Sweeping Caustics & Falling Saigon Rain Streaks
    if (!this.reducedMotion) {
      const spinSpd = round.djDropUntil > t ? 4.8 : 1.3;
      for (let i = 0; i < this.discoBalls.length; i++) {
        this.discoBalls[i].rotation.y += dt * spinSpd;
        const sp = this.discoSpots[i];
        if (sp) {
          sp.visible = !round.isBlackout;
          sp.intensity = round.djDropUntil > t ? 9.5 : 4.5;
          const bx = i === 0 ? 10 : 9.5;
          const bz = i === 0 ? 19.2 : 13.5;
          sp.position.set(bx + Math.cos(t * spinSpd * 1.4) * 1.9, 2.3, bz + Math.sin(t * spinSpd * 1.4) * 1.9);
        }
      }
      for (const pl of this.djPlatters) pl.rotation.y += dt * (round.djDropUntil > t ? 9 : 2.8);
      if (p.floor === 0) {
        for (let i = 0; i < this.rainDrops.length; i++) {
          const drop = this.rainDrops[i];
          drop.position.y -= dt * 6.5;
          if (drop.position.y < 0.1) drop.position.y = 3.1;
        }
      }
    }

    // 3c. Translucent Ghost Runner interpolation along saved personal-best / challenge trace
    if (this.ghostGroup) {
      if (this.ghostTrace.length >= 2) {
        let idx = 0;
        while (idx < this.ghostTrace.length - 2 && this.ghostTrace[idx + 1].t < t) idx++;
        const a = this.ghostTrace[idx];
        const b = this.ghostTrace[idx + 1];
        const span = Math.max(0.001, b.t - a.t);
        const u = THREE.MathUtils.clamp((t - a.t) / span, 0, 1);
        const sameFloor = a.floor === b.floor;
        const gx = sameFloor ? a.x + (b.x - a.x) * u : a.x;
        const gz = sameFloor ? a.z + (b.z - a.z) * u : a.z;
        const gf = u < 0.5 ? a.floor : b.floor;
        this.ghostGroup.visible = gf === p.floor && t <= this.ghostTrace[this.ghostTrace.length - 1].t;
        this.ghostGroup.position.set(gx, gf * FLOOR_HEIGHT, gz);
        this.ghostGroup.rotation.y = a.yaw;
      } else {
        this.ghostGroup.visible = false;
      }
    }

    // 4. Blackout ("Cúp điện" / Electrical Breaker) vs Normal PBR Lighting
    const blackout = round.isBlackout;
    this.ambientLight.intensity = blackout ? 0.08 : this.firstPerson ? 1.15 : 0.95;
    this.dirLight.intensity = blackout ? 0.04 : this.firstPerson ? 0.85 : 1.45;
    this.floorLights.forEach((l, f) => {
      l.intensity = blackout ? 0 : f === p.floor ? (this.firstPerson && f === 2 ? 3.5 : 8) : 2;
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
      const show = a.active && (this.firstPerson ? a !== p && a.floor === p.floor : a.floor <= p.floor);
      rig.root.visible = show;
      if (!show) continue;
      rig.root.position.set(a.x, a.floor * FLOOR_HEIGHT + a.yOffset, a.z);
      if (a.id >= 9 && dt > 0) {
        // Smooth shortest-angle yaw interpolation so pursuer turns read naturally up close
        let diff = a.yaw - rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.root.rotation.y += diff * (1 - Math.exp(-12 * dt));
      } else {
        rig.root.rotation.y = a.yaw;
      }

      const stunned = a.id >= 9 && a.until > t;
      let anim: AnimState = a.moving ? "Run" : "Idle";
      if (a === p) {
        if (round.vaultEnd > t) anim = "Vault";
        else if (round.slide > t) anim = "Slip";
        else if (round.meleeAnimUntil > t) anim = "Slam";
      } else if (stunned) {
        anim = "Stunned";
      } else if (a.id === 9 && (round.bossLungeUntil > t || (a.floor === p.floor && Math.hypot(a.x - p.x, a.z - p.z) < 2.2))) {
        anim = "Slam";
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

      rig.stunStars.visible = stunned && !this.firstPerson;
      if (stunned) rig.stunStars.rotation.y = t * 5;
      if (this.firstPerson) {
        rig.ring.visible = false;
      } else if (a.id >= 3 && a.id <= 8) {
        rig.root.scale.setScalar(a.used ? 0.88 : 1);
        rig.ring.visible = !a.used && a.panicUntil <= t;
      } else {
        rig.ring.visible = true;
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
      if (ring) ring.visible = !this.firstPerson && pr.state === "ground";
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
      if (h.kind === "puddle") {
        const disc = hm.children[0] as THREE.Mesh | undefined;
        const mat = disc?.material as THREE.MeshStandardMaterial | undefined;
        if (mat) {
          if (h.electrified) {
            const flash = Math.sin(t * 36) > 0;
            mat.color.setHex(flash ? 0xfff066 : 0x63fcff);
            mat.emissive.setHex(flash ? 0xffd028 : 0x24d8ff);
            mat.emissiveIntensity = 1.65;
          } else if (h.icedStair) {
            mat.color.setHex(0xb8f6ff);
            mat.emissive.setHex(0x4ac8ff);
            mat.emissiveIntensity = 0.85;
          }
        }
      }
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
        const brassMat = this.mats?.wornBrass ?? new THREE.MeshStandardMaterial({ color: 0xd4ae5c, metalness: 0.82, roughness: 0.3 });
        const woodMat = this.mats?.doorWood ?? new THREE.MeshStandardMaterial({ color: 0x3b2128, roughness: 0.48 });
        // Lower & upper serving trays
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.92), woodMat);
        lower.position.y = 0.22;
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.96), woodMat);
        upper.position.y = 0.72;
        upper.castShadow = true;
        // 4 brass corner posts + push handle
        for (const px of [-0.28, 0.28]) {
          for (const pz of [-0.42, 0.42]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), brassMat);
            post.position.set(px, 0.42, pz);
            tm.add(post);
          }
        }
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), brassMat);
        handle.rotation.z = Math.PI / 2;
        handle.position.set(0, 0.84, 0.44);
        // Ice bucket on top tray
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.22, 10), brassMat);
        bucket.position.set(0, 0.86, -0.1);
        tm.add(lower, upper, handle, bucket);
        this.worldGroup.add(tm);
        this.trolleyMeshes.set(tr.id, tm);
      }
      tm.visible = this.firstPerson ? tr.floor === p.floor : tr.floor <= p.floor;
      tm.position.set(tr.x, tr.floor * FLOOR_HEIGHT, tr.z);
      if (!tr.parked && (tr.vx !== 0 || tr.vz !== 0)) {
        tm.rotation.y = Math.atan2(tr.vx, tr.vz);
      }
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
    this.guideArrow.visible = !this.firstPerson;
    if (!this.firstPerson && round.guide) {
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

    if (this.firstPerson) {
      // A direct pass keeps the eye view legible without the diorama bloom.
      // Keep the fallback camera near the current floor when switching mid-run.
      this.camPos.set(p.x + 8.2, round.worldY + 11.4, p.z + 11.4);
      this.camLook.set(p.x, round.worldY + 0.9, p.z);
      this.camera.position.set(p.x, round.worldY + 1.62, p.z);
      // Dynamic FOV kick during dash / vault momentum / escalator boost / DJ drop (zero change to camera.position!)
      const boosted =
        !this.reducedMotion &&
        (round.dash > t || round.boost > t || round.vaultBoostUntil > t || round.djDropUntil > t);
      const targetFovOff = boosted ? 6.5 : 0;
      if (Math.abs(targetFovOff - this.fpDynamicFovOffset) > 0.05) {
        this.fpDynamicFovOffset += (targetFovOff - this.fpDynamicFovOffset) * Math.min(1, dt * 9);
        const baseFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.48 / this.camera.aspect)), 74, 94);
        this.camera.fov = baseFov + this.fpDynamicFovOffset;
        this.camera.updateProjectionMatrix();
      }
      // Subtle banking roll tilt on strafe + gentle sway during Heat "Say 70%"
      const strafeDot = -ix * Math.cos(p.yaw) + iz * Math.sin(p.yaw);
      const drunkSway = round.heat.drunk && !this.reducedMotion ? Math.sin(t * 2.1) * 0.048 : 0;
      const targetRoll = this.reducedMotion ? 0 : THREE.MathUtils.clamp(-strafeDot * 0.028, -0.04, 0.04) + drunkSway;
      this.fpRoll += (targetRoll - this.fpRoll) * Math.min(1, dt * 10);
      this.camera.rotation.set(pitch, p.yaw - Math.PI, this.fpRoll, "YXZ");
      this.updateFPHands(round, dt);
      this.renderer.render(this.scene, this.camera);
      if (this.pendingSnapshot) {
        this.captureCCTVNow(this.pendingSnapshot);
        this.pendingSnapshot = null;
      }
      return;
    }
    this.fpHandsRoot.visible = false;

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
    if (this.pendingSnapshot) {
      this.captureCCTVNow(this.pendingSnapshot);
      this.pendingSnapshot = null;
    }
  }
}
