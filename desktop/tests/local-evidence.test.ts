import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localEvidence,parseLocalEvidence} from '../src/shared/local-evidence.ts';
test('local evidence identifies an exact record revision without changing product version',()=>{
    const revision='2026-12-08T00:00:00.000Z';
    assert.deepEqual(parseLocalEvidence(localEvidence('item-1',revision)),{itemId:'item-1',revision});
    for(const invalid of ['pais-record:../x@'+revision,'pais-record:x@V1','pais-record:x@2026-02-30T00:00:00.000Z','https://github.com/a/b'])assert.equal(parseLocalEvidence(invalid),undefined);
    assert.throws(()=>localEvidence('a/b',revision));
});
