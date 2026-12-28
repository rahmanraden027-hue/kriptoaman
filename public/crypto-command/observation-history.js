import {CHAIN_SOURCES} from './chain-sources.js';
export const HISTORY_KEY='kriptoaman.observations.v1';
const MAX_BYTES=512000,RETENTION=30*24*60*60*1000;
function validBlock(d,n,now){
 const c=CHAIN_SOURCES[n];if(!c||d?.network!==n||!['OBSERVED','PARTIAL'].includes(d.status)||!Number.isSafeInteger(d.height)||d.height<0||!Number.isFinite(d.responseMs)||d.responseMs<0||d.responseMs>30000)return false;
 if(typeof d.observedAt!=='string')return false;const date=Date.parse(d.observedAt);if(!Number.isFinite(date)||date>now+30000||now-date>RETENTION)return false;
 if(!c.providers.some(p=>p.source===d.source&&p.url===d.sourceUrl)||(c.evm&&d.chainId!==c.chainId)||(c.native&&d.chainIdentity!==c.identity))return false;
 if(!Array.isArray(d.ids)||d.ids.length>16||new Set(d.ids).size!==d.ids.length||d.ids.some(id=>typeof id!=='string'||!c.tx.test(id)))return false;
 if(d.status==='PARTIAL')return d.txCount===null&&d.ids.length===0&&((n==='SOL'&&d.coverage==='finalized-slot-only'&&d.blockHash===null)||(c.partialCoverage==='header-only'&&d.coverage==='header-only'&&typeof d.blockHash==='string'&&c.hash.test(d.blockHash)));
 return Number.isSafeInteger(d.txCount)&&d.txCount>=0&&d.ids.length===Math.min(d.txCount,16)&&typeof d.blockHash==='string'&&c.hash.test(d.blockHash);
}
export function cleanHistory(history,now=Date.now()){
 const result={};for(const n of Object.keys(CHAIN_SOURCES)){const rows=Array.isArray(history?.[n])?history[n].slice(-12):[],seen=new Set();result[n]=rows.filter(d=>{if(!validBlock(d,n,now))return false;const id=d.height+':'+d.blockHash;if(seen.has(id))return false;seen.add(id);return true}).map(d=>({network:n,height:d.height,blockHash:d.blockHash,txCount:d.txCount,ids:[...d.ids],status:d.status,coverage:d.coverage,source:d.source,sourceUrl:d.sourceUrl,observedAt:d.observedAt,responseMs:d.responseMs,...(cField(d,'chainId')),...(cField(d,'chainIdentity'))}));}return result;
}
function cField(d,key){return Object.hasOwn(d,key)?{[key]:d[key]}:{}}
export function loadHistory(storage,now=Date.now()){
 try{const raw=storage.getItem(HISTORY_KEY);if(!raw)return {history:{},ok:true};if(raw.length>MAX_BYTES)return {history:{},ok:false};const data=JSON.parse(raw);if(data.version!==1)return {history:{},ok:false};return {history:cleanHistory(data.history,now),ok:true}}catch{return {history:{},ok:false}}
}
export function saveHistory(storage,history,now=Date.now()){
 try{const raw=JSON.stringify({version:1,history:cleanHistory(history,now)});if(raw.length>MAX_BYTES)return false;storage.setItem(HISTORY_KEY,raw);return true}catch{return false}
}
