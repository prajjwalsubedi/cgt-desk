import type {Result} from './financial';
export type EventType='Loan'|'Payment'|'Rate change'|'Balloon';
export type Frequency='Once'|'Monthly'|'Quarterly'|'Semiannual'|'Annual'|'Weekly'|'Biweekly';
export type CashEvent={id:string;type:EventType;date:string;amount:string;count:string;frequency:Frequency};
export type CashSheet={rate:string;compounding:string;basis:'Compound'|'Actual/365'|'Actual/360'|'30/360';events:CashEvent[]};
export const frequencies:Frequency[]=['Once','Monthly','Quarterly','Semiannual','Annual','Weekly','Biweekly'];
const num=(s:string,label:string)=>{if(!s.trim()||!Number.isFinite(Number(s))||Number(s)<0)throw Error('Enter a valid '+label);return Number(s)};
function parse(s:string){const d=new Date(s+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error('Enter a valid date for every event.');return d}
function next(d:Date,i:number,f:Frequency){const months:Partial<Record<Frequency,number>>={Monthly:1,Quarterly:3,Semiannual:6,Annual:12};const m=months[f];if(m){const x=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+i*m,1));x.setUTCDate(Math.min(d.getUTCDate(),new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate()));return x}return new Date(+d+i*(f==='Weekly'?7:f==='Biweekly'?14:0)*86400000)}
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function calculateCashSheet(sheet:CashSheet):Result{
 const rate=num(sheet.rate,'annual rate'),comp=num(sheet.compounding,'compounding frequency');if(comp<1||comp>365||!Number.isInteger(comp)||rate>1000)throw Error('Invalid interest settings.');
 if(!sheet.events.length)throw Error('Add at least one cash flow.');
 const unknowns=sheet.events.filter(e=>e.amount.trim().toLowerCase()==='unknown');if(unknowns.length>1)throw Error('Only one event line may be Unknown.');
 if(unknowns.some(e=>e.type==='Rate change'))throw Error('Unknown rate changes are not supported.');
 const events=sheet.events.flatMap((e,index)=>{const d=parse(e.date),n=e.frequency==='Once'||e.type==='Rate change'?1:num(e.count,'event count');if(n<1||n>12000||!Number.isInteger(n))throw Error('Event count must be 1–12000.');if(!frequencies.includes(e.frequency)||!['Loan','Payment','Rate change','Balloon'].includes(e.type))throw Error('Invalid event type or frequency.');const unknown=e.amount.trim().toLowerCase()==='unknown';const amount=unknown?0:num(e.amount,'event amount');if(e.type==='Rate change'&&amount>1000)throw Error('Invalid rate change.');return Array.from({length:n},(_,i)=>({date:next(d,i,e.frequency),type:e.type,amount,unknown,index}))}).sort((a,b)=>+a.date-+b.date||a.index-b.index);
 if(events.length>12000)throw Error('Too many cash flow events.');
 function run(x:number,collect=false){let balance=0,last=events[0].date,annual=rate,totalInterest=0,totalPaid=0,totalLoan=0,unpaidInterest=0;const rows:Result['rows']=[];for(const e of events){const opening=balance,days=(+e.date-+last)/86400000;let fraction=days/365;if(sheet.basis==='30/360')fraction=((e.date.getUTCFullYear()-last.getUTCFullYear())*360+(e.date.getUTCMonth()-last.getUTCMonth())*30+Math.min(e.date.getUTCDate(),30)-Math.min(last.getUTCDate(),30))/360;else if(sheet.basis==='Actual/360')fraction=days/360;
 // Compound uses actual elapsed days and nominal compounding. Simple conventions do not compound unpaid interest.
 const interest=sheet.basis==='Compound'?balance*Math.expm1(comp*fraction*Math.log1p(annual/100/comp)):(balance-unpaidInterest)*annual/100*fraction;
 balance+=interest;unpaidInterest+=interest;totalInterest+=interest;let payment=0,advance=0,principal=0,paidInterest=0;const amount=e.unknown?x:e.amount;
 if(e.type==='Rate change')annual=amount;else if(e.type==='Loan'){advance=amount;balance+=amount;totalLoan+=amount}else{payment=amount;paidInterest=Math.min(Math.max(0,unpaidInterest),payment);unpaidInterest-=paidInterest;principal=payment-paidInterest;balance-=payment;totalPaid+=payment}
 if(collect)rows.push({Date:e.date.toISOString().slice(0,10),Event:e.type,'Opening balance':round(opening),Rate:annual,Advance:round(advance),Payment:round(payment),'Interest accrued':round(interest),'Interest paid':round(paidInterest),Principal:round(principal),Balance:round(balance)});last=e.date}
 return {balance,totalInterest,totalPaid,totalLoan,rows}}
 let solved=0;if(unknowns.length){const a=run(0).balance,b=run(1).balance-a;if(!Number.isFinite(b)||Math.abs(b)<1e-10)throw Error('The unknown amount cannot be solved.');solved=-a/b;if(solved<-.005||!Number.isFinite(solved))throw Error('No nonnegative solution.');solved=Math.max(0,solved)}
 const out=run(solved,true);if(!Number.isFinite(out.balance)||out.rows.some(row=>Object.values(row).some(v=>typeof v==='number'&&!Number.isFinite(v))))throw Error('Calculation exceeds numeric range.');
 return {summary:{...(unknowns.length?{'Solved amount':round(solved)}:{}),'Total advances':round(out.totalLoan),'Total payments':round(out.totalPaid),'Total interest accrued':round(out.totalInterest),'Ending balance':round(out.balance)},rows:out.rows,warnings:['Compound convention uses actual elapsed days / 365 with the selected nominal compounding frequency. Verify the contract convention and rounding; this is not a certified TValue calculation. Negative balances indicate overpayment.']}
}
export function emptyCashSheet():CashSheet{return {rate:'0',compounding:'12',basis:'Compound',events:[{id:'loan',type:'Loan',date:'',amount:'0',count:'1',frequency:'Once'},{id:'payment',type:'Payment',date:'',amount:'Unknown',count:'0',frequency:'Monthly'}]}}
