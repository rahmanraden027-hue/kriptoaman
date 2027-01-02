import test from 'node:test';import assert from 'node:assert/strict';
import {readObservation,onRequest} from '../functions/api/intelligence-chain.js';
import {CHAIN_SOURCES} from '../public/crypto-command/chain-sources.js';
import {normalizeObservation,explorerUrl,observationBlockRef} from '../public/crypto-command/live-observations.js';
const hash='a'.repeat(64),tx='b'.repeat(64),base58='3'.repeat(44),hex='0x'+hash;
const ids=Array.from({length:16},(_,i)=>(i+1).toString(16).padStart(64,'0'));
const fixture=(n,url,options)=>{
 const c=CHAIN_SOURCES[n],q=options.body?JSON.parse(options.body):null;
 if(n==='NEAR'){assert.deepEqual(q.method==='block'?q.params:{},q.method==='block'?{finality:'final'}:{});return {result:q.method==='status'?{chain_id:'mainnet'}:{header:{height:100,hash:base58}}};}
 if(n==='APT')return url.endsWith('/v1')?{chain_id:1,block_height:'100'}:{block_height:'100',block_hash:hex,first_version:'500',last_version:'501',transactions:[{hash:'0x'+tx},{hash:hex}]};
 if(n==='SUI')return {data:q.query.includes('chainIdentifier')?{chainIdentifier:c.identity,checkpoint:{sequenceNumber:100,digest:base58,networkTotalTransactions:1000,transactions:{nodes:ids.map((_,i)=>({digest:'23456789ABCDEFGH'[i]+'3'.repeat(43)})),pageInfo:{hasNextPage:true}}}}:{checkpoint:{networkTotalTransactions:982}}};
 if(n==='ATOM')return {result:{block_id:{hash},block:{header:{chain_id:c.identity,height:'100'},data:{txs:['AQID']}}}};
 if(n==='DOT')return {result:q.method==='chain_getBlockHash'?c.identity:q.method==='chain_getFinalizedHead'?hex:{number:'0x64'}};
 if(n==='ADA')return url.includes('/genesis')?[{networkmagic:c.identity,networkid:'Mainnet'}]:[{hash,block_height:100}];
 if(n==='TRX')return url.endsWith('/getblockbynum')?{blockID:c.identity}:{blockID:'0000000000000064'+'a'.repeat(48),block_header:{raw_data:{number:100}},transactions:[{txID:tx}]};
 if(['LTC','DOGE'].includes(n))return url.includes('/blocks/')?{height:100,hash,n_tx:40,txids:[...ids]}:{name:c.identity,height:100,hash};
 if(n==='XRP')return {result:q.method==='server_info'?{info:{network_id:0}}:{validated:true,status:'success',ledger_hash:hash,ledger_index:100,ledger:{closed:true,ledger_hash:hash,ledger_index:'100',transactions:[tx]}}};
 throw new Error('Unexpected fixture');
};
const reply=d=>new Response(JSON.stringify(d),{status:200});
for(const n of ['NEAR','APT','SUI','ATOM','DOT','ADA','TRX','LTC','DOGE','XRP'])test(n+' adapter reads fixed mainnet endpoints and preserves its real unit/coverage',async()=>{
 const d=await readObservation(n,async(url,options)=>{assert.ok(url.startsWith(CHAIN_SOURCES[n].providers[0].url));assert.equal(options.redirect,'manual');return reply(fixture(n,url,options))});
 assert.equal(d.network,n);assert.equal(d.height,100);assert.equal(d.chainIdentity,CHAIN_SOURCES[n].identity);assert.ok(normalizeObservation(d,n));
 if(['NEAR','DOT','ADA'].includes(n)){assert.equal(d.status,'PARTIAL');assert.equal(d.coverage,'header-only');assert.equal(d.txCount,null);assert.deepEqual(d.ids,[]);}else{assert.equal(d.status,'OBSERVED');assert.equal(d.ids.length,Math.min(d.txCount,16));}
 if(n==='SUI')assert.equal(d.txCount,18);
 if(n==='ATOM')assert.equal(d.ids[0],'039058C6F2C0CB492C533B0A4D14EF77CC0F78ABCCCED5287D84A1A2011CFB81');
 const ref=observationBlockRef(n,d),link=explorerUrl(n,'block',ref);assert.ok(link?.startsWith('https://'));assert.equal(explorerUrl(n,'block','javascript:alert(1)'),null);
});
test('native identities are checked before data can be labeled mainnet',async()=>{for(const n of ['NEAR','APT','SUI','ATOM','DOT','ADA','TRX','LTC','DOGE','XRP']){await assert.rejects(readObservation(n,async(url,o)=>{const d=fixture(n,url,o);if(n==='NEAR')d.result.chain_id='testnet';if(n==='APT')d.chain_id=2;if(n==='SUI')d.data.chainIdentifier='wrong';if(n==='ATOM')d.result.block.header.chain_id='testnet';if(n==='DOT')d.result='0x'+'0'.repeat(64);if(n==='ADA')d[0].networkmagic='0';if(n==='TRX')d.blockID='0'.repeat(64);if(n==='LTC'||n==='DOGE'){if(!url.startsWith(CHAIN_SOURCES[n].providers[0].url))return reply(url.startsWith('https://litecoinspace.org/')?[{height:0,id:hash}]:{status:'success',data:{height:0,hash}});d.name='TEST';}if(n==='XRP')d.result.info.network_id=1;return reply(d)}),e=>e.observationCode==='PROVIDER_CHAIN_MISMATCH')}});
test('truncated transaction lists and unvalidated XRPL ledgers fail closed',async()=>{
 await assert.rejects(readObservation('APT',async(url,o)=>{const d=fixture('APT',url,o);if(d.transactions)d.transactions.pop();return reply(d)}));
 await assert.rejects(readObservation('XRP',async(url,o)=>{const d=fixture('XRP',url,o);if(d.result.ledger)d.result.validated=false;return reply(d)}));
 await assert.rejects(readObservation('DOGE',async(url,o)=>{const d=fixture('DOGE',url,o);if(d.txids)d.txids.pop();return reply(d)}));
});
test('partial header observations cannot claim a count or transaction IDs',async()=>{const d=await readObservation('DOT',async(url,o)=>reply(fixture('DOT',url,o)));for(const extra of [{txCount:0},{ids:[hex]},{coverage:'finalized-slot-only'},{chainIdentity:'fake'}])assert.throws(()=>normalizeObservation({...d,...extra},'DOT'));});
test('slow shared sources have explicit longer freshness without weakening other feeds',async()=>{const d=await readObservation('LTC',async(url,o)=>reply(fixture('LTC',url,o)));const now=Date.now();assert.ok(normalizeObservation({...d,observedAt:new Date(now-180000).toISOString()},'LTC',now));assert.throws(()=>normalizeObservation({...d,observedAt:new Date(now-240000).toISOString()},'LTC',now));assert.equal(CHAIN_SOURCES.ETH.maxAge,undefined);});
test('NEAR and XRP use tested alternate providers when their first source refuses a read',async()=>{for(const n of ['NEAR','XRP']){const c=CHAIN_SOURCES[n],d=await readObservation(n,async(url,o)=>url===c.providers[0].url?new Response(null,{status:n==='NEAR'?429:418}):reply(fixture(n,url,o)));assert.equal(d.fallbackUsed,true);assert.equal(d.source,c.providers[1].source);assert.ok(normalizeObservation(d,n));}});
test('rate-limit cooldown is cached and honored without repeatedly calling the provider',async()=>{
 const originalFetch=globalThis.fetch,originalCaches=globalThis.caches;const entries=new Map();let calls=0;
 globalThis.caches={default:{match:async key=>entries.get(key.url)?.clone(),put:async(key,value)=>{entries.set(key.url,value.clone())}}};globalThis.fetch=async()=>{calls++;return new Response(null,{status:429,headers:{'Retry-After':'120'}})};
 try{const context={request:new Request('https://staging.example/api/intelligence-chain?network=LTC')};const first=await onRequest(context);assert.equal(first.status,503);assert.equal(first.headers.get('Retry-After'),'120');const one=await first.json();assert.equal(one.code,'PROVIDER_HTTP_429');const second=await onRequest(context);assert.equal(second.status,503);const two=await second.json();assert.ok(two.retryAfterSeconds>0&&two.retryAfterSeconds<=120);assert.equal(calls,CHAIN_SOURCES.LTC.providers.length);}finally{globalThis.fetch=originalFetch;if(originalCaches===undefined)delete globalThis.caches;else globalThis.caches=originalCaches;}
});

test('LitecoinSpace and SoChain fallback verify genesis, tip and sampled IDs after primary rate limit',async()=>{
 for(const n of ['LTC','DOGE']){
  const c=CHAIN_SOURCES[n],provider=c.providers[1];const d=await readObservation(n,async url=>{
   if(url.startsWith(c.providers[0].url))return new Response(null,{status:429});
   assert.ok(url.startsWith(provider.url));
   if(n==='LTC')return reply(url.endsWith('/blocks/0')?[{height:0,id:provider.genesis}]:url.endsWith('/blocks')?[{height:100,id:hash,tx_count:16}]:ids);
   return reply({status:'success',data:url.endsWith('/0')?{height:0,hash:provider.genesis}:url.endsWith('/best_block_hash/DOGE')?{hash}:{height:100,hash,num_txs:16,txs:ids,is_orphan:false}});
  });assert.equal(d.source,provider.source);assert.equal(d.fallbackUsed,true);assert.equal(d.txCount,16);assert.ok(normalizeObservation(d,n));
 }
});
test('fallback rejects wrong genesis and incomplete or orphaned block data',async()=>{
 for(const n of ['LTC','DOGE'])for(const failure of ['genesis','transactions']){
  const c=CHAIN_SOURCES[n],p=c.providers[1];
  await assert.rejects(readObservation(n,async url=>{
   if(url.startsWith(c.providers[0].url))return new Response(null,{status:503});
   if(n==='LTC')return reply(url.endsWith('/blocks/0')?[{height:0,id:failure==='genesis'?hash:p.genesis}]:url.endsWith('/blocks')?[{height:100,id:hash,tx_count:16}]:ids.slice(1));
   return reply({status:'success',data:url.endsWith('/0')?{height:0,hash:failure==='genesis'?hash:p.genesis}:url.endsWith('/best_block_hash/DOGE')?{hash}:{height:100,hash,num_txs:16,txs:ids.slice(1),is_orphan:false}});
  }));
 }
});

test('a successful fallback does not cause an early retry of a throttled primary',async()=>{
 const c=CHAIN_SOURCES.DOGE,p=c.providers[1],cooldowns=new Map();let primaryCalls=0;const fetcher=async url=>{
  if(url.startsWith(c.providers[0].url)){primaryCalls++;return new Response(null,{status:429,headers:{'Retry-After':'600'}});}
  return reply({status:'success',data:url.endsWith('/0')?{height:0,hash:p.genesis}:url.endsWith('/best_block_hash/DOGE')?{hash}:{height:100,hash,num_txs:16,txs:ids,is_orphan:false}});
 };
 await readObservation('DOGE',fetcher,cooldowns);await readObservation('DOGE',fetcher,cooldowns);assert.equal(primaryCalls,1);
});
test('Base uses documented third read-only source with verified chain id',async()=>{
 const c=CHAIN_SOURCES.BASE,urls=[];const d=await readObservation('BASE',async(url,options)=>{
  urls.push(url);if(url!==c.providers[2].url)return new Response(null,{status:429});
  const q=JSON.parse(options.body);return reply({result:q.method==='eth_chainId'?'0x2105':{number:'0x64',hash:hex,transactions:['0x'+tx]}});
 });assert.equal(d.chainId,8453);assert.equal(d.source,c.providers[2].source);assert.ok(normalizeObservation(d,'BASE'));
});

test('legacy cooldown avoids re-reading throttled original providers while enabling the new fallback',async()=>{
 const initialFetch=globalThis.fetch,initialCaches=globalThis.caches,entries=new Map();const c=CHAIN_SOURCES.BASE,origin='https://preview.example',req=new Request(origin+'/api/intelligence-chain?network=BASE');let originalCalls=0;
 const legacy=origin+'/api/intelligence-chain?network=BASE&observation_version=native-mainnets-backoff-v4';
 entries.set(legacy,Response.json({status:'UNAVAILABLE',cooldownUntil:Date.now()+300000}));
 globalThis.caches={default:{match:async k=>entries.get(k.url)?.clone(),put:async(k,v)=>entries.set(k.url,v.clone())}};
 globalThis.fetch=async(url,o)=>{if(url!==c.providers[2].url){originalCalls++;throw Error('Original throttled source must not be called');}const q=JSON.parse(o.body);return reply({result:q.method==='eth_chainId'?'0x2105':{number:'0x64',hash:hex,transactions:['0x'+tx]}})};
 try{const r=await onRequest({request:req});assert.equal(r.status,200);assert.equal((await r.json()).source,c.providers[2].source);assert.equal(originalCalls,0);}finally{globalThis.fetch=initialFetch;if(initialCaches===undefined)delete globalThis.caches;else globalThis.caches=initialCaches;}
});

test('Litecoin uses SoChain tertiary provider when primary is limited and LitecoinSpace returns 502',async()=>{
 const c=CHAIN_SOURCES.LTC,p=c.providers[2],calls=[];
 const d=await readObservation('LTC',async url=>{calls.push(url);if(url.startsWith(c.providers[0].url))return new Response(null,{status:429});if(url.startsWith(c.providers[1].url))return new Response(null,{status:502});assert.ok(url.startsWith(p.url));return reply({status:'success',data:url.endsWith('/0')?{height:0,hash:p.genesis}:url.endsWith('/best_block_hash/LTC')?{hash}:{height:100,hash,num_txs:16,txs:ids,is_orphan:false}})});
 assert.equal(d.source,'SoChain Litecoin');assert.equal(d.txCount,16);assert.equal(d.chainIdentity,c.identity);assert.ok(normalizeObservation(d,'LTC'));assert.equal(calls.length,5);
});
test('SoChain quota cooldown is shared by Litecoin and Dogecoin, rather than retried via another chain',async()=>{
 const ltc=CHAIN_SOURCES.LTC,doge=CHAIN_SOURCES.DOGE,cooldowns=new Map();let sochainCalls=0;
 const fetcher=async url=>{if(url.startsWith('https://sochain.com/')){sochainCalls++;return new Response(null,{status:429,headers:{'Retry-After':'600'}})}return new Response(null,{status:503})};
 await assert.rejects(readObservation('LTC',fetcher,cooldowns));await assert.rejects(readObservation('DOGE',fetcher,cooldowns));assert.equal(sochainCalls,1);
});
