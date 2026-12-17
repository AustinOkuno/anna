import { contextBridge, ipcRenderer, webUtils } from 'electron';

const api = {
  loadStore: (): Promise<unknown> => ipcRenderer.invoke('store:load'),
  saveStore: (data: unknown): Promise<void> => ipcRenderer.invoke('store:save', data),
  saveStoreSync: (data: unknown): void => void ipcRenderer.sendSync('store:save-sync', data), // on window close
  readFile: (path: string): Promise<Uint8Array> => ipcRenderer.invoke('file:read', path),
  fileExists: (path: string): Promise<boolean> => ipcRenderer.invoke('file:exists', path),
  pendingFile: (): Promise<string | undefined> => ipcRenderer.invoke('file:pending'),
  openDialog: (): Promise<string | undefined> => ipcRenderer.invoke('dialog:open'),
  exportNotes: (name: string, text: string): Promise<boolean> => ipcRenderer.invoke('dialog:export', name, text),
  pathForFile: (file: File): string => webUtils.getPathForFile(file),
  onOpenFile: (cb: (path: string) => void) => ipcRenderer.on('open-file', (_e, p: string) => cb(p)),
  onMenu: (cb: (action: string) => void) => ipcRenderer.on('menu', (_e, a: string) => cb(a)),
};

contextBridge.exposeInMainWorld('anna', api);
export type AnnaApi = typeof api;
