const panel = document.createElement('aside');
panel.id = 'media-preview';
panel.className = 'media-preview';
panel.hidden = true;
panel.setAttribute('aria-label', 'Media preview');

const closeButton = document.createElement('button');
closeButton.type = 'button';
closeButton.className = 'media-preview-close';
closeButton.setAttribute('aria-label', 'Close preview');
closeButton.textContent = '×';
panel.append(closeButton);
document.body.append(panel);

let activeTrigger;
let activeSource;
let pinned = false;
let hideTimer;

function hidePreview() {
  clearTimeout(hideTimer);
  if (activeTrigger?.matches('button')) activeTrigger.setAttribute('aria-expanded', 'false');
  const media = panel.querySelector('img, video');
  if (media instanceof HTMLVideoElement) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  media?.remove();
  panel.hidden = true;
  panel.classList.remove('story-preview', 'story-photo');
  panel.style.translate = '';
  activeTrigger = activeSource = null;
  pinned = false;
}

function dismissPreview() {
  // Return keyboard focus when the close control disappears.
  if (panel.contains(document.activeElement)) activeTrigger?.focus({ preventScroll: true });
  hidePreview();
}

function scheduleHide() {
  clearTimeout(hideTimer);
  if (pinned) return;
  hideTimer = setTimeout(hidePreview, 220);
}

function positionPreview() {
  if (!activeTrigger) return;
  panel.style.translate = '';
  const box = panel.getBoundingClientRect();
  if (panel.classList.contains('story-preview')) {
    const thumbnail = activeTrigger.querySelector('img');
    const anchor = thumbnail.getBoundingClientRect();
    const centerX = anchor.left + anchor.width / 2;
    const left = Math.max(8, Math.min(centerX - box.width / 2, document.documentElement.clientWidth - box.width - 8));
    // Photos expand over their thumbnail. Leave the caption exposed for video controls.
    let top = anchor.top + (anchor.height - box.height) / 2;
    if (panel.querySelector('video')) {
      top = anchor.bottom + 4;
      if (top + box.height > innerHeight && anchor.top > box.height) top = anchor.top - box.height - 4;
    }
    panel.style.setProperty('--preview-left', left + window.scrollX + 'px');
    panel.style.setProperty('--preview-top', top + window.scrollY + 'px');
    return;
  }
  const title = activeTrigger.getBoundingClientRect();
  if (box.left < title.right && box.right > title.left && box.top < title.bottom && box.bottom > title.top) {
    // Keep the open panel from covering the phrase or link that opened it.
    const below = title.bottom + 8;
    const above = title.top - box.height - 8;
    const top = below + box.height < innerHeight ? below : Math.max(4, above);
    panel.style.translate = '0 ' + (top - box.top) + 'px';
  }
}

function showPreview(trigger, source) {
  clearTimeout(hideTimer);
  if (activeTrigger === trigger) return;
  hidePreview();
  activeTrigger = trigger;
  activeSource = source;
  const url = source.dataset.preview;
  const label = source.dataset.label || trigger.querySelector('img')?.alt || trigger.textContent.trim();
  const isVideo = url.endsWith('.mp4');
  if (source.closest('.profile-text')) {
    panel.classList.add('story-preview');
    panel.classList.toggle('story-photo', !isVideo);
  }
  const media = document.createElement(isVideo ? 'video' : 'img');
  if (isVideo) {
    media.muted = true;
    media.playsInline = true;
    media.loop = true;
    media.controls = true;
    media.setAttribute('aria-label', label);
    if (source.dataset.poster) media.poster = source.dataset.poster;
  } else {
    media.alt = label;
  }
  media.addEventListener(isVideo ? 'loadedmetadata' : 'load', positionPreview);
  media.src = url;
  panel.append(media);
  panel.hidden = false;
  positionPreview();
  if (isVideo) media.play().catch(() => {});
  if (trigger.matches('button')) trigger.setAttribute('aria-expanded', 'true');
}

function bindPreview(trigger, source) {
  trigger.setAttribute('aria-controls', panel.id);
  if (trigger.matches('button')) {
    trigger.setAttribute('aria-expanded', 'false');
  }
  trigger.addEventListener('click', event => {
    if (trigger.matches('a')) {
      // On touchscreens the story thumbnail previews; the adjacent text follows the link.
      if (!source.closest('.profile-text') || event.pointerType !== 'touch' || !event.target.matches('img')) return;
      event.preventDefault();
    }
    if (activeTrigger === trigger && pinned) return hidePreview();
    showPreview(trigger, source);
    pinned = true;
  });
  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') showPreview(trigger, source);
  });
  trigger.addEventListener('pointerleave', scheduleHide);
  trigger.addEventListener('focus', () => {
    if (trigger.matches(':focus-visible')) showPreview(trigger, source);
  });
  trigger.addEventListener('blur', scheduleHide);
}

for (const source of document.querySelectorAll('[data-preview]')) {
  if (source.matches('li')) {
    const first = source.querySelector('a, button');
    if (first.matches('a')) {
      const button = document.createElement('button');
      button.className = 'touch-preview';
      button.type = 'button';
      button.textContent = 'Preview';
      button.setAttribute('aria-label', 'Preview ' + first.textContent.trim());
      first.after(button);
    }
    source.querySelectorAll('a, button').forEach(trigger => bindPreview(trigger, source));
  } else {
    bindPreview(source, source);
  }
}

window.addEventListener('resize', () => {
  if (panel.classList.contains('story-preview')) positionPreview();
});
panel.addEventListener('pointerenter', () => clearTimeout(hideTimer));
panel.addEventListener('pointerleave', scheduleHide);
panel.addEventListener('focusin', () => clearTimeout(hideTimer));
panel.addEventListener('focusout', event => {
  if (!panel.contains(event.relatedTarget)) scheduleHide();
});
closeButton.addEventListener('click', dismissPreview);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !panel.hidden) dismissPreview();
});
document.addEventListener('pointerdown', event => {
  if (!panel.contains(event.target) && !activeSource?.contains(event.target)) hidePreview();
});
