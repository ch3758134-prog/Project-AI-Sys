import {lazy,Suspense} from 'react';
import type {ComponentProps} from 'react';
import type {CodeView} from './CodeView';

const LoadedCodeView=lazy(()=>import('./CodeView').then(({CodeView})=>({default:CodeView})));

export function DeferredCodeView(props:ComponentProps<typeof CodeView>){
 return <Suspense fallback={<div className="v6-content">正在加载代码阅读器…</div>}><LoadedCodeView {...props}/></Suspense>;
}
