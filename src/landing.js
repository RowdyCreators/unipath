const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const flag = document.querySelector('.flag-control');
const cloth = document.querySelector('.flag-cloth');
if (flag && cloth) {
  cloth.replaceChildren();
  for (let index = 0; index < 16; index++) {
    const strip = document.createElement('span');
    strip.className = 'flag-strip';
    strip.style.setProperty('--i', index);
    cloth.append(strip);
  }
  function resetMotion() {
    flag.classList.remove('is-hovering');
    flag.dataset.paused = 'false';
    flag.setAttribute('aria-pressed', 'false');
    flag.setAttribute('aria-label', reducedMotion.matches ? 'United States flag; animation disabled by your motion preference' : 'Animate the United States flag');
    flag.querySelector('.flag-hint').textContent = reducedMotion.matches ? 'Your next chapter, in the USA' : 'Hover or tap to catch the breeze';
    if (reducedMotion.matches) {
      document.querySelectorAll('[data-tilt]').forEach(scene => {
        scene.style.setProperty('--rx', '0deg');
        scene.style.setProperty('--ry', '0deg');
      });
    }
  }
  flag.addEventListener('click', () => {
    if (reducedMotion.matches) return;
    const playing = flag.getAttribute('aria-pressed') !== 'true';
    flag.setAttribute('aria-pressed', String(playing));
    flag.dataset.paused = String(!playing);
    flag.setAttribute('aria-label', playing ? 'Pause the United States flag animation' : 'Animate the United States flag');
    flag.querySelector('.flag-hint').textContent = playing ? 'Tap again to pause the breeze' : 'Hover or tap to catch the breeze';
  });
  flag.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !reducedMotion.matches) flag.classList.add('is-hovering');
  });
  flag.addEventListener('pointerleave', () => {
    flag.classList.remove('is-hovering');
    flag.dataset.paused = 'false';
  });
  reducedMotion.addEventListener('change', resetMotion);
  resetMotion();
}
document.querySelectorAll('[data-tilt]').forEach(scene => {
  scene.addEventListener('pointermove', event => {
    if (reducedMotion.matches || event.pointerType === 'touch') return;
    const rect = scene.getBoundingClientRect();
    scene.style.setProperty('--rx', `${((event.clientY - rect.top) / rect.height - .5) * -5}deg`);
    scene.style.setProperty('--ry', `${((event.clientX - rect.left) / rect.width - .5) * 7}deg`);
  });
  scene.addEventListener('pointerleave', () => {
    scene.style.setProperty('--rx', '0deg');
    scene.style.setProperty('--ry', '0deg');
  });
});
