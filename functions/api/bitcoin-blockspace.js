const HASH=/^[a-f0-9]{64}$/;
const int=n=>Number.isSafeInteger(n)&&n>=0;
const sats=n=>int(n)&&n<=2100000000000000;
const invalid=()=>{throw Error('INVALID_BLOCKSPACE_DATA')};
export function normalizeBlocks(raw){
 if(!Array.isArray(raw)||!raw.length)invalid();
 const rows=raw.slice(0,3).map(b=>{if(!HASH.test(b.id)||!int(b.height)||!int(b.timestamp)||!int(b.tx_count)||!b.tx_count||!int(b.weight)||b.weight>4000000)invalid();return {hash:b.id,height:b.height,timestamp:b.timestamp,transactionCount:b.tx_count,weight:b.weight};});
 if(new Set(rows.map(b=>b.hash)).size!==rows.length)invalid();return rows;
}
export function normalizeBlockspace(raw,block,blocks,now=Date.now()){
 if(!Array.isArray(raw)||raw.length!==block.transactionCount||raw.length>50000)invalid();
 const seen=new Set(),transactions=raw.map((t,index)=>{
  if(!HASH.test(t.txid)||seen.has(t.txid)||!sats(t.fee)||!sats(t.value)||!Number.isFinite(t.vsize)||t.vsize<=0||t.vsize>1000000)invalid();seen.add(t.txid);
  return {txid:t.txid,feeSats:t.fee,virtualBytes:t.vsize,outputSats:t.value,feeRate:t.fee/t.vsize,coinbase:index===0};
 });
 const totalFeeSats=transactions.reduce((sum,t)=>sum+t.feeSats,0);if(!Number.isSafeInteger(totalFeeSats))invalid();
 return {status:'available',network:'BTC',blocks,block,transactions,totalFeeSats,retrievedAt:now,source:'Mempool.space Bitcoin',sourceUrl:'https://mempool.space/api',scope:'Transactions in one observed block; tile area = virtual bytes; color = fee / virtual bytes; no pending-block or acceleration claim.'};
}
async function boundedJson(url,signal,fetcher){
 const r=await fetcher(url,{method:'GET',redirect:'manual',signal,headers:{Accept:'application/json'}});if(!r.ok||!r.body)throw Error('SOURCE_UNAVAILABLE');
 const reader=r.body.getReader(),chunks=[];let length=0;
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>6291456){await reader.cancel();throw Error('RESPONSE_LIMIT')}chunks.push(value);}
 const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));
}
const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':status===200?'public, max-age=30, s-maxage=30':'no-store'}});
export async function handleBlockspace(request,fetcher=globalThis.fetch){
 if(request.method!=='GET')return json({status:'unavailable',code:'READ_ONLY'},405);
 const q=new URL(request.url).searchParams,hash=q.get('block');
 if([...q.keys()].some(k=>k!=='block')||q.getAll('block').length>1||(hash!==null&&!HASH.test(hash)))return json({status:'unavailable',code:'INVALID_BLOCK_QUERY'},400);
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);
 try{
  const blocks=normalizeBlocks(await boundedJson('https://mempool.space/api/blocks',ctl.signal,fetcher));
  const block=hash?blocks.find(b=>b.hash===hash):blocks[0];if(!block)return json({status:'unavailable',code:'BLOCK_OUTSIDE_RECENT_WINDOW'},400);
  const summary=await boundedJson('https://mempool.space/api/v1/block/'+block.hash+'/summary',ctl.signal,fetcher);
  return json(normalizeBlockspace(summary,block,blocks));
 }catch{return json({status:'unavailable',code:'BLOCKSPACE_SOURCE_UNAVAILABLE'},503)}finally{clearTimeout(timer)}
}
export const onRequest=({request})=>handleBlockspace(request);
