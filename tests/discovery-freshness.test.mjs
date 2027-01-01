import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoveryFreshness,deliverDiscovery} from '../public/crypto-command/discovery-freshness.js';
import {handleTrending} from '../functions/api/trending-intelligence.js';
const now=Date.now(),rows=[{symbol:'SOURCE'}];
test('fresh, stored and expired observations have explicit time boundaries',()=>{
 const data={status:'available',retrievedAt:now,rows};
 assert.equal(discoveryFreshness(data,'trending',now+119999).state,'current');
 assert.equal(discoveryFreshness(data,'trending',now+120000).state,'snapshot');
 assert.equal(discoveryFreshness(data,'trending',now+600000).state,'expired');
 assert.equal(discoveryFreshness(data,'new',now+299999).state,'snapshot');
 assert.equal(discoveryFreshness(data,'new',now+300000).state,'expired');
});
test('expired or invalid timestamps never deliver active cards or reset source time',()=>{
 for(const retrievedAt of [now-600001,now+31000,NaN,undefined]){const d=deliverDiscovery({retrievedAt,rows,source:'GeckoTerminal'},'trending',now);assert.equal(d.status,'expired');assert.deepEqual(d.rows,[]);assert.equal('retrievedAt' in d,false)}
 const d=deliverDiscovery({status:'snapshot',retrievedAt:now-200000,rows},'trending',now);assert.equal(d.retrievedAt,now-200000);assert.deepEqual(d.rows,rows);
});
test('provider throttling cannot keep a bundled old snapshot active',async()=>{
 const old={status:'available',mode:'new',retrievedAt:now-3600000,rows,source:'GeckoTerminal'};
 const r=await handleTrending(new Request('https://local/?mode=new'),async()=>new Response(null,{status:429}),{new:old});const d=await r.json();assert.equal(d.status,'expired');assert.deepEqual(d.rows,[]);assert.equal(d.lastObservationAt,old.retrievedAt);
});
test('a retry cooldown never extends the source freshness deadline',async()=>{
 const original=globalThis.caches;try{globalThis.caches={default:{match:async()=>Response.json({status:'snapshot',retrievedAt:now-600001,rows,nextRetryAt:now+3600000,source:'GeckoTerminal'} )}};
 let calls=0;const r=await handleTrending(new Request('https://local/?mode=trending'),async()=>{calls++;throw Error()},{ });const d=await r.json();assert.equal(calls,0);assert.equal(d.status,'expired');assert.deepEqual(d.rows,[]);
 }finally{if(original===undefined)delete globalThis.caches;else globalThis.caches=original}
});
