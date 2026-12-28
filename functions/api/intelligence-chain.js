// Read-only, fixed-provider observation API. Never accepts arbitrary RPC methods, URLs or wallet addresses.
const RPC = Object.freeze({
  ETH: 'https://ethereum-rpc.publicnode.com',
  SOL: 'https://solana-rpc.publicnode.com',
});
const BTC = 'https://mempool.space/api';
const SOURCE = Object.freeze({ ETH: 'PublicNode Ethereum', BTC: 'Mempool.space Bitcoin', SOL: 'PublicNode Solana' });
const ID_PATTERN = /^[a-zA-Z0-9]{20,100}$/;
const validInt = value => Number.isSafeInteger(value) && value >= 0;
const hexInt = value => typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value) ? Number.parseInt(value,16) : null;
async function readJson(fetcher, url, options, signal) {
  const response = await fetcher(url,{...options,redirect:'manual',signal,headers:{Accept:'application/json',...(options?.headers||{})}});
  if(!response.ok){const error=new Error('Provider request unsuccessful');error.observationCode='PROVIDER_HTTP_'+response.status;throw error;}
  try{return await response.json();}catch{const error=new Error('Invalid provider JSON');error.observationCode='PROVIDER_BAD_JSON';throw error;}
}
async function rpc(fetcher, network, method, params, signal) {
  const payload=await readJson(fetcher,RPC[network],{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),
  },signal);
  if(payload?.error||payload?.result===null||payload?.result===undefined){const error=new Error('RPC observation unavailable');error.observationCode=payload?.error?.code===429||payload?.error?.code===-32005?'PROVIDER_RATE_LIMIT':'PROVIDER_RPC_ERROR';throw error;}
  return payload.result;
}
export async function readObservation(network, fetcher=(url,options)=>globalThis.fetch(url,options)) {
  if(!Object.hasOwn(SOURCE,network))throw new Error('Unsupported network');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  const start=Date.now();let stage='NORMALIZE';
  try {
    let height,txCount,ids,blockHash;
    if(network==='ETH'){stage='ETH_BLOCK';
      const block=await rpc(fetcher,network,'eth_getBlockByNumber',['latest',false],controller.signal);
      height=hexInt(block?.number);blockHash=block?.hash;
      if(!Array.isArray(block?.transactions))throw new Error('Invalid transaction list');
      txCount=block.transactions.length;ids=block.transactions;
    }else if(network==='BTC'){stage='BTC_BLOCKS';
      const blocks=await readJson(fetcher,BTC+'/blocks',{},controller.signal);
      const block=blocks?.[0];height=block?.height;txCount=block?.tx_count;blockHash=block?.id;
      if(typeof blockHash!=='string'||!(/^[0-9a-f]{64}$/i.test(blockHash)))throw new Error('Invalid Bitcoin hash');
      stage='BTC_TXIDS';ids=await readJson(fetcher,BTC+'/block/'+blockHash+'/txids',{},controller.signal);
    }else{
      // Finalized slot is not an Ethereum-style block height.
      stage='SOL_SLOT';height=await rpc(fetcher,network,'getSlot',[{commitment:'finalized'}],controller.signal);
      if(!validInt(height))throw new Error('Invalid finalized slot');
      stage='SOL_BLOCK';let block;
      try{block=await rpc(fetcher,network,'getBlock',[height,{commitment:'finalized',transactionDetails:'signatures',rewards:false,maxSupportedTransactionVersion:0}],controller.signal);}
      catch(error){if(error.observationCode==='PROVIDER_HTTP_429'||error.observationCode==='PROVIDER_RATE_LIMIT')return {network,height,blockHash:null,txCount:null,ids:[],observedAt:new Date().toISOString(),responseMs:Date.now()-start,source:SOURCE[network],status:'PARTIAL',coverage:'finalized-slot-only',reason:'PROVIDER_RATE_LIMIT'};throw error;}
      ids=block?.signatures;blockHash=block?.blockhash;txCount=Array.isArray(ids)?ids.length:null;
    }
    stage='NORMALIZE';if(!validInt(height)||!validInt(txCount)||!Array.isArray(ids)||typeof blockHash!=='string'||!ID_PATTERN.test(blockHash))throw new Error('Invalid provider payload');
    const sample=ids.filter(id=>typeof id==='string'&&ID_PATTERN.test(id)).slice(0,16);
    if(txCount!==ids.length||sample.length!==Math.min(txCount,16))throw new Error('Incomplete provider response');
    return {network,height,blockHash,txCount,ids:sample,observedAt:new Date().toISOString(),responseMs:Date.now()-start,source:SOURCE[network],status:'OBSERVED'};
  }catch(error){error.observationStage=stage;if(!error.observationCode&&error?.name!=='AbortError'){error.observationCode=/illegal invocation|incompatible receiver/i.test(error?.message||'')?'PROVIDER_BINDING_ERROR':'PROVIDER_FETCH_ERROR';}throw error;}finally{clearTimeout(timer);}
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':status===200?'public, max-age=10, s-maxage=30':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequestGet({request}) {
  const network=new URL(request.url).searchParams.get('network');
  if(!Object.hasOwn(SOURCE,network))return json({status:'UNAVAILABLE',error:'Unsupported network'},400);
  try{
    const cache=globalThis.caches?.default;const key=new Request(new URL('/api/intelligence-chain?network='+network+'&observation_version=slot-coverage-v1',request.url),{method:'GET'});
    if(cache){const hit=await cache.match(key);if(hit){const cached=await hit.json();const age=Date.now()-Date.parse(cached.observedAt);if(age>=0&&age<45000)return json(cached);}}
    const observation=await readObservation(network);
    if(cache){try{await cache.put(key,new Response(JSON.stringify(observation),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=45'}}));}catch{/* Cache availability never substitutes for an observation. */}}
    return json(observation);
  }
  catch(error){const code=error?.name==='AbortError'?'PROVIDER_TIMEOUT':/^PROVIDER_(HTTP_\d{3}|RATE_LIMIT|RPC_ERROR|BINDING_ERROR|FETCH_ERROR|BAD_JSON)$/.test(error?.observationCode||'')?error.observationCode:'PROVIDER_READ_FAILED';return json({network,status:'UNAVAILABLE',error:'Provider observation unavailable',code,stage:error?.observationStage||'NORMALIZE'},503);}
}
export function onRequest({request}) {
  return request.method==='GET'?onRequestGet({request}):json({status:'UNAVAILABLE',error:'GET only'},405);
}
