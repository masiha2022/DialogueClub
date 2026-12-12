/**
 * GodClub — Electron main process (Windows / desktop shell)
 *
 * Loads the Vite production build from ../dist
 * Native Android SMS bridge is not available here; SMS falls back to composer / web limits.
 */
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = !app.isPackaged;
const DIST_INDEX = path.join(__dirname, '..', 'dist', 'index.html');

/** @type {BrowserWindow | null} */
let mainWindow = null;

function resolveIcon() {
  const candidates = [
    path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    path.join(__dirname, '..', 'dist', 'pwa-512x512.png'),
    path.join(__dirname, '..', 'assets', 'pwa-512x512.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    title: 'GodClub',
    backgroundColor: '#090B10',
    show: false,
    autoHideMenuBar: true,
    icon: resolveIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Block navigation away from the app origin except about:blank
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://') || url.startsWith('http://localhost')) return;
    event.preventDefault();
    shell.openExternal(url);
  });

  if (isDev && process.env.GODCLUB_ELECTRON_URL) {
    mainWindow.loadURL(process.env.GODCLUB_ELECTRON_URL);
  } else if (fs.existsSync(DIST_INDEX)) {
    mainWindow.loadFile(DIST_INDEX);
  } else {
    mainWindow.loadURL(
      'data:text/html;charset=utf-8,' +
        encodeURIComponent(
          '<html dir="rtl"><body style="font-family:sans-serif;background:#090B10;color:#f5f5f5;padding:2rem">' +
            '<h1>GodClub</h1><p>پوشه <code>dist</code> پیدا نشد. ابتدا <code>npm run build</code> را اجرا کنید.</p></body></html>'
        )
    );
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // Minimal menu (File / View) — RTL labels not critical for OS menu
  const template = [
    {
      label: 'GodClub',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'quit', label: 'خروج' },
      ],
    },
    {
      label: 'نمایش',
      submenu: [
        { role: 'reload', label: 'بارگذاری مجدد' },
        { role: 'toggleDevTools', label: 'ابزار توسعه‌دهنده' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'تمام‌صفحه' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
