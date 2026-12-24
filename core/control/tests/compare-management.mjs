import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { parseJournal, replay } from '../../../desktop/src/shared/management.ts';

const [cliDll, repository] = process.argv.slice(2);
assert.ok(cliDll && repository, 'Usage: node --experimental-strip-types tests/compare-management.mjs <Pais.Control.dll> <repository>');
const journalPath = resolve(repository, 'project', 'PROJECT_MANAGEMENT.json');
const raw = JSON.parse(readFileSync(journalPath, 'utf8'));
const journal = parseJournal(raw);
const state = replay(journal);
const baselineText = execFileSync('git', ['show', '727386e5227a05b0b86d78c1bb2e86f724fea918:project/PROJECT_MANAGEMENT.json'], { cwd: repository, encoding: 'utf8' });
const baselineJournal = parseJournal(JSON.parse(baselineText));
const baselineState = replay(baselineJournal);
const cliProcess = spawnSync('dotnet', [cliDll, 'status', repository, '--json'], { encoding: 'utf8', windowsHide: true });
assert.equal(cliProcess.status, 0, cliProcess.stderr || `CLI exit ${cliProcess.status}`);
const observation = JSON.parse(cliProcess.stdout);
assert.equal(observation.management.state, 'available');
assert.equal(observation.management.schema, journal.schema);
assert.equal(observation.management.projectId, journal.projectId);
assert.equal(observation.management.name, journal.name);
assert.equal(observation.management.sourceRepository, journal.source.repo);
assert.equal(observation.management.sourceReference, journal.source.ref);
assert.equal(observation.management.eventCount, journal.entries.length);

const invalid = structuredClone(raw);
invalid.entries[0].actor.role = 'root';
assert.throws(() => parseJournal(invalid));

console.log(JSON.stringify({
  cli: {
    pathState: observation.pathState,
    gitState: observation.git.state,
    head: observation.git.head,
    referenceKind: observation.git.referenceKind,
    m2State: observation.management.state,
    m2Validation: observation.management.validation,
    projectId: observation.management.projectId,
    source: `${observation.management.sourceRepository}@${observation.management.sourceReference}`,
    eventCount: observation.management.eventCount
  },
  existingTypeScript: {
    parser: 'accepted actual repository M2',
    replay: 'completed',
    lifecycle: state.lifecycle,
    goals: state.goals.length,
    works: state.works.length,
    decisions: state.decisions.length,
    fixedBaseline: {
      commit: '727386e5227a05b0b86d78c1bb2e86f724fea918',
      parser: 'accepted historic M2',
      replay: 'completed',
      lifecycle: baselineState.lifecycle,
      eventCount: baselineJournal.entries.length
    },
    invalidHistoricVector: 'rejected invalid actor role'
  },
  comparison: 'all shared identity and event-count fields agree'
}, null, 2));
