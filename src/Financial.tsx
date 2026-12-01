import CashFlowGrid from './CashFlowGrid';
import {emptyCashSheet} from './lib/cashFlow';
import {useMemo,useState} from 'react';
import * as XLSX from 'xlsx';
import {calculate,modules,newWorkpaper,type Kind,type Workpaper} from './lib/financial';
import {scopeBounds,scoped,yearsFor,type Period,type Row} from './lib/financialReporting';
import type {AppFile} from './types';
import type {Attachment} from './lib/workpaperFile';
export type FinancePage='financial'|'loans'|'leases'|'fixedAssets'|'depreciation'|'financialReports';
const titles:Record<FinancePage,string>={financial:'Other Calculators',loans:'Loan Schedules',leases:'Lease Schedules',fixedAssets:'Fixed Asset Register',depreciation:'Depreciation Schedules',financialReports:'Financial Reports'};
const kinds:Record<FinancePage,Kind[]>={loans:['loan','mortgage'],leases:['lease'],fixedAssets:['depreciation','rental'],depreciation:['depreciation','rental'],financial:['homeOffice','prepaid','deferred','tvm','bond','installment'],financialReports:Object.keys(modules) as Kind[]};
const isAsset=(p:Workpaper)=>p.kind==='depreciation'||p.kind==='rental';
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
const fmt=(v:string|number|undefined)=>typeof v==='number'?v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):v??'';
const numberFmt=(key:string,v:string|number|undefined)=>typeof v==='number'&&/^(year|period)$/.test(key.toLowerCase())?String(v):fmt(v);
type Basis='saved'|'book'|'tax';
function basicFields(kind:Kind,method?:string):string[]{
 if(kind==='loan'||kind==='mortgage')return ['principal','rate','start','periods','frequency','payment',...(kind==='mortgage'?['escrow']:[])];
 if(kind==='lease')return ['standard','payment','rate','periods','frequency','start','timing'];
 if(kind==='depreciation'||kind==='rental')return ['cost','start','method',...(['Residential 27.5','Nonresidential 39'].includes(method||'')?['land']:['life']),...(method==='MACRS GDS'?['convention']:[]),...(method==='Custom tax rates'?['custom']:[])];
 return modules[kind].fields.map(f=>f.key);
}
function effective(p:Workpaper,basis:Basis):Workpaper {
 if(!isAsset(p)||basis==='saved')return p;
 const override=basis==='book'?p.bookInputs:p.taxInputs;
 const defaults:Record<string,string>=basis==='book'?{method:'Straight-line',convention:'Full year',section179:'0',bonus:'0'}:{method:p.kind==='rental'?'Residential 27.5':'MACRS GDS',convention:p.kind==='rental'?'Mid-month':'Half-year',salvage:'0'};
 return {...p,inputs:{...p.inputs,...defaults,...override}};
}
function tableHtml(cols:string[],rows:Row[],totals:Record<string,number>={}){
 if(!cols.length)return '<p>No schedule rows.</p>';
 return '<table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+cols.map(c=>'<td>'+esc(numberFmt(c,row[c]))+'</td>').join('')+'</tr>').join('')+'</tbody>'+(Object.keys(totals).length?'<tfoot><tr>'+cols.map((c,i)=>'<td>'+esc(i===0?'Total':c in totals?fmt(totals[c]):'')+'</td>').join('')+'</tr></tfoot>':'')+'</table>';
}
function ScheduleTable({cols,rows,totals={}}:{cols:string[];rows:Row[];totals?:Record<string,number>}){
 if(!rows.length)return <p className="finance-empty">No schedule rows for this period.</p>;
 return <div className="finance-table"><table><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{cols.map(c=><td key={c}>{numberFmt(c,row[c])}</td>)}</tr>)}</tbody>{Object.keys(totals).length>0&&<tfoot><tr>{cols.map((c,i)=><td key={c}>{i===0?'Total':c in totals?fmt(totals[c]):''}</td>)}</tr></tfoot>}</table></div>;
}
const reportCss='@page{size:A4 landscape;margin:12mm}body{font:11px Arial;color:#182235}h1{font-size:20px;margin-bottom:4px}h2{font-size:14px;margin-top:18px}h3{font-size:12px}table{width:100%;border-collapse:collapse;margin:8px 0 18px}thead{display:table-header-group}th,td{padding:5px 7px;text-align:right;border-bottom:1px solid #dce2e8}th{background:#e9edf2;font-weight:bold}th:first-child,td:first-child{text-align:left}tfoot td{font-weight:bold;border-top:1px solid #182235;border-bottom:3px double #182235}tr{break-inside:avoid}.notes{white-space:pre-wrap}.item{break-before:page}.item:first-of-type{break-before:auto}';
export default function Financial({file,onChange,page,initialTarget,standalone=false,documentPath='',onAttachment}:{file:AppFile;onChange:(rows:Workpaper[])=>void;page:FinancePage;initialTarget?:{id:string;mode:'edit'|'report'};standalone?:boolean;documentPath?:string;onAttachment?:(a:Attachment)=>void}){
 const all=file.financialWorkpapers||[];
 const [kind,setKind]=useState<Kind>(kinds[page][0]);
 const [selected,setSelected]=useState(initialTarget?.id||(standalone?all[0]?.id:'')||'');
 const [view,setView]=useState<'register'|'edit'|'report'>(initialTarget?.mode||(standalone?'edit':page==='financialReports'?'report':'register'));
 const [period,setPeriod]=useState<Period>({mode:'all',year:new Date().getFullYear(),from:new Date().getFullYear()+'-01-01',to:new Date().getFullYear()+'-12-31'});
 const [basis,setBasis]=useState<Basis>('saved');
 const [search,setSearch]=useState('');
 const [msg,setMsg]=useState('');
 const [reportType,setReportType]=useState<'all'|Kind>('all');
 const [scope,setScope]=useState<'individual'|'all'>(initialTarget?'individual':page==='financialReports'?'all':'individual');
 const [detail,setDetail]=useState<'detail'|'summary'>('detail');
 const [busy,setBusy]=useState(false);
 const [advanced,setAdvanced]=useState(false);
 const [gridMode,setGridMode]=useState(()=>!all[0]?.inputs.start||!!all[0]?.cashSheet);
 const visible=all.filter(p=>kinds[page].includes(p.kind));
 const filtered=visible.filter(p=>[p.name,p.reference,p.category,p.account].some(v=>(v||'').toLowerCase().includes(search.toLowerCase())));
 const paper=all.find(p=>p.id===selected);
 const active=paper?effective(paper,basis):undefined;
 const endMonth=file.entity.financialYearEndMonth||12;
 const uk=file.entity.country==='UK';
 const options=useMemo(()=>yearsFor(visible,endMonth,uk),[all,page,endMonth,uk]);
 const reportPapers=(scope==='individual'?(paper?[paper]:[]):visible.filter(p=>reportType==='all'||p.kind===reportType)).map(p=>effective(p,basis));
 const computed=useMemo(()=>{
 try{
 const bounds=scopeBounds(period,endMonth,uk);
 const results=reportPapers.map(p=>{try{if(!p.name.trim())throw Error('Enter a name and complete the record before generating a report.');return {p,data:scoped(p,bounds),error:''}}catch(e){return {p,data:null,error:e instanceof Error?e.message:String(e)}}});
 return {bounds,results,error:''};
 }catch(e){return {bounds:['',''] as [string,string],results:[],error:e instanceof Error?e.message:String(e)}}
 },[all,selected,scope,reportType,basis,period,endMonth,uk,page]);
 const reportLabel=period.mode==='all'?'Full term / all years':computed.bounds.join(' to ');
 const issues=computed.results.filter(r=>r.error);
 const valid=computed.results.filter(r=>r.data!==null);
 const canExport=valid.length>0&&!issues.length&&!computed.error;
 const assetReport=scope==='all'&&valid.length>0&&valid.every(({p})=>isAsset(p));
 const assetRows:Row[]=assetReport?valid.map(({p,data})=>({Asset:p.name||'Untitled',Reference:p.reference||'',Category:p.category||'',Method:p.inputs.method||'',Cost:Number(p.inputs.cost||0),'Opening NBV':data?.summary['Opening net book value']||0,'Depreciation':data?.summary['Depreciation for period']||0,'Accumulated depreciation':data?.summary['Accumulated depreciation at end']||0,'Closing NBV':data?.summary['Closing net book value']||0})):[];
 const assetCols=assetRows.length?Object.keys(assetRows[0]):[];
 const assetTotals=Object.fromEntries(assetCols.slice(4).map(c=>[c,assetRows.reduce((sum,row)=>sum+Number(row[c]||0),0)]));
 function update(p:Workpaper){onChange(all.map(x=>x.id===p.id?p:x))}
 function open(p:Workpaper,mode:'edit'|'report'){setSelected(p.id);setScope('individual');setView(mode);setBasis('saved');setMsg('')}
 function add(){const p=newWorkpaper(kind,crypto.randomUUID());p.name='';p.reference='';p.category='';p.account='';onChange([...all,p]);open(p,'edit');setMsg('New record created. Enter its name and details.')}
 function duplicate(){if(!paper)return;const p={...paper,id:crypto.randomUUID(),name:(paper.name||'Untitled')+' (copy)',inputs:{...paper.inputs},bookInputs:paper.bookInputs?{...paper.bookInputs}:undefined,taxInputs:paper.taxInputs?{...paper.taxInputs}:undefined};onChange([...all,p]);open(p,'edit')}
 function remove(){if(!paper||!window.confirm('Permanently delete this record and its schedules?'))return;onChange(all.filter(x=>x.id!==paper.id));setSelected('');setView('register')}
 function fieldChange(key:string,value:string){
 if(!paper)return;
 const shared=['cost','land','use','start'];
 if(isAsset(paper)&&basis!=='saved'&&!shared.includes(key)){
 const target=basis==='book'?'bookInputs':'taxInputs';
 update({...paper,[target]:{...paper[target],[key]:value}});
 }else update({...paper,inputs:{...paper.inputs,[key]:value}});
 }
 function batch(){setScope('all');setSelected('');setView('report');setReportType('all')}
 function html(){
 const sections=valid.map(({p,data})=>{if(!data)return '';return '<section class="item"><h2>'+esc(p.name||'Untitled')+' | '+esc(modules[p.kind].label)+'</h2><p>Reference: '+esc(p.reference||'—')+' | Account: '+esc(p.account||'—')+' | Category: '+esc(p.category||'—')+'</p>'+tableHtml(['Description','Amount'],Object.entries(data.summary).map(([k,v])=>({Description:k,Amount:v})))+(detail==='detail'?'<h3>Schedule</h3>'+tableHtml(data.cols,data.rows,data.totals):'')+'<h3>Calculation inputs</h3>'+tableHtml(['Input','Value'],modules[p.kind].fields.map(f=>({Input:f.label,Value:p.inputs[f.key]||''})))+'<p class="notes">'+esc([p.notes,...data.warnings].filter(Boolean).join('\n'))+'</p></section>'}).join('');
 return '<!doctype html><html><head><meta charset="utf-8"><style>'+reportCss+'</style></head><body><h1>'+esc(file.entity.name)+'</h1><h2>'+esc(scope==='individual'?(paper?.name||'Individual schedule'):titles[page]+' report')+'</h2><p>'+esc(reportLabel)+' | '+esc(file.entity.currency)+' | '+esc(basis==='saved'?'Saved calculation basis':basis==='book'?'Book basis':'Tax basis')+'</p>'+(assetReport?'<h2>Consolidated fixed asset / depreciation register</h2>'+tableHtml(assetCols,assetRows,assetTotals):'')+sections+'</body></html>';
 }
 async function output(type:'preview'|'pdf'|'excel'){
 if(!canExport||busy)return;
 setBusy(true);setMsg('');
 try{const api=window.cgtDesk;if(!api)throw Error('Desktop export unavailable');
 const name=((standalone?paper?.name:file.entity.name+'-'+(scope==='individual'?paper?.name:titles[page]))+'-'+(period.mode==='all'?'full-term':period.mode==='year'?'FY'+period.year:period.from+'-'+period.to)).replace(/[^a-z0-9_-]+/gi,'-');
 if(type==='preview'){await api.previewPdf(html());setMsg('PDF preview opened.')}
 else if(type==='pdf'){const out=await api.exportPdfSnapshot(html(),name+'.pdf',documentPath);if(out){onAttachment?.({name:name+'.pdf',format:'pdf',base64:out.base64,createdAt:new Date().toISOString()});setMsg('PDF exported and attached. Save workpaper to retain it: '+out.filePath)}}
 else{
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Entity',file.entity.name],['Report period',reportLabel],['Currency',file.entity.currency],['Basis',basis],['Item','Measure','Amount'],...valid.flatMap(({p,data})=>Object.entries(data?.summary||{}).map(([k,v])=>[p.name,k,v]))]),'Summary');
 if(assetReport)XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([assetCols,...assetRows.map(row=>assetCols.map(c=>row[c])),assetCols.map((c,i)=>i===0?'Total':c in assetTotals?assetTotals[c]:'')]),'Fixed asset register');
 valid.forEach(({p,data},i)=>{if(!data)return;const lines:(string|number)[][]=[['Record',p.name],['Reference',p.reference||''],['Account',p.account||''],['Report period',reportLabel],...Object.entries(data.summary),[],['Inputs'],...modules[p.kind].fields.map(f=>[f.label,p.inputs[f.key]||'']),[],['Notes',p.notes],...data.warnings.map(w=>[w])];if(detail==='detail')lines.push([],data.cols,...data.rows.map(row=>data.cols.map(c=>row[c]??'')),data.cols.map((c,j)=>j===0?'Total':c in data.totals?data.totals[c]:''));XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(lines),'Item '+(i+1))});
 const base64=XLSX.write(book,{bookType:'xlsx',type:'base64'});const p=await api.exportExcel(base64,name+'.xlsx',documentPath);if(p){onAttachment?.({name:name+'.xlsx',format:'xlsx',base64,createdAt:new Date().toISOString()});setMsg('Excel exported and attached. Save workpaper to retain it: '+p)}
 }
 }catch(e){setMsg('Export failed: '+(e instanceof Error?e.message:String(e)))}finally{setBusy(false)}
 }
 function BasisSelect(){return <label className="finance-inline">Depreciation basis<select value={basis} onChange={e=>setBasis(e.target.value as Basis)}><option value="saved">Saved method</option><option value="book">Book depreciation</option><option value="tax">Tax depreciation</option></select></label>}
 const regColumns=page==='fixedAssets'||page==='depreciation'?['Asset','Reference','Category','Account','Acquired / in service','Cost','Method','First-year depreciation']:page==='loans'?['Loan','Reference','Account','Start','Principal','Interest %','Regular payment']:page==='leases'?['Lease','Reference','Account','Commencement','Classification','Initial liability','Initial ROU']:['Name','Type','Reference','Account'];
 function registerValues(p:Workpaper): (string|number)[]{
 let summary:Record<string,number>={};try{summary=calculate(p).summary}catch{}
 if(isAsset(p)&&(page==='fixedAssets'||page==='depreciation'))return [p.reference||'',p.category||'',p.account||'',p.inputs.start||'',Number(p.inputs.cost||0),p.inputs.method||'',summary['First year deduction']??'Review'];
 if(page==='loans')return [p.reference||'',p.account||'',p.inputs.start||'',Number(p.inputs.principal||0),Number(p.inputs.rate||0),summary['Regular payment']??'Review'];
 if(page==='leases')return [p.reference||'',p.account||'',p.inputs.start||'',p.inputs.standard||'',summary['Initial lease liability']??'Review',summary['Initial ROU asset']??'Review'];
 return [modules[p.kind].label,p.reference||'',p.account||''];
 }
 return <div className="finance-workspace">
 <h1>{standalone&&paper?modules[paper.kind].label:titles[page]}</h1><p className="finance-subtitle">{file.entity.name} · {file.entity.currency} · Standalone workpaper</p>
 <div className="finance-toolbar finance-navigation">
 {!standalone&&<button className={'button '+(view==='register'?'primary':'secondary')} onClick={()=>setView('register')}>Register</button>}
 {paper&&<button className={'button '+(view==='edit'?'primary':'secondary')} onClick={()=>setView('edit')}>Edit selected record</button>}
 <button className={'button '+(view==='report'?'primary':'secondary')} onClick={()=>standalone?setView('report'):batch()}>{standalone?'Schedule / Report':'Reports / all records'}</button>
 </div>
 {msg&&<p role="status">{msg}</p>}
 {view==='register'&&<>
 <div className="finance-toolbar">{kinds[page].length>1&&<select aria-label="New record type" value={kind} onChange={e=>setKind(e.target.value as Kind)}>{kinds[page].map(k=><option key={k} value={k}>{modules[k].label}</option>)}</select>}
 <button className="button primary" onClick={add}>{page==='loans'?'Add loan':page==='leases'?'Add lease':page==='fixedAssets'||page==='depreciation'?'Add fixed asset':'Add record'}</button>
 <input aria-label="Search register" placeholder="Search name, reference, account..." value={search} onChange={e=>setSearch(e.target.value)}/>
 <button className="button secondary" onClick={batch}>Report for all records</button></div>
 <div className="finance-table"><table><thead><tr>{regColumns.map(c=><th key={c}>{c}</th>)}<th>Actions</th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td><button className="finance-link" onClick={()=>open(p,'edit')}>{p.name||'Untitled'}</button></td>{registerValues(p).map((v,i)=><td key={i}>{fmt(v)}</td>)}<td><button className="button secondary" onClick={()=>open(p,'edit')}>Edit</button> <button className="button primary" onClick={()=>open(p,'report')}>{isAsset(p)?'Depreciation report':'Schedule / report'}</button></td></tr>)}</tbody></table></div>
 {!filtered.length&&<p className="finance-empty">No records yet. Add a record to begin.</p>}
 </>}
 {view==='edit'&&paper&&active&&<>
 <div className="finance-toolbar">{!standalone&&<button className="button secondary" onClick={()=>setView('register')}>Back to register</button>}<button className="button primary" onClick={()=>{if((paper.kind==='loan'||paper.kind==='mortgage')&&gridMode&&!paper.cashSheet)update({...paper,cashSheet:emptyCashSheet()});setView('report')}}>Calculate & View Schedule</button>{!standalone&&<><button className="button secondary" onClick={duplicate}>Duplicate</button><button className="button secondary" onClick={remove}>Delete</button></>}{isAsset(paper)&&<BasisSelect/>}</div>
 <div className="finance-fields"><label>Name<input value={paper.name} onChange={e=>update({...paper,name:e.target.value})}/></label>{advanced&&<><label>Asset / loan / lease reference<input value={paper.reference||''} onChange={e=>update({...paper,reference:e.target.value})}/></label><label>Category<input value={paper.category||''} onChange={e=>update({...paper,category:e.target.value})}/></label><label>Account / lender / lessor<input value={paper.account||''} onChange={e=>update({...paper,account:e.target.value})}/></label></>}
 {modules[paper.kind].fields.filter(f=>!((paper.kind==='loan'||paper.kind==='mortgage')&&gridMode)&&(advanced||basicFields(paper.kind,active.inputs.method).includes(f.key))).map(f=><label key={f.key}>{f.label}{f.options?<select value={active.inputs[f.key]??f.initial} onChange={e=>fieldChange(f.key,e.target.value)}>{f.options.map(o=><option key={o}>{o}</option>)}</select>:f.multiline?<textarea rows={3} value={active.inputs[f.key]??f.initial} onChange={e=>fieldChange(f.key,e.target.value)}/>:<input type={f.key==='start'?'date':'text'} value={active.inputs[f.key]??f.initial} onChange={e=>fieldChange(f.key,e.target.value)}/>}</label>)}</div>
 {(paper.kind==='loan'||paper.kind==='mortgage')&&<><div className="finance-toolbar"><button className="button secondary" onClick={()=>{if(gridMode&&paper.cashSheet&&!window.confirm('Switch to the legacy form? Cash flow rows will be cleared.'))return;if(gridMode){update({...paper,cashSheet:undefined});setGridMode(false)}else{update({...paper,cashSheet:emptyCashSheet()});setGridMode(true)}}}>{gridMode?'Use legacy form':'Use cash flow worksheet'}</button></div>{gridMode&&<CashFlowGrid paper={paper} onChange={update}/>}</>}
 <div className="finance-toolbar"><button className="button secondary" onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide advanced settings':'Advanced settings'}</button></div>{advanced&&<label className="finance-notes">Notes / source references<textarea value={paper.notes} onChange={e=>update({...paper,notes:e.target.value})}/></label>}<p>Use Save to store this calculation in its own workpaper file.</p>
 </>}
 {view==='report'&&<>
 <div className="finance-toolbar finance-report-options">
 {!standalone&&<label className="finance-inline">Report scope<select value={scope==='individual'?selected:'ALL'} onChange={e=>{if(e.target.value==='ALL'){setScope('all');setSelected('')}else{setScope('individual');setSelected(e.target.value)}}}><option value="ALL">All records</option>{visible.map(p=><option key={p.id} value={p.id}>{p.name||'Untitled'}</option>)}</select></label>}
 {scope==='all'&&<label className="finance-inline">Report type<select value={reportType} onChange={e=>setReportType(e.target.value as 'all'|Kind)}><option value="all">All types</option>{kinds[page].map(k=><option key={k} value={k}>{modules[k].label}</option>)}</select></label>}
 <label className="finance-inline">Period<select value={period.mode} onChange={e=>setPeriod({...period,mode:e.target.value as Period['mode']})}><option value="all">Entire term / all years</option><option value="year">Financial year</option><option value="custom">Custom date range</option></select></label>
 {period.mode==='year'&&<label className="finance-inline">FY ending year<input type="number" list="finance-years" value={period.year} onChange={e=>setPeriod({...period,year:Number(e.target.value)})}/><datalist id="finance-years">{options.map(y=><option key={y} value={y}/>)}</datalist></label>}
 {period.mode==='custom'&&<><label className="finance-inline">From<input type="date" value={period.from} onChange={e=>setPeriod({...period,from:e.target.value})}/></label><label className="finance-inline">To<input type="date" value={period.to} onChange={e=>setPeriod({...period,to:e.target.value})}/></label></>}
 {(page==='fixedAssets'||page==='depreciation'||page==='financialReports')&&<BasisSelect/>}
 <label className="finance-inline">Detail<select value={detail} onChange={e=>setDetail(e.target.value as 'detail'|'summary')}><option value="detail">Detailed schedule</option><option value="summary">Summary only</option></select></label></div>
 <div className="finance-toolbar">{!standalone&&<button className="button secondary" onClick={()=>setView('register')}>Back to register</button>}{paper&&scope==='individual'&&<button className="button secondary" onClick={()=>setView('edit')}>Edit record</button>}<button className="button primary" disabled={!canExport||busy} onClick={()=>void output('preview')}>PDF Preview</button><button className="button secondary" disabled={!canExport||busy} onClick={()=>void output('pdf')}>Export PDF</button><button className="button secondary" disabled={!canExport||busy} onClick={()=>void output('excel')}>Export Excel</button></div>
 <div className="finance-report-heading"><h2>{file.entity.name}</h2><h3>{scope==='individual'?paper?.name||'Individual schedule':titles[page]+' report'}</h3><p>{reportLabel} · {file.entity.currency}</p></div>
 {computed.error&&<p role="alert" className="finance-error">{computed.error}</p>}
 {computed.results.length===0&&<p className="finance-empty">No records match the report selection.</p>}
 {assetReport&&<section className="finance-report-item"><h2>Consolidated fixed asset / depreciation register</h2><ScheduleTable cols={assetCols} rows={assetRows} totals={assetTotals}/></section>}
 {computed.results.map(({p,data,error})=><section key={p.id} className="finance-report-item"><h2>{p.name||'Untitled'} <small>{modules[p.kind].label}</small></h2>{error||!data?<p role="alert" className="finance-error">{error}</p>:<><ScheduleTable cols={['Description','Amount']} rows={Object.entries(data.summary).map(([k,v])=>({Description:k,Amount:v}))}/>{detail==='detail'&&<><h3>Schedule</h3><ScheduleTable cols={data.cols} rows={data.rows} totals={data.totals}/></>}{data.warnings.map(w=><p key={w} className="finance-warning">{w}</p>)}</>}</section>)}
 </>}
 </div>
}
