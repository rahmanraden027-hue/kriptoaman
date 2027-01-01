// One freshness contract for server delivery and browser-held observations.
export const DISCOVERY_REFRESH_MS=120000;
export const SNAPSHOT_LIMIT_MS=Object.freeze({trending:600000,new:300000});
export function discoveryFreshness(data,mode,now=Date.now()){
 const limit=SNAPSHOT_LIMIT_MS[mode];
 const valid=Number.isFinite(limit)&&Number.isFinite(data?.retrievedAt)&&data.retrievedAt>0&&data.retrievedAt<=now+30000;
 const age=valid?Math.max(0,now-data.retrievedAt):Infinity;
 return {state:!valid||age>=limit?'expired':data.status==='available'&&age<DISCOVERY_REFRESH_MS?'current':'snapshot',ageSeconds:Number.isFinite(age)?Math.floor(age/1000):null,maxAgeSeconds:limit/1000,expiresAt:valid?data.retrievedAt+limit:null};
}
export function deliverDiscovery(data,mode,now=Date.now()){
 const freshness=discoveryFreshness(data,mode,now);
 if(freshness.state==='expired')return {status:'expired',mode,source:data?.source||'GeckoTerminal',rows:[],lastObservationAt:Number.isFinite(data?.retrievedAt)&&data.retrievedAt<=now+30000?data.retrievedAt:null,refreshCode:data?.refreshCode,nextRetryAt:data?.nextRetryAt,freshness};
 return {...data,status:freshness.state==='current'?'available':'snapshot',freshness};
}
