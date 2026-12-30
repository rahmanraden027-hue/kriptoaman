// Read-only transaction inspection. Fixed public provider; no wallet access.
const HASH=/^[a-f0-9]{64}$/;
const MAX_SATS=2100000000000000;
const sats=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_SATS;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const fail=()=>{throw Error('INVALID_PROVIDER_DATA')};
export function normalizeTransaction(raw,txid,now=Date.now()){
 if(!HASH.test(txid)||raw?.txid!==txid||!Array.isArray(raw.vin)||!Array.isArray(raw.vout)||!raw.vin.length||!raw.vout.length||raw.vin.length>20000||raw.vout.length>20000||!integer(raw.size)||!raw.size||!integer(raw.weight)||!raw.weight||!sats(raw.fee)||typeof raw.status?.confirmed!=='boolean')fail();
 const coinbase=raw.vin.length===1&&raw.vin[0].is_coinbase===true;
 const address=v=>typeof v==='string'&&v.length<=120&&/^[a-zA-Z0-9]+$/.test(v)?v:null;
 const inputs=raw.vin.map((i,index)=>{
  if(coinbase)return {index,coinbase:true,address:null,valueSats:null,previousTxid:null,previousOutput:null};
  if(i.is_coinbase||!HASH.test(i.txid)||!integer(i.vout)||!sats(i.prevout?.value))fail();
  return {index,coinbase:false,address:address(i.prevout.scriptpubkey_address),valueSats:i.prevout.value,previousTxid:i.txid,previousOutput:i.vout};
 });
 const outputs=raw.vout.map((o,index)=>{if(!sats(o.value))fail();return {index,address:address(o.scriptpubkey_address),valueSats:o.value};});
 const totalOutputSats=outputs.reduce((s,o)=>s+o.valueSats,0),totalInputSats=coinbase?null:inputs.reduce((s,i)=>s+i.valueSats,0);
 if(!sats(totalOutputSats)||(!coinbase&&(!sats(totalInputSats)||totalInputSats-totalOutputSats!==raw.fee)))fail();
 const confirmed=raw.status.confirmed;
 if(confirmed&&(!integer(raw.status.block_height)||!HASH.test(raw.status.block_hash)||!integer(raw.status.block_time)))fail();
 return {status:'available',network:'BTC',txid,confirmed,blockHeight:confirmed?raw.status.block_height:null,blockHash:confirmed?raw.status.block_hash:null,blockTime:confirmed?raw.status.block_time:null,coinbase,sizeBytes:raw.size,virtualBytes:Math.ceil(raw.weight/4),feeSats:coinbase?null:raw.fee,totalInputSats,totalOutputSats,inputCount:inputs.length,outputCount:outputs.length,inputs,outputs,source:'Mempool.space Bitcoin',sourceUrl:'https://mempool.space/api',explorerUrl:'https://mempool.space/tx/'+txid,retrievedAt:now,scope:'Single transaction UTXO graph; outputs may include change; no owner attribution.'};
}
const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':status===200?'public, max-age=30, s-maxage=30':'no-store'}});
export async function handleTransaction(request,fetcher=globalThis.fetch){
 if(request.method!=='GET')return json({status:'unavailable',code:'READ_ONLY'},405);
 const q=new URL(request.url).searchParams,txid=q.get('txid')||'';
 if(!HASH.test(txid)||[...q.keys()].some(k=>k!=='txid')||q.getAll('txid').length!==1)return json({status:'unavailable',code:'INVALID_TXID'},400);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetcher('https://mempool.space/api/tx/'+txid,{method:'GET',redirect:'manual',headers:{Accept:'application/json'},signal:controller.signal});
  if(response.status===404)return json({status:'unavailable',code:'TX_NOT_FOUND'},404);
  if(response.status===429)return json({status:'unavailable',code:'PROVIDER_RATE_LIMIT'},503);
  if(!response.ok||!response.body)throw Error('PROVIDER_UNAVAILABLE');
  const reader=response.body.getReader(),chunks=[];let length=0;
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>2097152){await reader.cancel();throw Error('RESPONSE_LIMIT')}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const raw=JSON.parse(new TextDecoder().decode(bytes));return json(normalizeTransaction(raw,txid));
 }catch{return json({status:'unavailable',code:'TRANSACTION_SOURCE_UNAVAILABLE'},503)}finally{clearTimeout(timer)}
}
export const onRequest=({request})=>handleTransaction(request);
