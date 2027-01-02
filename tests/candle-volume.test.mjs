import test from 'node:test';
import assert from 'node:assert/strict';
import {volumeStats,validateCandles,ema,priceAxisPadding} from '../public/crypto-command/market-candles.js';

test('volume preserves candle alignment, includes zero and excludes unknown values',()=>{
 const s=volumeStats([{volume:0},{volume:12.5},{volume:null},{volume:-1},{volume:NaN},{}]);
 assert.deepEqual(s.values,[0,12.5,null,null,null,null]);assert.equal(s.count,2);assert.equal(s.max,12.5);
});
test('empty and unavailable volume do not create measured bars',()=>{
 assert.deepEqual(volumeStats([]),{values:[],count:0,max:0});
 assert.deepEqual(volumeStats([{volume:null},{}]),{values:[null,null],count:0,max:0});
});
test('valid OHLC candles retain provider volume and EMA remains aligned',()=>{
 const rows=validateCandles([{time:1,open:2,high:4,low:1,close:3,volume:5},{time:2,open:3,high:5,low:2,close:4,volume:0}]);
 assert.equal(rows.length,2);assert.deepEqual(volumeStats(rows).values,[5,0]);assert.equal(ema(rows,20).length,2);
});

test('price axis reserves label width and keeps a common plotting area',()=>{
 const measure=label=>label.length*7;
 assert.equal(priceAxisPadding(['52.047,21','0,000123'],measure,700),79);
 assert.equal(priceAxisPadding(['0,01'],measure,320),64);
 assert.equal(priceAxisPadding(['123.456.789,123456'],measure,110),70);
});

test('Bollinger chart bands use actual closes, preserve warmup and reflect volatility',async()=>{
 const {bollingerBands}=await import('../public/crypto-command/market-candles.js');
 const constant=Array.from({length:22},()=>({close:100}));const out=bollingerBands(constant);
 assert.equal(out.slice(0,19).every(x=>x===null),true);assert.deepEqual(out[19],{middle:100,upper:100,lower:100});
 const varying=bollingerBands([{close:1},{close:3}],2,2);assert.deepEqual(varying,[null,{middle:2,upper:4,lower:0}]);assert.deepEqual(bollingerBands([]),[]);
});
