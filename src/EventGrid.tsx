import {useState} from 'react';
const types=['payment','extra','advance','rate'];
type EventRow={date:string;type:string;value:string};
const parse=(s:string):EventRow[]=>s?s.split(/\r?\n/).map(line=>{const [date='',type='extra',value='']=line.split(',');return {date,type,value}}):[];
const serialize=(rows:EventRow[])=>rows.map(r=>[r.date,r.type,r.value].join(',')).join('\n');
export default function EventGrid({value,onChange}:{value:string;onChange:(v:string)=>void}){
 const rows=parse(value);const [error,setError]=useState('');
 const update=(i:number,key:keyof EventRow,v:string)=>onChange(serialize(rows.map((r,j)=>i===j?{...r,[key]:v}:r)));
 const insert=(i:number)=>onChange(serialize([...rows.slice(0,i),{date:'',type:'extra',value:''},...rows.slice(i)]));
 return <section><h2>Additional cash flow events</h2><p>Regular payments follow the loan settings above. Enter dated exceptions here; use the rate event for a new annual percentage. Extra payments are applied under the loan engine's interest-first rules.</p>
 <div className="finance-table"><table><thead><tr><th>#</th><th>Date</th><th>Event</th><th>Amount / rate %</th><th>Actions</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{i+1}</td><td><input aria-label={'Date '+(i+1)} type="date" value={r.date} onChange={e=>update(i,'date',e.target.value)}/></td><td><select aria-label={'Event '+(i+1)} value={r.type} onChange={e=>update(i,'type',e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select></td><td><input aria-label={'Amount '+(i+1)} value={r.value} onChange={e=>update(i,'value',e.target.value)}/></td><td><button type="button" onClick={()=>insert(i)}>Insert</button> <button type="button" onClick={()=>onChange(serialize(rows.filter((_,j)=>j!==i)))}>Delete</button></td></tr>)}</tbody></table></div>
 <button type="button" onClick={()=>insert(rows.length)}>Add event</button> <button type="button" onClick={()=>onChange(serialize([...rows].sort((a,b)=>a.date.localeCompare(b.date))))}>Sort by date</button>
 <textarea aria-label="Paste events from Excel" placeholder="Paste three Excel columns: date (YYYY-MM-DD), event, amount" onPaste={e=>{e.preventDefault();const pasted=e.clipboardData.getData('text').trim().split(/\r?\n/).map(l=>l.split('\t'));if(pasted.some(r=>r.length!==3||!/^\d{4}-\d{2}-\d{2}$/.test(r[0])||!types.includes(r[1])||!r[2].trim()||!Number.isFinite(Number(r[2])))){setError('Use ISO dates, payment/extra/advance/rate, and numeric amounts.');return}setError('');onChange(serialize([...rows,...pasted.map(([date,type,value])=>({date,type,value}))]));}}/>{error&&<p role="alert">{error}</p>}</section>
}
