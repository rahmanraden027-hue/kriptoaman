import test from 'node:test';
import assert from 'node:assert/strict';
import { readObservation, onRequest } from '../functions/api/intelligence-chain.js';
const tx='a'.repeat(64), tx2='b'.repeat(64);
const response=x=>new Response(JSON.stringify(x),{status:200});
test('ETH reads latest block with hashes only and normalizes count',async()=>{
 const data=await readObservation('ETH',async(url,options)=>{
 assert.equal(url,'https://ethereum-rpc.publicnode.com');assert.equal(options.method,'POST');const q=JSON.parse(options.body);if(q.method==='eth_chainId')return response({result:'0x1'});assert.deepEqual(q.params,['latest',false]);assert.equal(q.method,'eth_getBlockByNumber');
 return response({result:{number:'0x10',hash:'0x'+tx,transactions:['0x'+tx,'0x'+tx2]}});
 });assert.equal(data.height,16);assert.equal(data.txCount,2);assert.equal(data.ids.length,2);assert.equal(data.status,'OBSERVED');
});
test('BTC uses fixed GET endpoints and verifies matching tx count',async()=>{
 const urls=[];const data=await readObservation('BTC',async(url,options)=>{urls.push(url);assert.equal(options.method,undefined);return urls.length===1?response([{height:42,id:tx,tx_count:2}]):response([tx,tx2]);});assert.equal(data.height,42);assert.deepEqual(urls,['https://mempool.space/api/blocks','https://mempool.space/api/block/'+tx+'/txids']);
});
test('SOL requests finalized slot and signatures without transaction details',async()=>{
 const calls=[];const data=await readObservation('SOL',async(url,options)=>{assert.equal(url,'https://solana-rpc.publicnode.com');let q=JSON.parse(options.body);calls.push(q);return response({result:q.method==='getSlot'?100:{blockhash:'4'.repeat(44),signatures:['3'.repeat(88)]}});});assert.equal(data.height,100);assert.equal(data.txCount,1);assert.equal(calls[1].params[1].transactionDetails,'signatures');assert.equal(calls[1].params[1].commitment,'finalized');
});
test('read-only fail closed: unsupported network, malformed data, missing IDs, no write method',async()=>{
 let called=0;await assert.rejects(readObservation('__proto__',async()=>{called++}));assert.equal(called,0);
 await assert.rejects(readObservation('ETH',async()=>response({result:{number:'0x10',hash:'0x'+tx,transactions:['bad']}})));
 await assert.rejects(readObservation('BTC',async(url)=>response(url.endsWith('/blocks')?[{height:42,id:tx,tx_count:2}]:[tx])));
 const invalid=await onRequest({request:new Request('https://local/api/intelligence-chain?network=unknown')});assert.equal(invalid.status,400);
 const write=await onRequest({request:new Request('https://local/api/intelligence-chain?network=ETH',{method:'POST'})});assert.equal(write.status,405);
});
test('upstream rate limiting is classified without returning provider payloads',async()=>{
 await assert.rejects(readObservation('ETH',async()=>new Response('private upstream detail',{status:429})),error=>error.observationCode==='PROVIDER_HTTP_429'&&error.observationStage==='ETH_IDENTITY'&&!error.message.includes('private'));
});
test('compatible manual redirect handling rejects redirect responses without following destinations',async()=>{
 let calls=0;
 await assert.rejects(readObservation('BTC',async(url,options)=>{calls++;assert.equal(options.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://untrusted.invalid'}});}),error=>error.observationCode==='PROVIDER_HTTP_302');
 assert.equal(calls,2);
});
test('Solana returns an actual finalized slot with unknown block details when the provider rate-limits getBlock',async()=>{
 const data=await readObservation('SOL',async(url,options)=>{const q=JSON.parse(options.body);return q.method==='getSlot'?response({result:1234}):new Response(null,{status:429});});
 assert.equal(data.status,'PARTIAL');assert.equal(data.height,1234);assert.equal(data.txCount,null);assert.equal(data.blockHash,null);assert.deepEqual(data.ids,[]);
});
