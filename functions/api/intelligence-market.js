const PAIRS=Object.freeze({BTC:'BTCUSDT',ETH:'ETHUSDT',SOL:'SOLUSDT',BNB:'BNBUSDT',XRP:'XRPUSDT',USDT:'USDCUSDT',USDC:'USDCUSDT',TRX:'TRXUSDT'});
const INTERVALS=new Set(['15m','1h','4h','1d']);
const headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Cache-Control':status===200?'public, max-age=15, s-maxage=30':'no-store'}});
const number=v=>v!==null&&v!==''&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
export function normalizeTicker(row,now=Date.now(),requestedCode=null){
 const code=requestedCode||Object.keys(PAIRS).find(k=>PAIRS[k]===row?.symbol),price=number(row?.lastPrice),observedAt=number(row?.closeTime),change24h=number(row?.priceChangePercent);
 if(!row||!code||price===null||price<=0||observedAt===null||observedAt>now+60000||now-observedAt>180000)return null;
 if(PAIRS[code]!==row.symbol)return null;const inverse=code==='USDT';
 return {code,pair:inverse?'USDTUSDC (inverse USDCUSDT)':row.symbol,quote:inverse?'USDC':'USDT',price:inverse?1/price:price,change24h:inverse?(change24h!==null&&change24h>-100?-change24h/(1+change24h/100):null):change24h,derived:inverse,volume24h:number(row.volume),quoteVolume24h:number(row.quoteVolume),high24h:number(row.highPrice),low24h:number(row.lowPrice),observedAt,source:'Binance Spot'};
}
export function normalizeCandles(data,now=Date.now()){
 if(!Array.isArray(data))return [];
 const seen=new Set();return data.flatMap(r=>{if(!Array.isArray(r))return [];const [time,open,high,low,close,volume,closeTime]=[r[0],r[1],r[2],r[3],r[4],r[5],r[6]].map(number);
  if([time,open,high,low,close,volume,closeTime].some(v=>v===null)||!Number.isSafeInteger(time)||time<0||time>now+60000||closeTime<=time||Math.min(open,high,low,close)<=0||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close,high)||seen.has(time))return [];
  seen.add(time);return [{time,open,high,low,close,volume,closeTime,closed:closeTime<now}];}).sort((a,b)=>a.time-b.time).slice(-96);
}
async function read(url){const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('PROVIDER_'+r.status);return r.json();}
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,asset=(q.get('asset')||'BTC').toUpperCase(),interval=q.get('interval')||'1h';
 if(!Object.hasOwn(PAIRS,asset)||!INTERVALS.has(interval))return json({status:'unavailable',code:'INVALID_MARKET_QUERY'},400);
 const base='https://data-api.binance.vision/api/v3/';
 const [ticks,bars]=await Promise.allSettled([read(base+'ticker/24hr?symbols='+encodeURIComponent(JSON.stringify([...new Set(Object.values(PAIRS))]))),read(base+'klines?symbol='+PAIRS[asset]+'&interval='+interval+'&limit=96')]);
 const now=Date.now(),tickers=ticks.status==='fulfilled'&&Array.isArray(ticks.value)?Object.keys(PAIRS).map(code=>normalizeTicker(ticks.value.find(r=>r.symbol===PAIRS[code]),now,code)).filter(Boolean):[],candles=bars.status==='fulfilled'?normalizeCandles(bars.value,now):[];
 if(asset==='USDT')for(const c of candles){const {open,high,low,close}=c;c.open=1/open;c.high=1/low;c.low=1/high;c.close=1/close;c.volume=null;}
 if(!tickers.length&&!candles.length)return json({status:'unavailable',code:'MARKET_SOURCE_UNAVAILABLE',tickers:[],candles:[],source:'Binance Spot',retrievedAt:now},503);
 return json({status:tickers.length===8&&candles.length?'available':'partial',source:'Binance Spot',sourceUrl:'https://www.binance.com/en/trade/'+(asset==='USDT'?'USDC_USDT':asset+'_USDT'),asset,pair:asset==='USDT'?'USDTUSDC (inverse USDCUSDT)':PAIRS[asset],quote:asset==='USDT'?'USDC':'USDT',interval,tickers,candles,retrievedAt:now,policy:{syntheticCandles:false,browserDirectProviderAccess:false,readOnly:true}});
}
