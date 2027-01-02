import snapshots from '../../data/trending-snapshots.js';
import {deliverDiscovery,DISCOVERY_REFRESH_MS} from '../../public/crypto-command/discovery-freshness.js';
const ORIGIN='https://api.geckoterminal.com/api/v2';
const number=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
export function tokenLogo(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&['coin-images.coingecko.com','assets.coingecko.com','assets.geckoterminal.com'].includes(u.hostname)?u.href:null}catch{return null}}
export function normalizePools(raw,mode,now=Date.now()){
 if(!Array.isArray(raw?.data))throw Error('INVALID_SOURCE');
 const included=new Map((raw.included||[]).map(t=>[t.id,t.attributes||{}])),seen=new Set(),rows=[];
 for(const p of raw.data.slice(0,30)){
  const a=p.attributes||{},tokenId=p.relationships?.base_token?.data?.id,token=included.get(tokenId)||{};
  const split=typeof tokenId==='string'?tokenId.indexOf('_'):-1,network=split>0?tokenId.slice(0,split):null,address=split>0?tokenId.slice(split+1):null;
  if(!network||!address||!a.address||!a.name||seen.has(tokenId)||!/^[a-z0-9-]{1,40}$/.test(network)||!/^[a-zA-Z0-9]{20,128}$/.test(address)||!/^[a-zA-Z0-9]{20,128}$/.test(a.address))continue;
  const price=number(a.base_token_price_usd),liquidity=number(a.reserve_in_usd),volume=number(a.volume_usd?.h24);
  if(price===null||price<0||liquidity===null||liquidity<0||volume===null||volume<0)continue;
  seen.add(tokenId);const created=Date.parse(a.pool_created_at);
  rows.push({rank:rows.length+1,name:String(token.name||a.name).slice(0,100),symbol:String(token.symbol||a.name.split(' / ')[0]).slice(0,24),network,address,logoUrl:tokenLogo(token.image_url),pool:a.address,price,liquidity,volume24h:volume,marketCap: number(a.market_cap_usd),fdv:number(a.fdv_usd),change5m:number(a.price_change_percentage?.m5),change1h:number(a.price_change_percentage?.h1),change24h:number(a.price_change_percentage?.h24),buys24h:number(a.transactions?.h24?.buys),sells24h:number(a.transactions?.h24?.sells),poolCreatedAt:Number.isFinite(created)&&created<=now?created:null,url:'https://www.geckoterminal.com/'+network+'/pools/'+a.address});
  if(rows.length===12)break;
 }
 if(!rows.length)throw Error('NO_VALID_POOLS');
 return {status:'available',mode,source:'GeckoTerminal',sourceUrl:ORIGIN+'/networks/'+(mode==='new'?'new_pools':'trending_pools'),retrievedAt:now,rows,scope:mode==='new'?'Pool baru menurut sumber; usia pool terpisah dari usia token.':'Urutan trending dari sumber; prioritas riset pasar.'};
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':status===200?'public, max-age=60, s-maxage=120':'no-store'}});
export async function handleTrending(request,fetcher=globalThis.fetch,seeds=snapshots){
 if(request.method!=='GET')return json({status:'unavailable',code:'READ_ONLY'},405);
 const q=new URL(request.url).searchParams,mode=q.get('mode')||'trending';
 if(!['trending','new'].includes(mode)||[...q.keys()].some(k=>k!=='mode')||q.getAll('mode').length>1)return json({status:'unavailable',code:'INVALID_QUERY'},400);
 const cache=globalThis.caches?.default,key=new Request(new URL('/api/trending-intelligence?mode='+mode+'&schema=freshness-v2',request.url));let stored=null;
 if(cache){try{stored=await (await cache.match(key))?.json()}catch{}}
 if(stored&&(Date.now()-stored.retrievedAt<DISCOVERY_REFRESH_MS&&stored.status==='available'||stored.nextRetryAt>Date.now()))return stored.status==='unavailable'?json(stored,503):json(deliverDiscovery(stored,mode));
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000);let retrySeconds=120;
 try{
  const r=await fetcher(ORIGIN+'/networks/'+(mode==='new'?'new_pools':'trending_pools')+'?include=base_token,quote_token&page=1',{signal:ctl.signal,redirect:'manual',headers:{Accept:'application/json;version=20230203'}});
  if(!r.ok||!r.body){const header=r.headers.get('Retry-After'),seconds=/^\d+$/.test(header||'')?Number(header):(Date.parse(header)-Date.now())/1000;retrySeconds=Number.isFinite(seconds)&&seconds>0?Math.max(120,Math.ceil(seconds)):r.status===429?300:120;throw Error('PROVIDER_HTTP_'+r.status);}
  const reader=r.body.getReader(),chunks=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2097152){await reader.cancel();throw Error('RESPONSE_LIMIT')}chunks.push(value)}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  const data=normalizePools(JSON.parse(new TextDecoder().decode(bytes)),mode);
  if(cache)await cache.put(key,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}})).catch(()=>{});
  return json(deliverDiscovery(data,mode));
 }catch(error){
  const detail=/^PROVIDER_HTTP_\d{3}$|^(INVALID_SOURCE|NO_VALID_POOLS|RESPONSE_LIMIT)$/.test(error.message)?error.message:error.name==='AbortError'?'PROVIDER_TIMEOUT':'PROVIDER_CONNECTION';
  const prior=[stored,seeds[mode]].filter(d=>d?.rows?.length&&Number.isFinite(d.retrievedAt)&&d.retrievedAt<=Date.now()+30000).sort((a,b)=>b.retrievedAt-a.retrievedAt)[0];if(prior?.rows?.length){const data={...prior,status:'snapshot',refreshCode:detail,nextRetryAt:Date.now()+retrySeconds*1000};if(cache)await cache.put(key,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}})).catch(()=>{});return json(deliverDiscovery(data,mode))}
  const unavailable={status:'unavailable',mode,code:'SOURCE_REFRESH_REQUIRED',detail,source:'GeckoTerminal',nextRetryAt:Date.now()+retrySeconds*1000};if(cache)await cache.put(key,new Response(JSON.stringify(unavailable),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+retrySeconds}})).catch(()=>{});return json(unavailable,503)
 }finally{clearTimeout(timer)}
}
export const onRequest=({request})=>handleTrending(request);
