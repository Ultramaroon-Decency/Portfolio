import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { updateCamera } from './camera-path.js';

gsap.registerPlugin(ScrollTrigger);

let scrollProgress = 0;

export function getScrollProgress() {
  return scrollProgress;
}

export function initScroll() {
  // Master scroll progress (0→1 over entire page)
  ScrollTrigger.create({
    trigger: '#content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.8,
    onUpdate: (self) => {
      scrollProgress = self.progress;
      updateCamera(scrollProgress);
      // Update scroll progress bar
      const bar = document.getElementById('scroll-progress');
      if (bar) bar.style.width = `${scrollProgress * 100}%`;
    }
  });

  // Section reveal animations
  const sections = document.querySelectorAll('.section-inner');
  sections.forEach((el) => {
    // Skip hero — always visible
    if (el.classList.contains('hero-content')) {
      el.classList.add('visible');
      return;
    }

    ScrollTrigger.create({
      trigger: el.closest('.section'),
      start: 'top 75%',
      end: 'top 25%',
      onEnter: () => el.classList.add('visible'),
      onLeaveBack: () => el.classList.remove('visible'),
    });
  });

  // Nav background on scroll
  const nav = document.getElementById('nav');
  ScrollTrigger.create({
    start: 100,
    end: 99999,
    onUpdate: (self) => {
      if (self.progress > 0) {
        nav.style.background = 'rgba(5, 5, 16, 0.85)';
      } else {
        nav.style.background = 'rgba(5, 5, 16, 0.6)';
      }
    }
  });
}
