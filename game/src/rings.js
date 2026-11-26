// The ring course: glowing hoops strung down the valley. Each ring knows its
// centre, its radius and whether the plane has flown it yet.
import * as THREE from 'three';
import { PALETTE, RINGS } from './config.js';
import { createRandom } from './random.js';
import { heightAt } from './terrain.js';

export function buildCourse(seed) {
  const rng = createRandom(seed + 31);
  const rings = [];
  let x = 0;
  let z = 250 - RINGS.firstGap;
  for (let i = 0; i < RINGS.count; i += 1) {
    const targetX = Math.sin((i + 1) * 0.9) * RINGS.lateralSwing;
    x += (targetX - x) * 0.55 + rng.range(-30, 30);
    z -= i === 0 ? 0 : RINGS.gap;
    const ground = heightAt(x, z);
    const y = Math.max(
      ground + 22,
      rng.range(RINGS.minAlt, RINGS.maxAlt),
    );
    rings.push({ x, y, z, radius: RINGS.radius, flown: false, index: i });
  }
  return rings;
}

export function buildRingMeshes(rings) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.ring,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  });
  const doneMat = new THREE.MeshBasicMaterial({
    color: PALETTE.ringDone,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  rings.forEach((ring) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 1.1, 10, 40), ringMat.clone());
    mesh.position.set(ring.x, ring.y, ring.z);
    mesh.userData.ring = ring;
    mesh.userData.ringMat = ringMat;
    mesh.userData.doneMat = doneMat;
    group.add(mesh);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), beaconMat);
    beacon.position.set(ring.x, ring.y, ring.z);
    group.add(beacon);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, ring.y - 4, 6),
      new THREE.MeshBasicMaterial({ color: PALETTE.ring, transparent: true, opacity: 0.18 }),
    );
    post.position.set(ring.x, (ring.y + 4) / 2, ring.z);
    group.add(post);
  });
  return group;
}

// Mark a ring flown: turn its hoop green so the pilot can see progress at a glance.
export function markRingFlown(ringGroup, ring) {
  ringGroup.children.forEach((child) => {
    if (child.userData.ring === ring && child.geometry.type === 'TorusGeometry') {
      child.material = child.userData.doneMat;
    }
  });
}

// The next ring the pilot should aim for, or null when the course is done.
export function nextRing(rings) {
  return rings.find((r) => !r.flown) ?? null;
}
