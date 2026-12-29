const PAIRS=Object.freeze({BTC:'XXBTZUSD',ETH:'XETHZUSD',SOL:'SOLUSD',BNB:'BNBUSD',XRP:'XXRPZUSD',USDT:'USDTZUSD',USDC:'USDCUSD',TRX:'TRXUSD'});
const INTERVALS=Object.freeze({'15m':15,'1h':60,'4h':240,'1d':1440});
const number=v=>v!==null&&v!==''&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':status===200?'public, max-age=15, s-maxage=30':'no-store'}});
export function normalizeTicker(row,code,now=Date.now()){
 if(!row||!Object.hasOwn(PAIRS,code))return null;const price=number(row.c?.[0]),open=number(row.o);if(price===null||price<=0)return null;
 return {code,pair:code+'/USD',quote:'USD',price,change24h:null,changeToday:open!==null&&open>0?(price/open-1)*100:null,changePeriod:'today-UTC',volume24h:number(row.v?.[1]),high24h:number(row.h?.[1]),low24h:number(row.l?.[1]),observedAt:now,timestampType:'retrievedAt',source:'Kraken Spot'};
}
export function normalizeCandles(data,now=Date.now()){
 if(!Array.isArray(data))return [];
 const seen=new Set();return data.flatMap(r=>{if(!Array.isArray(r))return [];const [time,open,high,low,close,volume,closeTime]=[r[0],r[1],r[2],r[3],r[4],r[5],r[6]].map(number);
  if([time,open,high,low,close,volume,closeTime].some(v=>v===null)||!Number.isSafeInteger(time)||time<0||time>now+60000||closeTime<=time||Math.min(open,high,low,close)<=0||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close,high)||seen.has(time))return [];
  seen.add(time);return [{time,open,high,low,close,volume,closeTime,closed:closeTime<now}];}).sort((a,b)=>a.time-b.time).slice(-96);
}
async function read(url){const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('PROVIDER_'+r.status);const d=await r.json();if(d.error?.length)throw Error('PROVIDER_ERROR');return d.result;}
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,asset=(q.get('asset')||'BTC').toUpperCase(),interval=q.get('interval')||'1h';
 if(!Object.hasOwn(PAIRS,asset)||!Object.hasOwn(INTERVALS,interval))return json({status:'unavailable',code:'INVALID_MARKET_QUERY'},400);
 const base='https://api.kraken.com/0/public/';
 const [ticks,bars]=await Promise.allSettled([read(base+'Ticker?pair='+Object.values(PAIRS).join(',')),read(base+'OHLC?pair='+PAIRS[asset]+'&interval='+INTERVALS[interval])]);
 const now=Date.now(),tickers=ticks.status==='fulfilled'?Object.keys(PAIRS).map(code=>normalizeTicker(ticks.value?.[PAIRS[code]],code,now)).filter(Boolean):[];
 const raw=bars.status==='fulfilled'?bars.value?.[PAIRS[asset]]:[];
 const candles=normalizeCandles(Array.isArray(raw)?raw.map(r=>[Number(r[0])*1000,r[1],r[2],r[3],r[4],r[6],Number(r[0])*1000+INTERVALS[interval]*60000-1]):[],now);
 if(!tickers.length&&!candles.length)return json({status:'unavailable',code:'MARKET_SOURCE_UNAVAILABLE',tickers:[],candles:[],source:'Kraken Spot',retrievedAt:now},503);
 return json({status:tickers.length===8&&candles.length?'available':'partial',source:'Kraken Spot',sourceUrl:'https://www.kraken.com/prices/'+asset.toLowerCase(),asset,pair:asset+'/USD',quote:'USD',interval,tickers,candles,retrievedAt:now,policy:{syntheticCandles:false,browserDirectProviderAccess:false,readOnly:true,changePeriod:'today-UTC',timestampType:'retrievedAt'}});
}
