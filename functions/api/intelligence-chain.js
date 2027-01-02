import {readNative} from './native-chain-readers.js';
// Bounded, fixed-provider reads only. Each failover re-reads the entire block from one source.
import {CHAIN_SOURCES} from '../../public/crypto-command/chain-sources.js';
const validInt=value=>Number.isSafeInteger(value)&&value>=0;
const hexInt=value=>typeof value==='string'&&/^0x[0-9a-f]+$/i.test(value)?Number.parseInt(value,16):null;
// Staging-only approved additions: Base, Litecoin, Dogecoin. Other networks keep existing sources and cache keys.
const STAGING_FALLBACK_CHAINS=new Set(['BASE','LTC','DOGE']);
const providerCooldowns=new Map();
const observationVersion=network=>network==='ETH'?'ethereum-read-fallback-v1':network==='LTC'?'approved-staging-fallback-v6':STAGING_FALLBACK_CHAINS.has(network)?'approved-staging-fallback-v5':'native-mainnets-backoff-v4';
// Both SoChain adapters share the same public quota. Keep a shared in-isolate cooldown and longer cache within the existing 240s freshness limit.
const cooldownKeyFor=(network,provider)=>provider.adapter==='sochain'?'public-sochain:'+provider.url:network+':'+provider.url;
const observationCacheMs=(network,observation)=>CHAIN_SOURCES[network]?.providers.some(p=>p.adapter==='sochain'&&p.source===observation?.source)?220000:(CHAIN_SOURCES[network].cacheMs||45000);
const isLimited=e=>['PROVIDER_HTTP_429','PROVIDER_RATE_LIMIT'].includes(e?.observationCode);
const retryAfter=(value,now=Date.now())=>{const seconds=/^\d+$/.test(value||'')?Number(value):(Date.parse(value)-now)/1000;return Number.isFinite(seconds)&&seconds>0?Math.max(1,Math.ceil(seconds)):300;};
const failure=(code,stage)=>Object.assign(new Error('Provider observation unavailable'),{observationCode:code,observationStage:stage});
async function readJson(fetcher,url,options,signal){
 const r=await fetcher(url,{...options,redirect:'manual',signal,headers:{Accept:'application/json',...(options?.headers||{})}});
 if(!r.ok){const e=failure('PROVIDER_HTTP_'+r.status,'FETCH');if(r.status===429){e.retryAfterSeconds=retryAfter(r.headers.get('Retry-After'));}throw e;}
 try{return await r.json()}catch{throw failure('PROVIDER_BAD_JSON','JSON')}
}
async function rpc(fetcher,url,method,params,signal){
 const data=await readJson(fetcher,url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})},signal);
 if(data?.error||data?.result===null||data?.result===undefined)throw failure(data?.error?.code===429||data?.error?.code===-32005?'PROVIDER_RATE_LIMIT':'PROVIDER_RPC_ERROR','RPC');
 return data.result;
}
export async function readObservation(network,fetcher=(url,options)=>globalThis.fetch(url,options),cooldowns=new Map()){
 const config=Object.hasOwn(CHAIN_SOURCES,network)?CHAIN_SOURCES[network]:null;if(!config)throw new Error('Unsupported network');
 const approved=STAGING_FALLBACK_CHAINS.has(network);let lastError,limitedError;
 for(const [rank,provider]of config.providers.entries()){
  const cooldownKey=cooldownKeyFor(network,provider),cooldown=cooldowns.get(cooldownKey);if(approved&&cooldown>Date.now()){limitedError=Object.assign(failure('PROVIDER_RATE_LIMIT','FETCH'),{retryAfterSeconds:Math.ceil((cooldown-Date.now())/1000)});continue;}cooldowns.delete(cooldownKey);
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),Math.min(8000,provider.timeoutMs||(config.native?8000:4500))),started=Date.now();let stage='NORMALIZE';
  try{
   let height,blockHash,ids,txCount,sampled=false,chainIdentity;
   if(config.native){
    stage=network+'_NATIVE';const d=await readNative(network,{...config,adapter:provider.adapter||config.adapter,genesis:provider.genesis},provider.url,{json:(url,options,signal)=>readJson(fetcher,url,options,signal),rpc:(url,method,params,signal)=>rpc(fetcher,url,method,params,signal),signal:ctl.signal,fail:failure});
    ({height,blockHash,ids,txCount,sampled=false,identity:chainIdentity}=d);if(chainIdentity!==config.identity)throw failure('PROVIDER_CHAIN_MISMATCH',stage);
    if(d.status==='PARTIAL'){if(config.partialCoverage!=='header-only'||d.coverage!=='header-only'||!validInt(height)||typeof blockHash!=='string'||!config.hash.test(blockHash)||txCount!==null||!Array.isArray(ids)||ids.length)throw failure('PROVIDER_BAD_PAYLOAD',stage);return {network,height,blockHash,txCount:null,ids:[],chainIdentity,status:'PARTIAL',coverage:'header-only',observedAt:new Date().toISOString(),responseMs:Date.now()-started,source:provider.source,sourceUrl:provider.url,fallbackUsed:rank>0};}
   }else if(config.evm){
    stage=network+'_IDENTITY';const chainId=hexInt(await rpc(fetcher,provider.url,'eth_chainId',[],ctl.signal));if(chainId!==config.chainId)throw failure('PROVIDER_CHAIN_MISMATCH',stage);
    stage=network+'_BLOCK';const b=await rpc(fetcher,provider.url,'eth_getBlockByNumber',['latest',false],ctl.signal);height=hexInt(b?.number);blockHash=b?.hash;ids=b?.transactions;txCount=Array.isArray(ids)?ids.length:null;
   }else if(network==='BTC'){
    stage='BTC_BLOCKS';const blocks=await readJson(fetcher,provider.url+'/blocks',{},ctl.signal),b=blocks?.[0];height=b?.height;blockHash=b?.id;txCount=b?.tx_count;if(typeof blockHash!=='string'||!config.hash.test(blockHash))throw failure('PROVIDER_BAD_PAYLOAD',stage);
    stage='BTC_TXIDS';ids=await readJson(fetcher,provider.url+'/block/'+blockHash+'/txids',{},ctl.signal);
   }else{
    stage='SOL_SLOT';height=await rpc(fetcher,provider.url,'getSlot',[{commitment:'finalized'}],ctl.signal);if(!validInt(height))throw failure('PROVIDER_BAD_PAYLOAD',stage);
    stage='SOL_BLOCK';let b;try{b=await rpc(fetcher,provider.url,'getBlock',[height,{commitment:'finalized',transactionDetails:'signatures',rewards:false,maxSupportedTransactionVersion:0}],ctl.signal)}catch(e){if(['PROVIDER_HTTP_429','PROVIDER_RATE_LIMIT'].includes(e.observationCode))return {network,height,blockHash:null,txCount:null,ids:[],observedAt:new Date().toISOString(),responseMs:Date.now()-started,source:provider.source,sourceUrl:provider.url,fallbackUsed:rank>0,status:'PARTIAL',coverage:'finalized-slot-only',reason:'PROVIDER_RATE_LIMIT'};throw e}
    blockHash=b?.blockhash;ids=b?.signatures;txCount=Array.isArray(ids)?ids.length:null;
   }
   stage='NORMALIZE';if(!validInt(height)||!validInt(txCount)||typeof blockHash!=='string'||!config.hash.test(blockHash)||!Array.isArray(ids)||(sampled?ids.length!==Math.min(txCount,16):txCount!==ids.length)||ids.some(id=>typeof id!=='string'||!config.tx.test(id))||new Set(ids).size!==ids.length)throw failure('PROVIDER_BAD_PAYLOAD',stage);
   return {network,height,blockHash,txCount,ids:ids.slice(0,16),observedAt:new Date().toISOString(),responseMs:Date.now()-started,source:provider.source,sourceUrl:provider.url,fallbackUsed:rank>0,...(config.evm?{chainId:config.chainId}:{}),...(config.native?{chainIdentity}:{}),status:'OBSERVED'};
  }catch(e){lastError=e;e.observationStage=stage;if(!e.observationCode)e.observationCode=e?.name==='AbortError'?'PROVIDER_TIMEOUT':'PROVIDER_FETCH_ERROR';if(approved&&isLimited(e)){limitedError=e;cooldowns.set(cooldownKey,Date.now()+(e.retryAfterSeconds||300)*1000);}}finally{clearTimeout(timer)}
 }
 throw limitedError||lastError;
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':status===200?'public, max-age=10, s-maxage=30':'no-store','X-Content-Type-Options':'nosniff',...(status!==200&&data.retryAfterSeconds?{'Retry-After':String(data.retryAfterSeconds)}:{})}});
export async function onRequestGet({request}){
 const network=new URL(request.url).searchParams.get('network');if(!Object.hasOwn(CHAIN_SOURCES,network))return json({status:'UNAVAILABLE',error:'Unsupported network'},400);
 try{
  const cache=globalThis.caches?.default,key=new Request(new URL('/api/intelligence-chain?network='+network+'&observation_version='+observationVersion(network),request.url),{method:'GET'});
  if(cache){try{const hit=await cache.match(key);if(hit){const d=await hit.json();if(d.status==='UNAVAILABLE'&&Number.isFinite(d.cooldownUntil)&&d.cooldownUntil>Date.now())return json({...d,retryAfterSeconds:Math.ceil((d.cooldownUntil-Date.now())/1000)},503);const age=Date.now()-Date.parse(d.observedAt);if(age>=0&&age<observationCacheMs(network,d))return json(d)}}catch{/* Cache failures do not replace fresh reads. */}}
  // Honor a cached primary-source retry window from the previous schema while enabling only the newly authorized fallback.
  if(cache&&STAGING_FALLBACK_CHAINS.has(network)){try{const legacyKey=new Request(new URL('/api/intelligence-chain?network='+network+'&observation_version=native-mainnets-backoff-v4',request.url));const old=await (await cache.match(legacyKey))?.json();if(old?.status==='UNAVAILABLE'&&Number.isFinite(old.cooldownUntil)&&old.cooldownUntil>Date.now()){for(const p of CHAIN_SOURCES[network].providers.slice(0,network==='BASE'?2:1)){const k=cooldownKeyFor(network,p);providerCooldowns.set(k,Math.max(providerCooldowns.get(k)||0,old.cooldownUntil));}}}catch{}}
  if(cache&&network==='LTC'){try{const previousKey=new Request(new URL('/api/intelligence-chain?network=LTC&observation_version=approved-staging-fallback-v5',request.url));const old=await (await cache.match(previousKey))?.json();if(old?.status==='UNAVAILABLE'&&Number.isFinite(old.cooldownUntil)&&old.cooldownUntil>Date.now()){const primary=CHAIN_SOURCES.LTC.providers[0],k=cooldownKeyFor(network,primary);providerCooldowns.set(k,Math.max(providerCooldowns.get(k)||0,old.cooldownUntil));}}catch{}}
  const d=await readObservation(network,undefined,providerCooldowns);if(cache){try{await cache.put(key,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+Math.ceil(observationCacheMs(network,d)/1000)}}))}catch{}}
  return json(d);
 }catch(e){const code=/^PROVIDER_[A-Z_0-9]+$/.test(e.observationCode||'')?e.observationCode:'PROVIDER_READ_FAILED';const limited=['PROVIDER_HTTP_429','PROVIDER_RATE_LIMIT'].includes(code),retryAfterSeconds=limited?(e.retryAfterSeconds||300):null;const data={network,status:'UNAVAILABLE',error:'Provider observation unavailable',code,stage:e.observationStage||'NORMALIZE',...(limited?{retryAfterSeconds,cooldownUntil:Date.now()+retryAfterSeconds*1000}:{})};
  if(limited){try{const key=new Request(new URL('/api/intelligence-chain?network='+network+'&observation_version='+(network==='ETH'?'ethereum-read-fallback-v1':'native-mainnets-fallback-v5'),request.url),{method:'GET'});await globalThis.caches?.default?.put(key,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+retryAfterSeconds}}))}catch{}}
  return json(data,503);
 }
}
export function onRequest({request}){return request.method==='GET'?onRequestGet({request}):json({status:'UNAVAILABLE',error:'GET only'},405)}

