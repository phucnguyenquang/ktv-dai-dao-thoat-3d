import { buildInterior, drawSkyline } from "./interior3d";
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
import {
  clubBills,
  allClubBills,
  type Actor3D,
  type GhostSample,
  type Prop3D,
  type PropKind,
  type Round3D,
  type Sim3DFX,
} from "./sim3d";

// Keep the wall cells as individual cutaway candidates, but submit them in
// two batches. Only a change of membership needs a new instance buffer.
class WallBatch {
  private solid: THREE.InstancedMesh;
  private faded: THREE.InstancedMesh;
  private cut = new Set<number>();
  private transforms: THREE.Matrix4[];

  constructor(parent: THREE.Group, geometry: THREE.BoxGeometry, m: ClubMaterials,
    private cells: { x: number; z: number }[]) {
    this.solid = new THREE.InstancedMesh(geometry, m.wall, cells.length);
    this.faded = new THREE.InstancedMesh(geometry, m.wallCutaway, cells.length);
    this.solid.name = "opaqueWalls";
    this.faded.name = "cutawayWalls";
    this.solid.castShadow = this.solid.receiveShadow = true;
    this.transforms = cells.map(({x, z}) => new THREE.Matrix4().makeTranslation(x, VIP_ROOM.ceiling / 2, z));
    parent.add(this.solid, this.faded);
    this.pack();
  }

  update(cutaway: boolean, x: number, z: number) {
    if (!cutaway && !this.cut.size) return;
    let dirty = false;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const fade = cutaway && c.z >= z - 0.2 && c.z <= z + 5.2 && c.x >= x - 2.6 && c.x <= x + 5.2;
      if (fade === this.cut.has(i)) continue;
      if (fade) this.cut.add(i);
      else this.cut.delete(i);
      dirty = true;
    }
    if (dirty) this.pack();
  }

  private pack() {
    this.solid.count = this.faded.count = 0;
    this.transforms.forEach((matrix, i) => {
      const mesh = this.cut.has(i) ? this.faded : this.solid;
      mesh.setMatrixAt(mesh.count++, matrix);
    });
    for (const mesh of [this.solid, this.faded]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = mesh.count > 0;
      mesh.computeBoundingSphere();
    }
  }
}

interface DoorVisual {
  lintel: THREE.Mesh;
  panels: THREE.Mesh[];
  left: THREE.Group;
  right?: THREE.Group;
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
  private discoGeo = new THREE.SphereGeometry(0.36, 24, 16);
  private rainGeo = new THREE.BoxGeometry(0.02, 0.42, 0.02);
  private vinylGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14);
  private discoMeshes = new Map<string, THREE.Mesh>();
  private discoDefs: { devId: string; floor: number; x: number; z: number; color: number }[] = [];
  private rainDrops: THREE.Mesh[] = [];
  private djPlatters: THREE.Mesh[] = [];
  private ghostGroup: THREE.Group | null = null;
  private ghostTrace: GhostSample[] = [];
  private fpDynamicFovOffset = 0;
  private fpRoll = 0;
  private brightness = 1.1;

  // Live CCTV snapshot buffer captured synchronously right after WebGL render
  private pendingSnapshot: { label: string; floor: number; t: number } | null = null;
  lastSnapshotCanvas: HTMLCanvasElement | null = null;
  lastSnapshotLabel = "";

  private wallEntries: WallBatch[] = [];
  private furnitureEntries: {
    group: THREE.Group; floor: number; x: number; z: number;
    fallback: THREE.Group; model: THREE.Group | null;
  }[] = [];
  private doorVisuals = new Map<string, DoorVisual>();
  private tableGroups = new Map<string, THREE.Group>();
  private deviceGroups = new Map<string, THREE.Group>();
  private propMeshes = new Map<string, { group: THREE.Group; kind: PropKind }>();
  private healMeshes = new Map<string, THREE.Group>();
  private hazardMeshes = new Map<string, THREE.Group>();
  private trolleyMeshes = new Map<string, THREE.Group>();
  private aimReticle!: THREE.Mesh;
  private actorRigs = new Map<Actor3D, CharacterRig & { footShadow: THREE.Mesh }>();
  private actorTelegraphs = new Map<Actor3D, THREE.Mesh>();
  private lobbyRigs: CharacterRig[] = [];
  private itemMeshes = new Map<Actor3D, THREE.Group>();
  private capMeshes: THREE.Group[] = [];
  private droppedShoeMesh!: THREE.Mesh;
  private guideArrow!: THREE.Mesh;
  private trapMesh!: THREE.Mesh;
  private lureGroup!: THREE.Group;

  // Bright, zero-deadzone KTV Lighting Rig (fixed light count in-round to avoid WebGL shader recompiles)
  private ambientLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private ceilingLights: THREE.PointLight[] = [];
  private floorLightConfigs: { x: number; z: number; color: THREE.Color; base: number }[][] = [];
  private discoLight!: THREE.PointLight;
  private playerFill!: THREE.PointLight;
  private guardSpot!: THREE.SpotLight;
  private guardSpotTarget = new THREE.Object3D();
  private phoneSpot!: THREE.SpotLight;
  private phoneSpotTarget = new THREE.Object3D();
  private lastLitFloor = -1;
  private uploadedTextures = new WeakSet<THREE.Texture>();
  private sharedMats = new Set<THREE.Material>();
  private weaponMatCache = new Map<string, THREE.Material>();
  private warmupTextures: THREE.Texture[] = [];
  private warmupMeshes: THREE.Mesh[] = [];
  private warmupMeshKeys = new Set<string>();
  private roundShadersWarmed = false;
  private lobbyWarmScene: THREE.Scene | null = null;
  private lobbyWarmMeshes: THREE.Mesh[] = [];
  private lobbyWarmGeos: THREE.BufferGeometry[] = [];
  private lobbyWarmTempMats: THREE.Material[] = [];
  private lobbyFrames = 0;

  // Juice state
  private camPos = new THREE.Vector3(13.5, 22, 36);
  private camLook = new THREE.Vector3(13.5, 9, 24);
  private shakeTimer = 0;
  private shakePower = 0;
  private particles: Particle3D[] = [];
  private waves: Wave3D[] = [];
  private particleGeo = new THREE.SphereGeometry(0.055, 6, 6);
  private waveGeo = new THREE.RingGeometry(0.82, 1, 32);

  private isMobile: boolean;
  private reducedMotion: boolean;
  private lobbyAngle = 0;
  private lobbySpacing = 1.4;
  private inRound = false;

  // First-person forearms, weapon viewmodel & kick leg mounted to camera
  private fpHandsRoot = new THREE.Group();
  // Shared by both hands and their loading fallbacks. Leave the cached GLB untouched.
  private fpSleeve = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  private fpSkin = new THREE.MeshStandardMaterial({ roughness: 0.54 });
  private fpCuff = new THREE.MeshStandardMaterial({ roughness: 0.58 });
  private fpRightPivot = new THREE.Group();
  private fpLeftPivot = new THREE.Group();
  private fpWeaponMount = new THREE.Group();
  private fpWeaponKey = "";
  private fpKickBoot = new THREE.Group();
  private fpMixers: THREE.AnimationMixer[] = [];
  private fpActions: Map<string, THREE.AnimationAction>[] = [];
  private fpCurrentClip = "";
  private fpTargetPos = new THREE.Vector3();
  fpHandState: "idle" | "reach" | "door" | "vault" | "shove" | "charge" | "kick" = "idle";
  fpHandsLoaded = false;

  private ceiling = new THREE.Mesh(new THREE.PlaneGeometry(GRID_W, GRID_D));
  private firstPerson = true;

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
    this.renderer.toneMappingExposure = 1.05 * this.brightness;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x18142b);
    this.scene.fog = new THREE.FogExp2(0x1f1936, 0.0052);

    this.envRT = buildClubEnvMap(this.renderer);
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(
      76,
      window.innerWidth / window.innerHeight,
      0.04,
      140,
    );

    if (!this.isMobile) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.42,
        0.4,
        0.78,
      );
      this.composer.addPass(this.bloom);
    }

    this.setupLights();
    this.scene.add(this.worldGroup);
    this.scene.add(this.camera);
    this.initFPHands();
  }

  setBrightness(level: number) {
    this.brightness = THREE.MathUtils.clamp(level, 0.75, 1.55);
    this.renderer.toneMappingExposure = 1.05 * this.brightness;
  }

  private initFPHands() {
    this.fpHandsRoot.name = "fpHands";
    this.fpHandsRoot.visible = false;
    this.fpRightPivot.name = "fpRightHand";
    this.fpLeftPivot.name = "fpLeftHand";
    this.fpWeaponMount.name = "fpWeaponMount";
    this.fpWeaponMount.position.set(0.02, 0.06, -0.14);
    this.fpRightPivot.add(this.fpWeaponMount);

    // Kick leg / shoe mesh that thrusts forward when player presses C (Kick!)
    const pant = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.36, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0x222036, roughness: 0.7 }),
    );
    pant.rotation.x = Math.PI / 2;
    pant.position.set(0, 0, 0.14);
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.11, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0x443212, emissiveIntensity: 0.25, roughness: 0.45 }),
    );
    shoe.position.set(0, 0.02, -0.16);
    this.fpKickBoot.add(pant, shoe);
    this.fpKickBoot.visible = false;
    this.fpHandsRoot.add(this.fpKickBoot);

    const makeFallback = (side: 1 | -1) => {
      const fb = new THREE.Group();
      fb.name = "fallback";
      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.038, 0.18, 6, 10),
        this.fpSleeve,
      );
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(0, 0, 0.14);
      const palm = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.032, 0.11),
        this.fpSkin,
      );
      palm.position.set(0, 0, -0.05);
      fb.add(sleeve, palm);
      fb.scale.x = side;
      return fb;
    };
    const tailoring = new Map([
      ["Dark blazer", this.fpSleeve],
      ["Skin", this.fpSkin],
      ["Ivory cuff", this.fpCuff],
    ]);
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
          if (o instanceof THREE.Mesh) {
            o.material = tailoring.get(o.material.name) ?? o.material;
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
      this.fpLeftPivot.add(this.makeWatch());
      this.fpCurrentClip = "Idle";
      this.fpHandsLoaded = true;
      this.warmGLB("fp-hand", this.fpHandsRoot);
    });
  }

  private makeWatch() {
    // Bake the bezel, indices and hands onto one small dial for the left wrist.
    const dial = document.createElement("canvas");
    dial.width = dial.height = 128;
    const ctx = dial.getContext("2d")!;
    ctx.fillStyle = "#d89941";
    ctx.fillRect(0, 0, 128, 128);
    ctx.translate(64, 64);
    ctx.fillStyle = "#14303b";
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe4a1";
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(-2, -48, 4, i % 3 ? 6 : 12);
      ctx.rotate(Math.PI / 6);
    }
    ctx.rotate(1);
    ctx.fillRect(-2, -38, 4, 42);
    ctx.rotate(-2.2);
    ctx.fillRect(-3, -28, 6, 32);
    const map = new THREE.CanvasTexture(dial);
    map.colorSpace = THREE.SRGBColorSpace;
    const watch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.019, 0.009, 24),
      new THREE.MeshStandardMaterial({ map, metalness: 0.32, roughness: 0.35 }),
    );
    watch.name = "wristwatch";
    watch.position.set(0, 0.032, 0.015);
    return watch;
  }

  private resetFPHands() {
    this.fpHandState = "idle";
    this.fpRightPivot.position.set(0.26, -0.24, -0.36);
    this.fpRightPivot.rotation.set(0.1, -0.18, 0.08);
    this.fpLeftPivot.position.set(-0.26, -0.27, -0.34);
    this.fpLeftPivot.rotation.set(0.08, 0.18, -0.08);
    this.fpKickBoot.visible = false;
    this.syncFPWeaponViewmodel(null);
    this.playFPClip("Idle", true);
  }

  private disposeGroupChildren(g: THREE.Group) {
    const keepMat = (mat: THREE.Material | undefined) =>
      !mat || this.sharedMats.has(mat) || mat === this.mats?.brass || mat === this.mats?.doorWood;
    while (g.children.length) {
      const ch = g.children[0];
      ch.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry?.dispose();
          const m = (o as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((x) => !keepMat(x) && x.dispose());
          else if (!keepMat(m)) m.dispose();
        }
      });
      g.remove(ch);
    }
  }

  private syncFPWeaponViewmodel(weapon: Prop3D | null) {
    const key = weapon ? `${weapon.kind}:${weapon.gold ? "g" : "n"}` : "";
    if (key === this.fpWeaponKey) return;
    this.fpWeaponKey = key;
    this.disposeGroupChildren(this.fpWeaponMount);
    if (!weapon) return;
    const mesh = this.createWeaponMesh(weapon.kind, !!weapon.gold, true);
    const bulky =
      weapon.kind === "flower_pot" ||
      weapon.kind === "bar_stool" ||
      weapon.kind === "shisha" ||
      weapon.kind === "beer_bucket" ||
      weapon.kind === "fruit_tray" ||
      weapon.kind === "extinguisher";
    mesh.scale.setScalar(bulky ? 0.42 : 0.62);
    this.fpWeaponMount.position.set(bulky ? 0.06 : 0.02, bulky ? -0.02 : 0.05, bulky ? -0.18 : -0.14);
    mesh.traverse((o) => {
      o.frustumCulled = false;
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.fpWeaponMount.add(mesh);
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

  private updateFPHands(round: Round3D, dt: number, chargeRatio: number) {
    this.fpHandsRoot.visible = this.firstPerson && this.inRound;
    if (!this.fpHandsRoot.visible) return;
    this.syncFPWeaponViewmodel(round.heldProp);

    const t = round.t;
    const p = round.p;
    const rm = this.reducedMotion;
    const bob = p.moving && !rm ? Math.sin(t * 10.5) * 0.015 : 0;
    const sway = !rm ? Math.sin(t * 2.4) * 0.006 : 0;

    // Default idle targets
    let rx = 0.27,
      ry = -0.24 + bob + sway,
      rz = -0.36;
    let rrx = 0.1,
      rry = -0.18,
      rrz = 0.08;
    let lx = -0.26,
      ly = -0.27 - bob + sway,
      lz = -0.34;
    let lrx = 0.08,
      lry = 0.18,
      lrz = -0.08;
    let state: typeof this.fpHandState = "idle";
    let clip = "Idle";

    if (round.kickAnimUntil > t) {
      state = "kick";
      clip = "Idle";
      const prog = THREE.MathUtils.clamp(1 - (round.kickAnimUntil - t) / 0.32, 0, 1);
      const kickArc = Math.sin(prog * Math.PI);
      this.fpKickBoot.visible = true;
      this.fpKickBoot.position.set(0.06, -0.34 + kickArc * 0.24, -0.22 - kickArc * 0.42);
      this.fpKickBoot.rotation.set(0.2 - kickArc * 0.35, -0.08, 0.05);
      // Hands pull back for balance during kick
      rx = 0.32;
      ry = -0.28;
      rz = -0.28;
      lx = -0.32;
      ly = -0.28;
      lz = -0.28;
    } else {
      this.fpKickBoot.visible = false;
    }

    if (round.vaultEnd > t) {
      state = "vault";
      clip = "Grab";
      const prog = THREE.MathUtils.clamp(
        (t - round.vaultStart) / Math.max(0.01, round.vaultEnd - round.vaultStart),
        0,
        1,
      );
      const brace = Math.sin(prog * Math.PI);
      rx = 0.18;
      ry = -0.18 - brace * 0.05;
      rz = -0.38 - brace * 0.18;
      rrx = -0.34 * brace;
      rry = -0.12;
      rrz = 0.04;
      lx = -0.18;
      ly = -0.18 - brace * 0.05;
      lz = -0.38 - brace * 0.18;
      lrx = -0.34 * brace;
      lry = 0.12;
      lrz = -0.04;
    } else if (round.doorAnimUntil > t) {
      state = "door";
      clip = "Grab";
      const prog = THREE.MathUtils.clamp(1 - (round.doorAnimUntil - t) / 0.34, 0, 1);
      const reach = Math.sin(prog * Math.PI);
      rx = 0.11 + prog * 0.12;
      ry = -0.14;
      rz = -0.4 - reach * 0.17;
      rrx = 0.14;
      rry = -0.32 + prog * 0.25;
      rrz = -0.12;
    } else if (round.meleeAnimUntil > t) {
      state = "shove";
      clip = "Reach";
      const dur = round.meleeAnimHeavy ? 0.34 : 0.24;
      const prog = THREE.MathUtils.clamp(1 - (round.meleeAnimUntil - t) / dur, 0, 1);
      const thrust = Math.sin(prog * Math.PI);
      if (round.meleeAnimHeavy) {
        // Big overhead smash / heavy horizontal cleave
        rx = 0.24 - thrust * 0.26;
        ry = -0.06 - thrust * 0.18;
        rz = -0.36 - thrust * 0.28;
        rrx = -0.85 * thrust;
        rry = 0.45 * thrust;
        rrz = 0.4 * thrust;
      } else {
        // Fast FPS diagonal weapon swing
        rx = 0.24 - thrust * 0.22;
        ry = -0.16 + thrust * 0.04;
        rz = -0.36 - thrust * 0.24;
        rrx = -0.42 * thrust;
        rry = 0.55 * thrust;
        rrz = 0.28 * thrust;
      }
    } else if (chargeRatio > 0.05) {
      // Heavy Charge Windup — raises weapon high & back!
      state = "charge";
      clip = "Grab";
      const c = THREE.MathUtils.clamp(chargeRatio, 0, 1);
      const tremble = c > 0.85 && !rm ? Math.sin(t * 48) * 0.008 : 0;
      rx = 0.34 + c * 0.08 + tremble;
      ry = -0.14 + c * 0.14;
      rz = -0.3 + c * 0.08;
      rrx = 0.45 * c;
      rry = -0.38 * c;
      rrz = -0.25 * c;
    } else if (round.heldProp) {
      state = "reach";
      clip = "Grab";
      rx = 0.26;
      ry = -0.21 + bob;
      rz = -0.4;
      rrx = 0.14;
      rry = -0.14;
      rrz = 0.04;
    } else if (round.nearDoor || round.nearProp || round.nearVault || round.nearTrolley) {
      state = "reach";
      clip = "Reach";
      rx = 0.18;
      ry = -0.17 + sway;
      rz = -0.46;
      rrx = 0.22;
      rry = -0.26;
      rrz = 0.02;
      if (round.nearVault) {
        lx = -0.19;
        ly = -0.2 + sway;
        lz = -0.44;
        lrx = 0.14;
        lry = 0.22;
        lrz = -0.02;
      }
    }

    this.fpHandState = state;
    this.playFPClip(clip);

    const k = dt <= 0 ? 1 : 1 - Math.exp(-18 * dt);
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
    this.ambientLight = new THREE.HemisphereLight(0xeef3ff, 0x5c4a7d, 1.15);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff0d6, 0.95);
    this.dirLight.position.set(20, 32, 24);
    this.dirLight.castShadow = true;
    const shadowSize = this.isMobile ? 1024 : 2048;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 85;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // 9 pooled ceiling PointLights moved between floors so NUM_POINT_LIGHTS stays constant
    for (let i = 0; i < 9; i++) {
      const pt = new THREE.PointLight(0xffd5a1, 0, 11.5, 1.55);
      pt.name = "ceilingLight";
      pt.visible = false;
      this.scene.add(pt);
      this.ceilingLights.push(pt);
    }

    // 1 pooled disco PointLight so floor transitions & disco drops never change light counts
    this.discoLight = new THREE.PointLight(0xff5cc4, 0, 14, 1.0);
    this.discoLight.visible = false;
    this.scene.add(this.discoLight);

    // Subtle local camera fill light so close walls, weapons & faces read cleanly without washout
    this.playerFill = new THREE.PointLight(0xffe5d0, 0.48, 5, 1.05);
    this.playerFill.visible = false;
    this.scene.add(this.playerFill);

    // Guard 3D SpotLight flashlight
    this.guardSpot = new THREE.SpotLight(0xffe988, 12, 14, Math.PI / 4.8, 0.42, 1.1);
    this.guardSpot.castShadow = !this.isMobile;
    this.guardSpot.visible = false;
    this.scene.add(this.guardSpot, this.guardSpotTarget);
    this.guardSpot.target = this.guardSpotTarget;

    // Bright wide Player Phone LED Flashlight during blackout
    this.phoneSpot = new THREE.SpotLight(0xe6fbff, 34, 22, Math.PI / 2.2, 0.55, 1.0);
    this.phoneSpot.visible = false;
    this.scene.add(this.phoneSpot, this.phoneSpotTarget);
    this.phoneSpot.target = this.phoneSpotTarget;
  }

  private setRoundLightsVisible(visible: boolean) {
    for (const pt of this.ceilingLights) pt.visible = visible;
    this.discoLight.visible = visible;
    this.playerFill.visible = visible;
    this.guardSpot.visible = visible;
    this.phoneSpot.visible = visible;
    if (!visible) {
      this.discoLight.intensity = 0;
      this.guardSpot.intensity = 0;
      this.phoneSpot.intensity = 0;
    }
  }

  private applyCeilingLights(floor: number, blackout: boolean) {
    const configs = this.floorLightConfigs[floor];
    if (!configs) return;
    const y = floor * FLOOR_HEIGHT + 3.24;
    const floorChanged = this.lastLitFloor !== floor;
    this.lastLitFloor = floor;
    for (let i = 0; i < this.ceilingLights.length; i++) {
      const pt = this.ceilingLights[i];
      const cfg = configs[i];
      if (!cfg) continue;
      if (floorChanged) {
        pt.position.set(cfg.x, y, cfg.z);
        pt.color.copy(cfg.color);
      }
      pt.intensity = blackout ? 0 : cfg.base;
    }
  }

  private enqueueWarmup(root: THREE.Object3D | null) {
    if (!root) return;
    const slots = [
      "map",
      "normalMap",
      "roughnessMap",
      "metalnessMap",
      "bumpMap",
      "emissiveMap",
      "alphaMap",
      "aoMap",
    ] as const;
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      let needsCompile = false;
      for (const mat of mats) {
        if (!mat) continue;
        const rec = mat as unknown as Record<string, unknown>;
        for (const slot of slots) {
          const tex = rec[slot];
          if (tex instanceof THREE.Texture && !this.uploadedTextures.has(tex)) {
            this.uploadedTextures.add(tex);
            this.warmupTextures.push(tex);
          }
        }
        const sig = `${mat.id}:${mesh instanceof THREE.InstancedMesh ? 1 : 0}:${(mesh as THREE.SkinnedMesh).isSkinnedMesh ? 1 : 0}:${mesh.geometry?.attributes?.color ? 1 : 0}`;
        if (!this.warmupMeshKeys.has(sig)) {
          this.warmupMeshKeys.add(sig);
          needsCompile = true;
        }
      }
      if (needsCompile) this.warmupMeshes.push(mesh);
    });
  }

  private pumpRoundWarmup(budgetMs: number, maxMeshes = 2) {
    if (!this.warmupTextures.length && !this.warmupMeshes.length) return;
    const start = performance.now();
    while (this.warmupTextures.length && performance.now() - start < budgetMs * 0.7) {
      this.renderer.initTexture(this.warmupTextures.shift()!);
    }
    let compiled = 0;
    while (this.warmupMeshes.length && compiled < maxMeshes && performance.now() - start < budgetMs) {
      const mesh = this.warmupMeshes.shift()!;
      this.renderer.compile(mesh, this.camera, this.scene);
      compiled++;
    }
  }

  private disposeLobbyWarmup() {
    for (const m of this.lobbyWarmMeshes) {
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton?.dispose();
    }
    this.lobbyWarmMeshes = [];
    this.lobbyWarmScene = null;
    for (const g of this.lobbyWarmGeos) g.dispose();
    this.lobbyWarmGeos = [];
    for (const m of this.lobbyWarmTempMats) {
      if ((m as THREE.MeshBasicMaterial).map) (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    }
    this.lobbyWarmTempMats = [];
  }

  private initLobbyShaderWarmup(m: ClubMaterials) {
    if (this.roundShadersWarmed) return;
    this.disposeLobbyWarmup();
    const warmScene = new THREE.Scene();
    warmScene.environment = this.envRT.texture;
    warmScene.fog = this.scene.fog;
    // Match the exact constant in-round light rig counts & shadow flags
    warmScene.add(new THREE.HemisphereLight(0xeef3ff, 0x5c4a7d, 1));
    const dl = new THREE.DirectionalLight(0xfff0d6, 1);
    dl.castShadow = true;
    warmScene.add(dl);
    for (let i = 0; i < 11; i++) warmScene.add(new THREE.PointLight(0xffffff, 1, 10));
    const gSpot = new THREE.SpotLight(0xffe988, 1, 14);
    gSpot.castShadow = !this.isMobile;
    const pSpot = new THREE.SpotLight(0xe6fbff, 1, 22);
    warmScene.add(gSpot, gSpot.target, pSpot, pSpot.target);

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const skinGeo = new THREE.BoxGeometry(1, 1, 1);
    const posCount = skinGeo.attributes.position.count;
    skinGeo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(posCount * 4), 4));
    skinGeo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Float32Array(posCount * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    const skinColorGeo = skinGeo.clone();
    skinColorGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(posCount * 3).fill(1), 3));
    this.lobbyWarmGeos.push(boxGeo, skinGeo, skinColorGeo);

    const tinyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tinyTex.needsUpdate = true;
    const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
    const skinColorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
    const stdPlainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x111111, roughness: 0.4, metalness: 0.5 });
    const glbPbrMat = new THREE.MeshStandardMaterial({
      map: tinyTex,
      normalMap: tinyTex,
      roughnessMap: tinyTex,
      metalnessMap: tinyTex,
      roughness: 0.5,
      metalness: 0.5,
    });
    const basicMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    const signMat = new THREE.MeshBasicMaterial({ map: tinyTex, toneMapped: false });
    this.lobbyWarmTempMats.push(skinMat, skinColorMat, stdPlainMat, glbPbrMat, basicMat, signMat);

    const meshes: THREE.Mesh[] = [];
    const addMesh = (mat: THREE.Material) => meshes.push(new THREE.Mesh(boxGeo, mat));
    const addInst = (mat: THREE.Material) => meshes.push(new THREE.InstancedMesh(boxGeo, mat, 1));
    for (const mat of [
      m.wall,
      m.wallCutaway,
      m.floorVip,
      m.floorKaraoke,
      m.floorLobby,
      m.carpetRed,
      m.doorWood,
      m.brass,
      m.lacquer,
      m.mirror,
      m.ledWhite,
      m.velvet,
      m.glass,
      m.acousticBurgundy,
      m.halo,
      m.contact,
      stdPlainMat,
      glbPbrMat,
      basicMat,
      signMat,
    ]) {
      addMesh(mat);
    }
    for (const mat of [m.wall, m.wallCutaway, m.lacquer, m.brass, m.neonAccent, m.ledWhite, m.halo, m.contact, m.ropeVelvet]) {
      addInst(mat);
    }
    const makeSkinned = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const bone = new THREE.Bone();
      const sk = new THREE.SkinnedMesh(geo, mat);
      sk.add(bone);
      sk.bind(new THREE.Skeleton([bone]));
      return sk;
    };
    meshes.push(makeSkinned(skinGeo, skinMat), makeSkinned(skinColorGeo, skinColorMat));

    this.lobbyWarmScene = warmScene;
    this.lobbyWarmMeshes = meshes;
    this.lobbyFrames = 0;
  }

  private pumpLobbyWarmup() {
    if (!this.lobbyWarmScene || !this.lobbyWarmMeshes.length) return;
    if (++this.lobbyFrames <= 2) return;
    const mesh = this.lobbyWarmMeshes.shift()!;
    const mat = mesh.material as unknown as Record<string, unknown>;
    for (const slot of ["map", "normalMap", "roughnessMap", "metalnessMap", "bumpMap", "emissiveMap"] as const) {
      const tex = mat?.[slot];
      if (tex instanceof THREE.Texture && !this.uploadedTextures.has(tex)) {
        this.uploadedTextures.add(tex);
        this.renderer.initTexture(tex);
      }
    }
    this.renderer.compile(mesh, this.camera, this.lobbyWarmScene);
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) (mesh as THREE.SkinnedMesh).skeleton?.dispose();
    if (!this.lobbyWarmMeshes.length) {
      this.roundShadersWarmed = true;
      this.disposeLobbyWarmup();
    }
  }

  private warmGLB(_key: string, obj: THREE.Object3D | null) {
    if (!obj || !this.inRound) return;
    this.enqueueWarmup(obj);
  }

  private weaponMat(key: string, create: () => THREE.Material): THREE.Material {
    let mat = this.weaponMatCache.get(key);
    if (!mat) {
      mat = create();
      this.weaponMatCache.set(key, mat);
      this.sharedMats.add(mat);
    }
    return mat;
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.camera.aspect = w / h;
    this.updateProjection();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  mountLobby(map: number) {
    this.inRound = false;
    this.fpHandsRoot.visible = false;
    this.clearWorld();
    this.scene.environmentIntensity = 0.65;
    this.ambientLight.intensity = 0.85;
    this.dirLight.intensity = 1;
    this.setRoundLightsVisible(false);
    if (!this.mats) this.mats = createClubMaterials(map);
    else this.mats.applyVenue(map);
    const m = this.mats;
    this.initLobbyShaderWarmup(m);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(48, 0.2, 16), m.floorVip);
    floor.position.set(0, -0.1, 0);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(96, 22, 0.4), m.wall);
    wallBack.position.set(0, 11, -6.8);
    this.worldGroup.add(wallBack);

    const neon = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 0.14), m.neonPrimary);
    neon.position.set(0, 3.6, -6.5);
    this.worldGroup.add(neon);

    const neon2 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.14, 0.14), m.neonAccent);
    neon2.position.set(0, 0.35, -6.5);
    this.worldGroup.add(neon2);

    // Vertical light strips flank the cast without cutting across their faces.
    for (const side of [-1, 1]) {
      for (const x of [4.8, 5.1, 5.65]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.08),
          side < 0 ? m.neonAccent : m.neonPrimary);
        strip.position.set(x * side, 1.96, -6.54);
        this.worldGroup.add(strip);
      }
    }

    this.lobbyRigs = [];
    const podium = new THREE.CylinderGeometry(0.44, 0.46, 0.045, 36);
    const lacquer = new THREE.MeshStandardMaterial({ color: 0x180f29, roughness: 0.38, metalness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const rig = createCharacterRig(i);
      const plinth = new THREE.Mesh(podium, lacquer);
      plinth.position.y = -0.022;
      plinth.receiveShadow = true;
      rig.root.add(plinth);
      rig.ring.position.y = 0.006;
      rig.root.position.set((i - 1) * this.lobbySpacing, 0.045, -0.2);
      this.worldGroup.add(rig.root);
      this.lobbyRigs.push(rig);
      void assetRegistry.attachModel(rig, i);
    }

    const pt = new THREE.PointLight(0xff72c6, 10, 22, 1.0);
    pt.position.set(-4.5, 3.4, -1.5);
    const pt2 = new THREE.PointLight(0x5ef0ff, 10, 22, 1.0);
    pt2.position.set(4.5, 3.4, -1.5);
    const frontKey = new THREE.PointLight(0xfff0d4, 9, 18, 1.0);
    frontKey.position.set(0, 3.4, 4.2);
    this.worldGroup.add(pt, pt2, frontKey);
  }

  frameLobby(stage: DOMRect) {
    if (this.inRound || !stage.height) return;
    // Project a 1.72 m actor into each third of the space above the buttons.
    const pitch = (stage.width + 12) / 3;
    const pixelsPerMeter = Math.min(stage.height / 1.98, pitch / 0.94);
    this.lobbySpacing = pitch / pixelsPerMeter;
    this.camera.position.set(0, 1.48, 6);
    this.camera.lookAt(0, 0.86, -0.2);
    const h = window.innerHeight;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * pixelsPerMeter * 6.2)));
    this.camera.setViewOffset(window.innerWidth, h, 0, (h - stage.top - stage.bottom) / 2, window.innerWidth, h);
  }

  renderLobby(dt: number, hero: number) {
    if (!this.reducedMotion) this.lobbyAngle += dt * 0.65;
    for (const [i, rig] of this.lobbyRigs.entries()) {
      updateRigAnimation(rig, "Idle", dt, false, this.lobbyAngle, i, this.reducedMotion);
      rig.root.position.x = (i - 1) * this.lobbySpacing;
      rig.root.rotation.y = (1 - i) * 0.16 + Math.sin(this.lobbyAngle + i) * 0.1;
      rig.ring.visible = i === hero;
    }
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.pumpLobbyWarmup();
  }

  private clearWorld() {
    this.disposeLobbyWarmup();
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
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        (o as THREE.SkinnedMesh).skeleton?.dispose();
      }
      if (glbNodes.has(o) || !(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && !this.sharedMats.has(mat) && !this.mats?.isBaseMaterial(mat)) {
          mat.dispose();
        }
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
    this.doorVisuals.clear();
    this.tableGroups.clear();
    this.deviceGroups.clear();
    this.propMeshes.clear();
    this.healMeshes.clear();
    this.hazardMeshes.clear();
    this.trolleyMeshes.clear();
    this.actorRigs.clear();
    this.actorTelegraphs.clear();
    this.lobbyRigs = [];
    this.itemMeshes.clear();
    this.capMeshes = [];
    this.particles = [];
    this.waves = [];
    this.discoMeshes.clear();
    this.discoDefs = [];
    this.rainDrops = [];
    this.djPlatters = [];
    this.ghostGroup = null;
    this.floorLightConfigs = [];
    this.lastLitFloor = -1;
    this.warmupTextures = [];
    this.warmupMeshes = [];
    this.warmupMeshKeys.clear();
    this.mats?.disposeGraphics();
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
      g.fillStyle = "rgba(18, 42, 34, 0.24)";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "rgba(0, 0, 0, 0.18)";
      for (let y = 0; y < c.height; y += 3) g.fillRect(0, y, c.width, 1);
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
    this.camera.clearViewOffset();
    this.fpSleeve.color.setHex([0x30315e, 0xa91542, 0x382346][round.hero]);
    this.fpSkin.color.setHex([0xeda372, 0xf7b180, 0xdb905e][round.hero]);
    this.fpCuff.color.setHex([0xffebc6, 0xffcd6b, 0x53efd6][round.hero]);
    this.updateProjection();
    this.fpDynamicFovOffset = 0;
    this.fpRoll = 0;
    this.resetCCTVSnapshot();
    this.resetFPHands();
    this.clearWorld();
    if (!this.mats) this.mats = createClubMaterials(round.map);
    else this.mats.applyVenue(round.map);
    const m = this.mats;

    this.ceiling.material = m.ceilingMatte;
    this.ceiling.rotation.x = Math.PI / 2;
    this.worldGroup.add(this.ceiling);

    // Create the three floors in local coordinates.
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

      // Floor 0 grand 4m red carpet straight to EXIT
      if (f === 0) {
        const carpet = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.03, 19.5),
          m.carpetRed,
        );
        carpet.position.set(13.5, 0.015, 10.2);
        carpet.receiveShadow = true;
        fg.add(carpet);

        for (const bx of [11.25, 15.75]) {
          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 19.5), m.brass);
          edge.position.set(bx, 0.02, 10.2);
          fg.add(edge);
        }

        const exitArch = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.075, 0.25),
          m.neonExit,
        );
        exitArch.position.set(13.5, 3.59, 0.38);
        fg.add(exitArch);
      }

      // Warm pools along the path, with venue-coloured bounce in the wings.
      const floorConfigs: { x: number; z: number; color: THREE.Color; base: number }[] = [];
      for (const lx of [5, 13.5, 22]) {
        for (const lz of [4.5, 13.5, 22.5]) {
          const center = lx === 13.5;
          const tint = center ? (f === 1 ? 0xffcfa9 : 0xffd5a1)
            : f === 0 ? 0xffd8ab : (lx === 5 ? m.neonAccent : m.neonPrimary).emissive;
          const base = center ? 9 : 8;
          floorConfigs.push({ x: lx, z: lz, color: new THREE.Color(tint), base });
        }
      }
      this.floorLightConfigs.push(floorConfigs);
    }

    // Obstacles (3.8m tall walls, vaultable sofas/tables/ropes, bar counters, marble pillars)
    const wallGeo = new THREE.BoxGeometry(1, VIP_ROOM.ceiling, 1);
    this.wallEntries = this.floorGroups.map((floor, index) =>
      new WallBatch(floor, wallGeo, m, round.level.obstacles.filter(o => o.kind === "wall" && o.floor === index))
    );

    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x32b85c,
      roughness: 0.16,
      metalness: 0.1,
    });

    for (const o of round.level.obstacles) {
      const fg = this.floorGroups[o.floor];
      const cx = o.x + (o.w - 1) / 2;
      const cz = o.z + (o.d - 1) / 2;

      if (o.kind === "sofa") {
        const sg = new THREE.Group();
        sg.position.set(cx, 0, cz);
        if (o.floor === 2 && o.x === 15 && o.z === 21) sg.name = "vipBooth";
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
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(o.w - 0.12, 0.055, 0.055),
          m.brass,
        );
        trim.position.set(0, 0.84, -0.32);
        fallback.add(base, back, trim);
        sg.add(fallback, this.contactShadow(m, 0, 0, o.w));
        fg.add(sg);
        const entry = { group: sg, floor: o.floor, x: cx, z: cz, fallback, model: null as THREE.Group | null };
        this.furnitureEntries.push(entry);
        void assetRegistry.attachMetricModel(sg, "vip-booth", fallback, {
          scaleX: o.w / 3,
        }).then(model => {
          entry.model = model;
          this.warmGLB("vip-booth", model);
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
        const clutter = new THREE.Group();
        clutter.name = "ktvClutter";
        for (const [bx, bz] of [[-0.45, -0.14], [-0.34, 0.08]]) {
          const b = new THREE.Mesh(this.bottleGeo, bottleMat);
          b.position.set(cx + bx, 0.74, cz + bz);
          const neck = new THREE.Mesh(this.bottleNeckGeo, bottleMat);
          neck.position.set(cx + bx, 0.89, cz + bz);
          clutter.add(b, neck);
        }
        const tablet = new THREE.Mesh(this.vipBox, m.neonPrimary);
        tablet.scale.set(0.24, 0.025, 0.16);
        tablet.position.set(cx + 0.12, 0.635, cz + 0.14);
        tablet.rotation.y = 0.25;
        clutter.add(tablet);
        tg.add(this.contactShadow(m, cx, cz, o.w));
        tg.add(fallback, modelAnchor, clutter);
        fg.add(tg);
        this.tableGroups.set(o.id, tg);
        const entry = { group: tg, floor: o.floor, x: cx, z: cz, fallback, model: null as THREE.Group | null };
        this.furnitureEntries.push(entry);
        void assetRegistry.attachMetricModel(modelAnchor, "vip-table", fallback, {
          scaleX: o.w / 2,
        }).then(model => {
          entry.model = model;
          this.warmGLB("vip-table", model);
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
          new THREE.BoxGeometry(o.w - 0.1, 0.08, 0.06),
          m.neonPrimary,
        );
        strip.position.set(cx, o.height - 0.15, cz + o.d / 2);
        const stripBack = strip.clone();
        stripBack.position.z = cz - o.d / 2;
        fg.add(body, top, strip, stripBack);
      }
    }

    [this.floor1Fixtures, this.floor2Fixtures, this.vipFixtures].forEach((fixtures, f) => {
      buildInterior(round.level, f, this.floorGroups[f], fixtures, m);
    });
    this.buildVIP(this.floorGroups[2], m, allClubBills[round.map] ?? clubBills[0], round);
    this.buildFloor2Bar(this.floorGroups[1], m, round);
    this.buildFloor1Lobby(this.floorGroups[0], m);

    // Animated falling Saigon rain streaks outside Tầng 1 glass EXIT (x=11..16)
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xb8eeff,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < 20; i++) {
      const drop = new THREE.Mesh(this.rainGeo, rainMat);
      drop.position.set(10.8 + (i % 10) * 0.62, 0.4 + (i * 0.45) % 3.2, -1.2 - (i % 2) * 0.6);
      drop.rotation.z = 0.16;
      this.floorGroups[0].add(drop);
      this.rainDrops.push(drop);
    }

    // Translucent Ghost Runner
    this.ghostGroup = new THREE.Group();
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x63fcff,
      transparent: true,
      opacity: 0.36,
    });
    const gBody = new THREE.Mesh(this.vipBox, ghostMat);
    gBody.scale.set(0.42, 1.35, 0.28);
    gBody.position.y = 0.85;
    const gHead = new THREE.Mesh(this.discoGeo, ghostMat);
    gHead.scale.setScalar(0.54);
    gHead.position.y = 1.68;
    this.ghostGroup.add(gBody, gHead);
    this.ghostGroup.visible = false;
    this.worldGroup.add(this.ghostGroup);

    // Hinged 3D Double Doors
    for (const d of round.level.doors) {
      this.addDoorMesh(d, m);
    }

    // Interactive Environment Devices (Breakers, Speakers, DJ Booth, Overhead Disco Balls, Bar Wine Rack)
    const breakerBoxMat = new THREE.MeshStandardMaterial({ color: 0x4b5670, roughness: 0.38, metalness: 0.6 });
    const breakerLedMat = new THREE.MeshStandardMaterial({ color: 0xffdf45, emissive: 0xffc82b, emissiveIntensity: 1.8 });
    const speakerCabMat = new THREE.MeshStandardMaterial({ color: 0x26203a, roughness: 0.48, metalness: 0.3 });
    const speakerWooferMat = new THREE.MeshStandardMaterial({ color: 0xff5ec0, emissive: 0xff2a95, emissiveIntensity: 1.4 });
    for (const dev of round.level.devices) {
      const fg = this.floorGroups[dev.floor];
      const g = new THREE.Group();
      g.position.set(dev.x, 0, dev.z);
      if (dev.kind === "breaker") {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.28), breakerBoxMat);
        box.position.y = 1.5;
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.3), breakerLedMat);
        led.position.y = 1.6;
        g.add(box, led);
      } else if (dev.kind === "dj") {
        const deck = new THREE.Mesh(this.vipBox, m.doorWood);
        deck.scale.set(1.25, 1.1, 0.68);
        deck.position.y = 0.55;
        const eq = new THREE.Mesh(this.vipBox, m.neonPrimary);
        eq.scale.set(1.18, 0.14, 0.06);
        eq.position.set(0, 0.82, 0.34);
        const platterMat = new THREE.MeshStandardMaterial({
          color: 0x181d33,
          emissive: 0x4ef2ff,
          emissiveIntensity: 1.1,
          roughness: 0.25,
          metalness: 0.65,
        });
        for (const px of [-0.32, 0.32]) {
          const pl = new THREE.Mesh(this.vinylGeo, platterMat);
          pl.position.set(px, 1.14, 0);
          g.add(pl);
          this.djPlatters.push(pl);
        }
        g.add(deck, eq);
      } else if (dev.kind === "disco") {
        // Overhead droppable mirrored disco ball (uses pooled scene-level discoLight)
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), m.brass);
        rod.position.y = VIP_ROOM.ceiling - 0.35;
        const ball = new THREE.Mesh(this.discoGeo, m.mirror);
        ball.position.y = VIP_ROOM.ceiling - 0.78;
        ball.name = "discoBall";
        g.add(rod, ball);
        this.discoMeshes.set(dev.id, ball);
        this.discoDefs.push({
          devId: dev.id,
          floor: dev.floor,
          x: dev.x,
          z: dev.z,
          color: dev.floor === 2 ? 0xff5cc4 : 0x52f2ff,
        });
      } else if (dev.kind === "wine_rack") {
        // Illuminated collapsible Bar Wine Rack
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 1.8), m.doorWood);
        shelf.position.y = 1.1;
        g.add(shelf);
        const bottles = new THREE.InstancedMesh(this.bottleGeo, m.doorStaff, 30);
        const necks = new THREE.InstancedMesh(this.bottleNeckGeo, m.wornBrass, 30);
        g.add(bottles, necks);
        for (let r = 0; r < 3; r++) {
          const y = 0.29 + r * 0.62;
          const board = new THREE.Mesh(this.vipBox, m.wornBrass);
          board.scale.set(0.6, 0.065, 1.8);
          board.position.y = y;
          const light = new THREE.Mesh(this.vipBox, m.neonAccent);
          light.scale.set(0.61, 0.025, 1.81);
          light.position.y = y + 0.045;
          g.add(board, light);
          for (let i = 0; i < 10; i++) {
            const x = i < 5 ? 0.16 : -0.16;
            const z = (i % 5 - 2) * 0.32;
            const matrix = new THREE.Matrix4().makeScale(1.85, 1.3, 1.85);
            bottles.setMatrixAt(r * 10 + i, matrix.setPosition(x, y + 0.21, z));
            necks.setMatrixAt(r * 10 + i, matrix.setPosition(x, y + 0.41, z));
          }
        }
      } else {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.56), speakerCabMat);
        cab.position.y = 0.675;
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), speakerWooferMat);
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(0, 0.88, 0.28);
        const woofer2 = woofer.clone();
        woofer2.position.y = 0.42;
        g.add(cab, woofer, woofer2);
      }
      fg.add(g);
      this.deviceGroups.set(dev.id, g);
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

    // Real-Space S-Curve Stairs & Escalators (treads point along landingZ - z!)
    for (const st of round.level.stairs) {
      const fg = this.floorGroups[st.fromFloor];
      const dirZ = Math.sign(st.landingZ - st.z) || -1;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.14, 1.9),
        m.stairMetal,
      );
      pad.position.set(st.x, 0.07, st.z);
      fg.add(pad);

      for (let s = 0; s < 6; s++) {
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(1.72, 0.14, 0.42),
          st.isEscalator ? m.stairMetal : m.doorWood,
        );
        tread.position.set(st.x, -0.22 * (s + 1), st.z + dirZ * (0.65 + s * 0.36));
        fg.add(tread);
      }
      for (const side of [-0.9, 0.9]) {
        const rail = new THREE.Mesh(this.vipBox, m.lacquer);
        rail.scale.set(0.085, 0.88, 2.4);
        rail.position.set(st.x + side, 0.46, st.z + dirZ * 0.45);
        const cap = new THREE.Mesh(this.vipBox, m.brass);
        cap.scale.set(0.13, 0.085, 2.45);
        cap.position.set(rail.position.x, 0.93, rail.position.z);
        const line = new THREE.Mesh(this.vipBox, st.isEscalator ? m.neonPrimary : m.neonExit);
        line.scale.set(0.095, 0.045, 2.41);
        line.position.set(rail.position.x, 0.79, rail.position.z);
        fg.add(rail, cap, line);
      }
      const sign = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.62, 4),
        st.isEscalator && st.escalatorDir === 1 ? m.neonAccent : m.neonExit,
      );
      sign.rotation.x = Math.PI;
      sign.position.set(st.x, 2.45, st.z);
      sign.name = "stairBeacon";
      fg.add(sign);
    }

    // Score & Healing Pickups
    for (const item of round.items) {
      const mesh = createPickupMesh(item.id);
      mesh.position.set(item.x, item.floor * FLOOR_HEIGHT + 0.55, item.z);
      this.worldGroup.add(mesh);
      this.itemMeshes.set(item, mesh);
    }

    for (let i = 0; i < 3; i++) {
      const cm = createPickupMesh(17);
      cm.visible = false;
      this.worldGroup.add(cm);
      this.capMeshes.push(cm);
    }

    this.droppedShoeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.12, 0.44),
      new THREE.MeshStandardMaterial({
        color: 0xfff0b8,
        emissive: 0xffc83b,
        emissiveIntensity: 0.6,
      }),
    );
    this.droppedShoeMesh.visible = false;
    this.worldGroup.add(this.droppedShoeMesh);

    this.guideArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.58, 4),
      m.neonExit,
    );
    this.guideArrow.rotation.x = Math.PI / 2;
    this.worldGroup.add(this.guideArrow);

    this.trapMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.04, 0.4),
      new THREE.MeshStandardMaterial({
        color: 0xfff2c9,
        emissive: 0xffd27a,
        emissiveIntensity: 0.5,
      }),
    );
    this.trapMesh.visible = false;
    this.worldGroup.add(this.trapMesh);

    this.lureGroup = new THREE.Group();
    const billMat = new THREE.MeshStandardMaterial({
      color: 0x65ef7c,
      emissive: 0x2ec956,
      emissiveIntensity: 0.7,
    });
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.16), billMat);
      b.position.set(Math.cos(i) * 0.75, 0.06 + (i % 3) * 0.04, Math.sin(i) * 0.75);
      b.rotation.y = i * 0.8;
      this.lureGroup.add(b);
    }
    this.lureGroup.visible = false;
    this.worldGroup.add(this.lureGroup);

    // Actors (Hero, 6 Pursuers, 6 Friendly NPCs) + Combat Telegraph Rings
    for (const a of [round.p, ...round.enemies, ...round.cast]) {
      const rig = createCharacterRig(a.id);
      this.worldGroup.add(rig.root);
      const shadow = this.contactShadow(m, 0, 0, 0.35);
      shadow.position.y = 0.036;
      shadow.scale.y = 1;
      rig.root.add(shadow);
      this.actorRigs.set(a, Object.assign(rig, { footShadow: shadow }));
      void assetRegistry.attachModel(rig, a.id).then((ok) => {
        if (ok) this.warmGLB(`actor:${a.id}`, rig.body);
      });

      if (a !== round.p) {
        const tele = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.045, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.9 }),
        );
        tele.rotation.x = Math.PI / 2;
        tele.position.y = 1.25;
        tele.visible = false;
        rig.root.add(tele);
        this.actorTelegraphs.set(a, tele);
      }
    }

    // Pre-create initial props & trolleys so every floor's materials compile before frame 1
    for (const pr of round.props) {
      if (pr.state === "broken") continue;
      const gm = this.createWeaponMesh(pr.kind, !!pr.gold, false);
      this.worldGroup.add(gm);
      this.propMeshes.set(pr.id, { group: gm, kind: pr.kind });
    }
    for (const tr of round.trolleys) {
      const tm = this.createTrolleyMesh();
      this.worldGroup.add(tm);
      this.trolleyMeshes.set(tr.id, tm);
    }

    const py = round.worldY;
    this.camPos.set(round.p.x + 9, py + 12.5, round.p.z + 12.5);
    this.camLook.set(round.p.x, py + 1.0, round.p.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Enable the constant in-round light rig and queue non-blocking floor warmup
    this.setRoundLightsVisible(true);
    this.applyCeilingLights(round.p.floor, round.isBlackout);
    this.playerFill.intensity = round.isBlackout ? 0 : 0.48;
    this.phoneSpot.intensity = round.isBlackout ? 34 : 0;
    this.guardSpot.intensity = 0;
    this.guardSpot.position.set(0, -50, 0);
    this.guardSpotTarget.position.set(0, -55, 0);
    this.enqueueRoundWarmup();
  }

  private enqueueRoundWarmup() {
    // Prioritize Floor 1 (first stair destination), then Floor 0, then remaining world & FP hands
    this.enqueueWarmup(this.floorGroups[1]);
    this.enqueueWarmup(this.floorGroups[0]);
    this.enqueueWarmup(this.worldGroup);
    this.enqueueWarmup(this.camera);
  }

  private createTrolleyMesh(): THREE.Group {
    const tm = new THREE.Group();
    const brassMat = this.mats?.brass ?? this.weaponMat("trolley_brass", () => new THREE.MeshStandardMaterial({ color: 0xf2cf77, metalness: 0.82, roughness: 0.25 }));
    const woodMat = this.mats?.doorWood ?? this.weaponMat("trolley_wood", () => new THREE.MeshStandardMaterial({ color: 0x7a424d, roughness: 0.42 }));
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.98), woodMat);
    lower.position.y = 0.22;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 1.02), woodMat);
    upper.position.y = 0.76;
    for (const px of [-0.3, 0.3]) {
      for (const pz of [-0.44, 0.44]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.76, 8), brassMat);
        post.position.set(px, 0.44, pz);
        tm.add(post);
      }
    }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), brassMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.88, 0.46);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 10), brassMat);
    bucket.position.set(0, 0.9, -0.1);
    tm.add(lower, upper, handle, bucket);
    return tm;
  }

  private contactShadow(m: ClubMaterials, x: number, z: number, width: number) {
    const shadow = new THREE.Mesh(this.vipFace, m.contact);
    shadow.scale.set(width + 1.1, 1.95, 1);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.008, z);
    return shadow;
  }

  private makeSignMaterial(m: ClubMaterials, text: string, bg: string, fg: string) {
    return m.graphic(512, 112, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 512, 112);
      g.strokeStyle = fg;
      g.lineWidth = 5;
      g.strokeRect(6, 6, 500, 100);
      g.fillStyle = fg;
      g.textAlign = "center";
      g.font = "bold 44px sans-serif";
      g.fillText(text, 256, 72, 476);
    });
  }

  /** Tầng 3 VIP 303 & 3-Lane Neon Boulevard Landmarks (28x28m coordinates) */
  private buildVIP(floor: THREE.Group, m: ClubMaterials, bill: number, round: Round3D) {
    const room = VIP_ROOM;
    const group = this.vipFixtures;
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
    const cx = room.doorX; // 13.5
    const faceZ = room.doorZ + 0.52; // 19.52

    // VIP 303 luxury red carpet aisle & warm acoustic walls
    box(cx, 0.012, 23, 2.0, 0.02, 7.2, m.carpetRed);
    // VIP 303 Overhead Sign & Giant Illuminated Karaoke Screen
    sign(cx, 3.22, faceZ + 0.06, 1.9, 0.42, this.makeSignMaterial(m, "VIP  303", "#2b1322", "#ffe5a8"));
    box(10.78, 2.05, 19.62, 2.16, 1.29, 0.14, m.wornBrass);
    box(10.78, 2.05, 19.699, 2.12, 1.25, 0.024, m.lacquer);
    sign(
      10.78,
      2.05,
      19.72,
      2.04,
      1.16,
      m.graphic(512, 288, (g) => {
        g.save();
        g.scale(1, 288 / 256);
        drawSkyline(g);
        g.restore();
        g.fillStyle = "#120925a8";
        g.fillRect(0, 182, 512, 106);
        g.fillStyle = "#fff1cd";
        g.font = "bold 21px sans-serif";
        g.fillText("KARAOKE    /    VIP 303", 24, 36);
        g.font = "italic bold 41px Georgia, serif";
        g.fillText("Đêm Sài Gòn", 24, 231);
        g.fillStyle = "#ffffff55";
        g.fillRect(24, 254, 376, 5);
        g.fillStyle = "#ff739f";
        g.fillRect(24, 254, 258, 5);
        g.fillStyle = "#fff";
        g.font = "bold 21px monospace";
        g.fillText("03:03", 420, 263);
      }),
    );

    // Vietnamese Wayfinding Signage across Tầng 3
    const vip301Door = round.map === 1 || round.map === 4 ? 3.5 : 4.5;
    sign(vip301Door, 3.2, 18.44, 1.7, 0.36, this.makeSignMaterial(m, "VIP  301", "#2b1322", "#ffe5a8")).rotation.y = Math.PI;
    sign(22.5, 3.2, 18.44, 1.9, 0.36, this.makeSignMaterial(m, "KHO ĐÁ · LỐI NV", "#0b4a42", "#a8ffea")).rotation.y = Math.PI;
    sign(4.5, 3.2, 11.55, 1.75, 0.36, this.makeSignMaterial(m, "LỐI TẮT NV", "#0b4a42", "#a8ffea"));

    const stF2 = round.level.stairs.find((s) => s.fromFloor === 2 && !s.isEscalator)!;
    const escF2 = round.level.stairs.find((s) => s.fromFloor === 2 && s.isEscalator)!;
    const juncText = stF2.x < escF2.x ? "← CẦU THANG  |  THANG CUỐN →" : "← THANG CUỐN  |  CẦU THANG →";
    sign(13.5, 3.22, 11.56, 2.8, 0.42, this.makeSignMaterial(m, juncText, "#0a4f45", "#d4fff0"));
    sign(stF2.x, 3.15, 5.8, 2.0, 0.4, this.makeSignMaterial(m, "↓ CẦU THANG T2", "#0a4f45", "#66ffc2"));
    sign(escF2.x, 3.15, 5.8, 2.0, 0.4, this.makeSignMaterial(m, "↑ THANG CUỐN T2", "#471430", "#ff9ec4"));

    // Attach Bill Receipt Stand to VIP 303 glass table
    const table = floor.getObjectByName("vipBillTable");
    if (!table) return;
    const receipt = new THREE.Mesh(
      this.vipFace,
      m.graphic(384, 512, (g) => {
        g.fillStyle = "#fff4d6";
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
      }),
    );
    receipt.position.set(room.billX + 1.15, room.tableHeight + 0.24, room.billZ - 0.15);
    receipt.scale.set(0.38, 0.5, 1);
    receipt.rotation.set(-0.38, 0.35, 0, "YXZ");
    table.add(receipt);
  }

  /** Tầng 2 Open FPS Bar Arena & DJ Booth Signage (North -> South flow) */
  private buildFloor2Bar(floor: THREE.Group, m: ClubMaterials, round: Round3D) {
    const group = this.floor2Fixtures;
    floor.add(group);
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(this.vipBox, mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const sign = (x: number, y: number, z: number, w: number, h: number, text: string, bg: string, fg: string, flip = false) => {
      const mesh = new THREE.Mesh(this.vipFace, this.makeSignMaterial(m, text, bg, fg));
      mesh.scale.set(w, h, 1);
      mesh.position.set(x, y, z);
      if (flip) mesh.rotation.y = Math.PI;
      group.add(mesh);
      return mesh;
    };

    // Grand Central Bar Canopy (bar at x=11..16, z=13..14 -> center 13.5, 13.5)
    box(13.5, 3.25, 13.5, 6.4, 0.28, 2.4, m.doorWood);
    box(13.5, 3.1, 14.72, 6.2, 0.06, 0.06, m.neonAccent);
    box(13.5, 3.1, 12.28, 6.2, 0.06, 0.06, m.neonPrimary);
    for (const side of [-1, 1]) {
      sign(13.5 + side * 1.85, 3.25, 12.24, 2.12, 0.39, side === 1 ? "BAR TRUNG TÂM" : "TẦNG  2", "#261030", "#ffa8e6", true);
    }
    sign(13.5, 3.25, 14.76, 3.4, 0.44, "BAR  TRUNG  TÂM  ·  TẦNG 2", "#261030", "#ffa8e6", false);
    // North entry signage facing South (+z, flip=true so visible when arriving from North landing z=2!)
    sign(13.5, 3.2, 6.45, 2.8, 0.42, "↓  QUA BAR XUỐNG TẦNG 1  ↓", "#0a4f45", "#66ffc2", true);
    sign(21.5, 3.2, 6.45, 1.9, 0.36, "LỐI NHÂN VIÊN", "#0b4a42", "#a8ffea", true);

    // South descent signage facing North (visible as player crosses Bar Southward to z=22!)
    const stF1 = round.level.stairs.find((s) => s.fromFloor === 1 && !s.isEscalator)!;
    const escF1 = round.level.stairs.find((s) => s.fromFloor === 1 && s.isEscalator)!;
    sign(13.5, 3.2, 19.44, 2.6, 0.4, "↓  CẦU THANG & THANG CUỐN T1  ↓", "#0a4f45", "#66ffc2", true);
    sign(stF1.x, 3.15, 21.4, 2.0, 0.4, "↓ CẦU THANG T1", "#0a4f45", "#66ffc2", true);
    sign(escF1.x, 3.15, 21.4, 2.1, 0.4, "↓ THANG CUỐN (TĂNG TỐC)", "#083c54", "#6ef4ff", true);
  }

  /** Tầng 1 Grand Marble Atrium Lobby, Reception & Rain-Lit Saigon Street EXIT */
  private buildFloor1Lobby(floor: THREE.Group, m: ClubMaterials) {
    const group = this.floor1Fixtures;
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

    // Grand Lobby Foyer Sign
    sign(13.5, 3.22, 20.56, 2.8, 0.44, this.makeSignMaterial(m, "↑  ĐẠI SẢNH  ·  LỐI RA EXIT  ↑", "#084d3a", "#78ffca"));

    // Reception Desk Signage & POS (desk at x=21..25, z=4..5)
    sign(23, 3.15, 5.58, 2.6, 0.38, this.makeSignMaterial(m, "LỄ TÂN  ·  THU NGÂN", "#261822", "#ffe8a8"));
    box(23, 1.48, 4.6, 0.46, 0.36, 0.16, m.wornBrass);
    box(23, 1.48, 4.7, 0.38, 0.26, 0.02, m.neonExit);

    // Grand 4m Glass EXIT Frame (x=12..15, z=0)
    for (const gx of [11.4, 15.6]) {
      box(gx, 1.85, 0.14, 0.2, 3.7, 0.24, m.brass);
    }
    const exitSign = sign(
      13.5,
      3.25,
      0.55,
      3.4,
      0.52,
      this.makeSignMaterial(m, "LỐI RA  ·  EXIT", "#064736", "#8affd4"),
    );
    exitSign.name = "lobbyExitSign";
    box(12.4, 1.55, 0.1, 1.65, 3.1, 0.05, m.glass);
    box(14.6, 1.55, 0.1, 1.65, 3.1, 0.05, m.glass);

    // Rain-lit Saigon night street mural visible through the 4m glass EXIT
    const street = sign(
      13.5,
      1.9,
      -3.2,
      10.5,
      4.4,
      m.graphic(512, 256, drawSkyline),
    );
    street.name = "rainStreetBackdrop";
  }

  /** Symmetrical Double Hinged 3D Doors (2m wide for smooth FPS combat & door kicks!) */
  private addDoorMesh(d: Door3D, m: ClubMaterials) {
    const fg = this.floorGroups[d.floor];
    const mat = d.isStaff ? m.doorStaff : m.doorWood;
    const leafW = d.width >= 2 ? 0.96 : 0.94;
    const leafH = 2.85;
    const panels: THREE.Mesh[] = [];

    const makeLeaf = (pivotX: number, signDir: 1 | -1) => {
      const piv = new THREE.Group();
      piv.position.set(pivotX, 0, d.z);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.12), mat);
      leaf.position.set(signDir * (leafW / 2), leafH / 2, 0);
      leaf.castShadow = true;
      panels.push(leaf);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.14), m.brass);
      plate.position.set(signDir * (leafW - 0.12), 1.12, 0);
      const leverF = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.05), m.brass);
      leverF.position.set(signDir * (leafW - 0.18), 1.14, 0.09);
      const leverB = leverF.clone();
      leverB.position.z = -0.09;
      piv.add(leaf, plate, leverF, leverB);
      fg.add(piv);
      return piv;
    };

    // Transom lintel above doorway so ceiling walls connect seamlessly
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(d.width + 0.1, VIP_ROOM.ceiling - leafH, 1.0),
      m.wall,
    );
    lintel.position.set(d.x, leafH + (VIP_ROOM.ceiling - leafH) / 2, d.z);
    lintel.name = "lintel:" + d.id;
    fg.add(lintel);

    if (d.width >= 2) {
      const left = makeLeaf(d.x - 0.98, 1);
      const right = makeLeaf(d.x + 0.98, -1);
      left.rotation.y = d.angle;
      right.rotation.y = -d.angle;
      this.doorVisuals.set(d.id, { left, right, panels, lintel });
    } else {
      const left = makeLeaf(d.x - 0.48, 1);
      left.rotation.y = d.angle;
      this.doorVisuals.set(d.id, { left, panels, lintel });
    }
  }

  /** Rich Procedural PBR Mesh for ALL 12 KTV Weapons (used both on ground AND in FP Viewmodel!) */
  private createWeaponMesh(kind: PropKind, gold = false, isViewmodel = false): THREE.Group {
    const g = new THREE.Group();
    if (kind === "mic") {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.028, 0.34, 10),
        this.weaponMat(`mic_h_${gold ? 1 : 0}`, () =>
          new THREE.MeshStandardMaterial({
            color: gold ? 0xf5c842 : 0x2a243d,
            metalness: 0.78,
            roughness: 0.22,
          }),
        ),
      );
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.088, 12, 12),
        this.weaponMat(`mic_b_${gold ? 1 : 0}`, () =>
          new THREE.MeshStandardMaterial({
            color: gold ? 0xffe45c : 0xe4e8f5,
            emissive: gold ? 0xffae19 : 0x3cecff,
            emissiveIntensity: gold ? 0.85 : 0.4,
            metalness: 0.88,
            roughness: 0.2,
          }),
        ),
      );
      bulb.position.y = 0.21;
      g.add(handle, bulb);
      if (isViewmodel) g.rotation.set(-0.35, 0, -0.15);
    } else if (kind === "flower_pot") {
      // Terracotta ceramic pot + lush green tropical leaves!
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.15, 0.32, 12),
        this.weaponMat("pot_body", () =>
          new THREE.MeshStandardMaterial({
            color: 0xd96b38,
            emissive: 0x451a08,
            emissiveIntensity: 0.3,
            roughness: 0.65,
          }),
        ),
      );
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.23, 0.06, 12),
        this.weaponMat("pot_rim", () => new THREE.MeshStandardMaterial({ color: 0xe87d48, roughness: 0.6 })),
      );
      rim.position.y = 0.15;
      const leafMat = this.weaponMat("pot_leaf", () =>
        new THREE.MeshStandardMaterial({
          color: 0x35c962,
          emissive: 0x104d24,
          emissiveIntensity: 0.35,
          roughness: 0.5,
        }),
      );
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 5), leafMat);
        leaf.position.set(Math.cos(ang) * 0.1, 0.3, Math.sin(ang) * 0.1);
        leaf.rotation.set(Math.sin(ang) * 0.55, ang, -Math.cos(ang) * 0.55);
        g.add(leaf);
      }
      g.add(pot, rim);
    } else if (kind === "beer_bottle" || kind === "broken_bottle") {
      const glassMat = this.weaponMat(`bottle_${kind}`, () =>
        new THREE.MeshStandardMaterial({
          color: kind === "broken_bottle" ? 0x5eff9a : 0x2ed466,
          emissive: kind === "broken_bottle" ? 0x1fa855 : 0x105c2b,
          emissiveIntensity: kind === "broken_bottle" ? 0.7 : 0.35,
          roughness: 0.12,
          metalness: 0.15,
        }),
      );
      const bodyH = kind === "broken_bottle" ? 0.14 : 0.28;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, bodyH, 10), glassMat);
      body.position.y = kind === "broken_bottle" ? 0.08 : 0;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 0.16, 10), glassMat);
      neck.position.y = 0.2;
      g.add(body, neck);
      if (kind === "broken_bottle") {
        // Jagged bright shard spikes at the broken base!
        const shardMat = this.weaponMat("bottle_shard", () => new THREE.MeshBasicMaterial({ color: 0xb8ffda }));
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 4), shardMat);
          sp.rotation.x = Math.PI;
          sp.position.set(Math.cos(ang) * 0.04, -0.02, Math.sin(ang) * 0.04);
          g.add(sp);
        }
      }
    } else if (kind === "bar_stool") {
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.22, 0.1, 14),
        this.weaponMat("stool_seat", () => new THREE.MeshStandardMaterial({ color: 0xc92858, roughness: 0.6 })),
      );
      seat.position.y = 0.28;
      const legMat = this.weaponMat("stool_leg", () => new THREE.MeshStandardMaterial({ color: 0xf0c966, metalness: 0.85, roughness: 0.25 }));
      for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), legMat);
        leg.position.set(lx, 0, lz);
        g.add(leg);
      }
      g.add(seat);
    } else if (kind === "mic_stand") {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, 0.92, 8),
        this.weaponMat("mstand_pole", () => new THREE.MeshStandardMaterial({ color: 0xccd8eb, metalness: 0.85, roughness: 0.22 })),
      );
      pole.position.y = 0.25;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12),
        this.weaponMat("mstand_base", () => new THREE.MeshStandardMaterial({ color: 0x262436, metalness: 0.6, roughness: 0.35 })),
      );
      base.position.y = -0.2;
      const micHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 10),
        this.weaponMat("mstand_head", () => new THREE.MeshStandardMaterial({ color: 0xffdf45, emissive: 0xffa600, emissiveIntensity: 0.6, metalness: 0.8 })),
      );
      micHead.position.set(0, 0.72, -0.06);
      g.add(pole, base, micHead);
    } else if (kind === "extinguisher") {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.44, 12),
        this.weaponMat("ext_tank", () =>
          new THREE.MeshStandardMaterial({
            color: 0xe6293b,
            emissive: 0x5c0a12,
            emissiveIntensity: 0.35,
            roughness: 0.3,
            metalness: 0.4,
          }),
        ),
      );
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.05, 0.14, 8),
        this.weaponMat("ext_nozzle", () => new THREE.MeshStandardMaterial({ color: 0x22222e, roughness: 0.5 })),
      );
      nozzle.position.set(0.06, 0.26, 0);
      nozzle.rotation.z = -0.5;
      g.add(tank, nozzle);
    } else if (kind === "baton") {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 0.62, 10),
        this.weaponMat("baton_rod", () =>
          new THREE.MeshStandardMaterial({
            color: 0x25324a,
            emissive: 0x2496ff,
            emissiveIntensity: 0.45,
            metalness: 0.7,
            roughness: 0.25,
          }),
        ),
      );
      rod.position.y = 0.2;
      const tip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.1, 10),
        this.weaponMat("baton_tip", () => new THREE.MeshStandardMaterial({ color: 0x63fcff, emissive: 0x3cecff, emissiveIntensity: 1.2 })),
      );
      tip.position.y = 0.48;
      g.add(rod, tip);
    } else if (kind === "beer_bucket") {
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.36, 12),
        this.weaponMat("bucket_metal", () => new THREE.MeshStandardMaterial({ color: 0xd8e4f5, roughness: 0.22, metalness: 0.82 })),
      );
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.34, 8),
        this.weaponMat("bucket_bottle", () => new THREE.MeshStandardMaterial({ color: 0x3bd46b, emissive: 0x166832, emissiveIntensity: 0.45, roughness: 0.15 })),
      );
      bottle.position.set(0.06, 0.18, 0);
      bottle.rotation.z = -0.2;
      g.add(bucket, bottle);
    } else if (kind === "fruit_tray") {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.26, 0.08, 14),
        this.weaponMat("tray_plate", () => new THREE.MeshStandardMaterial({ color: 0xf4cf72, roughness: 0.28, metalness: 0.7 })),
      );
      const melon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        this.weaponMat("tray_melon", () => new THREE.MeshStandardMaterial({ color: 0xff5a7a, emissive: 0x70152a, emissiveIntensity: 0.4 })),
      );
      melon.position.set(0, 0.12, 0);
      g.add(plate, melon);
    } else if (kind === "shisha") {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 0.36, 12),
        this.weaponMat("shisha_base", () => new THREE.MeshStandardMaterial({ color: 0xb26eff, emissive: 0x6c2ec2, emissiveIntensity: 0.55, roughness: 0.2 })),
      );
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8),
        this.weaponMat("shisha_stem", () => new THREE.MeshStandardMaterial({ color: 0xf4c857, metalness: 0.85, roughness: 0.2 })),
      );
      stem.position.y = 0.28;
      g.add(base, stem);
    } else {
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.22, 0.28),
        this.weaponMat("towel_basket", () => new THREE.MeshStandardMaterial({ color: 0xfff5e4, emissive: 0x665540, emissiveIntensity: 0.3, roughness: 0.7 })),
      );
      g.add(basket);
    }

    if (!isViewmodel) {
      // Subtle glowing pickup halo ring so auto-pickup weapons pop clearly on every floor
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 18),
        this.weaponMat(`prop_ring_${gold ? 1 : 0}`, () =>
          new THREE.MeshBasicMaterial({
            color: gold ? 0xffe45c : 0xffdf45,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          }),
        ),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.24;
      ring.name = "propRing";
      g.add(ring);
    }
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
      } else if (ev.kind === "disco_drop") {
        const ball = this.discoMeshes.get(ev.deviceId);
        if (ball) ball.position.y = 0.36;
      } else if (ev.kind === "shake" && !this.reducedMotion) {
        this.shakeTimer = Math.max(this.shakeTimer, ev.ms / 1000);
        this.shakePower = Math.max(this.shakePower, ev.power * 35);
      } else if (ev.kind === "burst" && !this.reducedMotion) {
        const count = ev.count ?? 10;
        const mat = new THREE.MeshBasicMaterial({ color: ev.color });
        for (let i = 0; i < count; i++) {
          const mesh = new THREE.Mesh(this.particleGeo, mat);
          const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
          mesh.position.set(ev.x + Math.cos(ang) * 0.35, ev.floor * FLOOR_HEIGHT + 0.65, ev.z + Math.sin(ang) * 0.35);
          this.worldGroup.add(mesh);
          const spd = 2.2 + Math.random() * 3.2;
          const max = 0.36 + Math.random() * 0.22;
          this.particles.push({
            mesh,
            vx: Math.cos(ang) * spd,
            vy: 2.1 + Math.random() * 2.2,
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
        this.waves.push({ mesh, maxR: ev.kind === "dj_drop" ? 6.5 : 2.8, life: 0.52, max: 0.52 });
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

  projectToScreen(floor: number, x: number, yOff: number, z: number) {
    const v = new THREE.Vector3(x, floor * FLOOR_HEIGHT + yOff, z);
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1 && v.z > -1,
    };
  }

  setReducedMotion(enabled: boolean) {
    this.reducedMotion = enabled;
    if (enabled) this.shakeTimer = 0;
  }

  setFirstPerson(enabled: boolean) {
    this.firstPerson = enabled;
    this.ambientLight.intensity = 1.65;
    this.dirLight.intensity = 1.35;
    this.updateProjection();
  }

  private updateProjection() {
    this.camera.fov = this.firstPerson
      ? THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.49 / this.camera.aspect)), 76, 94)
      : 36;
    this.camera.near = this.firstPerson ? 0.04 : 0.5;
    this.camera.updateProjectionMatrix();
  }

  update(round: Round3D, dt: number, ix: number, iz: number, pitch = 0, chargeRatio = 0) {
    const t = round.t;
    const p = round.p;

    this.vipFixtures.visible = this.firstPerson && p.floor === 2;
    this.floor2Fixtures.visible = this.firstPerson && p.floor === 1;
    this.floor1Fixtures.visible = this.firstPerson && p.floor === 0;
    this.ceiling.visible = this.firstPerson && !p.stairTransit;
    this.ceiling.position.set((GRID_W - 1) / 2, p.floor * FLOOR_HEIGHT + VIP_ROOM.ceiling, (GRID_D - 1) / 2);

    // 1. Multi-floor visibility
    const transit = p.stairTransit;
    for (let f = 0; f < FLOORS; f++) {
      this.floorGroups[f].visible = this.firstPerson
        ? f === p.floor || (!!transit && (f === transit.fromFloor || f === transit.toFloor))
        : f <= p.floor || (!!transit && f === transit.fromFloor);
    }

    // Keep the low-poly silhouette beyond the near seating area.
    for (const fe of this.furnitureEntries) {
      const distance = Math.hypot(fe.x - p.x, fe.z - p.z);
      fe.group.visible = !fe.group.userData.broken &&
        (!this.firstPerson || (fe.floor === p.floor && distance < 22));
      if (!fe.group.visible || !fe.model) continue;
      const near = distance < (fe.model.visible ? 8.5 : 7.5);
      fe.model.visible = near;
      fe.fallback.visible = !near;
    }

    this.wallEntries.forEach((batch, f) => batch.update(!this.firstPerson && f === p.floor, p.x, p.z));

    // 3. Double Hinged Doors animation
    for (const d of round.level.doors) {
      const vis = this.doorVisuals.get(d.id);
      if (!vis) continue;
      // Continue the wall cut through doorways. Keep the handles and moving
      // panel silhouettes so an open and a closed route still look different.
      const fade = !this.firstPerson && d.floor === p.floor && d.z >= p.z - 1 &&
        d.z <= p.z + 5.2 && d.x >= p.x - 2.6 && d.x <= p.x + 5.2;
      vis.lintel.visible = !fade;
      if (this.mats) {
        for (const panel of vis.panels) {
          panel.material = fade ? this.mats.wallCutaway : d.isStaff ? this.mats.doorStaff : this.mats.doorWood;
          panel.castShadow = !fade;
        }
      }
      let rattle =
        d.state === "slammed" && d.lockedUntil > t && !this.reducedMotion
          ? Math.sin(t * 42) * 0.04
          : 0;
      if (d.id === "d_2_13_19" && t < 2.2 && !this.reducedMotion && d.state === "open") {
        const knockPulse = Math.max(0, Math.sin(t * 14)) * (1 - t / 2.2);
        rattle += knockPulse * 0.045;
      }
      vis.left.rotation.y = d.angle + rattle;
      if (vis.right) vis.right.rotation.y = -(d.angle + rattle);
    }

    // 3b. Disco balls, DJ platters & rain
    const spinSpd = round.djDropUntil > t || round.isHypeOverdrive ? 5.2 : 1.5;
    for (const [devId, ball] of this.discoMeshes) {
      const dev = round.level.devices.find((d) => d.id === devId);
      if (!this.reducedMotion && !dev?.used) ball.rotation.y += dt * spinSpd;
    }
    const floorDisco = this.discoDefs.find((d) => d.floor === p.floor);
    const floorDiscoDev = floorDisco
      ? round.level.devices.find((d) => d.id === floorDisco.devId)
      : undefined;
    if (floorDisco && !round.isBlackout && !floorDiscoDev?.used) {
      this.discoLight.position.set(floorDisco.x, floorDisco.floor * FLOOR_HEIGHT + 2.7, floorDisco.z);
      this.discoLight.color.setHex(floorDisco.color);
      this.discoLight.intensity = round.djDropUntil > t ? 10 : 4.5;
    } else {
      this.discoLight.intensity = 0;
    }
    if (!this.reducedMotion) {
      for (const pl of this.djPlatters) pl.rotation.y += dt * (round.djDropUntil > t ? 9 : 2.8);
      if (p.floor === 0) {
        for (const drop of this.rainDrops) {
          drop.position.y -= dt * 7.2;
          if (drop.position.y < 0.1) drop.position.y = 3.5;
        }
      }
    }

    // 3c. Ghost Runner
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

    // 4. Keep wayfinding on emergency power while the warm fixtures go out.
    const blackout = round.isBlackout;
    this.scene.environmentIntensity = blackout ? 0.09 : 0.65;
    if (this.mats) {
      this.mats.ledWhite.emissiveIntensity = blackout ? 0 : 1.9;
      this.mats.halo.visible = !blackout;
      this.mats.mirror.emissiveIntensity = blackout ? 0 : 0.7;
    }
    this.ambientLight.intensity = blackout ? 0.18 : 0.64;
    this.dirLight.intensity = blackout ? 0.08 : this.firstPerson ? 0.52 : 1.15;
    this.applyCeilingLights(p.floor, blackout);
    this.playerFill.intensity = blackout ? 0 : 0.48;
    this.playerFill.position.set(p.x, round.worldY + 1.85, p.z);

    this.phoneSpot.intensity = blackout ? 34 : 0;
    if (blackout) {
      const py = round.worldY + 1.55;
      this.phoneSpot.position.set(p.x, py, p.z);
      this.phoneSpotTarget.position.set(
        p.x + Math.sin(p.yaw) * 7.0,
        round.worldY + 0.6 + Math.sin(pitch) * 4.0,
        p.z + Math.cos(p.yaw) * 7.0,
      );
    }

    // Active Guard flashlight on current floor (modulate intensity/position only — never toggle .visible!)
    const activeGuard = round.enemies.find(
      (e) =>
        e.role === "guard" &&
        e.active &&
        e.koUntil <= t &&
        e.until <= t &&
        round.guardBlindUntil <= t &&
        e.floor === p.floor,
    );
    if (activeGuard) {
      const gy = activeGuard.floor * FLOOR_HEIGHT + 1.35;
      this.guardSpot.intensity = 12;
      this.guardSpot.position.set(activeGuard.x, gy, activeGuard.z);
      this.guardSpotTarget.position.set(
        activeGuard.x + Math.sin(activeGuard.yaw) * 6.5,
        activeGuard.floor * FLOOR_HEIGHT,
        activeGuard.z + Math.cos(activeGuard.yaw) * 6.5,
      );
      this.guardSpot.color.setHex(round.guardAlertUntil > t ? 0xff4566 : 0xffe988);
    } else {
      this.guardSpot.intensity = 0;
      this.guardSpot.position.set(0, -50, 0);
      this.guardSpotTarget.position.set(0, -55, 0);
    }

    // 5. Actors (including K.O. flat-on-floor pose, Attack Windup Telegraph & Guard Block Aura!)
    for (const [a, rig] of this.actorRigs) {
      const show = a.active && (this.firstPerson ? a !== p && a.floor === p.floor : a.floor <= p.floor);
      rig.root.visible = show;
      if (!show) continue;
      rig.root.position.set(a.x, a.floor * FLOOR_HEIGHT + a.yOffset, a.z);
      if (rig.detail) {
        const { mesh, near, far } = rig.detail;
        const limit = mesh.geometry === near ? 6.5 : 5.5;
        const close = this.firstPerson && (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < limit ** 2;
        mesh.geometry = close ? near : far;
      }
      rig.footShadow.visible = !a.stairTransit;
      rig.footShadow.position.y = 0.036 - a.yOffset;
      if (a.role !== "hero" && a.role !== "npc" && dt > 0 && a.koUntil <= t) {
        let diff = a.yaw - rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.root.rotation.y += diff * (1 - Math.exp(-12 * dt));
      } else {
        rig.root.rotation.y = a.yaw;
      }

      const isKO = a.koUntil > t;
      const stunned = !isKO && a.role !== "hero" && a.until > t;
      let anim: AnimState = a.moving ? "Run" : "Idle";
      if (a === p) {
        if (round.vaultEnd > t) anim = "Vault";
        else if (round.slide > t) anim = "Slip";
        else if (round.meleeAnimUntil > t) anim = "Slam";
      } else if (isKO) {
        anim = "Slip";
      } else if (stunned) {
        anim = "Stunned";
      } else if (a.attackWindupUntil > t) {
        anim = "Slam";
      } else if (a.role === "npc" && a.panicUntil > t) {
        anim = "Panic";
      }

      updateRigAnimation(rig, anim, dt, a.moving && !isKO, t, a.id, this.reducedMotion);

      // Smooth K.O. knockdown posture (lies flat on the floor with orbiting dizzy stars!)
      if (a !== p) {
        const targetRotX = isKO ? -Math.PI / 2 : 0;
        const targetBodyY = isKO ? 0.24 : 0;
        rig.body.rotation.x += (targetRotX - rig.body.rotation.x) * Math.min(1, dt * 10);
        rig.body.position.y += (targetBodyY - rig.body.position.y) * Math.min(1, dt * 10);
      } else {
        rig.rightShoe.visible = !round.missingShoe;
        rig.apron.visible = round.apron > t;
        rig.body.rotation.z =
          !rig.glbLoaded && round.slide > t
            ? 0.9
            : round.missingShoe && a.moving && !this.reducedMotion
              ? Math.sin(t * 14) * 0.12
              : 0;
      }

      // Show dizzy stars for BOTH stunned AND knocked-out actors (even in FPS!)
      rig.stunStars.visible = stunned || isKO;
      if (rig.stunStars.visible) {
        rig.stunStars.position.y = isKO ? 0.65 : 1.98;
        rig.stunStars.rotation.y = t * (isKO ? 3.2 : 5.5);
      }

      // Telegraph halo for incoming enemy attack (red-gold pulse -> Perfect Counter!) or Guard Block (cyan shield!)
      const tele = this.actorTelegraphs.get(a);
      if (tele) {
        if (!isKO && a.attackWindupUntil > t) {
          tele.visible = true;
          (tele.material as THREE.MeshBasicMaterial).color.setHex(0xff3858);
          tele.scale.setScalar(1.0 + Math.sin(t * 36) * 0.22);
        } else if (!isKO && a.blockingUntil > t) {
          tele.visible = true;
          (tele.material as THREE.MeshBasicMaterial).color.setHex(0x63fcff);
          tele.scale.setScalar(1.15);
        } else {
          tele.visible = false;
        }
      }

      // Ground ring (subtle even in FP for combat readability; hidden when KO)
      rig.ring.visible = !isKO && (a.role !== "npc" || (!a.used && a.panicUntil <= t));
    }

    // 5b. Devices
    for (const dev of round.level.devices) {
      const g = this.deviceGroups.get(dev.id);
      if (!g || dev.kind === "disco") continue;
      if (dev.kind === "wine_rack") {
        g.scale.set(1, dev.used ? 0.2 : 1, 1);
      } else {
        g.scale.setScalar(dev.used ? 0.82 : 1);
        g.rotation.z = dev.used ? 0.18 : 0;
      }
    }

    // 5c. Dynamically Sync Ground / Thrown / Held Props (supports runtime drops & bottle->broken_bottle!)
    for (const pr of round.props) {
      let entry = this.propMeshes.get(pr.id);
      if (entry && entry.kind !== pr.kind) {
        this.worldGroup.remove(entry.group);
        this.disposeGroupChildren(entry.group);
        this.propMeshes.delete(pr.id);
        entry = undefined;
      }
      if (!entry && pr.state !== "broken") {
        const gm = this.createWeaponMesh(pr.kind, !!pr.gold, false);
        this.worldGroup.add(gm);
        entry = { group: gm, kind: pr.kind };
        this.propMeshes.set(pr.id, entry);
      }
      if (!entry) continue;
      const pm = entry.group;
      const hideInFP = this.firstPerson && (pr.state === "held" || pr.state === "stowed");
      const show =
        !hideInFP &&
        pr.state !== "broken" &&
        pr.state !== "stowed" &&
        (this.firstPerson ? pr.floor === p.floor : pr.floor <= p.floor);
      pm.visible = show;
      if (!show) continue;
      const ring = pm.getObjectByName("propRing");
      if (ring) ring.visible = pr.state === "ground";
      if (pr.state === "ground") {
        const bob = this.reducedMotion ? 0 : Math.sin(t * 3.5 + pr.x) * 0.06;
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + 0.34 + bob, pr.z);
        pm.rotation.set(0, t * 1.3, 0);
      } else if (pr.state === "held") {
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + pr.yOffset, pr.z);
        pm.rotation.set(0, p.yaw, 0);
      } else if (pr.state === "thrown") {
        pm.position.set(pr.x, pr.floor * FLOOR_HEIGHT + pr.yOffset, pr.z);
        pm.rotation.x += dt * 13;
        pm.rotation.y += dt * 9;
      }
    }

    // 5d. Dynamically Sync Healing Drops (from KO'd enemies & NPCs!)
    for (const hd of round.healDrops) {
      let hm = this.healMeshes.get(hd.id);
      if (!hm && !hd.used) {
        hm = new THREE.Group();
        const crossMat = new THREE.MeshStandardMaterial({
          color: 0x56ffb6,
          emissive: 0x26e690,
          emissiveIntensity: 1.2,
          roughness: 0.2,
        });
        const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.1), crossMat);
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.1), crossMat);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.38, 16),
          new THREE.MeshBasicMaterial({ color: 0x56ffb6, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.32;
        hm.add(bar1, bar2, ring);
        this.worldGroup.add(hm);
        this.healMeshes.set(hd.id, hm);
      }
      if (hm) {
        hm.visible = !hd.used && (this.firstPerson ? hd.floor === p.floor : hd.floor <= p.floor);
        if (hm.visible) {
          const bob = this.reducedMotion ? 0 : Math.sin(t * 4.2 + hd.x) * 0.08;
          hm.position.set(hd.x, hd.floor * FLOOR_HEIGHT + 0.45 + bob, hd.z);
          hm.rotation.y = t * 2.4;
        }
      }
    }

    // Throw reticle (visible in 45° diorama when holding weapon)
    if (!this.firstPerson && round.heldProp) {
      const aim = round.getThrowTarget(pitch);
      this.aimReticle.visible = true;
      this.aimReticle.position.set(aim.x, p.floor * FLOOR_HEIGHT + 0.08, aim.z);
      (this.aimReticle.material as THREE.MeshBasicMaterial).color.setHex(
        aim.locked ? 0xff4e88 : 0xffdf45,
      );
      this.aimReticle.scale.setScalar(1 + Math.sin(t * 10) * 0.1);
    } else {
      this.aimReticle.visible = false;
    }

    // Sync Hazards (puddles, shisha smoke & fire-extinguisher foam!)
    const activeHazIds = new Set(round.hazards.map((h) => h.id));
    for (const [id, mesh] of this.hazardMeshes) {
      if (!activeHazIds.has(id)) {
        this.worldGroup.remove(mesh);
        this.disposeGroupChildren(mesh);
        this.hazardMeshes.delete(id);
      }
    }
    for (const h of round.hazards) {
      let hm = this.hazardMeshes.get(h.id);
      if (!hm) {
        hm = new THREE.Group();
        if (h.kind === "puddle") {
          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(h.radius, h.radius, 0.03, 22),
            new THREE.MeshStandardMaterial({
              color: 0x5be3ff,
              emissive: 0x1b7fa3,
              emissiveIntensity: 0.55,
              roughness: 0.08,
              transparent: true,
              opacity: 0.74,
            }),
          );
          disc.position.y = 0.02;
          hm.add(disc);
        } else {
          const isFoam = h.kind === "foam";
          const smMat = new THREE.MeshStandardMaterial({
            color: isFoam ? 0xf5fbff : 0xe4d4ff,
            emissive: isFoam ? 0x99b8d4 : 0x7b4ec7,
            emissiveIntensity: isFoam ? 0.5 : 0.4,
            transparent: true,
            opacity: isFoam ? 0.62 : 0.48,
            roughness: 0.85,
          });
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const puff = new THREE.Mesh(new THREE.SphereGeometry(isFoam ? 1.15 : 0.95, 10, 8), smMat);
            puff.position.set(Math.cos(ang) * 1.1, 0.9 + (k % 2) * 0.35, Math.sin(ang) * 1.1);
            hm.add(puff);
          }
        }
        this.worldGroup.add(hm);
        this.hazardMeshes.set(h.id, hm);
      }
      hm.visible = this.firstPerson ? h.floor === p.floor : h.floor <= p.floor;
      hm.position.set(h.x, h.floor * FLOOR_HEIGHT, h.z);
      if (h.kind === "puddle") {
        const disc = hm.children[0] as THREE.Mesh | undefined;
        const mat = disc?.material as THREE.MeshStandardMaterial | undefined;
        if (mat) {
          if (h.electrified) {
            const flash = Math.sin(t * 36) > 0;
            mat.color.setHex(flash ? 0xfff066 : 0x63fcff);
            mat.emissive.setHex(flash ? 0xffd028 : 0x24d8ff);
            mat.emissiveIntensity = 1.8;
          } else if (h.icedStair) {
            mat.color.setHex(0xb8f6ff);
            mat.emissive.setHex(0x4ac8ff);
            mat.emissiveIntensity = 0.9;
          }
        }
      } else if (!this.reducedMotion) {
        hm.rotation.y = t * 0.7;
      }
    }

    // Sync Service Trolleys
    const activeTrIds = new Set(round.trolleys.map((tr) => tr.id));
    for (const [id, mesh] of this.trolleyMeshes) {
      if (!activeTrIds.has(id)) {
        this.worldGroup.remove(mesh);
        this.disposeGroupChildren(mesh);
        this.trolleyMeshes.delete(id);
      }
    }
    for (const tr of round.trolleys) {
      let tm = this.trolleyMeshes.get(tr.id);
      if (!tm) {
        tm = this.createTrolleyMesh();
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
      mesh.visible = !item.used && (this.firstPerson ? item.floor === p.floor : item.floor <= p.floor);
      if (mesh.visible && !this.reducedMotion) {
        mesh.rotation.y = t * 2.2 + item.x;
        mesh.position.y = item.floor * FLOOR_HEIGHT + 0.55 + Math.sin(t * 4 + item.z) * 0.12;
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
    this.droppedShoeMesh.visible = !!round.droppedShoe && round.droppedShoe.floor <= p.floor;
    if (round.droppedShoe) {
      this.droppedShoeMesh.position.set(
        round.droppedShoe.x,
        round.droppedShoe.floor * FLOOR_HEIGHT + 0.08,
        round.droppedShoe.z,
      );
    }

    this.trapMesh.visible = !!round.billTrap && round.billTrapUntil > t && round.billTrap.floor <= p.floor;
    if (round.billTrap) {
      this.trapMesh.position.set(round.billTrap.x, round.billTrap.floor * FLOOR_HEIGHT + 0.04, round.billTrap.z);
    }

    this.lureGroup.visible = round.lure > t && round.lurePos.floor <= p.floor;
    if (this.lureGroup.visible) {
      this.lureGroup.position.set(round.lurePos.x, round.lurePos.floor * FLOOR_HEIGHT, round.lurePos.z);
      this.lureGroup.rotation.y = t * 1.6;
    }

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
      this.camPos.set(p.x + 9, round.worldY + 12.5, p.z + 12.5);
      this.camLook.set(p.x, round.worldY + 0.9, p.z);
      this.camera.position.set(p.x, round.worldY + 1.62, p.z);
      if (this.shakeTimer > 0 && !this.reducedMotion) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        this.camera.position.x += (Math.random() - 0.5) * this.shakePower * 0.25;
        this.camera.position.y += (Math.random() - 0.5) * this.shakePower * 0.25;
      }
      const boosted =
        !this.reducedMotion &&
        (round.dash > t || round.boost > t || round.vaultBoostUntil > t || round.djDropUntil > t || round.isHypeOverdrive);
      const targetFovOff = boosted ? 6.5 : 0;
      if (Math.abs(targetFovOff - this.fpDynamicFovOffset) > 0.05) {
        this.fpDynamicFovOffset += (targetFovOff - this.fpDynamicFovOffset) * Math.min(1, dt * 9);
        const baseFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.49 / this.camera.aspect)), 76, 94);
        this.camera.fov = baseFov + this.fpDynamicFovOffset;
        this.camera.updateProjectionMatrix();
      }
      const strafeDot = -ix * Math.cos(p.yaw) + iz * Math.sin(p.yaw);
      const drunkSway = round.heat.drunk && !this.reducedMotion ? Math.sin(t * 2.1) * 0.048 : 0;
      const kickTilt = round.kickAnimUntil > t && !this.reducedMotion ? -0.055 : 0;
      const targetRoll = this.reducedMotion ? 0 : THREE.MathUtils.clamp(-strafeDot * 0.028, -0.04, 0.04) + drunkSway + kickTilt;
      this.fpRoll += (targetRoll - this.fpRoll) * Math.min(1, dt * 10);
      this.camera.rotation.set(pitch, p.yaw - Math.PI, this.fpRoll, "YXZ");
      this.updateFPHands(round, dt, chargeRatio);
      this.renderer.render(this.scene, this.camera);
      if (this.pendingSnapshot) {
        this.captureCCTVNow(this.pendingSnapshot);
        this.pendingSnapshot = null;
      }
      this.pumpRoundWarmup(p.stairTransit ? 3.5 : 2.0, p.stairTransit ? 3 : 1);
      return;
    }
    this.fpHandsRoot.visible = false;

    // 8. Smooth 45° Diorama Camera (optional toggle)
    const py = p.floor * FLOOR_HEIGHT + p.yOffset * 0.4;
    const lx = this.reducedMotion ? 0 : Math.max(-1, Math.min(1, ix)) * 1.4;
    const lz = this.reducedMotion ? 0 : Math.max(-1, Math.min(1, iz)) * 1.4;
    const desiredLook = new THREE.Vector3(p.x + lx, py + 0.9, p.z + lz);
    const desiredPos = new THREE.Vector3(p.x + lx + 9.2, py + 12.6, p.z + lz + 12.6);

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
    this.pumpRoundWarmup(p.stairTransit ? 3.5 : 2.0, p.stairTransit ? 3 : 1);
  }
}
