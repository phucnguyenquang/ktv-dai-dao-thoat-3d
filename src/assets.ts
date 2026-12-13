import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export type AnimState =
  | "Idle"
  | "Run"
  | "Vault"
  | "Slam"
  | "Slip"
  | "Panic"
  | "Stunned"
  | "Win";

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  fallbackGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightShoe: THREE.Mesh;
  apron: THREE.Mesh;
  ring: THREE.Mesh;
  stunStars: THREE.Group;
  glbLoaded: boolean;
  detail?: {
    mesh: THREE.SkinnedMesh;
    near: THREE.BufferGeometry;
    far: THREE.BufferGeometry;
  };
  mixer?: THREE.AnimationMixer;
  actions?: Map<AnimState, THREE.AnimationAction>;
  currentAnim?: AnimState;
}

const CLIP_ALIASES: Record<AnimState, string[]> = {
  Idle: ["idle", "stand", "breath"],
  Run: ["run", "sprint", "walk", "jog"],
  Vault: ["vault", "jump", "leap"],
  Slam: ["slam", "punch", "attack", "shove", "hit"],
  Slip: ["slip", "fall", "trip"],
  Panic: ["panic", "flee", "scared", "run"],
  Stunned: ["stunned", "dizzy", "daze", "idle"],
  Win: ["win", "victory", "cheer", "idle"],
};

export function modelPathForActor(id: number): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
  const prefix = id < 3 ? "hero" : id >= 9 ? "enemy" : "npc";
  return `${base}models/${prefix}-${id}.glb`;
}

export function modelPathForMetricAsset(name: string): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
  const file = name.endsWith(".glb") ? name : `${name}.glb`;
  return `${base}models/${file}`;
}

export interface MetricModelOptions {
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

/**
 * Phase 2 AssetRegistry: loads & caches rigged .glb models (with optional Draco compression)
 * from public/models/ and hot-swaps them onto CharacterRigs with AnimationMixer clip blending.
 * Metric furniture, props and hand rigs use the separate metric loader without 1.72m body scaling.
 */
export class AssetRegistry {
  private loader: GLTFLoader;
  private cache = new Map<number, Promise<GLTF | null>>();
  private distantModels = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  private metricCache = new Map<string, Promise<GLTF | null>>();
  loadedIds = new Set<number>();
  loadedMetricAssets = new Set<string>();

  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
    this.loader.setDRACOLoader(draco);
  }

  loadMetricAsset(name: string): Promise<GLTF | null> {
    const key = name.replace(/\.glb$/, "");
    const existing = this.metricCache.get(key);
    if (existing) return existing;
    const url = modelPathForMetricAsset(key);
    const p = new Promise<GLTF | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          this.loadedMetricAssets.add(key);
          resolve(gltf);
        },
        undefined,
        () => resolve(null),
      );
    });
    this.metricCache.set(key, p);
    return p;
  }

  /**
   * Attach a metric-authored GLB (furniture, prop, or skinned rig) at 1:1 metre scale
   * with its authored pivot intact. Keeps `fallback` visible if loading fails or is cancelled.
   */
  async attachMetricModel(
    target: THREE.Group,
    name: string,
    fallback?: THREE.Object3D,
    opts: MetricModelOptions = {},
  ): Promise<THREE.Group | null> {
    const gltf = await this.loadMetricAsset(name);
    if (!gltf || !target.parent) return null;

    const model = SkeletonUtils.clone(gltf.scene) as THREE.Group;
    model.name = `glb:${name.replace(/\.glb$/, "")}`;
    model.scale.set(opts.scaleX ?? 1, opts.scaleY ?? 1, opts.scaleZ ?? 1);

    const cast = opts.castShadow ?? true;
    const receive = opts.receiveShadow ?? true;
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = cast;
        obj.receiveShadow = receive;
      }
    });

    if (fallback) fallback.visible = false;
    target.add(model);
    return model;
  }

  private loadTemplate(id: number): Promise<GLTF | null> {
    const existing = this.cache.get(id);
    if (existing) return existing;
    const url = modelPathForActor(id);
    const p = new Promise<GLTF | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          this.loadedIds.add(id);
          resolve(gltf);
        },
        undefined,
        () => resolve(null),
      );
    });
    this.cache.set(id, p);
    return p;
  }

  async attachModel(rig: CharacterRig, id: number): Promise<boolean> {
    const gltf = await this.loadTemplate(id);
    if (!gltf) return false;

    const model = SkeletonUtils.clone(gltf.scene) as THREE.Group;
    // Normalize scale to ~1.72m human height and seat feet at y = 0
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.05) {
      const scale = 1.72 / size.y;
      model.scale.setScalar(scale);
      const scaledBox = new THREE.Box3().setFromObject(model);
      model.position.y -= scaledBox.min.y;
    }

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Each new NPC has one skinned mesh. Its optional second index stream
    // reuses the same vertices, skin weights and animation mixer at distance.
    const mesh = model.getObjectByProperty("isSkinnedMesh", true);
    if (mesh instanceof THREE.SkinnedMesh && Number.isInteger(mesh.userData.distantIndices)) {
      const near = mesh.geometry;
      let far = this.distantModels.get(near);
      if (!far) {
        const index = await gltf.parser.getDependency("accessor", mesh.userData.distantIndices);
        far = new THREE.BufferGeometry();
        for (const name of Object.keys(near.attributes)) far.setAttribute(name, near.getAttribute(name));
        far.setIndex(index);
        this.distantModels.set(near, far);
      }
      rig.detail = { mesh, near, far };
    }

    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<AnimState, THREE.AnimationAction>();
    const clips = gltf.animations ?? [];
    for (const state of Object.keys(CLIP_ALIASES) as AnimState[]) {
      const wanted = CLIP_ALIASES[state];
      const clip =
        clips.find((c) => c.name.toLowerCase() === state.toLowerCase()) ||
        clips.find((c) => wanted.some((w) => c.name.toLowerCase().includes(w)));
      if (clip) {
        const action = mixer.clipAction(clip);
        if (state === "Vault" || state === "Slam") {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        actions.set(state, action);
      }
    }

    rig.fallbackGroup.visible = false;
    rig.body.add(model);
    rig.mixer = mixer;
    rig.actions = actions;
    rig.glbLoaded = true;

    const idle = actions.get("Idle");
    if (idle) {
      idle.reset().play();
      rig.currentAnim = "Idle";
    }
    return true;
  }
}

export const assetRegistry = new AssetRegistry();

export function updateRigAnimation(
  rig: CharacterRig,
  state: AnimState,
  dt: number,
  moving: boolean,
  t: number,
  actorId: number,
  reducedMotion: boolean,
) {
  if (rig.glbLoaded && rig.mixer && rig.actions) {
    if (rig.currentAnim !== state) {
      const next = rig.actions.get(state) ?? rig.actions.get("Idle");
      const prev = rig.currentAnim ? rig.actions.get(rig.currentAnim) : undefined;
      if (next && next !== prev) {
        prev?.fadeOut(0.14);
        next.reset().fadeIn(0.14).play();
      }
      rig.currentAnim = state;
    }
    rig.mixer.update(reducedMotion ? 0 : dt);
    return;
  }

  // Procedural fallback animation while GLB loads or if unavailable
  const stride = moving && !reducedMotion ? Math.sin(t * 14 + actorId) * 0.65 : 0;
  rig.leftLeg.rotation.x = stride;
  rig.rightLeg.rotation.x = -stride;
  rig.leftArm.rotation.x = state === "Slam" && !reducedMotion ? -0.8 : -stride * 0.8;
  rig.rightArm.rotation.x = state === "Slam" && !reducedMotion ? -2.2 : stride * 0.8;
  rig.body.position.y = moving && !reducedMotion ? Math.abs(Math.sin(t * 14)) * 0.08 : 0;
}

const outfitColors = [
  0x282138, // 0 Phúc (tailored dark blazer + gold chain)
  0x9a1948, // 1 Gà (burgundy velvet jacket)
  0x36243b, // 2 Bon (luxury dark coat + sunglasses)
  0xe65c9c, // 3 Hân
  0x3c2e5a, // 4 My
  0xf2e8d8, // 5 Đào
  0x6b47a8, // 6 Nhi
  0xd9384e, // 7 Vy
  0xe88cb8, // 8 Linh
  0xc92a3e, // 9 Quản lý (crimson vest + long bill)
  0x2b508f, // 10 Bảo vệ Bar (navy security uniform + cap)
  0x1e6f73, // 11 Kế toán trưởng (teal blazer)
  0xffdf45, 0xff5a7a, 0x3cecff, 0xffdc55, 0xffe033, 0xffcf40,
  0xd96b2b, // 18 Phục vụ T3 (warm amber vest)
  0xb8487a, // 19 Phục vụ Bar (magenta vest)
  0x264b8a, // 20 Bảo vệ Sảnh (navy uniform)
];

/**
 * Phase 1: Articulated realistic-proportioned PBR character rig.
 * Phase 2: Ready to swap meshes from public/models/*.glb via GLTFLoader without changing sim3d.ts.
 */
export function createCharacterRig(id: number): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  body.add(fallbackGroup);
  root.add(body);

  const isHero = id < 3;
  const isEnemy = id >= 9;
  const isGirl = (id >= 3 && id <= 8) || id === 11;
  const isGuard = id === 10 || id === 20;

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad86,
    roughness: 0.58,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: outfitColors[id] ?? 0x444455,
    roughness: 0.62,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0x221b30 : 0x191b26,
    roughness: 0.7,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0x3b1e2e : 0x14111a,
    roughness: 0.55,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    roughness: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c95c,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Ground indicator ring (gold = hero, crimson = pursuer, mint = NPC)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 28),
    new THREE.MeshBasicMaterial({
      color: isHero ? 0xffdc46 : isEnemy ? 0xff3553 : 0x41eed2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  root.add(ring);

  // Legs (pivoted at hip y = 0.78)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.78, 0);
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.085, 0.56, 6, 12),
      pantsMat,
    );
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    leg.add(thigh);
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.1, 0.26),
      shoeMat,
    );
    shoe.position.set(0, -0.71, 0.04);
    shoe.castShadow = true;
    leg.add(shoe);
    return { leg, shoe };
  };
  const l = makeLeg(-0.13);
  const r = makeLeg(0.13);
  fallbackGroup.add(l.leg, r.leg);

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(isGirl ? 0.19 : 0.22, 0.42, 8, 14),
    shirtMat,
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  fallbackGroup.add(torso);

  // Gold chain for heroes
  if (isHero) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.022, 8, 16),
      goldMat,
    );
    chain.position.set(0, 1.24, 0.14);
    chain.rotation.x = Math.PI / 2.6;
    fallbackGroup.add(chain);
  }

  // Disguise apron (hidden unless active)
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.52, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfff0d4, roughness: 0.85 }),
  );
  apron.position.set(0, 0.96, 0.21);
  apron.visible = false;
  body.add(apron);

  // Arms (pivoted at shoulder y = 1.32)
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.32, 0);
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.065, 0.46, 6, 10),
      shirtMat,
    );
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
    hand.position.y = -0.52;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-0.29);
  const rightArm = makeArm(0.29);
  fallbackGroup.add(leftArm, rightArm);

  // Signature hand props
  if (id === 9 || id === 11) {
    // Long white receipt / clipboard in right hand
    const bill = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.42, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfff4d6, roughness: 0.7 }),
    );
    bill.position.set(0, -0.52, 0.14);
    bill.rotation.x = -0.4;
    rightArm.add(bill);
  } else if (id === 10) {
    // Guard flashlight cylinder
    const torch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.055, 0.26, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e2433, metalness: 0.8, roughness: 0.25 }),
    );
    torch.rotation.x = Math.PI / 2;
    torch.position.set(0, -0.5, 0.15);
    rightArm.add(torch);
  } else if (id === 1) {
    // Gà's golden microphone
    const mic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8),
      goldMat,
    );
    mic.position.set(0, -0.48, 0.12);
    mic.rotation.x = 0.6;
    rightArm.add(mic);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.212, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.y = 0.02;
  head.add(hair);

  // Guard cap or sunglasses
  if (isGuard) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.22, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e3c78, roughness: 0.5 }),
    );
    cap.position.y = 0.15;
    head.add(cap);
  }
  if (id === 2 || isGuard) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.075, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.15, metalness: 0.8 }),
    );
    shades.position.set(0, 0.02, 0.18);
    head.add(shades);
  }
  fallbackGroup.add(head);

  // Orbiting dizzy stars when stunned
  const stunStars = new THREE.Group();
  stunStars.position.y = 1.98;
  stunStars.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.06, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffdf45 });
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(starGeo, starMat);
    const ang = (s * Math.PI * 2) / 3;
    st.position.set(Math.cos(ang) * 0.28, 0, Math.sin(ang) * 0.28);
    stunStars.add(st);
  }
  root.add(stunStars);

  return {
    root,
    body,
    fallbackGroup,
    head,
    leftArm,
    rightArm,
    leftLeg: l.leg,
    rightLeg: r.leg,
    rightShoe: r.shoe,
    apron,
    ring,
    stunStars,
    glbLoaded: false,
  };
}

/** Procedural 3D pickup mesh (12=mic, 13=fruit, 14=energy, 15=clock, 16=banana, 17=cap) */
export function createPickupMesh(id: number): THREE.Group {
  const g = new THREE.Group();
  if (id === 12) {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.03, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0x262038, metalness: 0.6, roughness: 0.3 }),
    );
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffdf45,
        emissive: 0xffae19,
        emissiveIntensity: 0.8,
        metalness: 0.85,
        roughness: 0.2,
      }),
    );
    bulb.position.y = 0.22;
    g.add(handle, bulb);
    g.rotation.z = 0.35;
  } else if (id === 13) {
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xd8e2ec, metalness: 0.85, roughness: 0.2 }),
    );
    const melon = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.24, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff4f73,
        emissive: 0x8f1030,
        emissiveIntensity: 0.4,
        roughness: 0.4,
      }),
    );
    melon.position.y = 0.14;
    g.add(tray, melon);
  } else if (id === 14) {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.34, 14),
      new THREE.MeshStandardMaterial({
        color: 0x3cecff,
        emissive: 0x16b8ff,
        emissiveIntensity: 1.0,
        metalness: 0.5,
        roughness: 0.25,
      }),
    );
    g.add(can);
  } else if (id === 15) {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18),
      new THREE.MeshStandardMaterial({
        color: 0xffdc55,
        emissive: 0xffb300,
        emissiveIntensity: 0.7,
        metalness: 0.8,
        roughness: 0.2,
      }),
    );
    body.rotation.x = Math.PI / 2;
    g.add(body);
  } else if (id === 16) {
    const peel = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.045, 8, 14, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({
        color: 0xffe033,
        emissive: 0x7a5c00,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      }),
    );
    peel.rotation.x = Math.PI / 2;
    g.add(peel);
  } else {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.05, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffcf40,
        emissive: 0xffa600,
        emissiveIntensity: 0.9,
        metalness: 0.9,
        roughness: 0.2,
      }),
    );
    g.add(cap);
  }
  return g;
}
