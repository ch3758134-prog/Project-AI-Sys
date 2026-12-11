/** Stable page keys, independent of renderer and project type. */
export type DeskTab = string;
export const homeTab = 'home';
export function restoreTabs(saved: unknown): DeskTab[] {
    return [...new Set([homeTab, ...(Array.isArray(saved) ? saved.filter((v): v is string => typeof v === 'string' && /^(?:home|actions|sources|changes|engineering|(?:item|topic|source|list):[^\s]+)$/.test(v)) : [])])].slice(0, 80);
}
export function openTab(tabs: DeskTab[], key: DeskTab): DeskTab[] {
    return tabs.includes(key) ? tabs : [...tabs, key];
}
export function closeTab(tabs: DeskTab[], active: DeskTab, key: DeskTab): { tabs: DeskTab[]; active: DeskTab } {
    if (key === homeTab) return {tabs,active};
    const i = tabs.indexOf(key), next = tabs.filter(t => t !== key);
    return {tabs:next,active:active === key ? next[Math.max(0,i-1)] || homeTab : active};
}
/** Only exact, same-repository versioned text links may enter the document IPC. */
export function pinnedText(url: string, repo: string): {sha:string; path:string} | null {
    try {
        const u = new URL(url);
        if (u.origin !== 'https://github.com' || u.username || u.password) return null;
        const p = u.pathname.slice(1).split('/').map(decodeURIComponent);
        if (!repo || p.slice(0,2).join('/').toLowerCase() !== repo.toLowerCase() || p[2] !== 'blob' || !/^[a-f0-9]{40}$/.test(p[3] || '')) return null;
        const file = p.slice(4).join('/');
        if (!/\.(md|markdown|txt|log|html|htm)$/i.test(file) || p.slice(4).some(x => !x || x === '.' || x === '..' || x.toLowerCase() === '.git' || /[\\/:\x00-\x1f]/.test(x))) return null;
        return {sha:p[3],path:file};
    } catch { return null; }
}
