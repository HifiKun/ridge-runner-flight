// The 3D view: renderer, sky, sun and shadows, fog, and the chase camera that
// follows the Kestrel from behind and above, easing into banks and dives.
import * as THREE from 'three';
import { PALETTE } from './config.js';
import { buildAircraft, poseAircraft } from './aircraft.js';
import { buildTerrain, driftClouds } from './terrain.js';
import { buildRingMeshes } from './rings.js';

export function createRenderer(canvas, seed, rings) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(1800, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      bottom: { value: new THREE.Color(PALETTE.skyBottom) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bottom; void main(){ float h = normalize(vP).y * 0.5 + 0.5; gl_FragColor = vec4(mix(bottom, top, smoothstep(0.02, 0.65, h)), 1.0); }',
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  scene.fog = new THREE.Fog(PALETTE.fog, 500, 1750);

  const sun = new THREE.DirectionalLight(PALETTE.sun, 2.6);
  sun.position.set(400, 600, 300);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -260;
  sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260;
  sun.shadow.camera.bottom = -260;
  sun.shadow.camera.far = 1800;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfe3f2, 0x4a6b3a, 0.9));

  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(34, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }),
  );
  sunBall.position.set(900, 620, -1100);
  scene.add(sunBall);

  const terrain = buildTerrain(seed);
  scene.add(terrain);
  const ringGroup = buildRingMeshes(rings);
  scene.add(ringGroup);
  const plane = buildAircraft();
  scene.add(plane);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 4000);
  const camPos = new THREE.Vector3(0, 60, 280);
  const camLook = new THREE.Vector3(0, 40, 0);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function frame(state, dt, t) {
    poseAircraft(plane, state, dt);
    driftClouds(terrain, dt, t);
    // Chase camera: behind the plane along its heading, above it, looking ahead.
    const back = 22 + state.speed * 0.05;
    const up = 6.5;
    const hx = -Math.sin(state.heading);
    const hz = -Math.cos(state.heading);
    const wantX = state.x - hx * back + Math.sin(state.roll) * 4;
    const wantY = state.y + up - state.pitch * 14;
    const wantZ = state.z - hz * back;
    const k = 1 - Math.pow(0.0015, dt);
    camPos.x += (wantX - camPos.x) * k;
    camPos.y += (wantY - camPos.y) * k;
    camPos.z += (wantZ - camPos.z) * k;
    camera.position.copy(camPos);
    camLook.set(
      state.x + hx * 60,
      state.y + Math.sin(state.pitch) * 40,
      state.z + hz * 60,
    );
    camera.lookAt(camLook);
    camera.fov = 62 + (state.speed / 132) * 10;
    camera.updateProjectionMatrix();
    // Keep the sun's shadow box centred on the plane.
    sun.position.set(state.x + 400, state.y + 500, state.z + 300);
    sun.target.position.set(state.x, state.y, state.z);
    sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  return { frame, ringGroup, scene, camera, renderer };
}
