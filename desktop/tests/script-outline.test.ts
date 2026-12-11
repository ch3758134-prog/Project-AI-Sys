import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scriptOutline} from '../src/shared/script-outline.ts';
test('TSX syntax outline includes real declarations, class members and correct lines without language service',()=>{
 const input=['// function fake() {}','import React from "react";','export interface Item {','  name:string;','  run():void;','}','export const View = () => <div>function fake2() {}</div>;','export class Model {','  constructor() {}','  refresh() {}','}','export function actual() { const hidden = 1; }'].join('\n').replace('function fake2() {}','function fake2()');
 const rows=scriptOutline(input,'View.tsx').symbols;
 assert.deepEqual(rows.map(s=>[s.name,s.line]),[['Item',3],['name',4],['run',5],['View',7],['Model',8],['constructor',9],['refresh',10],['actual',12]]);
 assert.ok(!rows.some(s=>s.name.includes('fake')||s.name==='hidden'));
});
test('JS, destructuring and incomplete text use bounded syntax-only symbols',()=>{
 const input='const {a,b: renamed}=obj;\nlet [first,second]=list;\nexport function unfinished( {';
 const r=scriptOutline(input,'script.mjs',3);
 assert.deepEqual(r.symbols.map(s=>s.name),['a','renamed','first']);assert.equal(r.limited,true);
 assert.ok(scriptOutline('const a = ()=>1;\nfunction b() {}','script.js').symbols.some(s=>s.name==='b'));
});
test('a namespace, default class and type alias remain independently navigable',()=>{
 const r=scriptOutline('namespace N {\n export type V = number;\n}\nexport default class { method(){} }','x.ts');
 assert.deepEqual(r.symbols.map(s=>s.name),['N','V','default','method']);
});
