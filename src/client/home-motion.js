import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  for (const item of document.querySelectorAll('[data-reveal]')) {
    const timeline = gsap.timeline({
      defaults: {ease: 'power3.out', duration: .68},
      scrollTrigger: {trigger: item, start: 'top 90%', once: true}
    });
    timeline.from(item.children, {
      y: innerWidth < 700 ? 9 : 18, opacity: .68,
      stagger: .075, clearProps: 'transform,opacity'
    });
  }
});
