import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNews,handleNews,NEWS_SOURCES,newsImageUrl} from '../functions/api/crypto-news.js';
const now=Date.parse('2027-01-01T13:00:00Z');
const item=(link='https://www.coindesk.com/markets/story',date=new Date(now).toUTCString(),title='Bitcoin &amp; markets')=>`<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate></item>`;
test('headlines decode entities, retain publisher date and reject duplicates',()=>{const rows=parseNews('<rss>'+item()+item()+'</rss>',NEWS_SOURCES[0],now);assert.equal(rows.length,1);assert.equal(rows[0].title,'Bitcoin & markets');assert.equal(rows[0].publishedAt,now);});
test('rejects stale, future, unsafe and mismatched publisher URLs',()=>{for(const xml of [item('javascript:alert(1)'),item('https://www.coindesk.com.evil.test/x'),item(undefined,new Date(now-73*3600000).toUTCString()),item(undefined,new Date(now+3600000).toUTCString()),item('https://user:pass@www.coindesk.com/x')])assert.equal(parseNews(xml,NEWS_SOURCES[0],now).length,0);});
test('one publisher outage retains verified rows from the other',async()=>{const r=await handleNews(new Request('https://example.test/api/crypto-news'),async url=>{if(url.includes('cointelegraph'))throw Error('outage');return new Response(item());},now);const d=await r.json();assert.equal(r.status,200);assert.equal(d.rows.length,1);assert.equal(d.retrievedAt,now);});
test('all source failures return no invented headlines',async()=>{const r=await handleNews(new Request('https://example.test/api/crypto-news'),async()=>new Response('error',{status:429}),now);assert.equal(r.status,503);assert.deepEqual((await r.json()).rows,[]);});
test('read-only endpoint',async()=>assert.equal((await handleNews(new Request('https://example.test/api/crypto-news',{method:'POST'}))).status,405));
test('publisher media images retain their exact URL and decode query entities',()=>{
 const xml=item().replace('</item>','<media:content url="https://static.coindesk.com/news.jpg?a=1&amp;b=2" type="image/jpeg"/></item>');
 assert.equal(parseNews(xml,NEWS_SOURCES[0],now)[0].imageUrl,'https://static.coindesk.com/news.jpg?a=1&b=2');
 const description=item().replace('</item>','<description><![CDATA[<img src="https://cdn.decrypt.co/news.webp">]]></description></item>');
 assert.equal(parseNews(description,NEWS_SOURCES[0],now)[0].imageUrl,'https://cdn.decrypt.co/news.webp');
});
test('unsafe image URLs cannot displace a valid headline',()=>{
 for(const url of ['javascript:alert(1)','https://localhost/image.jpg','http://static.coindesk.com/image.jpg','https://static.coindesk.com.evil.test/image.jpg','https://user:pass@static.coindesk.com/image.jpg','https://static.coindesk.com:8443/image.jpg'])assert.equal(newsImageUrl(url),null);
 const xml=item().replace('</item>','<media:thumbnail url="https://localhost/image.jpg"/></item>');
 const rows=parseNews(xml,NEWS_SOURCES[0],now);assert.equal(rows.length,1);assert.equal(rows[0].imageUrl,null);
});
