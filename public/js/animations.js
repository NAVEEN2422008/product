document.addEventListener('DOMContentLoaded', function () {
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Smooth anchor link navigation only (never hijack native wheel/trackpad scrolling)
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        const top = targetEl.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({
          top,
          behavior: isReduced ? 'auto' : 'smooth'
        });
      }
    });
  });

  if (isReduced || typeof gsap === 'undefined') return;
  if (typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
  }

  // Subtle Hero Entrance
  const heroTextCol = document.querySelector('.hero-text-col');
  if (heroTextCol) {
    gsap.from('.hero-text-col > *', {
      y: 14,
      opacity: 0,
      duration: 0.4,
      stagger: 0.05,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    });
  }

  const heroVisual = document.querySelector('.hero-model-poster-wrap');
  if (heroVisual) {
    gsap.from(heroVisual, {
      y: 12,
      scale: 0.98,
      opacity: 0,
      duration: 0.45,
      delay: 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    });
  }

  if (typeof ScrollTrigger === 'undefined') return;

  // Crisp Section & Card Scroll Reveals (immediateRender: false so fast scrolling never hides content)
  const revealGroups = [
    { container: '.the-drop-section', items: '.streetwear-card' },
    { container: '.disrupt-editorial-section', items: '.editorial-card' },
    { container: '.how-it-works-streetwear', items: '.how-step-card' },
    { container: '.products-content', items: '.product-card' },
    { container: '.trust-features-bar', items: '.trust-item' },
    { container: '.related-products-section', items: '.product-card' }
  ];

  revealGroups.forEach(({ container, items }) => {
    const section = document.querySelector(container);
    if (!section) return;
    const targets = section.querySelectorAll(items);
    if (targets.length === 0) return;

    gsap.from(targets, {
      scrollTrigger: {
        trigger: section,
        start: 'top 95%',
        once: true
      },
      y: 14,
      opacity: 0.01,
      duration: 0.35,
      stagger: 0.03,
      ease: 'power3.out',
      immediateRender: false,
      clearProps: 'transform,opacity'
    });
  });
});
