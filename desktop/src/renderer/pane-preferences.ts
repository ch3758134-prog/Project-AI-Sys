import {useState,useEffect,useRef} from 'react';
import {paneWidth} from '../shared/workspace-layout.ts';

export function usePanePreference(key:string,fallback:number,min:number,max:number):[number,(n:number)=>void]{
 const [values,setValues]=useState<Record<string,number>>({});
 let saved=values[key];
 if(saved===undefined){try{saved=Number(localStorage.getItem(key));}catch{saved=fallback;}}
 const width=paneWidth(saved,min,max,fallback);
 function change(n:number){const value=paneWidth(n,min,max,fallback);setValues(v=>({...v,[key]:value}));try{localStorage.setItem(key,String(value));}catch{}}
 return [width,change];
}
export function useAvailableWidth(initial=960){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(initial);
 useEffect(()=>{const e=ref.current;if(!e)return;
  function measure(){const w=e!.clientWidth;if(w>0)setWidth(w);}
  measure();const observer=new ResizeObserver(measure);observer.observe(e);return()=>observer.disconnect();
 },[]);
 return {ref,width};
}
