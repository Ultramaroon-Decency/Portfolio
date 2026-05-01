import * as THREE from 'three';
import { getScene, onTick } from '../scene.js';

export function createStarfield() {
  const scene = getScene();
  const count = 12000;

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const twinklePhases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Distribute stars in a large box around the camera path
    positions[i * 3]     = (Math.random() - 0.5) * 3000;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 1000;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6000 - 1100;

    sizes[i] = Math.random() * 2.0 + 0.5;
    twinklePhases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(twinklePhases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vBrightness;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Twinkle
        float twinkle = sin(uTime * 1.5 + aPhase) * 0.3 + 0.7;
        vBrightness = twinkle;

        // Size attenuation
        gl_PointSize = aSize * uPixelRatio * (200.0 / -mvPos.z);
        gl_PointSize = clamp(gl_PointSize, 0.5, 5.0);
      }
    `,
    fragmentShader: `
      varying float vBrightness;

      void main() {
        // Circular point
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;

        float alpha = smoothstep(0.5, 0.1, d) * vBrightness;
        vec3 color = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.95, 0.8), vBrightness);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  onTick((delta, elapsed) => {
    material.uniforms.uTime.value = elapsed;
  });

  return points;
}
