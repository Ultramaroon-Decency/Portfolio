import { initScene } from './scene.js';
import { initScroll } from './scroll.js';
import { createStarfield } from './bodies/starfield.js';
import { createSun } from './bodies/sun.js';
import { createEarth } from './bodies/earth.js';
import { createMars } from './bodies/mars.js';
import { createJupiter } from './bodies/jupiter.js';
import { createSaturn } from './bodies/saturn.js';
import { createBlackHole } from './bodies/blackhole.js';

// Boot
initScene();

// Populate solar system
createStarfield();
createSun();
createEarth();
createMars();
createJupiter();
createSaturn();
createBlackHole();

// Init scroll-driven animations (after DOM is ready)
initScroll();
