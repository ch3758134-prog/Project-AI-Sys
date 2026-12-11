import type {PointerEvent,KeyboardEvent} from 'react';
export function ResizeGrip({value,min,max,change,label,reverse=false,unitsPerPixel=()=>1}:{value:number;min:number;max:number;change:(n:number)=>void;label:string;reverse?:boolean;unitsPerPixel?:()=>number}){
 const limit=(n:number)=>Math.min(max,Math.max(min,n));
 function start(e:PointerEvent<HTMLDivElement>){if(e.button!==0)return;e.preventDefault();const target=e.currentTarget,x=e.clientX,initial=value,id=e.pointerId,scale=unitsPerPixel();target.setPointerCapture(id);
 const move=(event:globalThis.PointerEvent)=>change(limit(initial+(event.clientX-x)*scale*(reverse?-1:1)));
 const end=()=>{target.removeEventListener('pointermove',move);target.removeEventListener('lostpointercapture',end);};
 target.addEventListener('pointermove',move);target.addEventListener('lostpointercapture',end);
 }
 function key(e:KeyboardEvent<HTMLDivElement>){if(e.key==='Home'||e.key==='End'){e.preventDefault();change(e.key==='Home'?min:max);}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();change(limit(value+(e.key==='ArrowRight'?16:-16)*unitsPerPixel()*(reverse?-1:1)));}}
 return <div className="desk-resize" role="separator" aria-label={label} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} tabIndex={0} onPointerDown={start} onKeyDown={key} title={label}/>;
}
