import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {MarkdownContent} from './MarkdownContent';
import type {ImageLoader} from './MarkdownContent';
import {locateSourceBlock,sourceBlock} from '../shared/source-lines.ts';
import {headingAnchors,readerInitialMode} from '../shared/document-reading.ts';
import {DeferredCodeView} from './DeferredCodeView';
import type {Source} from '../shared/types.ts';
import {useMemo} from 'react';
import { HtmlContent } from './HtmlContent';
import {ResizeGrip} from './ResizeGrip';
import {usePanePreference} from './pane-preferences';

function readPref(key: string, fallback: number): number {
    try { const v = Number(localStorage.getItem(key)); return v > 0 && Number.isFinite(v) ? v : fallback; } catch { return fallback; }
}
function persist(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* 阅读缓存失败不影响正文。 */ } }

/** Markdown 正文、目录与查找共用实际渲染后的 DOM；不执行外部 HTML。 */
export function Reader({ text, identity, source, onError, onDocument, html = false, onExcerpt, initialHeading, initialLine, rawSource, loadImage, onRelative,plain=false }: { text: string; identity: string; source?: string; onDocument?: (url: string) => boolean; onError: (s: string) => void; html?: boolean; onExcerpt?: (quote:string, heading:string) => void; initialHeading?:string;initialLine?:number;plain?:boolean;rawSource?:Source;loadImage?:ImageLoader;onRelative?:(href:string)=>boolean }) {
    const pane = useRef<HTMLDivElement>(null), article = useRef<HTMLElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const [mode,setMode]=useState<'read'|'raw'|'split'>(()=>readerInitialMode(html,plain,initialLine));
    const [outlineWidth,setOutlineWidth]=usePanePreference('layout.reader.outline',190,130,380);
    const [rawRatio,setRawRatio]=usePanePreference('layout.reader.rawRatio',50,25,75);
    const modeBody=useRef<HTMLDivElement>(null);
    const [rawJump,setRawJump]=useState<{line:number;sequence:number}>();
    function sourceElements(){return [...(article.current?.querySelectorAll<HTMLElement>('[data-source-start][data-source-end]')||[])].flatMap(el=>{const range=sourceBlock(el.dataset.sourceStart,el.dataset.sourceEnd);return range?[{el,...range}]:[];});}
    function showSourceLine(line:number){const rows=sourceElements(),at=locateSourceBlock(rows,line);if(at<0)return false;rows[at].el.scrollIntoView({block:'center'});return true;}
    const original=useMemo<Source>(()=>rawSource||{path:html?'document.html':'document.md',text,encoding:'文本',eol:text.includes('\r\n')?'CRLF':'LF',size:new TextEncoder().encode(text).length,warnings:[]},[rawSource,text]);
    const [font, setFont] = useState(() => Math.max(13, Math.min(24, readPref('reader.font', 16))));
    const [wide,setWide]=useState(()=>{try{return localStorage.getItem('reader.wide')==='1';}catch{return false;}}),[outline,setOutline]=useState(()=>{try{return localStorage.getItem('reader.outline')==='1';}catch{return false;}});
    useEffect(()=>{persist('reader.wide',wide?'1':'0');persist('reader.outline',outline?'1':'0');},[wide,outline]);
    const [headings, setHeadings] = useState<{ id: string; text: string; level: number }[]>([]);
    const [query, setQuery] = useState(''), [matches, setMatches] = useState<HTMLElement[]>([]), [match, setMatch] = useState(0);
    const [current, setCurrent] = useState('');
    useLayoutEffect(() => {
        const root = article.current;
        if (!root) return;
        const elements = [...root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')];
        const anchors=headingAnchors(elements.map(el=>el.textContent||''));
        setHeadings(elements.map((el, i) => {
            el.id = 'section-' + i;el.dataset.readerAnchor=anchors[i];
            return { id: el.id, text: el.textContent || '', level: Number(el.tagName.slice(1)) };
        }));
        if (pane.current) pane.current.scrollTop = readPref('reader.position.' + identity, 0);
        const line=initialLine||Number(/:\s*(\d+)(?:[–-]|$)/.exec(initialHeading||'')?.[1])||undefined;
        if(line&&!html&&!plain&&showSourceLine(line))return;
        if(initialHeading){const anchor=initialHeading.startsWith('#')?initialHeading.slice(1):'';const target=anchor?[...root.querySelectorAll<HTMLElement>('[data-anchor]')].find(el=>el.dataset.anchor===anchor)||elements.find(el=>el.dataset.readerAnchor===anchor.toLowerCase()):elements.find(el=>el.textContent===initialHeading);if(target)target.scrollIntoView({block:'start'});}
    }, [identity, text, html, initialHeading, initialLine]);
    useEffect(() => {
        const root = article.current;
        if (!root) return;
        root.querySelectorAll('.search-hit').forEach(el => el.classList.remove('search-hit'));
        const q = query.trim().toLocaleLowerCase();
        const hits = q ? [...root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6,p,li,td,th,pre')].filter(el => el.textContent?.toLocaleLowerCase().includes(q)) : [];
        const ancestors=new Set<HTMLElement>();for(const hit of hits){for(let parent=hit.parentElement;parent&&parent!==root;parent=parent.parentElement)ancestors.add(parent);}
        const leaf=hits.filter(el=>!ancestors.has(el));
        setMatches(leaf); setMatch(0);
        leaf.forEach(el => el.classList.add('search-hit'));
        if (leaf.length) leaf[0].scrollIntoView({ block: 'center' });
        return () => leaf.forEach(el => el.classList.remove('search-hit'));
    }, [query, text, identity]);
    useEffect(() => {
        const listener = (e: KeyboardEvent) => {
            const p = pane.current;
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'f' || !p?.getClientRects().length) return;
            const workspace = p.closest('.workspace-shell');
            const readers = Array.from((workspace || document).querySelectorAll<HTMLElement>('.reader-scroll')).filter(el => el.getClientRects().length);
            const activeReader = document.activeElement?.closest('.reader');
            if (activeReader ? activeReader !== p.closest('.reader') : readers[0] !== p) return;
            e.preventDefault();
            search.current?.focus();
        };
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);

    function scroll() {
        const p = pane.current, a = article.current;
        if (!p || !a) return;
        persist('reader.position.' + identity, String(p.scrollTop));
        const top = p.getBoundingClientRect().top + 70;
        const visible = [...a.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')].filter(h => h.getBoundingClientRect().top <= top);
        setCurrent(visible.at(-1)?.id || headings[0]?.id || '');
    }
    function move(delta: number) {
        if (!matches.length) return;
        const i = (match + delta + matches.length) % matches.length; setMatch(i); matches[i].scrollIntoView({ block: 'center' });
    }
    function jump(id: string) { article.current?.querySelector<HTMLElement>('#' + id)?.scrollIntoView({ block: 'start' }); setCurrent(id); }
    async function openLink(href: string) {
        try {
            if (href.startsWith('#')) {
                const raw = decodeURIComponent(href.slice(1));
                const exact = [...(article.current?.querySelectorAll<HTMLElement>('[data-anchor]') || [])].find(el=>el.dataset.anchor===raw);
                if(exact){exact.scrollIntoView({block:'start'});return;}
                const anchor = raw.toLowerCase();
                const h = headings.find(x => x.id===anchor||article.current?.querySelector<HTMLElement>('#'+x.id)?.dataset.readerAnchor===anchor);
                if (h) jump(h.id); else onError('未找到文档章节：' + href);
                return;
            }
            if(onRelative?.(href))return;
            const url = new URL(href, source);
            if (!['https:', 'http:'].includes(url.protocol)) throw new Error('不支持此链接协议');
            if (!onDocument?.(url.href)) await window.pais.openLink(url.href);
        } catch (e) { onError('无法打开链接：' + String(e)); }
    }
    function captureExcerpt(){
        const selection=window.getSelection(), a=article.current;
        if(!selection||!a||!selection.anchorNode||!selection.focusNode||!a.contains(selection.anchorNode)||!a.contains(selection.focusNode)||!selection.toString().trim()){onError('请先在当前文档中选择要记录的正文。');return;}
        const start=selection.getRangeAt(0).startContainer;
        const heading=[...a.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')].filter(h=>h.contains(start)||Boolean(h.compareDocumentPosition(start)&Node.DOCUMENT_POSITION_FOLLOWING)).at(-1);
        const block=(start.nodeType===Node.ELEMENT_NODE?start as Element:start.parentElement)?.closest<HTMLElement>('[data-source-start]');
        const line=block?sourceBlock(block.dataset.sourceStart,block.dataset.sourceEnd):undefined;
        onExcerpt?.(selection.toString().trim().slice(0,4000),line?original.path+' : '+line.start:heading?.dataset.anchor?'#'+heading.dataset.anchor:heading?.dataset.readerAnchor?'#'+heading.dataset.readerAnchor:heading?.textContent||'');
    }
    return <div className="reader">
        <div className="toolbar reader-tools">{!plain&&<div className="reader-modes">{([["read","阅读"],["raw","原文"],["split","对照"]] as const).map(([v,label])=><button key={v} className={mode===v?"chosen":""} onClick={()=>setMode(v)}>{label}</button>)}</div>}{mode==='split'&&<small title="点击正文段落定位原文；原文底栏可定位正文">段落联动</small>}{mode!=='raw'&&<><input ref={search} placeholder="在文档中查找 Ctrl+F" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') move(e.shiftKey ? -1 : 1); }}/>{query && <><span className="muted">{matches.length ? match + 1 : 0}/{matches.length} 段</span><button onClick={() => move(-1)}>↑</button><button onClick={() => move(1)}>↓</button></>}{onExcerpt&&<button onMouseDown={e=>e.preventDefault()} onClick={captureExcerpt} title="记录选中原文与个人认识">摘录笔记</button>}<span className="grow"/><button title="缩小正文" onClick={() => { const f = Math.max(13, font - 1); setFont(f); persist('reader.font', String(f)); }}>A−</button><button title="放大正文" onClick={() => { const f = Math.min(24, font + 1); setFont(f); persist('reader.font', String(f)); }}>A+</button><button onClick={() => setWide(!wide)}>{wide ? '标准宽度' : '宽屏'}</button><button onClick={() => setOutline(!outline)}>{outline ? '隐藏目录' : '显示目录'}</button></>}</div>
        <div ref={modeBody} className="reader-mode-body">{mode!=='read'&&<div className="reader-raw" style={{flex:mode==='split'?rawRatio:1}}><DeferredCodeView source={original} identity={identity+':raw'} line={initialLine} jump={rawJump} onExcerpt={onExcerpt} onLocate={mode==='split'?line=>{showSourceLine(line);}:undefined}/></div>}{mode==='split'&&<ResizeGrip value={rawRatio} min={25} max={75} change={setRawRatio} label="调整原文与正文比例" unitsPerPixel={()=>100/Math.max(1,modeBody.current?.clientWidth||1000)}/>}<div className="reader-split" style={{display:mode==='raw'?'none':undefined,flex:mode==='split'?100-rawRatio:1}}><div className="reader-scroll" ref={pane} onScroll={scroll} tabIndex={0}><article className={'document ' + (wide ? 'wide' : '')} ref={article} style={{ fontSize: font }} onClick={e=>{if(mode!=='split'||window.getSelection()?.toString())return;const target=e.target as Element;if(target.closest('a,button,input,summary'))return;const block=target.closest<HTMLElement>('[data-source-start][data-source-end]');const line=block?sourceBlock(block.dataset.sourceStart,block.dataset.sourceEnd):undefined;if(line)setRawJump(v=>({line:line.start,sequence:(v?.sequence||0)+1}));}}>
            {plain?<pre className="plain-document">{text}</pre>:html?<HtmlContent text={text} open={href=>void openLink(href)} loadImage={loadImage}/>:<MarkdownContent text={text} open={href=>void openLink(href)} onError={onError} loadImage={loadImage}/>} 
        </article></div>{outline && <><ResizeGrip value={outlineWidth} min={130} max={380} change={setOutlineWidth} reverse label="调整文档目录宽度"/><aside className="outline" style={{width:outlineWidth}}><div className="section-title">章节目录</div>{headings.length ? headings.map(h => <button key={h.id} title={h.text} className={current === h.id ? 'selected' : ''} style={{ paddingLeft: 9 + (h.level - 1) * 10 }} onClick={() => jump(h.id)}>{h.text}</button>) : <p className="muted">此文档没有标题层级</p>}</aside></>}</div></div>
    </div>;
}
