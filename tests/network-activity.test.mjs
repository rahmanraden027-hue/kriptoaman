import test from 'node:test';
import assert from 'node:assert/strict';
import {activityMetrics} from '../public/crypto-command/network-activity.js';
const now=Date.now(),base={status:'OBSERVED',height:500,txCount:140,ids:['a','b'],responseMs:80,observedAt:new Date(now-20000).toISOString()};
test('network activity shows actual block count and bounded samples as separate measures',()=>{assert.deepEqual(activityMetrics(base,now),{height:500,count:140,samples:2,responseMs:80,age:20,partial:false})});
test('partial Solana coverage preserves unknown transaction count',()=>{const d=activityMetrics({...base,status:'PARTIAL',txCount:null,ids:[]},now);assert.equal(d.count,null);assert.equal(d.samples,0);assert.equal(d.partial,true)});
test('expired, missing and failed observations never become live metrics',()=>{for(const d of [null,{...base,status:'UNAVAILABLE'},{...base,observedAt:new Date(now-120000).toISOString()},{...base,observedAt:new Date(now+31000).toISOString()}])assert.equal(activityMetrics(d,now),null)});
