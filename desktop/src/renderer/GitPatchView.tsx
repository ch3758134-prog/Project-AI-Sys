import {useMemo} from 'react';
import {patchRows} from '../shared/patch-rows.ts';
export function GitPatchView({patch}:{patch:string}){
 const rows=useMemo(()=>patchRows(patch),[patch]);
 return <pre className="git-patch-lines"><span className="git-patch-content">{rows.map((r,i)=><span className={'git-patch-row repo-'+r.kind} key={i}><span className="git-patch-gutter" aria-hidden="true">{r.oldLine??''}</span><span className="git-patch-gutter" aria-hidden="true">{r.newLine??''}</span><span className="git-patch-text">{r.text||' '}</span></span>)}</span></pre>;
}
