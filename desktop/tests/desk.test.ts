import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreTabs, openTab, closeTab, pinnedText } from '../src/shared/desk.ts';

test('restore deduplicates valid pages and retains the project home', () => {
    assert.deepEqual(restoreTabs(['item:a','item:a','topic:b','home','bogus',null]),['home','item:a','topic:b']);
    assert.deepEqual(restoreTabs(null),['home']);
});
test('opening a document already in a workspace does not create a duplicate', () => {
    assert.deepEqual(openTab(['home','item:a'],'item:a'),['home','item:a']);
    assert.deepEqual(openTab(['home','item:a'],'source:b'),['home','item:a','source:b']);
});
test('closing active tab selects neighbor, closing another preserves selection', () => {
    assert.deepEqual(closeTab(['home','topic:a','item:b'],'item:b','item:b'),{tabs:['home','topic:a'],active:'topic:a'});
    assert.deepEqual(closeTab(['home','topic:a','item:b'],'item:b','topic:a'),{tabs:['home','item:b'],active:'item:b'});
    assert.deepEqual(closeTab(['home'],'home','home'),{tabs:['home'],active:'home'});
});
test('fixed documents use exact same-repository commit and safe relative text paths', () => {
    const sha='a'.repeat(40);
    assert.deepEqual(pinnedText('https://github.com/a/b/blob/'+sha+'/docs/%E8%AF%B4%E6%98%8E.md#title','a/b'),{sha,path:'docs/说明.md'});
    for(const u of ['https://github.com/a/b/blob/main/docs/read.md','https://github.com/a/c/blob/'+sha+'/read.md','https://github.com/a/b/blob/'+sha+'/docs/a%2Fb.md','https://github.com/a/b/blob/'+sha+'/.git/config.md','https://github.com/a/b/blob/'+sha+'/raw.pdf','https://github.com.evil/a/b/blob/'+sha+'/a.md','https://user:secret@github.com/a/b/blob/'+sha+'/a.md']) assert.equal(pinnedText(u,'a/b'),null);
});
