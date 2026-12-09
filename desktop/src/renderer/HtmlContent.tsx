import { createElement, Fragment, useMemo } from 'react';
import type { ReactNode } from 'react';
import {EmbeddedImage} from './MarkdownContent';
import type {ImageLoader} from './MarkdownContent';

// Parse into an inert template, then reconstruct only semantic markup as React
// elements. Original scripts, CSS, event handlers, forms and network resources
// never enter the live document. This is a reading view, not a web browser.
const allowed = new Set('article section main div p h1 h2 h3 h4 h5 h6 blockquote pre code kbd samp strong b em i u s del ins mark small sub sup ul ol li dl dt dd table caption thead tbody tfoot tr th td colgroup col hr br span figure figcaption details summary time abbr address'.split(' '));
const removed = new Set('script style head title meta base link iframe frame frameset object embed applet svg math template form input textarea select option button audio video source track canvas noscript'.split(' '));
export function HtmlContent({text,open,loadImage}:{text:string;open:(href:string)=>void;loadImage?:ImageLoader}) {
    const fragment=useMemo(()=>{
        const t=document.createElement('template');
        t.innerHTML=text;
        return t.content;
    },[text]);
    function walk(n:Node,key:string,depth:number):ReactNode {
        if(n.nodeType===Node.TEXT_NODE)return n.textContent;
        if(n.nodeType!==Node.ELEMENT_NODE)return null;
        const el=n as Element,tag=el.tagName.toLowerCase();
        if(removed.has(tag))return null;
        if(depth>80)return el.textContent;
        const children=()=>Array.from(el.childNodes).map((c,i)=>walk(c,key+'.'+i,depth+1));
        const anchor=el.getAttribute('id')||el.getAttribute('name');
        const props:Record<string,unknown>={key};
        if(anchor)props['data-anchor']=anchor.slice(0,1000);
        if(tag==='a'){
            const href=el.getAttribute('href');
            return href?<a key={key} data-anchor={props['data-anchor'] as string|undefined} href="#" onClick={e=>{e.preventDefault();open(href);}}>{children()}</a>:<span key={key} data-anchor={props['data-anchor'] as string|undefined}>{children()}</span>;
        }
        if(tag==='img'){
            const src=el.getAttribute('src'),alt=el.getAttribute('alt')||'图片附件';
            return src?<EmbeddedImage key={key} href={src} alt={alt} load={loadImage} open={open}/>:<span key={key}>{alt}</span>;
        }
        if(!allowed.has(tag))return anchor?createElement('div',props,children()):createElement(Fragment,{key},children());
        if(tag==='td'||tag==='th')for(const [attribute,prop] of [['colspan','colSpan'],['rowspan','rowSpan']]){
            const v=Number(el.getAttribute(attribute));
            if(Number.isInteger(v)&&v>0&&v<=100)props[prop]=v;
        }
        if(tag==='ol'){
            const start=Number(el.getAttribute('start'));
            if(el.hasAttribute('start')&&Number.isSafeInteger(start))props.start=start;
        }
        if(tag==='details')props.open=el.hasAttribute('open');
        if(['hr','br','col'].includes(tag))return createElement(tag,props);
        return createElement(tag,props,children());
    }
    return <>{Array.from(fragment.childNodes).map((n,i)=>walk(n,String(i),0))}</>;
}
