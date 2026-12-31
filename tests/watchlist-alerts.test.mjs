import test from 'node:test';
import assert from 'node:assert/strict';
import {freshTicker,crossed,evaluate} from '../public/crypto-command/watchlist-alerts.js';
const now=1000000;
const ticker=(price,observedAt=now)=>({code:'BTC',source:'Kraken Spot',quote:'USD',price,observedAt});
test('only fresh source-backed USD prices qualify',()=>{assert(freshTicker(ticker(100),now));for(const t of [ticker(100,now-180001),ticker(100,now+1),ticker(0),{...ticker(100),source:'other'},{...ticker(100),quote:'USDT'}])assert(!freshTicker(t,now));});
test('crossings in either direction; equal repeated price is quiet',()=>{assert(crossed(90,100,100));assert(crossed(110,99,100));assert(!crossed(100,100,100));assert(!crossed(90,99,100));});
test('watchlist, continuity and timestamp prevent false or repeated alerts',()=>{const rules={BTC:{target:100}},old={BTC:ticker(90,now-60000)},ticks=[ticker(101)];assert.equal(evaluate(rules,old,ticks,['BTC'],now).length,1);assert.equal(evaluate(rules,old,ticks,[],now).length,0);assert.equal(evaluate(rules,{},ticks,['BTC'],now).length,0);assert.equal(evaluate(rules,{BTC:ticker(90,now-190000)},ticks,['BTC'],now).length,0);assert.equal(evaluate(rules,{BTC:ticker(101)},ticks,['BTC'],now).length,0);});
