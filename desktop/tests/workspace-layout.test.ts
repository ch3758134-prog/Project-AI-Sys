import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paneWidth,splitBudget,shellBudget} from '../src/shared/workspace-layout.ts';
test('invalid preference falls back and valid preference is bounded',()=>{
 assert.equal(paneWidth(NaN,150,460,240),240);assert.equal(paneWidth(0,150,460,240),240);assert.equal(paneWidth(900,150,460,240),460);
});
test('narrow list/detail surface stacks rather than squeezing the work pane',()=>{
 assert.equal(splitBudget(470,300).stacked,true);
 assert.deepEqual(splitBudget(620,450),{stacked:false,width:294,max:294});
 assert.equal(splitBudget(1200,300).width,300);
});
test('relationship inspector overlays instead of consuming core work space',()=>{
 const compact=shellBudget(900,250,300,true,false);assert.equal(compact.inspectorOverlay,true);assert.equal(compact.navWidth,250);
 const wide=shellBudget(1600,300,320,true,false);assert.equal(wide.inspectorOverlay,false);assert.equal(wide.inspectorWidth,320);
 const compare=shellBudget(1100,460,320,true,true);assert.equal(compare.navWidth,415);assert.equal(compare.inspectorOverlay,true);
});
