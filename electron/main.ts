/**
 * Electron main process.
 *
 * Owns native windows, file dialogs, atomic .cgtdesk writes, automatic backup
 * retention, document selection, and PDF/Excel export.  Renderer code never
 * receives direct Node.js filesystem access.
 */

import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

let mainWindow: BrowserWindow | null = null;

/** Create the single desktop window with a locked-down renderer security configuration. */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#eef2f7',
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void mainWindow.loadURL(devUrl);
  else void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
}

/** Guarantee that entity files use the .cgtdesk extension. */
function normalizedFilePath(filePath: string) {
  return filePath.toLowerCase().endsWith('.cgtdesk') ? filePath : `${filePath}.cgtdesk`;
}

/** Resolve the reason-specific backup directory beside the working file. */
function backupFolderFor(filePath: string, reason = 'automatic') {
  const safeReason = reason.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  return path.join(path.dirname(filePath), 'backup', safeReason);
}

/** Create a timestamped backup path and its parent directory. */
function backupPathFor(filePath: string, reason = 'automatic') {
  const backupFolder = backupFolderFor(filePath, reason);
  fs.mkdirSync(backupFolder, { recursive: true });
  const base = path.basename(filePath, path.extname(filePath));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.join(backupFolder, `${base}-${stamp}.cgtdesk`);
}

/** Define lightweight retention limits by backup reason to prevent unbounded growth. */
function retentionFor(reason: string) {
  if (reason === 'automatic') return 25;
  if (reason === 'manual') return 15;
  return 10;
}

/** Delete only backups older than the configured retention limit; locked files are ignored safely. */
function cleanupBackups(filePath: string, reason: string) {
  const folder = backupFolderFor(filePath, reason);
  if (!fs.existsSync(folder)) return;
  const files = (fs.readdirSync(folder) as string[])
    .filter((name: string) => name.toLowerCase().endsWith('.cgtdesk'))
    .map((name: string) => ({ name, path: path.join(folder, name), mtime: fs.statSync(path.join(folder, name)).mtimeMs }))
    .sort((left: { mtime: number }, right: { mtime: number }) => right.mtime - left.mtime);

  for (const old of files.slice(retentionFor(reason))) {
    try { fs.unlinkSync(old.path); } catch { /* Keep the application usable if an old backup is locked. */ }
  }
}

/** Serialize and immediately parse once so invalid/circular data fails before any file is replaced. */
function serialize(data: unknown) {
  const json = JSON.stringify(data, null, 2);
  JSON.parse(json);
  return json;
}

/** Write through a temporary file and rename into place to reduce partial-write corruption risk. */
function atomicWrite(filePath: string, contents: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tempPath, contents, 'utf8');
  fs.renameSync(tempPath, filePath);
}

/** Save the working file and a matching backup from the exact same serialized payload. */
function writeFileAndBackup(filePath: string, data: unknown, reason = 'automatic') {
  const target = normalizedFilePath(filePath);
  const json = serialize(data);
  atomicWrite(target, json);
  const backupPath = backupPathFor(target, reason);
  atomicWrite(backupPath, json);
  cleanupBackups(target, reason);
  return { filePath: target, backupPath };
}

/** Snapshot an existing file before actions such as open/import that may precede later changes. */
function backupExistingFile(filePath: string, reason: string) {
  const backupPath = backupPathFor(filePath, reason);
  fs.copyFileSync(filePath, backupPath);
  cleanupBackups(filePath, reason);
  return backupPath;
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('file:create', async (_event, data: unknown, suggestedName: string) => {
  const result = await dialog.showSaveDialog({
    title: 'Choose where to save the new CGT Desk file',
    defaultPath: suggestedName.endsWith('.cgtdesk') ? suggestedName : `${suggestedName}.cgtdesk`,
    filters: [{ name: 'CGT Desk File', extensions: ['cgtdesk'] }]
  });
  if (result.canceled || !result.filePath) return null;
  return writeFileAndBackup(result.filePath, data, 'initial');
});

ipcMain.handle('file:saveExisting', async (_event, filePath: string, data: unknown, reason = 'automatic') => {
  if (!filePath) throw new Error('A file path is required before saving.');
  return writeFileAndBackup(filePath, data, reason);
});

ipcMain.handle('file:saveAs', async (_event, data: unknown, suggestedName: string) => {
  const result = await dialog.showSaveDialog({
    title: 'Save CGT Desk File As',
    defaultPath: suggestedName.endsWith('.cgtdesk') ? suggestedName : `${suggestedName}.cgtdesk`,
    filters: [{ name: 'CGT Desk File', extensions: ['cgtdesk'] }]
  });
  if (result.canceled || !result.filePath) return null;
  return writeFileAndBackup(result.filePath, data, 'save-as');
});

ipcMain.handle('file:open', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'CGT Desk File', extensions: ['cgtdesk'] }]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const filePath = result.filePaths[0];
  const text = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(text) as unknown;
  backupExistingFile(filePath, 'opened');
  return { filePath, data };
});

ipcMain.handle('file:exportExcel', async (_event, base64: string, suggestedName: string) => {
  const result = await dialog.showSaveDialog({
    title: 'Export Report to Excel',
    defaultPath: suggestedName,
    filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
  });
  if (result.canceled || !result.filePath) return null;
  fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
  return result.filePath;
});

ipcMain.handle('file:exportPdf', async (_event, html: string, suggestedName: string) => {
  const result = await dialog.showSaveDialog({
    title: 'Export Report to PDF',
    defaultPath: suggestedName,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePath) return null;

  const reportWindow = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  const tempHtml = path.join(app.getPath('temp'), `cgt-desk-report-${process.pid}-${Date.now()}.html`);

  try {
    fs.writeFileSync(tempHtml, html, 'utf8');
    await reportWindow.loadFile(tempHtml);
    const pdf = await reportWindow.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0.25, bottom: 0.25, left: 0.25, right: 0.25 }
    });
    fs.writeFileSync(result.filePath, pdf);
    return result.filePath;
  } finally {
    reportWindow.destroy();
    try { fs.unlinkSync(tempHtml); } catch { /* Temporary file cleanup is best effort. */ }
  }
});

ipcMain.handle('file:chooseDocuments', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] });
  return result.canceled ? [] : result.filePaths;
});

/** Render actual PDF bytes using the same settings as export, then open a local PDF viewer. */
ipcMain.handle('file:previewPdf', async (_event, html: string) => {
  const folder = fs.mkdtempSync(path.join(app.getPath('temp'), 'cgt-desk-preview-'));
  const source = path.join(folder, 'report.html');
  const pdfPath = path.join(folder, 'report.pdf');
  const render = new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
  let preview: BrowserWindow | undefined;
  const cleanup=()=>{try{fs.rmSync(folder,{recursive:true,force:true});}catch{/* best effort */}};
  try {
    fs.writeFileSync(source,html,'utf8');
    await render.loadFile(source);
    fs.writeFileSync(pdfPath,await render.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,margins:{top:0.25,bottom:0.25,left:0.25,right:0.25}}));
    preview=new BrowserWindow({title:'PDF Preview',width:1100,height:850,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,plugins:true}});
    preview.on('closed',cleanup);
    await preview.loadFile(pdfPath);
  } catch(error){preview?.destroy();cleanup();throw error;} finally{render.destroy();}
});
