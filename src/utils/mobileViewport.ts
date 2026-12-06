/**
 * Locks browser and Android WebView pinch/gesture/ctrl-wheel zoom at runtime.
 * Designed for Android 8+ (API 26) WebView, mobile Chrome, and PWA standalone mode.
 */
let zoomLockInstalled = false;

export function installMobileZoomLock(): void {
  if (zoomLockInstalled || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  zoomLockInstalled = true;

  // Ensure viewport meta always stays zoom-locked even if modified dynamically.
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

  // Prevent multi-touch pinch zoom on Android 8 WebView & mobile browsers.
  const preventPinchTouch = (event: TouchEvent) => {
    if (event.touches && event.touches.length > 1) {
      if (event.cancelable) {
        event.preventDefault();
      }
    }
  };

  // Prevent WebKit pinch gesture events.
  const preventGesture = (event: Event) => {
    if (event.cancelable) {
      event.preventDefault();
    }
  };

  // Prevent Ctrl+wheel / trackpad pinch zoom.
  const preventWheelZoom = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) {
      if (event.cancelable) {
        event.preventDefault();
      }
    }
  };

  // Prevent keyboard zoom shortcuts (Ctrl/Cmd + '+', '-', '0').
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
