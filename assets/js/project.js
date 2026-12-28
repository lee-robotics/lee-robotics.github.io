// project.js — behaviour shared by the hand-written project pages
// (projects/solder, projects/egoavoid, projects/powder): the section nav
// highlight and in-view playback of the muted clips. The generated reflex page
// has its own script (projects/reflex/script.js), which adds sub-section menus.

// Highlight the section nav link for the section at the top of the viewport.
(() => {
  const links = [...document.querySelectorAll('.project-nav a')];
  const sections = links.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  if (!sections.length) return;
  let queued = false;
  function update() {
    const threshold = window.innerHeight * 0.35;
    let active = sections[0];
    sections.forEach((section) => { if (section.getBoundingClientRect().top <= threshold) active = section; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 5) active = sections[sections.length - 1];
    links.forEach((link) => {
      if (link.getAttribute('href') === `#${active.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    queued = false;
  }
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// Play the muted clips (video[data-autoplay]) only while they are on screen. With
// reduced motion requested they stay on their posters until the visitor presses play.
(() => {
  const clips = [...document.querySelectorAll('video[data-autoplay]')];
  if (!clips.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    });
  }, { threshold: 0.25 });
  clips.forEach((clip) => observer.observe(clip));
})();
