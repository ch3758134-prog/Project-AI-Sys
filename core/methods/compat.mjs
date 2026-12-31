import { fullSha, keys, strictJson, sha } from '../workflow/state.mjs';
import { verified, vocabulary } from './release.mjs';

const bindings = new WeakSet();
const receipts = new WeakSet();
// Optional topics are supplied by the existing contract adapter. Unknown work gets no extra specialty.
const topics = {
  'reuse@1':'persistence', 'parallel@1':'concurrency', 'handoff@1':'operator',
  'retained@1':'baseline', 'target@1':'hardware-evidence'
};
const blocked = reason => ({reason,writeAuthorized:false,methods:[]});
const unique = rows => [...new Set(rows)];
const safe = s => typeof s === 'string' && /^[\p{L}\p{N}_-][\p{L}\p{N}_.-]{0,159}$/u.test(s);
const path = s => typeof s === 'string' && s.length <= 512 && s.split('/').every(safe);
const numeric = n => Number.isSafeInteger(n) && n > 0;
const method = s => typeof s === 'string' && Object.hasOwn(vocabulary,s);
const group = s => ['general','desktop','maintenance','embedded'].includes(s);
const array = (a,valid) => Array.isArray(a) && a.length <= 64 && unique(a).length === a.length && a.every(valid);
const validScope = s => numeric(s?.account) && numeric(s.repoId) && path(s.ref) &&
  safe(s.product) && (s.directory === '' || path(s.directory));
const scopeId = s => [s.account,s.repoId,s.ref,s.product,s.directory];

// This observation never grants permission. Pass only current, independently located originals.
export function observe(documents) {
  const refs = [], superseded = new Set();
  for (const [name,body] of Object.entries(documents)) {
    if (typeof body !== 'string' || !path(name) || Buffer.byteLength(body)>524288)
      return {kind:'unreadable',refs:[],writeAuthorized:false};
    let fence = '', history = false;
    for (const [offset,line] of body.split(/\r?\n/).entries()) {
      const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
      if (mark && !fence) { fence = mark; continue; }
      if (fence) { if (mark?.startsWith(fence)) fence=''; continue; }
      if (/^\s*>/.test(line)) continue;
      if (/^#{1,6} /.test(line)) history = /^#{1,6} (?:历史|以下为历史|旧授权)/.test(line);
      const hits = [...line.matchAll(/https:\/\/github\.com\/ch3758134-prog\/Project-AI-Sys\/(?:tree|blob|commit)\/([a-f0-9]{40})(?=[/\s)\]#]|$)/gi)].map(m=>m[1].toLowerCase());
      const plain = line.replace(/[`*]/g,'').trim().replace(/^[-+]\s*/,'');
      const literal = plain.match(/^(?:固定)?框架\s*(?:ref|版本|固定版本)\s*[:：]\s*([a-f0-9]{40})\b/i)
        || plain.match(/^框架[:：]\s*ch3758134-prog\/Project-AI-Sys\s*(?:@|，固定 ref)\s*([a-f0-9]{40})\b/i);
      if (literal && body.includes('ch3758134-prog/Project-AI-Sys')) hits.push(literal[1].toLowerCase());
      const from = plain.match(/从\s*([a-f0-9]{40})\s*明确升级/);
      if (from && hits.length && !history && /^固定框架/.test(plain)) superseded.add(from[1]);
      if (/^(?:只读技术参考|参考工程)/.test(plain))
        for(const match of plain.matchAll(/(?:参考项目)?固定框架\s*([a-f0-9]{40})\b/g)) hits.push(match[1]);
      const role = /^(?:只读技术参考|参考工程)/.test(plain) ? 'reference'
        : /^(?:试用)?(?:读取器|工具)/.test(plain) ? 'reader'
        : /^(?:补充方法|方法来源)/.test(plain) ? 'method'
        : history || /历史框架/.test(plain) ? 'history'
        : literal || /^(?:固定框架|框架固定版本|框架入口|\[固定新版框架\]|\[框架 AGENTS\]|\d+\. 从\[固定框架\])/.test(plain)
          ? 'primary' : 'unclassified';
      for (const pin of unique(hits)) refs.push({name,line:offset+1,pin,role});
    }
  }
  const pins = unique(refs.filter(r=>r.role==='primary').map(r=>r.pin));
  const ambiguous = refs.some(r=>r.role==='unclassified' && !pins.includes(r.pin));
  const conflict = pins.length>1 || pins.some(x=>superseded.has(x)) || ambiguous;
  return {kind:conflict?'conflict':pins.length?'pinned':'unknown',
    pin:!conflict && pins.length ? pins[0] : null,refs,writeAuthorized:false};
}

// Scope and authority are supplied independently by the trusted caller, never by prose.
export function resolve(scope, originals, authorities) {
  if (!validScope(scope) || !Array.isArray(authorities) || !authorities.length) return blocked('unbound');
  try {
    const observation = observe(originals);
    if (scope.isolated === true && Object.keys(originals).some(k=>k.startsWith('target/')))
      return blocked('independent-source');
    if (['conflict','unreadable'].includes(observation.kind)) return blocked(observation.kind);
    const matches = [];
    for (const a of authorities) {
      if (a.current !== true || a.authorized !== true || a.repoId !== scope.repoId ||
          a.account !== scope.account || !fullSha(a.commit) || !path(a.ref) ||
          !(path(a.file) || a.file === '.project-ai/methods.json') ||
          (a.ref !== scope.ref && (a.mappingVerified !== true || scope.isolated !== false)))
        return blocked('unverified-source');
      const d = keys(strictJson(a.decision),['schema','repoId','ref','directory','product','base','groups','exclude'],'decision');
      if (d.schema !== 1 || d.repoId !== scope.repoId || !validScope({...d,account:a.account}) ||
          !(d.base==='independent' || fullSha(d.base)) || !array(d.groups,group) || !array(d.exclude,method))
        return blocked('invalid-decision');
      if (d.ref===scope.ref && d.directory===scope.directory && d.product===scope.product) matches.push({a,d});
    }
    if (matches.length!==1) return blocked(matches.length?'ambiguous':'outside-scope');
    const {a,d} = matches[0];
    if (d.base==='independent' ? observation.kind!=='unknown' || a.ref!==scope.ref ||
        scope.isolated!==true || a.independentContract!==true : observation.pin!==d.base)
      return blocked('base-mismatch');
    const binding = Object.freeze({scope:Object.freeze(scopeId(scope)),base:d.base,
      groups:Object.freeze(d.groups),exclude:Object.freeze(d.exclude),
      decision:sha(a.decision),ref:a.ref,file:a.file,commit:a.commit});
    bindings.add(binding);
    return {binding,observation,writeAuthorized:false};
  } catch { return blocked('invalid-input'); }
}

function eligible(state,b,work) {
  const set = new Set();
  for (const id of state.methods) {
    const rule = vocabulary[id];
    if (rule.group !== 'general' && !work.topics?.includes(topics[id])) continue;
    if (b.groups.includes(rule.group) && work.groups.includes(rule.group) &&
        rule.tasks.includes(work.task) && !state.withdrawn.includes(id) &&
        !b.exclude.includes(id) && !work.exclude.includes(id)) set.add(id);
  }
  // Dependencies are reviewed one level deep. A conflicting or withdrawn prerequisite is never supplied.
  return [...set].filter(id=>!work.covered.includes(id) &&
    vocabulary[id].needs.every(dep=>set.has(dep) || (work.covered.includes(dep) &&
      !state.withdrawn.includes(dep) && !b.exclude.includes(dep) && !work.exclude.includes(dep))));
}

function remember(data) {
  const receipt = Object.freeze({...data,ids:Object.freeze([...data.ids])});
  receipts.add(receipt);
  return receipt;
}

// Obtain expectedDigest from the original, independently verified decision/receipt,
// never from the transferred copy or from channel data.
export function restoreReceipt(text, expectedDigest) {
  if (typeof text !== 'string' || Buffer.byteLength(text)>8192 || sha(text)!==expectedDigest) return undefined;
  try {
    const r = keys(strictJson(text),['key','release','commit','ids','decision'],'receipt');
    if (fullSha(r.commit) && array(r.ids,method) &&
        [r.key,r.release,r.decision].every(x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x)))
      return remember(r);
  } catch { return undefined; }
}

// Caller verifies the original work record and current authorization on every use.
// A prior selection can only shrink. A new release cannot add requirements to existing work.
export function select({binding:b,work:w,current,prior,fixed=null,online}) {
  if (!bindings.has(b) || !validScope(w) || w.authorized!==true || w.conflict!==false ||
      !safe(w.id) || !safe(w.revision) || !['design','change','verify','handover'].includes(w.task) ||
      (w.topics !== undefined && !array(w.topics,t => Object.values(topics).includes(t))) ||
      !array(w.groups,group) || !array(w.exclude,method) || !array(w.covered,method) ||
      JSON.stringify(scopeId(w))!==JSON.stringify(b.scope)) return blocked('unconfirmed-work');
  const key = sha(JSON.stringify([...b.scope,b.base,w.id,w.revision,w.task]));
  if (!verified(current) || typeof online!=='boolean') return blocked('no-trusted-state');
  let state=current,ids;
  if (prior===null) {
    if (w.phase!=='new' || !online) return blocked('no-new-selection');
    if (!state.bases.includes(b.base)) return blocked('incompatible');
    ids=eligible(state,b,w);
  } else {
    if (!receipts.has(prior) ||
        !['resume','review','rework'].includes(w.phase) || !verified(fixed) ||
        fixed.identity!==current.identity || fixed.sequence>current.sequence ||
        (fixed.sequence===current.sequence && fixed.fingerprint!==current.fingerprint) ||
        !fixed.withdrawn.every(x=>current.withdrawn.includes(x)) ||
        !fixed.bases.includes(b.base) || prior.key!==key || prior.release!==fixed.fingerprint ||
        prior.commit!==fixed.commit || !array(prior.ids,method) ||
        !prior.ids.every(id=>fixed.methods.includes(id))) return blocked('unconfirmed-history');
    state=fixed;
    const allowed=eligible({...fixed,withdrawn:current.withdrawn},b,w);
    ids=prior.ids.filter(id=>allowed.includes(id));
  }
  const receipt=prior ?? remember({key,release:state.fingerprint,commit:state.commit,ids,decision:b.decision});
  return {receiptDigest:sha(JSON.stringify(receipt)),reason:prior?'restored':'selected',receipt,writeAuthorized:false,
    freshness:online?'checked':'unknown',removed:receipt.ids.filter(x=>!ids.includes(x)),
    methods:ids.map(id=>({id,question:vocabulary[id].question,source:vocabulary[id].source}))};
}
