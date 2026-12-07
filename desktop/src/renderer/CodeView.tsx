import { useEffect, useRef } from 'react';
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

export function CodeView({ source, before, line, identity }: { source: Source; before?: Source; line?: number; identity?: string }) {
    const host = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!host.current) return;
        const model = monaco.editor.createModel(source.text, language(source.path));
        const options = {
            theme: 'vs', readOnly: true, automaticLayout: true, fontSize: 14,
            fontFamily: 'Cascadia Code, Consolas, Microsoft YaHei UI, monospace',
            minimap: { enabled: false }, scrollBeyondLastLine: false,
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
            const editor = monaco.editor.create(host.current, { ...options, model });
            const key = 'code.view.' + identity;
            try { const saved = identity && localStorage.getItem(key); if (saved && !line) editor.restoreViewState(JSON.parse(saved)); } catch { /* 仅恢复阅读位置。 */ }
            if (line) {
                editor.revealLineInCenter(line);
                editor.setPosition({ lineNumber: line, column: 1 });
            }
            dispose = () => { try { if (identity) localStorage.setItem(key, JSON.stringify(editor.saveViewState())); } catch { /* 缓存不可用。 */ } editor.dispose(); };
        }
        return () => { dispose(); model.dispose(); };
    }, [source, before, line, identity]);
    return <div className="code-host" ref={host} />;
}
