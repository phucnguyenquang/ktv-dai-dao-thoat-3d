import * as THREE from "three";

export interface ClubMaterials {
  floorVip: THREE.MeshStandardMaterial;
  floorKaraoke: THREE.MeshStandardMaterial;
  floorLobby: THREE.MeshStandardMaterial;
  carpetRed: THREE.MeshStandardMaterial;
  lacquer: THREE.MeshStandardMaterial;
  mirror: THREE.MeshStandardMaterial;
  halo: THREE.MeshBasicMaterial;
  contact: THREE.MeshBasicMaterial;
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
  applyVenue: (map: number) => void;
  isBaseMaterial: (mat: THREE.Material) => boolean;
  disposeGraphics: () => void;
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
  const baseMaterials = new Set<THREE.Material>();
  const graphicTextures: THREE.Texture[] = [];
  const graphicMaterials: THREE.Material[] = [];

  // Blend tile edges and fine, branching veins without wrapping lines across a slab.
  const marbleTex = makeCanvasTexture(512, (g, s) => {
    g.fillStyle = "#283049";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 13; i++) {
      const x = i * 73 % s;
      const y = i * 127 % s;
      const haze = g.createRadialGradient(x, y, 0, x, y, 160);
      haze.addColorStop(0, i % 2 ? "#8798bd38" : "#080c2677");
      haze.addColorStop(1, "#18253e00");
      g.fillStyle = haze;
      g.fillRect(0, 0, s, s);
      for (let j = 0; j < 3; j++) {
        g.strokeStyle = j ? "#c0c9ef23" : "#efd6ac55";
        g.lineWidth = j ? 0.65 : 1.25;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 1; k < 32; k++) {
          g.lineTo(x + 6 * k + Math.sin(k * 2) * 4,
            y + (j - 4) * k + 8 * Math.sin(k * 0.44 + i) + 2 * Math.cos(3 * k));
        }
        g.stroke();
      }
    }
    for (const x of [0, 256]) for (const y of [0, 256]) {
      g.strokeStyle = "#0f1627";
      g.lineWidth = 2;
      g.strokeRect(x, y, 256, 256);
      g.strokeStyle = "#f2ce8959";
      g.lineWidth = 1;
      g.strokeRect(x + 2, y + 2, 252, 252);
    }
  }, 10);

  const vipFloorTex = makeCanvasTexture(256, (g, s) => {
    g.fillStyle = "#281b39";
    g.fillRect(0, 0, s, s);
    for (const x of [0, 128, 256]) for (const y of [0, 128, 256]) {
      g.strokeStyle = "#ce906580";
      g.lineWidth = 1.5;
      for (let i = 1; i <= 4; i++) {
        g.beginPath();
        g.arc(x, y, i * 22, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = "#c88a58";
      g.fillRect(x - 3, y - 3, 6, 6);
    }
  }, 9);

  const runner = makeCanvasTexture(256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, 0);
    grad.addColorStop(0, "#400e25");
    grad.addColorStop(0.5, "#951433");
    grad.addColorStop(1, "#400e25");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 256; i += 2) {
      g.fillStyle = "#37051232";
      g.fillRect(0, i, s, 1);
    }
    for (const x of [10, 246]) {
      g.fillStyle = "#f6bc6e";
      for (const dx of [-6, 6]) g.fillRect(x + dx - 0.7, 0, 1.4, s);
      for (let i = 0; i < s; i += 16) {
        g.save();
        g.translate(x, i + 8);
        g.rotate(Math.PI / 4);
        g.fillRect(-2, -2, 4, 4);
        g.restore();
      }
    }
  });
  runner.repeat.y = 5;
  runner.anisotropy = marbleTex.anisotropy = vipFloorTex.anisotropy = 4;

  // Each wall module is a metre wide. Shaded flutes, a dado and inlaid
  // champagne lines retain their scale around corners and in the cutaway.
  const panel = makeCanvasTexture(512, (g, s) => {
    const shade = g.createLinearGradient(0, 0, 0, s);
    for (const [v, color] of [[0, "#443751"], [0.16, "#c0a9c9"], [0.7, "#796688"],
      [0.74, "#302739"], [1, "#151225"]] as const) shade.addColorStop(v, color);
    g.fillStyle = shade;
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      g.fillStyle = "#10082060";
      g.fillRect(x, 0, 4, s);
      g.fillStyle = "#ffffff20";
      g.fillRect(x + 4, 0, 2, s);
    }
    g.fillStyle = "#090618";
    g.fillRect(0, 0, 10, s);
    for (const y of [15, 23, 371, 380, 486]) {
      g.fillStyle = "#f5ca86";
      g.fillRect(0, y, s, 2);
    }
    g.fillRect(10, 25, 4, 345);
  });
  const falloff = makeCanvasTexture(128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(0.35, "#ffffff88");
    grad.addColorStop(1, "#ffffff00");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  textures.push(marbleTex, vipFloorTex, panel, runner, falloff);

  const mirrorTiles = makeCanvasTexture(256, (g, s) => {
    g.fillStyle = "#14122b";
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const light = 42 + ((x * 17 + y * 53 + x * y * 23) % 57);
      g.fillStyle = `hsl(${192 + (x * y * 7) % 115} 68% ${light}%)`;
      g.fillRect(16 * x, 16 * y, 15, 15);
    }
  });
  mirrorTiles.repeat.x = 2;
  const veneer = makeCanvasTexture(512, (g, s) => {
    g.fillStyle = "#dcc3b7";
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 3) {
      g.fillStyle = x % 5 ? "#39122328" : "#f5e2ae20";
      g.fillRect(x, 0, 1 + x % 3, s);
    }
    g.strokeStyle = "#4a2224";
    g.lineWidth = 6;
    g.strokeRect(30, 12, 452, 488);
    g.strokeStyle = "#fff5cf";
    g.lineWidth = 3;
    g.strokeRect(41, 16, 430, 480);
    for (const y of [46, 466]) {
      g.beginPath();
      g.moveTo(41, y);
      g.lineTo(256, y + (y < 256 ? 60 : -60));
      g.lineTo(471, y);
      g.stroke();
    }
  });
  textures.push(veneer, mirrorTiles);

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
    baseMaterials.add(m);
    return m;
  };

  const club: ClubMaterials = {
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
        map: runner,
        roughness: 0.82,
        metalness: 0.02,
      }),
    ),
    mirror: track(new THREE.MeshStandardMaterial({
      map: mirrorTiles, metalness: 0.76, roughness: 0.18,
      emissiveMap: mirrorTiles, emissive: 0x504077, emissiveIntensity: 0.7,
    })),
    lacquer: track(new THREE.MeshStandardMaterial({
      color: 0x14101f, metalness: 0.32, roughness: 0.29,
    })),
    halo: track(new THREE.MeshBasicMaterial({
      map: falloff, color: 0xff993b, transparent: true, blending: THREE.AdditiveBlending,
      opacity: 0.54, depthWrite: false, toneMapped: false,
    })),
    contact: track(new THREE.MeshBasicMaterial({
      map: falloff, color: 0x070311, transparent: true, opacity: 0.88, depthWrite: false,
    })),
    wall: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.wall).multiplyScalar(1.35),
        map: panel,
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
        color: 0xe5ae59,
        roughness: 0.29,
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
        color: 0x4f102b,
        bumpMap: acousticBump,
        bumpScale: 0.035,
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.27,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0xff92b2),
      }),
    ),
    ceilingMatte: track(
      new THREE.MeshStandardMaterial({
        color: 0x191428,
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
        depthWrite: false,
        transparent: true,
        opacity: 0.22,
      }),
    ),
    doorWood: track(
      new THREE.MeshStandardMaterial({
        color: 0x72364b,
        map: veneer,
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
      graphicTextures.push(texture);
      const mat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
      graphicMaterials.push(mat);
      return mat;
    },
    applyVenue(nextMap: number) {
      const nextPal =
        clubPalettes[((nextMap % clubPalettes.length) + clubPalettes.length) % clubPalettes.length];
      club.wall.color.setHex(nextPal.wall).multiplyScalar(1.35);
      club.wallCutaway.color.setHex(nextPal.wall);
      club.velvet.color.setHex(nextPal.velvet);
      club.neonPrimary.color.setHex(nextPal.neonA);
      club.neonPrimary.emissive.setHex(nextPal.neonA);
      club.neonAccent.color.setHex(nextPal.neonB);
      club.neonAccent.emissive.setHex(nextPal.neonB);
    },
    isBaseMaterial(mat) {
      return baseMaterials.has(mat);
    },
    disposeGraphics() {
      graphicTextures.forEach((t) => t.dispose());
      graphicTextures.length = 0;
      graphicMaterials.forEach((m) => m.dispose());
      graphicMaterials.length = 0;
    },
    dispose() {
      graphicTextures.forEach((t) => t.dispose());
      graphicTextures.length = 0;
      graphicMaterials.forEach((m) => m.dispose());
      graphicMaterials.length = 0;
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
  return club;
}
