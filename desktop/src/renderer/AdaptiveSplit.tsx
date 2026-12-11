import type {ReactNode} from 'react';
import {ResizeGrip} from './ResizeGrip';
import {useAvailableWidth,usePanePreference} from './pane-preferences';
import {splitBudget} from '../shared/workspace-layout.ts';

/** List/detail surfaces share resize, keyboard adjustment and compact behavior, not business state. */
export function AdaptiveSplit({storageKey,initial=255,className,leftClass,rightClass,label,left,right}:{storageKey:string;initial?:number;className:string;leftClass:string;rightClass:string;label:string;left:ReactNode;right:ReactNode}){
 const [preferred,setPreferred]=usePanePreference('layout.split.'+storageKey,initial,160,480);
 const {ref,width}=useAvailableWidth();
 const budget=splitBudget(width,preferred);
 return <div ref={ref} className={className+' adaptive-split'+(budget.stacked?' adaptive-stacked':'')}><div className={leftClass+' adaptive-leading'} style={budget.stacked?undefined:{width:budget.width}}>{left}</div>{!budget.stacked&&<ResizeGrip value={budget.width} min={160} max={budget.max} change={setPreferred} label={label}/>}<div className={rightClass+' adaptive-detail'}>{right}</div></div>;
}
