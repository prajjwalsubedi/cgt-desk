/** Type-safe bridge exposed by Electron preload.ts to the React renderer. */

export {};
declare global { interface Window { cgtDesk?: {
  createFile(data:unknown,name:string):Promise<{filePath:string;backupPath:string}|null>;
  saveExisting(path:string,data:unknown,reason?:string):Promise<{filePath:string;backupPath:string}>;
  saveAs(data:unknown,name:string):Promise<{filePath:string;backupPath:string}|null>;
  openFile():Promise<{filePath:string;data:unknown}|null>;
  exportExcel(base64:string,name:string):Promise<string|null>;
  previewPdf(html:string):Promise<void>;
  exportPdf(html:string,name:string):Promise<string|null>;
  chooseDocuments():Promise<string[]>;
} } }
