import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseRegistry } from '../../../desktop/src/main/profile.ts';
import { Workspaces } from '../../../desktop/src/main/workspace.ts';

const [cliDll, repository, profileRoot] = process.argv.slice(2);
assert.ok(cliDll && repository && profileRoot, 'Usage: node --experimental-strip-types tests/compare-profile.mjs <Pais.Control.dll> <repository> <profile-root>');
const workspaceRoot = `${profileRoot}/workspace`;
const rawRegistry = JSON.parse(readFileSync(`${workspaceRoot}/projects.json`, 'utf8'));
const registry = parseRegistry(rawRegistry);
const m2 = JSON.parse(readFileSync(`${repository}/project/PROJECT_MANAGEMENT.json`, 'utf8'));
const match = registry.filter(project => project.repo.toLowerCase() === m2.source.repo.toLowerCase() && project.managementRef === m2.source.ref);
assert.equal(match.length, 1, 'Existing TypeScript registry did not identify exactly one matching project/ref');
const project = match[0];
const workspace = await new Workspaces(workspaceRoot).load(project.id);
const snapshot = JSON.parse(readFileSync(`${workspaceRoot}/${project.id}.snapshot.json`, 'utf8'));
const processResult = spawnSync('dotnet', [cliDll, 'status', repository, '--profile-root', profileRoot, '--json'], { encoding: 'utf8', windowsHide: true });
assert.equal(processResult.status, 0, processResult.stderr || `CLI exit ${processResult.status}`);
const observation = JSON.parse(processResult.stdout);
assert.equal(observation.profile.state, 'matched');
assert.equal(observation.profile.projectId, project.id);
assert.equal(observation.profile.managementReference, project.managementRef);
assert.equal(observation.profile.index, project.index);
assert.equal(observation.profile.indexState, existsSync(resolve(repository, project.index)) ? 'available' : 'confirmed-absent');
assert.equal(observation.profile.workspace.state, 'available');
assert.equal(observation.profile.workspace.itemCount, workspace.items.length);
assert.equal(observation.profile.workspace.archived, workspace.archived);
assert.equal(observation.profile.snapshot.fileCount, snapshot.files.length);
assert.equal(observation.profile.snapshot.issueCount, snapshot.issues.length);

console.log(JSON.stringify({
  existingTypeScript: {
    registry: 'accepted and matched one repo/ref entry',
    localWorkspace: 'read and validated without saving',
    schema: workspace.schema,
    itemCount: workspace.items.length,
    archived: workspace.archived
  },
  cli: {
    profilePreview: observation.profile.state,
    registryLocation: observation.profile.registryLocation,
    registeredIndex: observation.profile.index,
    indexState: observation.profile.indexState,
    localWorkspace: observation.profile.workspace.state,
    itemCount: observation.profile.workspace.itemCount,
    snapshot: observation.profile.snapshot.state,
    snapshotFileCount: observation.profile.snapshot.fileCount,
    legacyManagementCache: observation.profile.legacyManagementCache.state,
    currentManagementCache: observation.profile.managementCache.state
  },
  comparison: 'registry identity and retained-workspace counts agree; no item text is emitted'
}, null, 2));
