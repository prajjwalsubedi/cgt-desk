/**
 * Secure Electron preload bridge.
 * Only the narrow file/export API below is exposed to the renderer through
 * contextBridge; Node integration remains disabled in the React window.
 */

import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('cgtDesk', {
  createFile:(data:unknown,name:string)=>ipcRenderer.invoke('file:create',data,name),
  saveExisting:(path:string,data:unknown,reason?:string)=>ipcRenderer.invoke('file:saveExisting',path,data,reason),
  saveAs:(data:unknown,name:string)=>ipcRenderer.invoke('file:saveAs',data,name),
  openFile:()=>ipcRenderer.invoke('file:open'),
  exportExcel:(base64:string,name:string,documentPath?:string)=>ipcRenderer.invoke('file:exportExcel',base64,name,documentPath),
  exportPdfSnapshot:(html:string,name:string,documentPath?:string)=>ipcRenderer.invoke('file:exportPdfSnapshot',html,name,documentPath),
  exportAttachment:(base64:string,name:string,format:'pdf'|'xlsx',documentPath?:string)=>ipcRenderer.invoke('file:exportAttachment',base64,name,format,documentPath),
  setDirty:(dirty:boolean)=>ipcRenderer.invoke('file:setDirty',dirty),
  previewPdf:(html:string)=>ipcRenderer.invoke('file:previewPdf',html),
  exportPdf:(html:string,name:string,documentPath?:string)=>ipcRenderer.invoke('file:exportPdf',html,name,documentPath),
  chooseDocuments:()=>ipcRenderer.invoke('file:chooseDocuments')
});
export {};
