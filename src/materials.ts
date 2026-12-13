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
 * Builds a subtle neon-club PMREM environment map so marble, brass, and glass
 * reflect realistic karaoke lighting without external HDRI downloads.
 */
export function buildClubEnvMap(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0718);

  const strips: [number, number, number, number][] = [
    [0xff3ca6, -12, 8, -10],
    [0x3cecff, 12, 8, -10],
    [0xffcf55, 0, 12, 10],
    [0x8b46ff, 0, 10, -14],
  ];
  const geo = new THREE.BoxGeometry(10, 0.8, 0.8);
  for (const [hex, x, y, z] of strips) {
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    envScene.add(mesh);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  geo.dispose();
  pmrem.dispose();
  return rt;
}

const clubPalettes = [
  { neonA: 0x3cecff, neonB: 0xff3ca6, velvet: 0x6e1848, wall: 0x1a2238 }, // 0: Kim Cương
  { neonA: 0xffa83c, neonB: 0xff3b6e, velvet: 0x7c1c2c, wall: 0x2c1b22 }, // 1: Thiên Đường
  { neonA: 0xffd24c, neonB: 0xe63598, velvet: 0x4c174e, wall: 0x24162c }, // 2: Hoàng Gia
  { neonA: 0x52ff9b, neonB: 0xffb838, velvet: 0x225a48, wall: 0x192a26 }, // 3: Quán Hẻm
  { neonA: 0xffe074, neonB: 0xff2e5f, velvet: 0x590f24, wall: 0x16121d }, // 4: Đế Vương Penthouse
];

export function createClubMaterials(map: number): ClubMaterials {
  const pal = clubPalettes[((map % clubPalettes.length) + clubPalettes.length) % clubPalettes.length];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const marbleTex = makeCanvasTexture(
    512,
    (g, s) => {
      g.fillStyle = "#141926";
      g.fillRect(0, 0, s, s);
      // Tile seams
      g.strokeStyle = "#263047";
      g.lineWidth = 3;
      g.strokeRect(2, 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(s / 2 + 2, 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(2, s / 2 + 2, s / 2 - 4, s / 2 - 4);
      g.strokeRect(s / 2 + 2, s / 2 + 2, s / 2 - 4, s / 2 - 4);
      // Organic golden-white marble veins
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = i % 3 === 0 ? "rgba(255,215,130,0.14)" : "rgba(180,210,255,0.12)";
        g.lineWidth = 1 + (i % 3);
        g.beginPath();
        let vx = (i * 71) % s,
          vy = (i * 43) % s;
        g.moveTo(vx, vy);
        for (let k = 0; k < 6; k++) {
          vx += 35 + ((i * 19 + k * 23) % 45);
          vy += ((k % 2 ? 1 : -1) * (15 + ((i * 11) % 28)));
          g.lineTo(vx % s, (vy + s) % s);
        }
        g.stroke();
      }
    },
    6,
  );
  textures.push(marbleTex);

  const vipFloorTex = makeCanvasTexture(
    256,
    (g, s) => {
      g.fillStyle = "#1b1224";
      g.fillRect(0, 0, s, s);
      g.strokeStyle = "rgba(218, 174, 96, 0.22)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(s / 2, 8);
      g.lineTo(s - 8, s / 2);
      g.lineTo(s / 2, s - 8);
      g.lineTo(8, s / 2);
      g.closePath();
      g.stroke();
    },
    8,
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
      g.fillStyle = "#909090";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#505050";
      for (let x = 0; x < s; x += 16) g.fillRect(x, 0, 5, s);
    },
    2,
  );
  textures.push(wallPanelBump);

  // Worn brushed brass roughness map (fine grain + subtle patina near edges)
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

  // Ribbed acoustic fabric bump for VIP burgundy sound panels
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
        roughness: 0.42,
        metalness: 0.12,
      }),
    ),
    floorKaraoke: track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        color: 0xd9e3f5,
        roughness: 0.2,
        metalness: 0.14,
      }),
    ),
    floorLobby: track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        color: 0xffffff,
        roughness: 0.14,
        metalness: 0.18,
      }),
    ),
    carpetRed: track(
      new THREE.MeshStandardMaterial({
        color: 0x7d1433,
        roughness: 0.88,
        metalness: 0.02,
      }),
    ),
    wall: track(
      new THREE.MeshStandardMaterial({
        color: pal.wall,
        bumpMap: wallPanelBump,
        bumpScale: 0.04,
        roughness: 0.55,
        metalness: 0.15,
      }),
    ),
    wallCutaway: track(
      new THREE.MeshStandardMaterial({
        color: pal.wall,
        roughness: 0.55,
        metalness: 0.15,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    ),
    brass: track(
      new THREE.MeshStandardMaterial({
        color: 0xe3be6b,
        roughness: 0.24,
        metalness: 0.88,
      }),
    ),
    wornBrass: track(
      new THREE.MeshStandardMaterial({
        color: 0xc9a358,
        roughnessMap: brassRoughTex,
        bumpMap: brassRoughTex,
        bumpScale: 0.012,
        roughness: 0.42,
        metalness: 0.84,
      }),
    ),
    acousticBurgundy: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x581428,
        bumpMap: acousticBump,
        bumpScale: 0.035,
        roughness: 0.86,
        metalness: 0.02,
        sheen: 0.55,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xc9627e),
      }),
    ),
    ceilingMatte: track(
      new THREE.MeshStandardMaterial({
        color: 0x16111c,
        bumpMap: acousticBump,
        bumpScale: 0.015,
        roughness: 0.94,
        metalness: 0.02,
      }),
    ),
    velvet: track(
      new THREE.MeshPhysicalMaterial({
        color: pal.velvet,
        bumpMap: velvetBump,
        bumpScale: 0.05,
        roughness: 0.72,
        sheen: 0.85,
        sheenColor: new THREE.Color(0xff9ec4),
      }),
    ),
    glass: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x99d9ff,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.62,
        transparent: true,
        opacity: 0.82,
      }),
    ),
    doorWood: track(
      new THREE.MeshStandardMaterial({
        color: 0x3f232c,
        roughness: 0.45,
        metalness: 0.18,
      }),
    ),
    doorStaff: track(
      new THREE.MeshStandardMaterial({
        color: 0x1b4d4a,
        roughness: 0.35,
        metalness: 0.42,
      }),
    ),
    stairMetal: track(
      new THREE.MeshStandardMaterial({
        color: 0x3b4254,
        roughness: 0.32,
        metalness: 0.72,
      }),
    ),
    neonPrimary: track(
      new THREE.MeshStandardMaterial({
        color: pal.neonA,
        emissive: pal.neonA,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    ),
    neonAccent: track(
      new THREE.MeshStandardMaterial({
        color: pal.neonB,
        emissive: pal.neonB,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    ),
    neonExit: track(
      new THREE.MeshStandardMaterial({
        color: 0x56ffb6,
        emissive: 0x36f5a0,
        emissiveIntensity: 2.8,
        roughness: 0.15,
      }),
    ),
    ropeVelvet: track(
      new THREE.MeshStandardMaterial({
        color: 0xc21d48,
        roughness: 0.75,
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
