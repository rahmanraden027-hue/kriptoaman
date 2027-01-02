// Read-only adapters for heterogeneous mainnets. Caller supplies fixed URLs and bounded HTTP helpers.
const number=value=>typeof value==='number'?value:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN;
const integer=v=>Number.isSafeInteger(v)&&v>=0;
export async function readNative(network,c,url,{json,rpc,signal,fail}){
 const get=(path='',body)=>json(url+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},signal);
 const call=(method,params)=>rpc(url,method,params,signal);
 const mismatch=()=>{throw fail('PROVIDER_CHAIN_MISMATCH',network+'_IDENTITY')};
 const bad=()=>{throw fail('PROVIDER_BAD_PAYLOAD',network+'_BLOCK')};
 const header=(height,blockHash,identity)=>({height,blockHash,identity,txCount:null,ids:[],status:'PARTIAL',coverage:'header-only'});
 if(c.adapter==='near'){
  const identity=(await call('status',[]))?.chain_id;if(identity!==c.identity)mismatch();
  const b=await call('block',{finality:'final'});return header(number(b?.header?.height),b?.header?.hash,identity);
 }
 if(c.adapter==='aptos'){
  const root=await get();if(String(root?.chain_id)!==c.identity)mismatch();const height=number(root?.block_height);if(!integer(height))bad();
  const b=await get('/blocks/by_height/'+height+'?with_transactions=true');if(number(b?.block_height)!==height||!Array.isArray(b?.transactions))bad();const count=number(b.last_version)-number(b.first_version)+1;
  if(!integer(count)||count!==b.transactions.length)bad();return {height,blockHash:b.block_hash,txCount:count,ids:b.transactions.map(t=>t.hash),identity:c.identity};
 }
 if(c.adapter==='sui'){
  const first=await get('',{query:'{ chainIdentifier checkpoint { sequenceNumber digest networkTotalTransactions transactions(first: 16) { nodes { digest } pageInfo { hasNextPage } } } }'});if(first?.errors?.length)bad();const data=first?.data,b=data?.checkpoint;if(data?.chainIdentifier!==c.identity)mismatch();
  const height=number(b?.sequenceNumber);if(!integer(height)||!Array.isArray(b?.transactions?.nodes))bad();
  const previous=height===0?0:(await get('',{query:'{ checkpoint(sequenceNumber: '+(height-1)+') { networkTotalTransactions } }'}))?.data?.checkpoint?.networkTotalTransactions;
  const count=number(b.networkTotalTransactions)-number(previous),ids=b.transactions.nodes.map(t=>t.digest);if(!integer(count)||ids.length!==Math.min(count,16)||b.transactions.pageInfo?.hasNextPage!==(count>16))bad();
  return {height,blockHash:b.digest,txCount:count,ids,identity:c.identity,sampled:true};
 }
 if(c.adapter==='cosmos'){
  const data=(await get('/block'))?.result,b=data?.block;if(b?.header?.chain_id!==c.identity)mismatch();const txs=b?.data?.txs===null?[]:b?.data?.txs;if(!Array.isArray(txs))bad();
  const ids=await Promise.all(txs.slice(0,16).map(async encoded=>{if(typeof encoded!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))bad();const bytes=Uint8Array.from(atob(encoded),s=>s.charCodeAt(0)),digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()}));
  return {height:number(b.header.height),blockHash:data?.block_id?.hash,txCount:txs.length,ids,identity:c.identity,sampled:true};
 }
 if(c.adapter==='polkadot'){
  if(await call('chain_getBlockHash',[0])!==c.identity)mismatch();const hash=await call('chain_getFinalizedHead',[]);if(!c.hash.test(hash))bad();const b=await call('chain_getHeader',[hash]);
  const height=typeof b?.number==='string'&&/^0x[0-9a-f]+$/i.test(b.number)?parseInt(b.number,16):NaN;return header(height,hash,c.identity);
 }
 if(c.adapter==='cardano'){
  const genesis=(await get('/genesis?select=networkmagic,networkid'))?.[0];if(String(genesis?.networkmagic)!==c.identity||genesis?.networkid!=='Mainnet')mismatch();const b=(await get('/tip?select=hash,block_height,block_no'))?.[0];return header(number(b?.block_height??b?.block_no),b?.hash,c.identity);
 }
 if(c.adapter==='tron'){
  if((await get('/wallet/getblockbynum',{num:0}))?.blockID!==c.identity)mismatch();const b=await get('/wallet/getnowblock',{}),height=number(b?.block_header?.raw_data?.number),hash=b?.blockID,txs=b?.transactions??[];
  if(!integer(height)||typeof hash!=='string'||parseInt(hash.slice(0,16),16)!==height||!Array.isArray(txs))bad();return {height,blockHash:hash,txCount:txs.length,ids:txs.map(t=>t.txID),identity:c.identity};
 }
 if(c.adapter==='blockcypher'){
  const root=await get();if(root?.name!==c.identity)mismatch();if(!c.hash.test(root?.hash||''))bad();const b=await get('/blocks/'+root.hash+'?txstart=0&limit=16');
  if(b?.hash!==root.hash||number(b?.height)!==number(root.height)||!Array.isArray(b?.txids))bad();return {height:number(b.height),blockHash:b.hash,txCount:number(b.n_tx),ids:b.txids,identity:c.identity,sampled:true};
 }
 if(c.adapter==='litecoinspace'){
  const genesis=(await get('/blocks/0'))?.[0];if(genesis?.height!==0||genesis?.id!==c.genesis)mismatch();
  const b=(await get('/blocks'))?.[0];if(!integer(b?.height)||!c.hash.test(b?.id||'')||!integer(b?.tx_count))bad();
  const txs=await get('/block/'+b.id+'/txids');if(!Array.isArray(txs)||txs.length!==b.tx_count)bad();
  return {height:b.height,blockHash:b.id,txCount:b.tx_count,ids:txs.slice(0,16),identity:c.identity,sampled:true};
 }
 if(c.adapter==='sochain'){
  const data=async(path)=>{const r=await get(path);if(r?.status!=='success'||!r.data)bad();return r.data};
  const genesis=await data('/block/'+network+'/0');if(genesis.height!==0||genesis.hash!==c.genesis)mismatch();
  const tip=await data('/best_block_hash/'+network);if(!c.hash.test(tip.hash||''))bad();
  const b=await data('/block/'+network+'/'+tip.hash);
  if(b.hash!==tip.hash||b.is_orphan!==false||!integer(b.height)||!integer(b.num_txs)||!Array.isArray(b.txs)||b.txs.length!==b.num_txs)bad();
  return {height:b.height,blockHash:b.hash,txCount:b.num_txs,ids:b.txs.slice(0,16),identity:c.identity,sampled:true};
 }
 if(c.adapter==='xrpl'){
  const info=await call('server_info',[{}]);if(String(info?.info?.network_id)!==c.identity)mismatch();const d=await call('ledger',[{ledger_index:'validated',transactions:true,expand:false}]),b=d?.ledger;
  if(d?.validated!==true||d?.status!=='success'||b?.closed!==true||!Array.isArray(b?.transactions)||d?.ledger_hash!==b.ledger_hash||number(d?.ledger_index)!==number(b.ledger_index))bad();
  return {height:number(b.ledger_index),blockHash:b.ledger_hash,txCount:b.transactions.length,ids:b.transactions,identity:c.identity};
 }
 bad();
}
