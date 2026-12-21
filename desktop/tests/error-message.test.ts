import {test} from 'node:test';
import assert from 'node:assert/strict';
import {errorMessage} from '../src/renderer/error-message.ts';

test('renderer removes the Electron IPC wrapper and keeps the underlying GitHub status',()=>{
    assert.equal(errorMessage("Error: Error invoking remote method 'pais:snapshot': Error: GitHub HTTP 404：未找到原件或无仓库访问权限（HTTP 404）"),'GitHub HTTP 404：未找到原件或无仓库访问权限（HTTP 404）');
    assert.equal(errorMessage("共享资料读取失败：Error: Error invoking remote method 'pais:snapshot': Error: GitHub HTTP 403：无权访问"),'共享资料读取失败：GitHub HTTP 403：无权访问');
});

test('renderer preserves ordinary errors while removing only the leading Error label',()=>{
    assert.equal(errorMessage(new Error('文件不存在')),'文件不存在');
    assert.equal(errorMessage('仓库请求失败'),'仓库请求失败');
});
