import * as THREE from "three";

export interface ClubMaterials {
  floorVip: THREE.MeshStandardMaterial;
  floorKaraoke: THREE.MeshStandardMaterial;
  floorLobby: THREE.MeshStandardMaterial;
  carpetRed: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  wallCutaway: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  wornBrass: THREE.MeshStandardMaterial;
  acousticBurgundy: THREE.MeshPhysicalMaterial;
  ceilingMatte: THREE.MeshStandardMaterial;
  ledWhite: THREE.MeshStandardMaterial;
  velvet: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  doorWood: THREE.MeshStandardMaterial;
  doorStaff: THREE.MeshStandardMaterial;
  stairMetal: THREE.MeshStandardMaterial;
  neonPrimary: THREE.MeshStandardMaterial;
  neonAccent: THREE.MeshStandardMaterial;
  neonExit: THREE.MeshStandardMaterial;
  ropeVelvet: THREE.MeshStandardMaterial;
  graphic: (width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) => THREE.MeshBasicMaterial;
  dispose: () => void;
}

function makeCanvasTexture(
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  repeat = 1,
) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBumpTexture(
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  repeat = 1,
) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

/**
 * Bright, balanced luxury Saigon KTV studio environment map so PBR marble, brass,
 * walls and characters stay crisply legible from every first-person angle.
 */
export function buildClubEnvMap(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x2d2746);

  const panels: [number, number, number, number, number, number, number][] = [
    [0xfff4df, 0, 14, 0, 22, 0.8, 22], // bright warm studio ceiling bounce
    [0xff75c3, -14, 6, 0, 1.2, 8, 20], // neon magenta side wall
    [0x6beeff, 14, 6, 0, 1.2, 8, 20], // neon cyan side wall
    [0xffe39a, 0, 6, 14, 20, 8, 1.2], // warm champagne bounce
    [0xb8a8ff, 0, 6, -14, 20, 8, 1.2], // soft violet fill
  ];
  for (const [hex, x, y, z, w, h, d] of panels) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    envScene.add(mesh);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      (o as THREE.Mesh).geometry.dispose();
      ((o as THREE.Mesh).material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt;
}

// Lifted, luminous KTV palettes (35-55% base luminance instead of dark 10-15%)
const clubPalettes = [
  { neonA: 0x4ef2ff, neonB: 0xff52b8, velvet: 0x992666, wall: 0x454166 }, // 0: Kim Cương
  { neonA: 0xffb84d, neonB: 0xff4d7e, velvet: 0xa62c44, wall: 0x5c3c4c }, // 1: Thiên Đường
  { neonA: 0xffdc66, neonB: 0xf24ca8, velvet: 0x732878, wall: 0x4d3761 }, // 2: Hoàng Gia
  { neonA: 0x5effa8, neonB: 0xffc64d, velvet: 0x2f7d64, wall: 0x35544d }, // 3: Quán Hẻm
  { neonA: 0xffe484, neonB: 0xff4472, velvet: 0x85203f, wall: 0x413954 }, // 4: Đế Vương Penthouse
];

export function createClubMaterials(map: number): ClubMaterials {
  const pal = clubPalettes[((map % clubPalettes.length) + clubPalettes.length) % clubPalettes.length];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  // Bright, readable luxury marble floor (clear grout seams & warm gold veins)
  const marbleTex = makeCanvasTexture(
    512,
    (g, s) => {
      g.fillStyle = "#48526e";
      g.fillRect(0, 0, s, s);
      g.strokeStyle = "#697799";
      g.lineWidth = 4;
      g.strokeRect(2, 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(s / 2 + 2, 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(2, s / 2 + 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(s / 2 + 2, s / 2 + 2, s / 2 - 4, s / 2 - 4);
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = i % 3 === 0 ? "rgba(255,228,158,0.28)" : "rgba(218,236,255,0.22)";
        g.lineWidth = 1.5 + (i % 3);
        g.beginPath();
        let vx = (i * 71) % s,
          vy = (i * 43) % s;
        g.moveTo(vx, vy);
        for (let k = 0; k < 6; k++) {
          vx += 35 + ((i * 19 + k * 23) % 45);
          vy += (k % 2 ? 1 : -1) * (15 + ((i * 11) % 28));
          g.lineTo(vx % s, (vy + s) % s);
        }
        g.stroke();
      }
    },
    8,
  );
  textures.push(marbleTex);

  // Warm illuminated VIP lounge floor pattern
  const vipFloorTex = makeCanvasTexture(
    256,
    (g, s) => {
      g.fillStyle = "#433258";
      g.fillRect(0, 0, s, s);
      g.strokeStyle = "rgba(255, 214, 128, 0.38)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s / 2, 8);
      g.lineTo(s - 8, s / 2);
      g.lineTo(s / 2, s - 8);
      g.lineTo(8, s / 2);
      g.closePath();
      g.stroke();
    },
    10,
  );
  textures.push(vipFloorTex);

  const velvetBump = makeBumpTexture(
    128,
    (g, s) => {
      g.fillStyle = "#888";
      g.fillRect(0, 0, s, s);
      g.strokeStyle = "#333";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(s, s);
      g.moveTo(s, 0);
      g.lineTo(0, s);
      g.stroke();
      g.fillStyle = "#222";
      g.beginPath();
      g.arc(s / 2, s / 2, 7, 0, Math.PI * 2);
      g.fill();
    },
    3,
  );
  textures.push(velvetBump);

  const wallPanelBump = makeBumpTexture(
    128,
    (g, s) => {
      g.fillStyle = "#969696";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#5c5c5c";
      for (let x = 0; x < s; x += 16) g.fillRect(x, 0, 5, s);
    },
    2,
  );
  textures.push(wallPanelBump);

  const brassRoughTex = makeBumpTexture(
    128,
    (g, s) => {
      g.fillStyle = "#5c5c5c";
      g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const v = 74 + ((y * 29) % 44);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, y, s, 1);
      }
      for (let i = 0; i < 16; i++) {
        g.fillStyle = "rgba(155,155,155,0.22)";
        g.fillRect((i * 37) % s, (i * 19) % s, 26, 6);
      }
    },
    2,
  );
  textures.push(brassRoughTex);

  const acousticBump = makeBumpTexture(
    128,
    (g, s) => {
      g.fillStyle = "#7a7a7a";
      g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 8) {
        g.fillStyle = "#a8a8a8";
        g.fillRect(x, 0, 3, s);
        g.fillStyle = "#484848";
        g.fillRect(x + 4, 0, 2, s);
      }
    },
    3,
  );
  textures.push(acousticBump);

  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  return {
    floorVip: track(
      new THREE.MeshStandardMaterial({
        map: vipFloorTex,
        roughness: 0.4,
        metalness: 0.1,
      }),
    ),
    floorKaraoke: track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        color: 0xeaf2ff,
        roughness: 0.24,
        metalness: 0.12,
      }),
    ),
    floorLobby: track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        color: 0xffffff,
        roughness: 0.18,
        metalness: 0.14,
      }),
    ),
    carpetRed: track(
      new THREE.MeshStandardMaterial({
        color: 0xb32048,
        roughness: 0.82,
        metalness: 0.02,
      }),
    ),
    wall: track(
      new THREE.MeshStandardMaterial({
        color: pal.wall,
        bumpMap: wallPanelBump,
        bumpScale: 0.035,
        roughness: 0.52,
        metalness: 0.12,
      }),
    ),
    wallCutaway: track(
      new THREE.MeshStandardMaterial({
        color: pal.wall,
        roughness: 0.52,
        metalness: 0.12,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    ),
    brass: track(
      new THREE.MeshStandardMaterial({
        color: 0xf2cf77,
        roughness: 0.22,
        metalness: 0.82,
      }),
    ),
    wornBrass: track(
      new THREE.MeshStandardMaterial({
        color: 0xdeb868,
        roughnessMap: brassRoughTex,
        bumpMap: brassRoughTex,
        bumpScale: 0.012,
        roughness: 0.36,
        metalness: 0.78,
      }),
    ),
    acousticBurgundy: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x872442,
        bumpMap: acousticBump,
        bumpScale: 0.035,
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.65,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0xff92b2),
      }),
    ),
    ceilingMatte: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b3552,
        bumpMap: acousticBump,
        bumpScale: 0.015,
        roughness: 0.86,
        metalness: 0.02,
      }),
    ),
    ledWhite: track(
      new THREE.MeshStandardMaterial({
        color: 0xfff8eb,
        emissive: 0xfff0d4,
        emissiveIntensity: 1.9,
        roughness: 0.2,
      }),
    ),
    velvet: track(
      new THREE.MeshPhysicalMaterial({
        color: pal.velvet,
        bumpMap: velvetBump,
        bumpScale: 0.05,
        roughness: 0.66,
        sheen: 0.85,
        sheenColor: new THREE.Color(0xffb4d2),
      }),
    ),
    glass: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xb5e6ff,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.58,
        transparent: true,
        opacity: 0.84,
      }),
    ),
    doorWood: track(
      new THREE.MeshStandardMaterial({
        color: 0x7a424d,
        roughness: 0.42,
        metalness: 0.14,
      }),
    ),
    doorStaff: track(
      new THREE.MeshStandardMaterial({
        color: 0x2d7f78,
        roughness: 0.34,
        metalness: 0.34,
      }),
    ),
    stairMetal: track(
      new THREE.MeshStandardMaterial({
        color: 0x626e8a,
        roughness: 0.3,
        metalness: 0.66,
      }),
    ),
    neonPrimary: track(
      new THREE.MeshStandardMaterial({
        color: pal.neonA,
        emissive: pal.neonA,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    ),
    neonAccent: track(
      new THREE.MeshStandardMaterial({
        color: pal.neonB,
        emissive: pal.neonB,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    ),
    neonExit: track(
      new THREE.MeshStandardMaterial({
        color: 0x66ffc2,
        emissive: 0x42ffa8,
        emissiveIntensity: 2.6,
        roughness: 0.15,
      }),
    ),
    ropeVelvet: track(
      new THREE.MeshStandardMaterial({
        color: 0xe02858,
        roughness: 0.72,
        metalness: 0.05,
      }),
    ),
    graphic(width, height, draw) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext("2d")!);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      textures.push(texture);
      return track(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
