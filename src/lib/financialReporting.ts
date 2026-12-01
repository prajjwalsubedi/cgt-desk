import {calculate,type Workpaper,type Result} from './financial';
export type Row=Record<string,string|number>;
export type Period={mode:'all'|'year'|'custom';year:number;from:string;to:string};
export const sumColumns=/^(payment|interest|principal|advance|escrow|recognized|coupon|effective interest|amortization|redemption|rou amortization|lease expense|taxable gain|basis recovery|section 179|bonus|depreciation|regular depreciation|principal reduction|interest accrued|interest paid)$/i;
const money=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const val=(r:Row|undefined,key:string)=>Number(r?.[key]??0);
export function rowDate(r:Row){return r.Date?String(r.Date):r.Year?String(r.Year)+'-12-31':''}
export function fiscalBounds(year:number,endMonth:number,uk=false):[string,string]{
 if(!Number.isInteger(year)||year<1901||year>9998)throw Error('Enter a valid financial year.');
 if(uk&&endMonth===4)return [String(year-1)+'-04-06',String(year)+'-04-05'];
 const end=new Date(Date.UTC(year,endMonth,0));const start=new Date(Date.UTC(year-1,endMonth,1));return [start.toISOString().slice(0,10),end.toISOString().slice(0,10)];
}
export function scopeBounds(p:Period,endMonth:number,uk=false):[string,string]{
 if(p.mode==='all')return ['0000-01-01','9999-12-31'];
 if(p.mode==='year')return fiscalBounds(p.year,endMonth,uk);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(p.from)||!/^\d{4}-\d{2}-\d{2}$/.test(p.to)||p.from>p.to)throw Error('Choose a valid start and end date.');
 return [p.from,p.to];
}
export function scoped(w:Workpaper,bounds:[string,string],full:Result=calculate(w)){
 const [from,to]=bounds;
 const dated=full.rows.filter(r=>rowDate(r));
 const rows=dated.length?dated.filter(r=>rowDate(r)>=from&&rowDate(r)<=to):full.rows;
 const partialDep=(w.kind==='depreciation'||w.kind==='rental')&&from!=='0000-01-01'&&(from.slice(5)!=='01-01'||to.slice(5)!=='12-31');
 const cols=rows.length?Object.keys(rows[0]):dated.length?Object.keys(dated[0]):[];
 const totals=Object.fromEntries(cols.filter(c=>sumColumns.test(c)).map(c=>[c,money(rows.reduce((a,r)=>a+val(r,c),0))]));
 const previous=dated.filter(r=>rowDate(r)<from).at(-1);
 const last=rows.at(-1);
 const first=rows[0];
 const summary:Record<string,number>={};
 if(w.kind==='depreciation'||w.kind==='rental'){
  if(partialDep)throw Error('This depreciation engine produces calendar-year rows. Choose a complete calendar year or full term; partial-year/non-calendar depreciation requires a verified allocation.');
  summary['Original asset cost']=Number(w.inputs.cost||0);
  summary['Depreciable basis']=full.summary.Basis;
  summary['Opening net book value']=first?val(first,'Opening'):previous?val(previous,'Closing'):0;
  summary['Depreciation for period']=totals.Depreciation||0;
  summary['Section 179 (included above)']=totals['Section 179']||0;
  summary['Bonus (included above)']=totals.Bonus||0;
  summary['Opening accumulated depreciation']=first?money(full.summary.Basis-val(first,'Opening')):val(previous,'Accumulated');
  summary['Accumulated depreciation at end']=last?val(last,'Accumulated'):val(previous,'Accumulated');
  summary['Closing net book value']=last?val(last,'Closing'):val(previous,'Closing');
 }else if(w.kind==='lease'){
  summary['Opening lease liability']=first?val(first,'Opening liability'):val(previous,'Closing liability');
  const commencement=w.inputs.start>=from&&w.inputs.start<=to?full.summary['Payment at commencement']||0:0;
  summary['Payment at commencement']=commencement;
  summary['Payments']=money((totals.Payment||0)+commencement);summary['Interest']=totals.Interest||0;
  summary['Closing lease liability']=last?val(last,'Closing liability'):val(previous,'Closing liability');
  summary['Opening ROU asset']=first?val(first,'Opening ROU'):val(previous,'Closing ROU');
  summary['ROU amortization']=totals['ROU amortization']||0;
  summary['Closing ROU asset']=last?val(last,'Closing ROU'):val(previous,'Closing ROU');
  summary['Lease expense']=totals['Lease expense']||0;
 }else if(w.kind==='loan'||w.kind==='mortgage'){
  summary['Opening loan balance']=first?val(first,'Opening balance'):val(previous,'Balance');
  summary['Payments']=totals.Payment||0;summary['Interest paid / capitalized']=totals.Interest||totals['Interest paid']||0;if(w.cashSheet){summary['Interest accrued']=totals['Interest accrued']||0;if(full.summary['Solved amount']!==undefined)summary['Solved amount']=full.summary['Solved amount'];}
  summary['Principal paid']=totals.Principal||0;summary['Advances']=totals.Advance||0;
  summary['Closing loan balance']=last?val(last,'Balance'):val(previous,'Balance');
  if(w.kind==='mortgage')summary.Escrow=totals.Escrow||0;
 }else if(dated.length){Object.assign(summary,totals)}else Object.assign(summary,full.summary);
 return {rows,cols,totals,summary,warnings:[...full.warnings,...((w.kind==='depreciation'||w.kind==='rental')&&(from.slice(5)!=='01-01'||to.slice(5)!=='12-31')&&from!=='0000-01-01'?['Depreciation rows are calendar-year estimates; a non-calendar fiscal period needs a separately verified depreciation allocation.']:[])]};
}
export function yearsFor(papers:Workpaper[],endMonth:number,uk=false){const years=new Set<number>([new Date().getFullYear()]);for(const p of papers){try{for(const row of calculate(p).rows){const d=rowDate(row);if(!d)continue;const y=Number(d.slice(0,4));const [,end]=fiscalBounds(y,endMonth,uk);years.add(d>end?y+1:y)}}catch{/* invalid item is reported separately */}}return [...years].sort((a,b)=>b-a)}
