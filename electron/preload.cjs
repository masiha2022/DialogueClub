/**
 * Preload bridge — expose a small, safe desktop API to the renderer.
 * Android native SMS is intentionally NOT available on Windows.
 */
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('GodClubDesktop', {
  platform: process.platform,
  isDesktop: true,
  /** Desktop shell has no SEND_SMS; UI should prefer composer / copy. */
  supportsDirectSms: false,
});
