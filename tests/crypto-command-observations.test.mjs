import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeObservation, explorerUrl, observationAfterFailure } from '../public/crypto-command/live-observations.js';
const now=Date.parse('2026-12-28T04:00:00Z');
const sample=(network='BTC')=>({network,...(network==='ETH'?{chainId:1}:{}),status:'OBSERVED',source:{BTC:'Mempool.space Bitcoin',ETH:'PublicNode Ethereum',SOL:'PublicNode Solana'}[network],height:100,txCount:1,ids:[network==='ETH'?'0x'+'b'.repeat(64):network==='SOL'?'3'.repeat(88):'b'.repeat(64)],blockHash:network==='ETH'?'0x'+'a'.repeat(64):network==='SOL'?'4'.repeat(44):'a'.repeat(64),responseMs:125,observedAt:new Date(now-10000).toISOString()});
test('normalizes distinct BTC, ETH and finalized-slot SOL observations without inventing metrics',()=>{for(const n of ['BTC','ETH','SOL']){const d=normalizeObservation(sample(n),n,now);assert.equal(d.network,n);assert.equal(d.txCount,1);assert.equal(d.height,100);assert.equal(d.ids.length,1);assert.equal(Object.hasOwn(d,'tps'),false);}});
test('stale, future, mismatched-network and unexpected-source observations fail closed',()=>{for(const fields of [{observedAt:new Date(now-120000).toISOString()},{observedAt:new Date(now+31000).toISOString()},{network:'ETH'},{source:'untrusted'},{height:-1},{status:'UNAVAILABLE'}])assert.throws(()=>normalizeObservation({...sample(),...fields},'BTC',now));assert.throws(()=>normalizeObservation(sample(),'__proto__',now));});
test('rejects malformed or duplicate IDs and incomplete samples',()=>{for(const fields of [{blockHash:'<script>'},{ids:['javascript:alert(1)']},{txCount:2},{txCount:2,ids:['b'.repeat(64),'b'.repeat(64)]},{responseMs:-1},{ids:Array(17).fill('b'.repeat(64)),txCount:17}])assert.throws(()=>normalizeObservation({...sample(),...fields},'BTC',now));});
test('zero transactions and bounded 16-ID sample are supported accurately',()=>{const empty=normalizeObservation({...sample(),txCount:0,ids:[]},'BTC',now);assert.equal(empty.txCount,0);const ids=Array.from({length:16},(_,i)=>i.toString(16).padStart(64,'0'));const bounded=normalizeObservation({...sample(),txCount:4000,ids},'BTC',now);assert.equal(bounded.txCount,4000);assert.equal(bounded.ids.length,16);});
test('explorer URLs accept only valid observed IDs and fixed chain explorers',()=>{for(const n of ['BTC','ETH','SOL']){const d=sample(n);assert.ok(explorerUrl(n,'tx',d.ids[0]).startsWith('https://'));assert.ok(explorerUrl(n,'block',n==='SOL'?d.height:d.blockHash).startsWith('https://'));assert.equal(explorerUrl(n,'tx','https://attacker.example'),null);assert.equal(explorerUrl(n,'write',d.ids[0]),null);}assert.equal(explorerUrl('__proto__','tx','x'),null);assert.equal(explorerUrl('SOL','block',-1),null);});
test('Solana finalized-slot-only observations preserve unknown counts and reject partial claims on other chains',()=>{
 const partial={...sample('SOL'),status:'PARTIAL',coverage:'finalized-slot-only',txCount:null,blockHash:null,ids:[]};
 const d=normalizeObservation(partial,'SOL',now);assert.equal(d.status,'PARTIAL');assert.equal(d.txCount,null);assert.deepEqual(d.ids,[]);
 assert.throws(()=>normalizeObservation({...partial,network:'ETH',source:'PublicNode Ethereum'},'ETH',now));
 assert.throws(()=>normalizeObservation({...partial,txCount:0},'SOL',now));
});

test('rate-limit backoff retains only fresh evidence without extending freshness',()=>{
 const s={snapshot:sample(),state:'CHECKING',lastSuccess:sample().observedAt};
 const retained=observationAfterFailure(s,'BTC',300,now);
 assert.equal(retained.state,'OBSERVED');assert.equal(retained.snapshot.observedAt,s.snapshot.observedAt);assert.equal(retained.retryAt,now+300000);
 const expired=observationAfterFailure(s,'BTC',300,now+120000);
 assert.equal(expired.state,'RATE_LIMITED');assert.equal(expired.snapshot,null);
 assert.equal(observationAfterFailure(s,'BTC',0,now+120000).state,'UNAVAILABLE');
});
