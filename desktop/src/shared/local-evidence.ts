/** A local record reference names an exact observed revision, not a product version. */
export function parseLocalEvidence(value:unknown):{itemId:string;revision:string}|undefined{
    if(typeof value!=='string')return;
    const m=/^pais-record:([A-Za-z0-9_-]{1,120})@(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)$/.exec(value);
    if(!m||!Number.isFinite(Date.parse(m[2]))||new Date(m[2]).toISOString()!==m[2])return;
    return {itemId:m[1],revision:m[2]};
}
export function localEvidence(itemId:string,revision:string):string{
    const value='pais-record:'+itemId+'@'+revision;
    if(!parseLocalEvidence(value))throw Error('本地证据版本无效');
    return value;
}
