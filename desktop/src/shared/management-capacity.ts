import type {Journal} from './management.ts';
export const journalLimits={entries:2000,bytes:900000} as const;
export function journalCapacity(j:Journal){
    const entries=j.entries.length,bytes=new TextEncoder().encode(JSON.stringify(j,null,2)+'\n').length;
    const fraction=Math.max(entries/journalLimits.entries,bytes/journalLimits.bytes);
    return {entries,bytes,fraction,nearLimit:fraction>=0.8};
}
