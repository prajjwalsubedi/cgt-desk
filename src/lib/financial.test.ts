import {describe,it,expect} from 'vitest';
import {calculate,newWorkpaper,modules,type Kind} from './financial';
function run(kind:Kind,inputs:Record<string,string>={}){const p=newWorkpaper(kind,'test',true);return calculate({...p,inputs:{...p.inputs,...inputs}})}
describe('financial workpaper calculations',()=>{
 it('new records contain no sample financial amounts',()=>{for(const k of Object.keys(modules) as Kind[]){const p=newWorkpaper(k,'new');expect(p.name).toBe('');for(const f of modules[k].fields.filter(f=>!f.options&&!f.multiline&&f.key!=='start'&&f.key!=='custom'&&f.key!=='payment'&&f.key!=='yield'))expect(p.inputs[f.key]).toBe(f.key==='use'?'100':f.key==='factor'?'200':'0')}});
 it('creates and computes every example module',()=>{for(const k of Object.keys(modules) as Kind[])expect(Object.values(run(k).summary).every(Number.isFinite)).toBe(true)});
 it('amortizes a standard loan',()=>{const a=run('loan');expect(a.summary['Regular payment']).toBeCloseTo(1956.61,2);expect(a.summary['Ending balance / balloon']).toBeCloseTo(0,2)});
 it('handles zero interest and a balloon',()=>{const a=run('loan',{principal:'10000',rate:'0',periods:'10',balloon:'2000'});expect(a.summary['Regular payment']).toBe(800);expect(a.summary['Ending balance / balloon']).toBe(2000)});
 it('handles dated advances, extra payments and rate changes',()=>{const a=run('loan',{principal:'10000',rate:'0',periods:'12',events:'2026-02-01,advance,1000\n2026-03-15,extra,500\n2026-04-01,rate,5'});expect(a.summary['Additional advances']).toBe(1000);expect(a.summary['Ending balance / balloon']).toBeCloseTo(0,2)});
 it('tracks mortgage escrow separately',()=>{const a=run('mortgage',{escrow:'100'});expect(a.rows.filter(x=>x.Event==='regular').reduce((s,x)=>s+Number(x.Escrow),0)).toBe(6000)});
 it('measures and unwinds a fixed lease',()=>{const a=run('lease');expect(a.summary['Initial lease liability']).toBeCloseTo(32871.02,2);expect(a.summary['Ending liability']).toBeCloseTo(0,2);expect(a.summary['Ending ROU']).toBeCloseTo(0,2)});
 it('unwinds beginning-payment finance lease',()=>{const a=run('lease',{timing:'Beginning',standard:'ASC 842 finance'});expect(a.summary['Payment at commencement']).toBe(1000);expect(a.summary['Ending liability']).toBeCloseTo(0,2)});
 it('calculates straight line depreciation with salvage',()=>{const a=run('depreciation',{cost:'10000',salvage:'1000',life:'5'});expect(a.summary['First year deduction']).toBe(1800);expect(a.summary['Ending book value']).toBe(1000)});
 it('calculates MACRS half-year and elected expensing',()=>{const a=run('depreciation',{cost:'10000',method:'MACRS GDS',convention:'Half-year',life:'5',section179:'1000',bonus:'50'});expect(a.summary['First year deduction']).toBe(6400);expect(a.summary['Total depreciation']).toBe(10000)});
 it('excludes land and applies residential mid-month',()=>{const a=run('rental',{cost:'500000',land:'100000',start:'2026-07-01'});expect(a.summary['First year deduction']).toBeCloseTo(6666.67,2);expect(a.summary['Ending book value']).toBeCloseTo(0,2)});
 it('limits home office deductions to available income',()=>{const a=run('homeOffice',{income:'1000'});expect(a.summary['Actual method deduction']).toBe(1000);expect(a.summary['Simplified deduction']).toBe(1000)});
 it('recognizes prepaid and deferred balances',()=>{for(const k of ['prepaid','deferred'] as const){const a=run(k);expect(a.summary['Periodic recognition']).toBe(1000);expect(a.summary['Ending balance']).toBe(0)}});
 it('solves time value with signed cashflows',()=>{expect(run('tvm',{pv:'-1000',rate:'10',frequency:'1',periods:'2'}).summary['Future value']).toBe(1210);expect(run('tvm',{solve:'Rate',pv:'-1000',fv:'1210',frequency:'1',periods:'2'}).summary.Rate).toBeCloseTo(10,2)});
 it('amortizes bond carrying amount to face value',()=>{expect(run('bond').summary['Ending carrying amount before redemption']).toBeCloseTo(100000,2)});
 it('computes installment sale gross profit and full gain',()=>{const a=run('installment');expect(a.summary['Gross profit']).toBe(58000);expect(a.rows.reduce((s,x)=>s+Number(x['Taxable gain']),0)).toBeCloseTo(58000,0)});
 it('rejects invalid inputs',()=>{expect(()=>run('loan',{periods:'0'})).toThrow();expect(()=>run('depreciation',{land:'999999'})).toThrow();expect(()=>run('homeOffice',{area:'3000'})).toThrow()});
});
