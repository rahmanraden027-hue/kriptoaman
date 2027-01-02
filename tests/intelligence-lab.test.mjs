import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CHAIN_SOURCES} from '../public/crypto-command/chain-sources.js';
import {normalizeObservation} from '../public/crypto-command/live-observations.js';
import {freshObservation,labMarketRows,labState,pipelineNodes} from '../public/crypto-command/intelligence-lab.js';
const now=Date.parse('2027-01-02T03:00:00Z');
const sol=normalizeObservation({network:'SOL',status:'OBSERVED',source:'PublicNode Solana',height:125,txCount:2,ids:['2'.repeat(88),'3'.repeat(88)],blockHash:'4'.repeat(44),observedAt:new Date(now-10000).toISOString(),responseMs:140},'SOL',now);
const slot={...sol,status:'PARTIAL',coverage:'finalized-slot-only',blockHash:null,txCount:null,ids:[]};
const market={source:'Kraken Spot',tickers:[{code:'BTC',price:91000,source:'Kraken Spot',observedAt:now-6000},{code:'SOL',price:140,source:'Kraken Spot',observedAt:now-6000}]};
test('retains actual source, slot and sampled IDs without supplementing them',()=>{const s=labState({SOL:sol},market,now);assert.equal(s.chains,1);assert.equal(s.complete,1);assert.equal(s.headers,0);assert.equal(s.marketCount,2);assert.deepEqual(s.sol.ids,sol.ids);assert.equal(s.sol.ageSeconds,10);assert.equal(s.totalChains,Object.keys(CHAIN_SOURCES).length);assert.equal(s.aiConnected,false);});
test('slot-only retains unknown transaction count and no nodes',()=>{const s=labState({SOL:slot},market,now);assert.equal(s.headers,1);assert.equal(s.complete,0);assert.equal(s.sol.txCount,null);assert.deepEqual(s.sol.ids,[]);assert.equal(pipelineNodes(s).find(n=>n.kind==='coverage').status,'partial');});
test('stale, future, changed source, fabricated and inconsistent observations are excluded',()=>{for(const p of [{observedAt:new Date(now-120000).toISOString()},{observedAt:new Date(now+31000).toISOString()},{sourceUrl:'https://unknown.invalid'},{ids:['3'.repeat(88),'3'.repeat(88)]},{txCount:5},{ids:['bad','invalid']},{network:'ETH'}])assert.equal(freshObservation({...sol,...p},'SOL',now),null);assert.equal(freshObservation({...slot,txCount:0},'SOL',now),null);});
test('market counts only distinct fresh actual Kraken assets',()=>{assert.equal(labMarketRows(market,now).length,2);assert.equal(labMarketRows({...market,source:'other'},now).length,0);assert.equal(labMarketRows({...market,tickers:[...market.tickers,market.tickers[0],{...market.tickers[0],code:'XRP',observedAt:now-180001},{...market.tickers[0],code:'TRX',source:'other'}]},now).length,2);});
test('empty data and AI integration remain visibly pending',()=>{const nodes=pipelineNodes(labState({},null,now));assert.ok(nodes.every(n=>n.status==='pending'));assert.equal(nodes.find(n=>n.kind==='ai').value,'Tahap integrasi');});
test('the new section shares the existing workspace and never independently fetches providers',()=>{const base=new URL('../public/crypto-command/',import.meta.url);const src=readFileSync(new URL('intelligence-lab.js',base),'utf8'),parent=readFileSync(new URL('network-activity.js',base),'utf8');assert.match(parent,/renderIntelligenceLab\(\{panel,observations,explorerUrl,now\}\)/);assert.match(src,/parent\.append\(root\)/);assert.match(src,/data-lab-tab="solana"/);assert.match(src,/data-lab-tab="flow"/);assert.doesNotMatch(src,/\bfetch\s*\(|XMLHttpRequest|WebSocket/);});

test('layered visual is bounded to real source nodes and never implies an active AI edge',async()=>{
 const {flowLinks}=await import('../public/crypto-command/intelligence-lab.js');
 const s=labState({SOL:slot},market,now);
 assert.equal(s.sources.length,28);assert.equal(s.sources.filter(n=>n.status!=='pending').length,3);
 assert.equal(s.sources.find(x=>x.key==='chain:SOL').status,'partial');
 assert.equal(s.sources.find(x=>x.key==='chain:BTC').value,'—');
 const links=flowLinks(s.sources);assert.equal(links.filter(x=>x.from.includes(':')).length,3);
 assert.equal(links.find(x=>x.from==='chain:SOL').color,'#ebc86e');
 assert.equal(links.some(x=>x.from==='chain:BTC'||x.to==='ai'||x.from==='ai'),false);
 assert.deepEqual(flowLinks(labState({},null,now).sources),[]);
});
