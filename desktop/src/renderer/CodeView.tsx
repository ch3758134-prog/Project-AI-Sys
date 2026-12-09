import { useEffect, useRef, useState } from 'react';
import {cOutline} from '../shared/file-outline.ts';
import type {FileSymbol} from '../shared/file-outline.ts';
let modelSequence=0;
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker.js?worker';
import CssWorker from 'monaco-editor/esm/vs/language/css/css.worker.js?worker';
import HtmlWorker from 'monaco-editor/esm/vs/language/html/html.worker.js?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker.js?worker';
import type { Source } from '../shared/types.ts';

// 按 Monaco 官方 ESM/Vite 方式使用本地 Worker，不依赖 CDN。
(globalThis as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
    getWorker: (_moduleId: string, label: string) => {
        if (label === 'json') return new JsonWorker();
        if (['css', 'scss', 'less'].includes(label)) return new CssWorker();
        if (['html', 'handlebars', 'razor'].includes(label)) return new HtmlWorker();
        if (['typescript', 'javascript'].includes(label)) return new TsWorker();
        return new EditorWorker();
    },
};
// 阅读模式不以语言服务诊断替代实际编译。
monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true });
monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true });

function language(file: string): string {
    const ext = file.split('.').pop()?.toLowerCase() ?? '';
    const known: Record<string, string> = {
        c: 'c', h: 'cpp', cpp: 'cpp', hpp: 'cpp', cs: 'csharp',
        ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
        json: 'json', md: 'markdown', py: 'python', xml: 'xml', uvprojx: 'xml',
        html: 'html', css: 'css', vue: 'html', yml: 'yaml', yaml: 'yaml',
        rs: 'rust', java: 'java',
    };
    return known[ext] ?? 'plaintext';
}

export function CodeView({ source, before, line, identity, onExcerpt,jump,onLocate }: { jump?:{line:number;sequence:number};onLocate?:(line:number)=>void;source: Source; before?: Source; line?: number; identity?: string; onExcerpt?:(quote:string,location:string)=>void }) {
    const host=useRef<HTMLDivElement>(null),editorRef=useRef<monaco.editor.IStandaloneCodeEditor|null>(null);
    const [font,setFont]=useState(()=>{try{return Math.max(11,Math.min(26,Number(localStorage.getItem('code.font'))||15));}catch{return 15;}});
    const [wrap,setWrap]=useState(()=>{try{return localStorage.getItem('code.wrap')==='1';}catch{return false;}}),[mini,setMini]=useState(()=>{try{return localStorage.getItem('code.minimap')==='1';}catch{return false;}}),[cursor,setCursor]=useState({line:1,column:1});
    useEffect(()=>{editorRef.current?.updateOptions({fontSize:font,wordWrap:wrap?'on':'off',minimap:{enabled:mini}});try{localStorage.setItem('code.font',String(font));localStorage.setItem('code.wrap',wrap?'1':'0');localStorage.setItem('code.minimap',mini?'1':'0');}catch{}},[font,wrap,mini]);
    const [selected,setSelected]=useState<{quote:string;location:string}>();
    const [outline,setOutline]=useState(false),[symbols,setSymbols]=useState<FileSymbol[]>([]),[symbolQuery,setSymbolQuery]=useState(''),[outlineStatus,setOutlineStatus]=useState('');
    const lang=language(source.path),cFamily=/\.(c|h)$/i.test(source.path),jsFamily=lang==='typescript'||lang==='javascript';
    useEffect(() => {
        if (!host.current) return;
        setSelected(undefined);
        const model = monaco.editor.createModel(source.text, language(source.path),monaco.Uri.from({scheme:'inmemory',path:'/reading/'+(++modelSequence)+'/'+source.path.replace(/\\/g,'/')}));
        const options = {
            theme: 'vs', readOnly: true, automaticLayout: true, fontSize: font,
            fontFamily: 'Cascadia Code, Consolas, Microsoft YaHei UI, monospace',
            minimap: { enabled: mini }, wordWrap:wrap?'on' as const:'off' as const,scrollBeyondLastLine: false,
            renderWhitespace: 'selection' as const,
        };
        let dispose: () => void;
        if (before) {
            const old = monaco.editor.createModel(before.text, language(before.path));
            const editor = monaco.editor.createDiffEditor(host.current, {
                ...options, renderSideBySide: true, originalEditable: false,
            });
            editor.setModel({ original: old, modified: model });
            const key = 'code.view.' + identity;
            try { const saved = identity && localStorage.getItem(key); if (saved) editor.restoreViewState(JSON.parse(saved)); } catch { /* 仅恢复阅读位置。 */ }
            dispose = () => { try { if (identity) localStorage.setItem(key, JSON.stringify(editor.saveViewState())); } catch { /* 缓存不可用。 */ } editor.dispose(); old.dispose(); };
        } else {
            const editor = monaco.editor.create(host.current, { ...options, model });editorRef.current=editor;
            const positionListener=editor.onDidChangeCursorPosition(e=>setCursor({line:e.position.lineNumber,column:e.position.column}));
            const listener=editor.onDidChangeCursorSelection(()=>{const sel=editor.getSelection();setSelected(sel&&!sel.isEmpty()?{quote:model.getValueInRange(sel).slice(0,4000),location:source.path+' : '+sel.startLineNumber+'–'+sel.endLineNumber}:undefined);});
            const key = 'code.view.' + identity;
            try { const saved = identity && localStorage.getItem(key); if (saved && !line) editor.restoreViewState(JSON.parse(saved)); } catch { /* 仅恢复阅读位置。 */ }
            if (line) {
                const target=Math.max(1,Math.min(model.getLineCount(),line));editor.revealLineInCenter(target);
                editor.setPosition({ lineNumber: target, column: 1 });
            }
            const remember=()=>{try{if(identity)localStorage.setItem(key,JSON.stringify(editor.saveViewState()));}catch{/* 缓存不可用 */}};
            let pending:ReturnType<typeof setTimeout>|undefined;const scrollListener=editor.onDidScrollChange(()=>{clearTimeout(pending);pending=setTimeout(remember,180);});
            dispose = () => { clearTimeout(pending);remember();scrollListener.dispose();positionListener.dispose();listener.dispose();editorRef.current=null;editor.dispose(); };
        }
        return () => { dispose(); model.dispose(); };
    }, [source, before, line, identity]);
    useEffect(()=>{const e=editorRef.current;if(!e||!jump)return;const n=Math.max(1,Math.min(e.getModel()?.getLineCount()||1,jump.line));e.setPosition({lineNumber:n,column:1});e.revealLineInCenter(n);},[jump]);
    useEffect(()=>{let live=true;setSymbols([]);setOutlineStatus('');if(!outline||before)return;
      if(cFamily){const result=cOutline(source.text);setSymbols(result.symbols);setOutlineStatus('C 文件结构候选'+(result.limited?' · 达到上限':''));return;}
      if(!jsFamily)return;
      const model=editorRef.current?.getModel();if(!model)return;setOutlineStatus('读取文件符号…');
      void (async()=>{const get=lang==='typescript'?await monaco.languages.typescript.getTypeScriptWorker():await monaco.languages.typescript.getJavaScriptWorker();const worker=await get(model.uri);const items=await worker.getNavigationBarItems(model.uri.toString());if(!live||model.isDisposed())return;const rows:FileSymbol[]=[];const seen=new Set<string>();
        type Item={text?:string;kind?:string;spans?:{start:number}[];childItems?:Item[]};
        function walk(items:Item[],depth=0){if(depth>30)return;for(const item of items){if(rows.length>=1000)return;const start=item.spans?.[0]?.start;if(item.text&&item.kind!=='script'&&item.kind!=='module'&&typeof start==='number'){const line=model!.getPositionAt(start).lineNumber,key=item.text+':'+line;if(!seen.has(key)){seen.add(key);rows.push({name:item.text,kind:item.kind||'符号',line});}}if(item.childItems)walk(item.childItems,depth+1);}}
        walk(items);setSymbols(rows.sort((a,b)=>a.line-b.line));setOutlineStatus('文件符号'+(rows.length>=1000?' · 达到上限':''));
      })().catch(e=>{if(live)setOutlineStatus('符号读取失败：'+String(e));});return()=>{live=false;};
    },[outline,source,before,identity,lang,cFamily,jsFamily]);
    function goSymbol(line:number){const e=editorRef.current;if(!e)return;e.setPosition({lineNumber:line,column:1});e.revealLineInCenter(line);e.focus();}
    return <div className="asset-reader code-reader"><div className="code-reading-body">{outline&&!before&&(cFamily||jsFamily)&&<aside className="code-outline"><div className="explorer-search"><input placeholder="筛选文件符号" value={symbolQuery} onChange={e=>setSymbolQuery(e.target.value)}/><button onClick={()=>setOutline(false)}>×</button></div><small>{outlineStatus}</small><div className="code-outline-list">{symbols.filter(s=>(s.name+' '+s.kind).toLocaleLowerCase().includes(symbolQuery.trim().toLocaleLowerCase())).map((s,i)=><button key={i} title={s.kind+' · 第 '+s.line+' 行'} onClick={()=>goSymbol(s.line)}><strong>{s.name}</strong><small>{s.kind} · {s.line}</small></button>)}{!symbols.length&&<p className="v6-muted">没有可展示的文件符号</p>}</div></aside>}<div className="code-host" ref={host}/></div>{!before&&<div className="code-status"><span>Ln {cursor.line}, Col {cursor.column}</span><span>{source.encoding} · {source.eol}</span><span className="grow"/>{(cFamily||jsFamily)&&<button className={outline?'chosen':''} onClick={()=>setOutline(v=>!v)}>文件大纲</button>}{onLocate&&<button onClick={()=>onLocate(editorRef.current?.getPosition()?.lineNumber||cursor.line)}>定位正文</button>}<button onClick={()=>{editorRef.current?.focus();void editorRef.current?.getAction('actions.find')?.run();}}>查找</button><button title="缩小代码字号" onClick={()=>setFont(v=>Math.max(11,v-1))}>A−</button><span>{font}px</span><button title="放大代码字号" onClick={()=>setFont(v=>Math.min(26,v+1))}>A+</button><button className={wrap?'chosen':''} onClick={()=>setWrap(v=>!v)}>换行</button><button className={mini?'chosen':''} onClick={()=>setMini(v=>!v)}>缩略图</button>{onExcerpt&&<button disabled={!selected} onMouseDown={e=>e.preventDefault()} onClick={()=>selected&&onExcerpt(selected.quote,selected.location)}>摘录笔记</button>}<span>只读</span></div>}</div>;
}
