import {useState,useEffect,useCallback} from 'react';
import {paneWidth,isPanePreference} from '../shared/workspace-layout.ts';

export function usePanePreference(key:string,fallback:number,min:number,max:number):[number,(n:number)=>void]{
 const [values,setValues]=useState<Record<string,number>>({});
 let saved=values[key];
 if(saved===undefined){try{saved=Number(localStorage.getItem(key));}catch{saved=fallback;}}
 const width=paneWidth(saved,min,max,fallback);
 useEffect(()=>{function reset(e:Event){const pid=(e as CustomEvent<string>).detail;setValues(v=>Object.fromEntries(Object.entries(v).filter(([k])=>!isPanePreference(k,pid))));}window.addEventListener('pais-layout-reset',reset);return()=>window.removeEventListener('pais-layout-reset',reset);},[]);
 function change(n:number){const value=paneWidth(n,min,max,fallback);setValues(v=>({...v,[key]:value}));try{localStorage.setItem(key,String(value));}catch{}}
 return [width,change];
}
export function resetPanePreferences(pid:string){try{const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter((k):k is string=>!!k&&isPanePreference(k,pid));for(const key of keys)localStorage.removeItem(key);}catch{}window.dispatchEvent(new CustomEvent('pais-layout-reset',{detail:pid}));}
export function useAvailableWidth(initial=960){
 const [element,setElement]=useState<HTMLDivElement|null>(null),[width,setWidth]=useState(initial);
 const ref=useCallback((e:HTMLDivElement|null)=>setElement(e),[]);
 useEffect(()=>{const e=element;if(!e)return;
  function measure(){const w=e!.clientWidth;if(w>0)setWidth(w);}
  measure();const observer=new ResizeObserver(measure);observer.observe(e);return()=>observer.disconnect();
 },[element]);
 return {ref,width};
}

/** Protect real unsaved work including editors in a temporarily hidden project. */
export function useUnsavedClose(protectedWork:boolean){
 useEffect(()=>{if(!protectedWork)return;function guard(e:BeforeUnloadEvent){e.preventDefault();e.returnValue='';}window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[protectedWork]);
}
