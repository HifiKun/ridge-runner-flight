// The valley: heightmap, coloured terrain mesh, instanced pine forest, drifting
// clouds, a river and the home runway. heightAt(x, z) is the single source of
// truth for both the mesh and the flight model's ground collisions.
import * as THREE from 'three';
import { PALETTE, WORLD } from './config.js';
import { createRandom, fbm } from './random.js';

const VALLEY_HALF = 210;

export function heightAt(x, z) {
  const half = WORLD.size / 2;
  const edge = Math.max(Math.abs(x), Math.abs(z)) / half;
  const hills = fbm(x * 0.0035 + 7.3, z * 0.0035 + 2.9, 11, 4);
  const ridge = fbm(x * 0.0016 + 1.7, z * 0.0016 + 8.4, 23, 3);
  let h = WORLD.valleyFloor + hills * 55 + Math.pow(ridge, 2.2) * 190;
  // Carve the valley along the course line (x near 0, winding gently north).
  const valleyCentre = Math.sin(z * 0.0016) * 120;
  const d = Math.abs(x - valleyCentre);
  const carve = Math.max(0, 1 - d / VALLEY_HALF);
  h = h * (1 - carve * 0.82) + WORLD.valleyFloor * carve * 0.82;
  // Flatten the runway apron near the start.
  const rdx = x - 0;
  const rdz = z - 250;
  const rd = Math.sqrt(rdx * rdx + rdz * rdz);
  if (rd < 190) {
    const t = Math.max(0, 1 - rd / 190);
    h = h * (1 - t) + (WORLD.valleyFloor + 2) * t;
  }
  // Raise the rim so the horizon never shows the void.
  h += Math.pow(Math.max(0, edge - 0.82) / 0.18, 2) * 120;
  return h;
}

function colourFor(h, slope) {
  const c = new THREE.Color();
  if (h > 150) c.setHex(PALETTE.snow);
  else if (slope > 0.55 || h > 118) c.setHex(PALETTE.rock);
  else if (h < WORLD.valleyFloor + 6) c.setHex(PALETTE.sand);
  else {
    c.setHex(PALETTE.grassLow).lerp(new THREE.Color(PALETTE.grassHigh), Math.min(1, h / 110));
  }
  const jitter = 0.92 + ((h * 13.7) % 1) * 0.16;
  c.multiplyScalar(jitter);
  return c;
}

export function buildTerrain(seed) {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, WORLD.segments, WORLD.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const slope = Math.abs(heightAt(x + 6, z) - h) / 6 + Math.abs(heightAt(x, z + 6) - h) / 6;
    const c = colourFor(h, slope);
    colours[i * 3] = c.r;
    colours[i * 3 + 1] = c.g;
    colours[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.receiveShadow = true;
  group.add(mesh);

  // River: a flat blue ribbon winding down the valley floor.
  const riverPts = [];
  for (let z = -1100; z <= 1100; z += 100) {
    riverPts.push(new THREE.Vector3(Math.sin(z * 0.0016) * 120 + 90, WORLD.valleyFloor + 1.2, z));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const river = new THREE.Mesh(
    new THREE.TubeGeometry(riverCurve, 64, 9, 6, false),
    new THREE.MeshLambertMaterial({ color: PALETTE.water, transparent: true, opacity: 0.85 }),
  );
  river.scale.y = 0.12;
  group.add(river);

  // Pine forest: two instanced meshes (trunks, canopies) scattered on low slopes.
  const rng = createRandom(seed + 77);
  const spots = [];
  let tries = 0;
  while (spots.length < 420 && tries < 6000) {
    tries += 1;
    const x = rng.range(-1050, 1050);
    const z = rng.range(-1050, 1050);
    const h = heightAt(x, z);
    if (h > 95 || h < WORLD.valleyFloor + 4) continue;
    if (Math.abs(z - 250) < 120 && Math.abs(x) < 90) continue;
    spots.push({ x, z, h, s: rng.range(0.8, 1.7) });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 5, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: PALETTE.treeTrunk });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const canopyGeo = new THREE.ConeGeometry(3.4, 11, 7);
  const canopyMat = new THREE.MeshLambertMaterial({ color: PALETTE.treeTop });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  spots.forEach((s, i) => {
    p.set(s.x, s.h + 2.2 * s.s, s.z);
    q.identity();
    sc.setScalar(s.s);
    m.compose(p, q, sc);
    trunks.setMatrixAt(i, m);
    p.set(s.x, s.h + (5 + 5.5) * s.s, s.z);
    m.compose(p, q, sc);
    canopies.setMatrixAt(i, m);
  });
  trunks.castShadow = true;
  canopies.castShadow = true;
  group.add(trunks);
  group.add(canopies);

  // Clouds: soft white blobs drifting slowly above the valley.
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  const clouds = new THREE.Group();
  for (let i = 0; i < 16; i += 1) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng.next() * 3);
    for (let j = 0; j < puffs; j += 1) {
      const r = rng.range(14, 30);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set(j * rng.range(16, 26) - puffs * 10, rng.range(-4, 6), rng.range(-12, 12));
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set(rng.range(-900, 900), rng.range(210, 300), rng.range(-1000, 1000));
    cloud.userData.speed = rng.range(1.5, 4);
    clouds.add(cloud);
  }
  group.add(clouds);
  group.userData.clouds = clouds;

  // Home runway: dark strip with a centre line, on the flattened apron.
  const runway = new THREE.Group();
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(26, 1, 300),
    new THREE.MeshLambertMaterial({ color: PALETTE.runway }),
  );
  strip.position.set(0, WORLD.valleyFloor + 2.6, 250);
  runway.add(strip);
  for (let i = 0; i < 9; i += 1) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.4, 14),
      new THREE.MeshBasicMaterial({ color: PALETTE.runwayLine }),
    );
    dash.position.set(0, WORLD.valleyFloor + 3.2, 130 + i * 30);
    runway.add(dash);
  }
  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.4, 6),
    new THREE.MeshBasicMaterial({ color: PALETTE.runwayLine }),
  );
  threshold.position.set(0, WORLD.valleyFloor + 3.2, 108);
  runway.add(threshold);
  group.add(runway);

  return group;
}

export function driftClouds(terrain, dt, t) {
  const clouds = terrain.userData.clouds;
  if (!clouds) return;
  clouds.children.forEach((cloud) => {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 1050) cloud.position.x = -1050;
    cloud.position.y += Math.sin(t * 0.3 + cloud.position.z * 0.01) * dt * 0.4;
  });
}
