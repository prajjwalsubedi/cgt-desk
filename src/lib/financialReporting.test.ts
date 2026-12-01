import {describe,it,expect} from 'vitest';
import {newWorkpaper} from './financial';
import {fiscalBounds,scopeBounds,scoped} from './financialReporting';
describe('financial report periods',()=>{
 it('honors fiscal year and UK tax-year boundaries',()=>{expect(fiscalBounds(2027,6)).toEqual(['2026-07-01','2027-06-30']);expect(fiscalBounds(2027,4,true)).toEqual(['2026-04-06','2027-04-05'])});
 it('filters depreciation and retains opening accumulated depreciation',()=>{const p=newWorkpaper('depreciation','a',true);p.inputs={...p.inputs,cost:'10000',life:'5',start:'2025-01-01'};const a=scoped(p,['2026-01-01','2026-12-31']);expect(a.rows).toHaveLength(1);expect(a.summary['Opening net book value']).toBe(8000);expect(a.summary['Depreciation for period']).toBe(2000);expect(a.summary['Closing net book value']).toBe(6000);expect(a.summary['Opening accumulated depreciation']).toBe(2000)});
 it('filters loan and lease schedules by year',()=>{for(const k of ['loan','lease'] as const){const p=newWorkpaper(k,'x',true);p.inputs.start='2025-12-31';const a=scoped(p,['2026-01-01','2026-12-31']);expect(a.rows.length).toBeGreaterThan(0);expect(a.rows.every(row=>String(row.Date).startsWith('2026'))).toBe(true)}});
 it('rejects unsupported partial depreciation periods rather than silently misallocating',()=>{expect(()=>scoped(newWorkpaper('depreciation','a',true),['2026-07-01','2027-06-30'])).toThrow()});
 it('rejects reversed custom ranges',()=>{expect(()=>scopeBounds({mode:'custom',year:2026,from:'2026-12-31',to:'2026-01-01'},12)).toThrow()});
});
