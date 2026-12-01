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
let unsaved=false;
ipcMain.handle('file:setDirty',(_event,dirty:boolean)=>{unsaved=dirty===true});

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

  mainWindow.on('close',event=>{if(unsaved&&mainWindow){const answer=dialog.showMessageBoxSync(mainWindow,{type:'warning',buttons:['Cancel','Discard changes'],defaultId:0,cancelId:0,message:'This workpaper has unsaved changes.',detail:'Cancel and use Save to keep your changes.'});if(answer!==1)event.preventDefault();else unsaved=false;}});
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void mainWindow.loadURL(devUrl);
  else void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
}

/** Guarantee that entity files use the .cgtdesk extension. */
function normalizedFilePath(filePath: string) {
  return filePath.toLowerCase().endsWith('.cgtdesk') ? filePath : `${filePath}.cgtdesk`;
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

/** Save only the selected workpaper; no automatic backup folders. */
function writeWorkpaper(filePath:string,data:unknown){
 const target=normalizedFilePath(filePath);atomicWrite(target,serialize(data));return {filePath:target,backupPath:''};
}
function reportPath(name:string,documentPath?:string){const base=path.basename(name);return documentPath?path.join(path.dirname(documentPath),base):base}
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
  return writeWorkpaper(result.filePath,data);
});

ipcMain.handle('file:saveExisting', async (_event, filePath: string, data: unknown, reason = 'automatic') => {
  if (!filePath) throw new Error('A file path is required before saving.');
  return writeWorkpaper(filePath,data);
});

ipcMain.handle('file:saveAs', async (_event, data: unknown, suggestedName: string) => {
  const result = await dialog.showSaveDialog({
    title: 'Save CGT Desk File As',
    defaultPath: suggestedName.endsWith('.cgtdesk') ? suggestedName : `${suggestedName}.cgtdesk`,
    filters: [{ name: 'CGT Desk File', extensions: ['cgtdesk'] }]
  });
  if (result.canceled || !result.filePath) return null;
  return writeWorkpaper(result.filePath,data);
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
  return { filePath, data };
});

ipcMain.handle('file:exportExcel', async (_event, base64: string, suggestedName: string, documentPath?:string) => {
  const result = await dialog.showSaveDialog({
    title: 'Export Report to Excel',
    defaultPath: reportPath(suggestedName,documentPath),
    filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
  });
  if (result.canceled || !result.filePath) return null;
  fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
  return result.filePath;
});

async function renderPdf(html:string){
 const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'cgt-desk-report-'));
 const source=path.join(dir,'report.html');
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 try{fs.writeFileSync(source,html,'utf8');await win.loadFile(source);return await win.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,margins:{top:0.25,bottom:0.25,left:0.25,right:0.25}})}
 finally{win.destroy();try{fs.rmSync(dir,{recursive:true,force:true})}catch{}}
}
async function exportPdf(html:string,name:string,documentPath?:string){
 const result=await dialog.showSaveDialog({title:'Export PDF',defaultPath:reportPath(name,documentPath),filters:[{name:'PDF',extensions:['pdf']}]});
 if(result.canceled||!result.filePath)return null;
 const pdf=await renderPdf(html);fs.writeFileSync(result.filePath,pdf);return {filePath:result.filePath,base64:pdf.toString('base64')};
}
ipcMain.handle('file:exportPdf',async(_event,html:string,name:string,documentPath?:string)=>(await exportPdf(html,name,documentPath))?.filePath??null);
ipcMain.handle('file:exportPdfSnapshot',async(_event,html:string,name:string,documentPath?:string)=>exportPdf(html,name,documentPath));
ipcMain.handle('file:exportAttachment',async(_event,base64:string,name:string,format:'pdf'|'xlsx',documentPath?:string)=>{
 if(format!=='pdf'&&format!=='xlsx')throw Error('Unsupported report type');
 const result=await dialog.showSaveDialog({title:'Save embedded report',defaultPath:reportPath(name,documentPath),filters:[{name:format==='pdf'?'PDF':'Excel workbook',extensions:[format]}]});
 if(result.canceled||!result.filePath)return null;fs.writeFileSync(result.filePath,Buffer.from(base64,'base64'));return result.filePath;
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
