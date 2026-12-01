import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const motion = gsap.matchMedia();
motion.add('(prefers-reduced-motion: no-preference)', () => {
  for (const item of document.querySelectorAll('[data-reveal]')) {
    gsap.from(item, {
      y: 14,
      duration: .65,
      ease: 'power2.out',
      scrollTrigger: { trigger: item, start: 'top 88%', once: true }
    });
  }
});
