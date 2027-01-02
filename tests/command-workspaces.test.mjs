import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceForHash,WORKSPACE_LINKS} from '../public/crypto-command/workspaces.js';
test('legacy and direct links resolve to their correct task workspace',()=>{
 for(const [hash,scope] of [['#overview','overview'],['#market','markets'],['#market-map','markets'],['#market-structure','markets'],['#trending-intelligence','markets'],['#live-observations','network'],['#neural-atlas','network'],['#blockchain-terminal','network'],['#transaction-inspector','inspector'],['#bitcoin-blockspace','inspector'],['#intelligence','research'],['#portfolio','research'],['#advanced-terminal','research'],['#research','research'],['#unknown','overview'],['','overview']]) assert.equal(workspaceForHash(hash),scope,hash);
});
test('five navigation destinations represent distinct workspaces',()=>assert.equal(new Set(WORKSPACE_LINKS.map(([id])=>workspaceForHash('#'+id))).size,5));
