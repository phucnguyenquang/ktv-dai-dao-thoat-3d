import * as THREE from "three";
import type { ClubMaterials } from "./materials";
import type { Level3D } from "./level3d";

// Assemble static fittings in floor-local coordinates. Keep moving, breakable
// and cutaway objects out of the batches so they can change independently.
class Fittings {
  private shapes = {
    box: new THREE.BoxGeometry(),
    tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    plane: new THREE.PlaneGeometry(),
    ring: new THREE.TorusGeometry(1, 0.018, 3, 36),
  };
  private batches = new Map<THREE.BufferGeometry, Map<THREE.Material, THREE.Matrix4[]>>();
  private transform = new THREE.Object3D();

  put(shape: keyof Fittings["shapes"], mat: THREE.Material, x: number, y: number, z: number,
    w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) {
    const geo = this.shapes[shape];
    let byMaterial = this.batches.get(geo);
    if (!byMaterial) this.batches.set(geo, byMaterial = new Map());
    let matrices = byMaterial.get(mat);
    if (!matrices) byMaterial.set(mat, matrices = []);
    const t = this.transform;
    t.position.set(x, y, z);
    t.scale.set(w, h, d);
    t.rotation.set(rx, ry, rz, "YXZ");
    t.updateMatrix();
    matrices.push(t.matrix.clone());
  }

  mount(parent: THREE.Group) {
    for (const [geo, byMaterial] of this.batches) {
      for (const [material, matrices] of byMaterial) {
        const batch = new THREE.InstancedMesh(geo, material, matrices.length);
        matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
        parent.add(batch);
      }
    }
  }
}

const sides = [-1, 1];
const halfPi = Math.PI / 2;

function sconce(b: Fittings, m: ClubMaterials, x: number, z: number, yaw: number) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  b.put("box", m.lacquer, x, 1.97, z, 0.32, 1.55, 0.085, yaw);
  for (const side of sides) {
    b.put("box", m.brass, x + side * dz * 0.135 + dx * 0.05, 1.97,
      z - side * dx * 0.135 + dz * 0.05, 0.024, 1.52, 0.04, yaw);
    b.put("box", m.brass, x + dx * 0.09, 1.97 + side * 0.54, z + dz * 0.09, 0.16, 0.18, 0.16);
  }
  b.put("box", m.ledWhite, x + dx * 0.09, 1.97, z + dz * 0.09, 0.094, 0.92, 0.094);
  b.put("plane", m.halo, x + dx * 0.15, 1.97, z + dz * 0.15, 1.52, 3.25, 1, yaw);
}

export function buildInterior(level: Level3D, f: number, floor: THREE.Group, fixtures: THREE.Group, m: ClubMaterials) {
  const core = new Fittings();
  const b = new Fittings();
  const accent = f === 2 ? m.neonAccent : f === 1 ? m.neonPrimary : m.ledWhite;

  // Column shoes, fluted shafts and bands. All decoration fits the blocker.
  for (const o of level.obstacles) {
    if (o.floor !== f) continue;
    const x = o.x + (o.w - 1) / 2, z = o.z + (o.d - 1) / 2;
    if (o.kind === "pillar") {
      core.put("tube", m.lacquer, x, 1.9, z, 0.85, 3.8, 0.85);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        core.put("box", m.brass, x + 0.425 * Math.sin(a), 1.9, z + 0.425 * Math.cos(a), 0.032, 3.2, 0.032, a);
      }
      for (const side of sides) {
        core.put("tube", m.brass, x, 1.9 + 1.75 * side, z, 1, 0.3, 1);
        core.put("tube", accent, x, 1.9 + 1.57 * side, z, 0.93, 0.062, 0.93);
        core.put("tube", m.brass, x, 1.9 + 1.46 * side, z, 0.91, 0.055, 0.91);
      }
    }
    if (o.kind === "rope") {
      for (const sign of sides) {
        const px = x + sign * (o.w - 1) / 2;
        core.put("tube", m.brass, px, 0.06, z, 0.38, 0.08, 0.38);
        core.put("tube", m.brass, px, 0.44, z, 0.07, 0.72, 0.07);
        core.put("tube", m.brass, px, 0.79, z, 0.15, 0.13, 0.15);
      }
      const length = o.w - 1;
      for (let j = 0; j < 12; j++) {
        const t = (j + 0.5) / 12;
        core.put("tube", m.ropeVelvet, x + length * (t - 0.5), 0.76 - 0.23 * Math.sin(t * Math.PI),
          z, 0.08, length / 12 + 0.012, 0.08, 0, 0, halfPi - 0.23 * Math.PI * Math.cos(t * Math.PI) / length);
      }
    }
    if (o.kind === "bar") {
      for (const side of sides) {
        const face = z + side * (o.d / 2);
        for (let j = 0; j < o.w * 5; j++) {
          core.put("box", m.wornBrass, o.x - 0.4 + j / 5, o.height / 2 - 0.03,
            face, 0.037, o.height - 0.36, 0.06);
        }
        core.put("box", m.brass, x, 0.11, face, o.w, 0.12, 0.07);
        core.put("box", m.lacquer, x, o.height + 0.075, z + side * o.d / 4, o.w + 0.1, 0.045, o.d / 2);
      }
    }
    if (o.kind === "pillar" || o.kind === "bar") {
      core.put("plane", m.contact, x, 0.009, z, o.w + 1.6, o.d + 1.6, 1, 0, -halfPi);
    }
  }
  for (const st of level.stairs) {
    if (st.fromFloor !== f) continue;
    const dir = Math.sign(st.landingZ - st.z);
    for (let i = -3; i <= 3; i++) {
      core.put("box", m.lacquer, st.x, 0.143, st.z + i * 0.26, 1.7, 0.01, 0.235);
    }
    for (const side of sides) for (const step of [-1, 0, 1]) {
      core.put("box", st.isEscalator ? m.neonPrimary : m.neonExit,
        st.x + side * 0.21, 0.156, st.z + step * 0.45, 0.52, 0.015, 0.08, dir * side * 0.58);
    }
  }
  core.mount(floor);

  // Ceiling coffers and overhead lamps live exclusively in the eye view.
  // Split each bay at partitions so the central path remains uninterrupted.
  const rows = f === 2 ? [0.5, 11, 19, 26.5] : f === 1 ? [0.5, 7, 20, 26.5] : [0.5, 20, 26.5];
  for (let i = 1; i < rows.length; i++) {
    const depth = rows[i] - rows[i - 1] - 1.5;
    const z = (rows[i] + rows[i - 1]) / 2;
    for (const x of [4.9, 13.5, 22.1]) {
      b.put("box", m.lacquer, x, 3.74, z, 7.6, 0.1, depth);
      for (const side of sides) {
        b.put("box", m.brass, x + 3.72 * side, 3.67, z, 0.09, 0.065, depth);
        b.put("box", accent, x + 3.52 * side, 3.68, z, 0.043, 0.04, depth - 0.36);
        b.put("box", accent, x, 3.68, z + side * (depth / 2 - 0.18), 7.04, 0.04, 0.043);
        for (let j = 1; j <= Math.ceil(depth / 2.6); j++) {
          const pz = z - depth / 2 + j * depth / (Math.ceil(depth / 2.6) + 1);
          const px = x + 2.75 * side;
          b.put("box", m.brass, px, 3.66, pz, 0.32, 0.08, 0.32);
          b.put("box", m.ledWhite, px, 3.615, pz, 0.23, 0.02, 0.23);
          b.put("plane", m.halo, px, 3.59, pz, 1.55, 1.55, 1, 0, halfPi);
        }
      }
    }
  }
  for (const door of level.doors) {
    if (door.floor !== f) continue;
    for (const side of sides) {
      const x = door.x + side * 1.1;
      for (const face of sides) {
        const z = door.z + face * 0.55;
        b.put("box", m.lacquer, x, 1.45, z, 0.19, 2.9, 0.12);
        b.put("box", m.brass, x + side * 0.08, 1.45, z + face * 0.06, 0.034, 2.9, 0.04);
        b.put("box", door.isStaff ? m.neonExit : m.ledWhite, x - side * 0.063, 1.45, z + face * 0.06, 0.031, 2.9, 0.03);
        const suite = f === 2 && door.z === 19 && door.x === 13.5 && face === 1;
        sconce(b, m, door.x + side * (suite ? 1.46 : 1.57), door.z + face * 0.54, face === 1 ? 0 : Math.PI);
      }
      b.put("box", m.brass, door.x, 2.875, door.z + side * 0.56, 2.39, 0.05, 0.09);
    }
  }
  for (const side of sides) {
    for (const z of [3, 9, 15, 24]) sconce(b, m, 13.5 + side * 12.95, z, -side * halfPi);
    for (const x of [3, 8, 19, 24]) sconce(b, m, x, 13.5 + side * 12.95, side === 1 ? Math.PI : 0);
  }

  if (f === 2) {
    for (const side of sides) {
      const x = 13.5 + side * 3.9;
      for (let i = 0; i < 10; i++) {
        const z = 19.86 + i * 0.69;
        b.put("box", m.acousticBurgundy, x, 1.88, z, 0.16, 3.34, 0.65);
        b.put("box", m.brass, x - side * 0.05, 1.88, z + 0.34, 0.035, 3.28, 0.02);
      }
      for (const z of [20.65, 23.38, 25.45]) sconce(b, m, x - side * 0.11, z, -side * halfPi);
      for (const y of [0.16, 3.58]) b.put("box", accent, x - side * 0.07, y, 23, 0.06, 0.048, 6.86);
    }
    // An illuminated record and stepped equaliser behind the velvet booth.
    const cx = 16.07;
    b.put("tube", m.lacquer, cx, 2.02, 19.59, 1.74, 0.11, 1.74, 0, halfPi);
    for (const r of [0.65, 0.78, 0.86]) {
      b.put("ring", r === 0.78 ? m.neonAccent : m.brass, cx, 2.02, 19.66, r, r, r);
    }
    for (const side of sides) for (let j = 0; j < 5; j++) {
      b.put("box", j % 2 ? m.brass : m.neonAccent, cx + side * (0.93 + j * 0.09),
        2.02, 19.63, 0.025, 0.24 + 0.89 * (1 - j / 6) ** 2, 0.04);
    }
    b.put("plane", m.graphic(512, 512, drawRecord), cx, 2.02, 19.655, 1.3, 1.3, 1);
  } else if (f === 1) {
    // Suspended ribbed lights and a tier of real silhouettes, leaving the
    // centre open so the descent sign can be read from the north landing.
    for (const side of sides) {
      for (const x of [11.2, 12.05, 14.95, 15.8]) {
        const z = 13.5 + side * 0.68;
        const y = x === 11.2 || x === 15.8 ? 2.46 : 2.68;
        b.put("tube", m.brass, x, (3.1 + y) / 2, z, 0.024, 3.1 - y, 0.024);
        b.put("tube", m.brass, x, y + 0.13, z, 0.19, 0.1, 0.19);
        b.put("tube", m.ledWhite, x, y - 0.04, z, 0.145, 0.25, 0.145);
        b.put("plane", m.halo, x, y, z + side * 0.09, 1.3, 1.5, 1, side === 1 ? 0 : Math.PI);
      }
      b.put("tube", m.brass, 13.5 + side * 2.78, 2.53, 13.5, 0.11, 2.3, 0.11);
      b.put("box", m.lacquer, 13.5 + side * 1.82, 1.5, 13.5, 1.94, 0.2, 0.52);
      b.put("box", m.neonAccent, 13.5 + side * 1.82, 1.6, 13.5, 1.94, 0.035, 0.54);
      for (let i = 0; i < 9; i++) {
        const x = 13.5 + side * (1 + i * 0.2);
        const h = 0.21 + (i * 7 % 4) * 0.045;
        const mat = i % 3 === 0 ? m.doorStaff : i % 3 === 1 ? m.doorWood : m.stairMetal;
        b.put("tube", mat, x, 1.61 + h / 2, 13.5, 0.126, h, 0.126);
        b.put("tube", mat, x, 1.68 + h, 13.5, 0.053, 0.15, 0.053);
        b.put("tube", m.brass, x, 1.76 + h, 13.5, 0.06, 0.045, 0.06);
        b.put("tube", i % 2 ? m.wornBrass : m.ledWhite, x, 1.73, 13.5, 0.13, 0.085, 0.13);
      }
    }
  } else {
    for (const z of [5, 10.5, 16]) {
      for (const r of [0.7, 1.12, 1.56]) {
        const y = 2.76 + r * 0.43;
        b.put("ring", m.brass, 13.5, y, z, r, r, 2, 0, halfPi);
        b.put("ring", m.ledWhite, 13.5, y - 0.045, z, r, r, 1, 0, halfPi);
        for (let i = 0; i < 4; i++) {
          const a = i * halfPi + Math.PI / 4;
          b.put("box", m.brass, 13.5 + Math.cos(a) * r, (y + 3.7) / 2, z + Math.sin(a) * r, 0.018, 3.7 - y, 0.018);
        }
      }
    }
  }
  b.mount(fixtures);
}

function drawRecord(g: CanvasRenderingContext2D) {
  g.fillStyle = "#160b24";
  g.beginPath();
  g.arc(256, 256, 256, 0, 2 * Math.PI);
  g.fill();
  g.translate(256, 256);
  for (let r = 160; r < 256; r += 6) {
    g.strokeStyle = r % 12 ? "#38213e" : "#602e4e";
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * Math.PI);
    g.stroke();
  }
  g.lineWidth = 9;
  g.lineCap = "round";
  g.shadowColor = "#ff2073";
  g.shadowBlur = 18;
  g.strokeStyle = "#ffaecc";
  g.beginPath();
  g.roundRect(-37, -160, 74, 127, 37);
  g.moveTo(-63, -94);
  g.arc(0, -94, 63, Math.PI, 0, true);
  g.moveTo(0, -30);
  g.lineTo(0, -9);
  g.moveTo(-36, -9);
  g.lineTo(36, -9);
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = "#ffedcd";
  g.font = "italic bold 80px Georgia, serif";
  g.fillText("Sài Gòn", 0, 80);
  g.font = "bold 24px sans-serif";
  g.fillText("K A R A O K E", 0, 130);
}

// Original 512 × 256 skyline shared by the street backdrop and karaoke display.
export function drawSkyline(g: CanvasRenderingContext2D) {
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#090e32");
  sky.addColorStop(0.37, "#493675");
  sky.addColorStop(0.62, "#f77a94");
  sky.addColorStop(0.625, "#232452");
  sky.addColorStop(1, "#080d24");
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  g.shadowColor = "#ff8b89";
  g.shadowBlur = 32;
  g.fillStyle = "#ffce96";
  g.beginPath();
  g.arc(310, 108, 41, 0, 2 * Math.PI);
  g.fill();
  g.shadowBlur = 0;

  const lights = ["#73d8ff", "#ff5796", "#fdb979", "#ae90ff"];
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 30; i++) {
      const x = i * 18 - layer * 7;
      const y = 66 + (i * 37 + layer * 17) % 53 + layer * 27;
      const w = 13 + i * 5 % 11;
      g.fillStyle = layer ? "#101730" : "#342c55";
      g.fillRect(x, y, w, 160 - y);
      const neon = lights[i % lights.length];
      g.fillStyle = neon;
      for (let j = 0; j < 15; j++) {
        g.fillRect(x + 2 + j * 13 % (w - 4), y + 2 + j * 23 % (158 - y), 1.5, 2);
      }
      if (layer) {
        g.fillRect(x + 1, y, w - 2, 1.5);
        g.fillStyle = neon + "88";
        for (let j = 0; j < 30; j++) {
          g.fillRect(x + (j * 47 % 12), 162 + (j * 13 + i * 17) % 86, (j * 7 % 11) + 1, 1);
        }
      }
    }
  }
  // Stepped glass tower with a lit spire.
  for (let i = 0; i < 4; i++) {
    const x = 192 + i * 7;
    const y = 94 - 21 * i;
    g.fillStyle = "#131733";
    g.fillRect(x, y, 52 - i * 14, 160 - y);
    g.fillStyle = "#7adfff";
    g.fillRect(x, y, 1.5, 148 - y);
    g.fillRect(435 - x, y, 1.5, 148 - y);
    for (let j = y + 3; j < 152; j += 5) g.fillRect(x + 3, j, 46 - i * 14, 0.7);
  }
  g.fillRect(217, 9, 2, 24);
  g.fillStyle = "#ff3379";
  g.fillRect(216, 8, 4, 3);
  g.fillStyle = "#0b1025";
  g.fillRect(0, 157, 512, 4);
  for (let i = 0; i < 42; i++) {
    g.shadowBlur = 7;
    g.fillStyle = g.shadowColor = lights[i % lights.length];
    g.fillRect(i * 13, 155, 4, 2);
  }
  g.shadowBlur = 0;
}
