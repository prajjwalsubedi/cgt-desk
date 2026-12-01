import type {AppFile,Country,EntityProfile} from '../types';
import {modules,newWorkpaper,type Kind} from './financial';
import {defaultTaxYear,defaultFinancialYearEndMonth} from './rules';
export type DocumentKind=Kind|'capitalGains';
export type Attachment={name:string;format:'pdf'|'xlsx';base64:string;createdAt:string};
export const documentLabels:Record<DocumentKind,string>={capitalGains:'Capital gains / investment workpaper',...Object.fromEntries(Object.entries(modules).map(([k,v])=>[k,v.label]))} as Record<DocumentKind,string>;
export function createDocument(kind:DocumentKind,country:Country,id:string):AppFile{
 const month=defaultFinancialYearEndMonth(country),year=defaultTaxYear(country,new Date().getFullYear(),month),now=new Date().toISOString();
 const entity:EntityProfile={name:'',country,entityType:'Workpaper',currency:year.currency,taxYearLabel:year.label,taxYearStart:year.start,taxYearEnd:year.end,financialYearEndMonth:month};
 return {version:6,documentKind:kind,entity,transactions:[],valuations:[],accounts:[],statements:[],documents:[],reconciliations:[],investmentAssets:[],financialWorkpapers:kind==='capitalGains'?[]:[newWorkpaper(kind,id)],attachments:[],createdAt:now,updatedAt:now};
}
export function documentName(file:AppFile){return (file.documentKind&&file.documentKind!=='capitalGains'?file.financialWorkpapers?.[0]?.name:file.entity.name)?.trim()||'Untitled '+(file.documentKind?documentLabels[file.documentKind]:'workpaper')}
export function filename(file:AppFile){return documentName(file).replace(/[\\/:*?"<>|]+/g,'-').slice(0,120)+'.cgtdesk'}
export function attach(file:AppFile,a:Attachment):AppFile{return {...file,attachments:[...(file.attachments||[]).filter(x=>x.name!==a.name||x.format!==a.format),a]}}
/** Existing multi-item files can be opened as legacy workpapers without silently discarding data. */
export function validateDocument(file:AppFile){
 if(!file.documentKind)return;
 if(!Object.prototype.hasOwnProperty.call(documentLabels,file.documentKind))throw Error('Unsupported workpaper type.');
 if(file.documentKind!=='capitalGains'&&(file.financialWorkpapers?.length!==1||file.financialWorkpapers[0].kind!==file.documentKind))throw Error('A standalone calculation file must contain exactly one matching workpaper.');
}
