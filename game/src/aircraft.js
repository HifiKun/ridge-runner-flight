// The Kestrel courier plane, built from primitives: a rounded fuselage, low
// wings, tail fins, a spinning propeller and navigation lights. No imported
// model, so the aircraft is original to this game.
import * as THREE from 'three';
import { PALETTE } from './config.js';

export function buildAircraft() {
  const plane = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeBody, roughness: 0.45, metalness: 0.25 });
  const wingMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeWing, roughness: 0.6, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeGlass, roughness: 0.15, metalness: 0.6 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 5.4, 12), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), bodyMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.4;
  nose.castShadow = true;
  plane.add(nose);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10), glassMat);
  canopy.scale.set(1, 0.75, 1.7);
  canopy.position.set(0, 0.62, -0.7);
  plane.add(canopy);

  const wingGeo = new THREE.BoxGeometry(9.2, 0.16, 1.7);
  const wing = new THREE.Mesh(wingGeo, wingMat);
  wing.position.set(0, -0.15, -0.4);
  wing.castShadow = true;
  plane.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 1.7), bodyMat);
  wingTipL.position.set(-4.7, -0.15, -0.4);
  plane.add(wingTipL);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 4.7;
  plane.add(wingTipR);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.1), wingMat);
  tailWing.position.set(0, 0.25, 2.5);
  plane.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.2), bodyMat);
  fin.position.set(0, 0.85, 2.5);
  plane.add(fin);

  const propHub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10), darkMat);
  propHub.rotation.x = Math.PI / 2;
  propHub.position.z = -4.2;
  plane.add(propHub);
  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.28, 3.4, 0.08);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.3 });
  const blade1 = new THREE.Mesh(bladeGeo, bladeMat);
  const blade2 = new THREE.Mesh(bladeGeo, bladeMat);
  blade2.rotation.z = Math.PI / 2;
  prop.add(blade1);
  prop.add(blade2);
  prop.position.z = -4.45;
  plane.add(prop);
  plane.userData.prop = prop;

  const navL = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
  );
  navL.position.set(-4.7, -0.1, -0.4);
  plane.add(navL);
  const navR = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x34d17b }),
  );
  navR.position.set(4.7, -0.1, -0.4);
  plane.add(navR);
  const tailLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  tailLight.position.set(0, 0.3, 2.85);
  plane.add(tailLight);

  const gearGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8);
  [-1.1, 1.1].forEach((x) => {
    const leg = new THREE.Mesh(gearGeo, darkMat);
    leg.position.set(x, -0.95, -0.9);
    plane.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, -1.45, -0.9);
    plane.add(wheel);
  });

  return plane;
}

// Copy the flight state onto the visible plane each frame: position, heading,
// pitch and bank, plus a propeller that spins faster with throttle.
export function poseAircraft(plane, state, dt) {
  plane.position.set(state.x, state.y, state.z);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = state.heading;
  plane.rotation.x = state.pitch;
  plane.rotation.z = state.roll;
  const prop = plane.userData.prop;
  if (prop) prop.rotation.z += dt * (4 + state.throttle * 42);
}
