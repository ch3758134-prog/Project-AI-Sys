/** View-only presentation; never changes the underlying files or tab identity. */
export function fileTreeVisible(path:string,selected:string,compact:boolean):boolean{
 if(!compact||selected===path||selected.startsWith(path+'/'))return true;
 const name=path.split('/').at(-1)||'';
 return !name.startsWith('.')&&!['build','dist','node_modules','obj','bin'].includes(name.toLowerCase());
}
export type TabLabelInput={route:string;name:string;context:string;revision?:string};
export function tabLabels(rows:readonly TabLabelInput[]):Record<string,string>{
 const counts=new Map<string,number>();
 for(const r of rows)counts.set(r.name,(counts.get(r.name)||0)+1);
 const labels=rows.map(r=>({route:r.route,label:counts.get(r.name)===1?r.name:[r.name,r.context,r.revision].filter(Boolean).join(' · ')}));
 const duplicates=new Map<string,number>();
 for(const r of labels)duplicates.set(r.label,(duplicates.get(r.label)||0)+1);
 const used=new Map<string,number>();
 return Object.fromEntries(labels.map(r=>{const n=(used.get(r.label)||0)+1;used.set(r.label,n);return [r.route,duplicates.get(r.label)===1?r.label:r.label+' ('+n+')'];}));
}
