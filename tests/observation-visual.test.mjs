import test from 'node:test';
import assert from 'node:assert/strict';
import {observationSeries} from '../public/crypto-command/blockchain-terminal.js';
test('observation chart keeps real time, distinct gaps and unknown counts out',()=>{
 const ts='2027-01-02T03:00:00Z',later='2027-01-02T03:18:00Z';
 const data={BTC:[{height:12,txCount:0,observedAt:later},{height:2,txCount:15,observedAt:ts},{height:11,txCount:null,observedAt:'2027-01-02T03:10:00Z'}],ETH:[{height:11,txCount:50,observedAt:ts}]};
 const s=observationSeries(data,['BTC']);assert.equal(s.points,2);assert.equal(s.max,15);assert.deepEqual(s.series[0].rows.map(p=>p.count),[15,0]);assert.equal(s.to-s.from,18*60000);assert.equal(observationSeries(data,['ETH','BTC']).max,50);assert.equal(observationSeries({},['SOL']).points,0);
});
