import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const dataDir = () => process.env.ANNA_DATA_DIR || app.getPath('userData');
const storePath = () => join(dataDir(), 'anna.json');
const isPdf = (p: string) => /\.pdf$/i.test(p) && existsSync(p);

let win: BrowserWindow | undefined;
let pendingFile: string | undefined = fileFromArgv(process.argv);

function fileFromArgv(argv: string[]): string | undefined {
  const f = argv.slice(1).find((a) => !a.startsWith('-') && /\.pdf$/i.test(a));
  return f && isPdf(resolve(f)) ? resolve(f) : undefined;
}

function openInWindow(path: string) {
  if (!win) return void (pendingFile = path);
  if (win.isMinimized()) win.restore();
  win.focus();
  win.webContents.send('open-file', path);
}

function createWindow() {
  win = new BrowserWindow({
    icon: join(__dirname, '..', 'build', 'icon.png'),
    width: 1280, height: 860, minWidth: 640, minHeight: 480,
    title: 'anna', backgroundColor: '#f7f5f0', show: false,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.once('ready-to-show', () => win?.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => (win = undefined));
  void win.loadFile(join(__dirname, 'index.html'));
}

function buildMenu() {
  const send = (action: string) => () => win?.webContents.send('menu', action);
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    { label: 'File', submenu: [
      { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: send('open') },
      { label: 'Library', accelerator: 'CmdOrCtrl+L', click: send('library') },
      { label: 'Export Notes…', accelerator: 'CmdOrCtrl+E', click: send('export') },
      { type: 'separator' }, isMac ? { role: 'close' } : { role: 'quit' },
    ] },
    { label: 'Edit', submenu: [{ role: 'copy' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
  ]));
}

ipcMain.handle('store:load', () => {
  try { return JSON.parse(readFileSync(storePath(), 'utf8')); } catch { return {}; }
});
ipcMain.handle('store:save', (_e, data: unknown) => {
  mkdirSync(dataDir(), { recursive: true });
  const tmp = storePath() + '.tmp';
  writeFileSync(tmp, JSON.stringify(data));
  renameSync(tmp, storePath()); // atomic: never leave a half-written library
});
ipcMain.handle('file:read', async (_e, path: string) => {
  if (typeof path !== 'string' || !isPdf(path)) throw new Error('Not a readable PDF: ' + path);
  return new Uint8Array(await readFile(path));
});
ipcMain.handle('file:exists', (_e, path: string) => typeof path === 'string' && isPdf(path));
ipcMain.handle('file:pending', () => { const f = pendingFile; pendingFile = undefined; return f; });
ipcMain.handle('dialog:open', async () => {
  const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'PDF books', extensions: ['pdf'] }] });
  return r.canceled ? undefined : r.filePaths[0];
});
ipcMain.handle('dialog:export', async (_e, name: string, text: string) => {
  const r = await dialog.showSaveDialog(win!, { defaultPath: name, filters: [{ name: 'Markdown', extensions: ['md'] }] });
  if (r.canceled || !r.filePath) return false;
  await writeFile(r.filePath, text, 'utf8');
  return true;
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => { const f = fileFromArgv(argv); if (f) openInWindow(f); });
  app.on('open-file', (e, path) => { e.preventDefault(); openInWindow(path); }); // macOS Finder
  app.whenReady().then(() => {
    buildMenu();
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
