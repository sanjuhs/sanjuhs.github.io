// The real thumbnail supplies the shape and zoom animation, just like the security robot.
let active;
let pinned = false;
let dragging = false;

function collapse() {
  if (!active) return;
  active.classList.remove('story-expanded');
  if (active.matches('button')) active.setAttribute('aria-expanded', 'false');
  active = null;
  pinned = false;
}

function fitToViewport(trigger) {
  const bounds = trigger.querySelector('.story-thumbnail').getBoundingClientRect();
  if (!bounds.width) return;
  const viewport = document.documentElement.clientWidth;
  const originalZoom = Number(getComputedStyle(trigger).getPropertyValue('--story-zoom'));
  const zoom = Math.min(originalZoom, (viewport - 16) / bounds.width);
  const halfWidth = bounds.width * zoom / 2;
  const center = bounds.left + bounds.width / 2;
  const fittedCenter = Math.max(8 + halfWidth, Math.min(center, viewport - 8 - halfWidth));
  trigger.style.setProperty('--fitted-zoom', zoom);
  trigger.style.setProperty('--story-shift', (fittedCenter - center) + 'px');
}

function expand(trigger) {
  if (active === trigger) return;
  collapse();
  active = trigger;
  fitToViewport(trigger);
  trigger.classList.add('story-expanded');
  if (trigger.matches('button')) trigger.setAttribute('aria-expanded', 'true');
  const image = trigger.querySelector('img');
  if (image.dataset.loop && image.getAttribute('src') !== image.dataset.loop) {
    image.src = image.dataset.loop;
  }
}

for (const trigger of document.querySelectorAll('[data-story-preview]')) {
  if (trigger.matches('button')) trigger.setAttribute('aria-expanded', 'false');
  trigger.addEventListener('pointerenter', () => expand(trigger));
  trigger.addEventListener('pointerleave', event => {
    if (active === trigger && !pinned && event.pointerType !== 'touch') collapse();
  });
  trigger.addEventListener('focus', () => {
    if (trigger.matches(':focus-visible')) expand(trigger);
  });
  trigger.addEventListener('blur', () => {
    if (active === trigger) collapse();
  });
  trigger.addEventListener('click', event => {
    if (trigger.matches('a')) {
      if (event.pointerType !== 'touch' || !event.target.closest('.story-thumbnail')) return;
      event.preventDefault();
    }
    if (active === trigger && pinned) return collapse();
    expand(trigger);
    pinned = true;
  });
}

document.addEventListener('pointerdown', event => {
  if (!active?.contains(event.target)) collapse();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') collapse();
});
window.addEventListener('resize', () => {
  if (active) fitToViewport(active);
});

// Touch captures the initial target, so hit-test the current fingertip during a slide.
document.addEventListener('touchmove', event => {
  const finger = event.touches[0];
  const trigger = document.elementFromPoint(finger.clientX, finger.clientY)?.closest('[data-story-preview]');
  dragging = true;
  if (event.touches.length === 1 && trigger) expand(trigger);
  else collapse();
}, { passive: true });
document.addEventListener('touchend', () => {
  if (dragging) collapse();
  dragging = false;
});
document.addEventListener('touchcancel', () => {
  collapse();
  dragging = false;
});
