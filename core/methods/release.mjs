// Data only. The trusted host supplies the verifier, fixed Git bytes and previous state.
import { sign, verify } from 'node:crypto';
import { strictJson, keys, sha, fullSha, hash, requireThat as check } from '../workflow/state.mjs';

export const repository = 'ch3758134-prog/Project-AI-Sys';
export const catalogPath = 'methods/catalog.json';
const origin = '7055d06afb83f687923ca079a45d7c867cfb291c';
const domain = 'Project-AI-Sys/methods/v1\n';
const states = new WeakSet();

function rule(group, tasks, source, question, needs = []) {
  return Object.freeze({
    group, tasks: Object.freeze(tasks.split(' ')), needs: Object.freeze(needs),
    source: 'https://github.com/' + repository + '/blob/' + origin + '/' + source, question
  });
}

// The release selects combinations of reviewed questions. No executable or free text payloads.
export const vocabulary = Object.freeze({
  'decisions@1': rule('general','design change verify handover','skills/project-context/SKILL.md',
    '哪些决定仍有效，哪些已被替代，哪些行为必须保留？'),
  'evidence@1': rule('general','design change verify handover','skills/quality-review/SKILL.md',
    '本次判断对应哪个受测版本和环境，哪些已有结果可以复用？'),
  'reuse@1': rule('desktop','design change verify','skills/desktop-engineering/SKILL.md',
    '保存后重开、切换再返回，结果是否仍符合用户预期？'),
  'parallel@1': rule('desktop','change verify','skills/desktop-engineering/SKILL.md',
    '停止或恢复一项操作时，其他正在使用的功能是否仍可用？',['evidence@1']),
  'handoff@1': rule('desktop','design verify handover','skills/desktop-engineering/SKILL.md',
    '从工程配置交给实际操作者后，能否独立完成任务并从失败恢复？'),
  'retained@1': rule('maintenance','change verify','core/OPERATING.md',
    '新变化和已有有效能力各由哪些结果支持？',['decisions@1']),
  'target@1': rule('embedded','verify handover','skills/embedded-engineering/SKILL.md',
    '源码、主机验证、目标构建和实际设备分别支持哪些结论？',['evidence@1'])
});

const validMethod = id => typeof id === 'string' && Object.hasOwn(vocabulary,id);
function list(items, valid) {
  check(Array.isArray(items) && items.length <= 128 && items.every(valid) &&
    new Set(items).size === items.length, 'invalid method list');
}
function parse(text) {
  check(typeof text === 'string' && Buffer.byteLength(text) <= 32768, 'invalid channel size');
  return strictJson(text);
}
function catalog(text) {
  const c = keys(parse(text), ['schema','bases','methods'], 'catalog');
  list(c.bases, x => x === 'independent' || fullSha(x));
  list(c.methods, validMethod);
  check(c.schema === 1 && c.bases.length && c.methods.length &&
    c.methods.every(id => vocabulary[id].needs.every(dep => c.methods.includes(dep))), 'invalid catalog');
  return c;
}
function payload(data) {
  const {repo, schema, sequence, commit, path, digest, minimum, withdrawn} = keys(data,
    ['repo','schema','sequence','commit','path','digest','minimum','withdrawn'], 'release');
  check(repo === repository && schema === 1 && path === catalogPath && minimum === 1 &&
    fullSha(commit) && hash(digest) && Number.isSafeInteger(sequence) && sequence > 0, 'bad release');
  list(withdrawn, validMethod);
  return {repo,schema,sequence,commit,path,digest,minimum,withdrawn};
}
const bytes = data => Buffer.from(domain + JSON.stringify(data));
export function candidate({sequence,commit,text,withdrawn = []}) {
  catalog(text);
  return {data:payload({repo:repository,schema:1,sequence,commit,path:catalogPath,
    digest:sha(text),minimum:1,withdrawn}),signature:null};
}
export function issue(input, privateKey) {
  check(privateKey?.type === 'private' && privateKey.asymmetricKeyType === 'ed25519','signer required');
  const {data} = candidate(input);
  return JSON.stringify({data,signature:sign(null,bytes(data),privateKey).toString('base64')});
}
export function verified(state) {
  return states.has(state);
}
// Authenticate the pointer before requesting a catalog. The fetch callback receives only fixed coordinates.
export function authenticate(pointer, publicKey) {
  const {data,signature} = keys(parse(pointer), ['data','signature'], 'pointer');
  const message = payload(data);
  check(publicKey?.type === 'public' && publicKey.asymmetricKeyType === 'ed25519' &&
    typeof signature === 'string' && /^[A-Za-z0-9+/]{86}==$/.test(signature) &&
    verify(null,bytes(message),publicKey,Buffer.from(signature,'base64')), 'untrusted release');
  return message;
}
export function advance(previous, {pointer, publicKey, read}) {
  const data = authenticate(pointer,publicKey);
  const identity = sha(publicKey.export({type:'spki',format:'der'}));
  const fingerprint = sha(bytes(data));
  if (previous !== null) {
    check(verified(previous) && previous.identity === identity,'untrusted previous state');
    check(data.sequence >= previous.sequence && previous.withdrawn.every(id => data.withdrawn.includes(id)),
      'stale release or lost withdrawal');
    if (data.sequence === previous.sequence) {
      check(previous.fingerprint === fingerprint,'conflicting release');
      return previous;
    }
  }
  const source = read(data.repo,data.commit,data.path);
  check(source?.repo === data.repo && source.commit === data.commit && source.path === data.path &&
    typeof source.text === 'string' && sha(source.text) === data.digest,'catalog provenance mismatch');
  const c = catalog(source.text);
  const state = Object.freeze({...data,withdrawn:Object.freeze(data.withdrawn),identity,fingerprint,
    bases:Object.freeze(c.bases),methods:Object.freeze(c.methods)});
  states.add(state);
  return state;
}
