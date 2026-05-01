import * as THREE from 'three';
import { getCamera } from './scene.js';

// Planet positions — spaced far apart along forward z-axis
// Each planet is encountered one at a time during the scroll journey
export const PLANET_POSITIONS = [
  new THREE.Vector3(0, 0, 0),             // Sun — origin
  new THREE.Vector3(30, 5, -350),          // Earth
  new THREE.Vector3(-20, -10, -750),       // Mars
  new THREE.Vector3(40, 15, -1200),        // Jupiter
  new THREE.Vector3(-30, -5, -1700),       // Saturn
  new THREE.Vector3(0, 0, -2250),          // Black Hole
];

// Camera waypoints — positioned to fly TOWARD each planet in sequence
const cameraWaypoints = [
  new THREE.Vector3(0, 8, 55),             // Start: looking at Sun
  new THREE.Vector3(25, 12, -310),         // Near Earth
  new THREE.Vector3(-15, -3, -710),        // Near Mars
  new THREE.Vector3(35, 22, -1160),        // Near Jupiter
  new THREE.Vector3(-25, 2, -1660),        // Near Saturn
  new THREE.Vector3(0, 8, -2210),          // Near Black Hole
];

// Build a smooth CatmullRom spline through the waypoints
const curve = new THREE.CatmullRomCurve3(cameraWaypoints, false, 'catmullrom', 0.3);

// Look-at targets (the planet positions themselves)
const lookAtTargets = PLANET_POSITIONS.map((p) => p.clone());

/**
 * Update camera position and orientation based on scroll progress (0→1).
 */
export function updateCamera(progress) {
  const camera = getCamera();
  if (!camera) return;

  // Clamp progress
  const t = Math.max(0, Math.min(1, progress));

  // Get position on curve
  const pos = curve.getPointAt(t);
  camera.position.copy(pos);

  // Determine which segment we're in (0-5)
  const segFloat = t * (PLANET_POSITIONS.length - 1);
  const segIndex = Math.min(Math.floor(segFloat), PLANET_POSITIONS.length - 2);
  const segT = segFloat - segIndex;

  // Interpolate look-at target between current and next planet
  const lookAt = new THREE.Vector3().lerpVectors(
    lookAtTargets[segIndex],
    lookAtTargets[segIndex + 1],
    segT
  );

  camera.lookAt(lookAt);
}

export function getCurve() {
  return curve;
}
