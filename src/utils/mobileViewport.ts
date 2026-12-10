/**
 * Locks browser/WebView pinch zoom and keeps bottom action bars above the soft keyboard.
 * Uses visualViewport (Android Chrome / Capacitor WebView) when available.
 */

let zoomLockInstalled = false;
let keyboardInsetInstalled = false;

export function installMobileZoomLock(): void {
  if (zoomLockInstalled || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  zoomLockInstalled = true;

  const ensureViewportMeta = () => {
    const meta = document.querySelector('meta[name="viewport"]');
    const lockedContent =
      'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    if (meta) {
      if (meta.getAttribute('content') !== lockedContent) {
        meta.setAttribute('content', lockedContent);
      }
    } else {
      const created = document.createElement('meta');
      created.name = 'viewport';
      created.content = lockedContent;
      document.head?.appendChild(created);
    }
  };
  ensureViewportMeta();

  const preventPinchTouch = (event: TouchEvent) => {
    if (event.touches && event.touches.length > 1) {
      if (event.cancelable) event.preventDefault();
    }
  };

  const preventGesture = (event: Event) => {
    if (event.cancelable) event.preventDefault();
  };

  const preventWheelZoom = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) {
      if (event.cancelable) event.preventDefault();
    }
  };

  const preventKeyboardZoom = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key === '+' || event.key === '=' || event.key === '-' || event.key === '_' || event.key === '0') {
      event.preventDefault();
    }
  };

  document.addEventListener('touchstart', preventPinchTouch, { passive: false });
  document.addEventListener('touchmove', preventPinchTouch, { passive: false });
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  window.addEventListener('wheel', preventWheelZoom, { passive: false });
  window.addEventListener('keydown', preventKeyboardZoom, { passive: false });
}

/**
 * Publishes --app-keyboard-inset (px) so fixed/sticky footers stay above the keyboard.
 * Also scrolls focused inputs into view with extra padding.
 */
export function installKeyboardInsetSync(): void {
  if (keyboardInsetInstalled || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  keyboardInsetInstalled = true;

  const root = document.documentElement;
  let lastInset = -1;

  const applyInset = () => {
    const vv = window.visualViewport;
    let inset = 0;
    if (vv) {
      // Amount of layout viewport covered from the bottom by the keyboard / browser chrome
      inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    }
    // Ignore tiny jitter
    if (Math.abs(inset - lastInset) < 2) return;
    lastInset = inset;
    root.style.setProperty('--app-keyboard-inset', `${inset}px`);
    if (inset > 0) {
      root.classList.add('keyboard-open');
    } else {
      root.classList.remove('keyboard-open');
    }
  };

  const scrollFocusedIntoView = () => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return;
    const tag = el.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !el.isContentEditable) {
      return;
    }
    // Delay so keyboard + visualViewport settle
    window.setTimeout(() => {
      try {
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      } catch {
        try {
          el.scrollIntoView(true);
        } catch {
          /* ignore */
        }
      }
    }, 120);
  };

  applyInset();

  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener('resize', applyInset);
    vv.addEventListener('scroll', applyInset);
  }
  window.addEventListener('resize', applyInset);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(applyInset, 200);
  });
  document.addEventListener('focusin', () => {
    applyInset();
    scrollFocusedIntoView();
  });
  document.addEventListener('focusout', () => {
    window.setTimeout(applyInset, 150);
  });
}

/** Call once at app boot */
export function installMobileViewportGuards(): void {
  installMobileZoomLock();
  installKeyboardInsetSync();
}
