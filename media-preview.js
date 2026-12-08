const sharedPanel = document.createElement('aside');
sharedPanel.id = 'media-preview';
sharedPanel.className = 'media-preview';
sharedPanel.hidden = true;
sharedPanel.setAttribute('aria-label', 'Media preview');

const closeButton = document.createElement('button');
closeButton.type = 'button';
closeButton.className = 'media-preview-close';
closeButton.setAttribute('aria-label', 'Close preview');
closeButton.textContent = '×';
sharedPanel.append(closeButton);
document.body.append(sharedPanel);

let panel = sharedPanel;
let activeTrigger;
let activeSource;
let pinned = false;
let hideTimer;

function hidePreview() {
  clearTimeout(hideTimer);
  if (activeTrigger?.matches('button')) activeTrigger.setAttribute('aria-expanded', 'false');
  if (panel.classList.contains('story-photo')) {
    // Keep the photo mounted so CSS can reverse even halfway through a zoom.
    panel.classList.remove('expanded', 'pinned');
    panel.inert = true;
  } else {
    clearMedia();
  }
  activeTrigger = activeSource = null;
  pinned = false;
}

function clearMedia() {
  const media = panel.querySelector('img, video');
  if (media instanceof HTMLVideoElement) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  media?.remove();
  panel.hidden = true;
  panel.classList.remove('story-preview');
  panel.style.translate = '';
}

function dismissPreview() {
  // Return keyboard focus when the close control disappears.
  if (panel.contains(document.activeElement)) activeTrigger?.focus({ preventScroll: true });
  hidePreview();
}

function scheduleHide() {
  clearTimeout(hideTimer);
  if (pinned) return;
  if (panel.classList.contains('story-photo')) hidePreview();
  else hideTimer = setTimeout(hidePreview, 220);
}

function positionPreview() {
  if (!activeTrigger) return;
  panel.style.translate = '';
  if (panel.classList.contains('story-preview')) {
    const thumbnail = activeTrigger.querySelector('img');
    const anchor = thumbnail.getBoundingClientRect();
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const centerX = anchor.left + anchor.width / 2;
    const left = Math.max(8, Math.min(centerX - width / 2, document.documentElement.clientWidth - width - 8));
    // Photos expand over their thumbnail. Leave the caption exposed for video controls.
    let top = anchor.top + (anchor.height - height) / 2;
    if (panel.querySelector('video')) {
      top = anchor.bottom + 4;
      if (top + height > innerHeight && anchor.top > height) top = anchor.top - height - 4;
    }
    panel.style.setProperty('--preview-left', left + window.scrollX + 'px');
    panel.style.setProperty('--preview-top', top + window.scrollY + 'px');
    if (panel.classList.contains('story-photo') && width && height) {
      panel.style.setProperty('--thumb-x', (centerX - left - width / 2) + 'px');
      panel.style.setProperty('--thumb-scale', anchor.width / width);
    }
    return;
  }
  const box = panel.getBoundingClientRect();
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
  panel = document.getElementById(trigger.getAttribute('aria-controls'));
  if (panel.classList.contains('story-photo')) {
    positionPreview();
    // Commit the thumbnail geometry before starting its first transition.
    panel.getBoundingClientRect();
    panel.inert = false;
    panel.classList.add('expanded');
    if (trigger.matches('button')) trigger.setAttribute('aria-expanded', 'true');
    return;
  }
  const url = source.dataset.preview;
  const label = source.dataset.label || trigger.querySelector('img')?.alt || trigger.textContent.trim();
  const isVideo = url.endsWith('.mp4');
  if (source.closest('.profile-text')) {
    panel.classList.add('story-preview');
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

function bindStoryPhoto(trigger) {
  const photo = sharedPanel.cloneNode(true);
  photo.id = 'preview-' + document.querySelectorAll('.story-photo').length;
  photo.classList.add('story-preview', 'story-photo');
  photo.hidden = false;
  photo.inert = true;
  const image = trigger.querySelector('img').cloneNode();
  image.removeAttribute('class');
  image.alt = trigger.dataset.label || image.alt;
  image.addEventListener('load', () => {
    if (activeTrigger === trigger) positionPreview();
  });
  photo.append(image);
  document.body.append(photo);
  photo.querySelector('button').addEventListener('click', dismissPreview);
  trigger.setAttribute('aria-controls', photo.id);
}

function bindPreview(trigger, source) {
  const storyPhoto = source.closest('.profile-text') && !source.dataset.preview.endsWith('.mp4');
  if (storyPhoto) {
    bindStoryPhoto(trigger);
  } else {
    trigger.setAttribute('aria-controls', sharedPanel.id);
  }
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
    if (storyPhoto) panel.classList.add('pinned');
  });
  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch' || storyPhoto) showPreview(trigger, source);
  });
  trigger.addEventListener('pointerleave', event => {
    if (activeTrigger === trigger && event.pointerType !== 'touch') scheduleHide();
  });
  trigger.addEventListener('focus', () => {
    if (trigger.matches(':focus-visible')) showPreview(trigger, source);
  });
  trigger.addEventListener('blur', () => {
    if (activeTrigger === trigger) scheduleHide();
  });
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
sharedPanel.addEventListener('pointerenter', () => clearTimeout(hideTimer));
sharedPanel.addEventListener('pointerleave', scheduleHide);
sharedPanel.addEventListener('focusin', () => clearTimeout(hideTimer));
sharedPanel.addEventListener('focusout', event => {
  if (!panel.contains(event.relatedTarget)) scheduleHide();
});
closeButton.addEventListener('click', dismissPreview);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && activeTrigger) dismissPreview();
});
document.addEventListener('pointerdown', event => {
  if (!panel.contains(event.target) && !activeSource?.contains(event.target)) hidePreview();
});

// Touch capture keeps event.target on the first thumbnail while the finger moves.
let slidingPhoto = false;
document.addEventListener('touchmove', event => {
  const finger = event.touches[0];
  const source = document.elementFromPoint(finger.clientX, finger.clientY)?.closest('[aria-controls^="preview-"]');
  if (source && event.touches.length === 1) {
    slidingPhoto = true;
    showPreview(source, source);
  } else if (activeTrigger && panel.classList.contains('story-photo')) {
    slidingPhoto = true;
    hidePreview();
  }
}, { passive: true });

function endPhotoSlide() {
  if (slidingPhoto && panel.classList.contains('story-photo')) hidePreview();
  slidingPhoto = false;
}
document.addEventListener('touchend', endPhotoSlide);
document.addEventListener('touchcancel', endPhotoSlide);
