export const NEWS_SOURCES=[{name:'CoinDesk',host:'www.coindesk.com',feed:'https://www.coindesk.com/arc/outboundfeeds/rss/'},{name:'Cointelegraph',host:'cointelegraph.com',feed:'https://cointelegraph.com/rss'},{name:'Decrypt',host:'decrypt.co',feed:'https://decrypt.co/feed'},{name:'The Block',host:'www.theblock.co',feed:'https://www.theblock.co/rss.xml'}];
const MAX_AGE=72*3600000;
const decode=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const v=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return v>0&&v<=0x10ffff?String.fromCodePoint(v):''}).replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,n)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[n]).replace(/\s+/g,' ').trim();
const IMAGE_HOSTS=['coindesk.com','cointelegraph.com','decrypt.co','theblock.co','ctfassets.net','imgix.net','cloudfront.net','amazonaws.com'];
export function newsImageUrl(value){try{const u=new URL(decode(value));return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&IMAGE_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))?u.href:null;}catch{return null;}}
function itemImage(item){
 const attrs=[...item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b([^>]*)>/gi)];
 for(const [,a]of attrs){const type=a.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1];if(type&&!type.startsWith('image/'))continue;const url=a.match(/\burl\s*=\s*["']([^"']+)["']/i)?.[1];const safe=newsImageUrl(url||'');if(safe)return safe;}
 const html=item.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
 for(const [,url]of html.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)){const safe=newsImageUrl(url);if(safe)return safe;}return null;
}
export function parseNews(xml,source,now=Date.now()){
 const field=(s,k)=>s.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'';
 const seen=new Set();return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(([,item])=>{try{const title=decode(field(item,'title')),url=new URL(decode(field(item,'link'))),publishedAt=Date.parse(decode(field(item,'pubDate')));if(!title||title.length>240||url.protocol!=='https:'||url.hostname!==source.host||url.username||url.password||!Number.isFinite(publishedAt)||publishedAt>now+300000||now-publishedAt>MAX_AGE||seen.has(url.href))return null;seen.add(url.href);return {title,url:url.href,publishedAt,source:source.name,imageUrl:itemImage(item)};}catch{return null;}}).filter(Boolean).sort((a,b)=>b.publishedAt-a.publishedAt).slice(0,3);
}
async function feedText(source,fetcher){const r=await fetcher(source.feed,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{Accept:'application/rss+xml, application/xml, text/xml'}});if(!r.ok||!r.body)throw Error('HTTP_'+r.status);const reader=r.body.getReader();let size=0;const decoder=new TextDecoder();let text='';while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000){await reader.cancel();throw Error('NEWS_SIZE')}text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}
const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':status===200?'public, max-age=300, s-maxage=300':'no-store'}});
export async function handleNews(request,fetcher=globalThis.fetch,now=Date.now()){
 if(request.method!=='GET')return json({status:'unavailable',rows:[]},405);
 const results=await Promise.allSettled(NEWS_SOURCES.map(async s=>parseNews(await feedText(s,fetcher),s,now)));
 const rows=results.flatMap(r=>r.status==='fulfilled'?r.value:[]).sort((a,b)=>b.publishedAt-a.publishedAt).slice(0,6);
 return json({status:rows.length?'available':'unavailable',rows,retrievedAt:now,sources:NEWS_SOURCES.map(s=>({name:s.name,url:s.feed})),refreshSeconds:300,sourceStatus:results.map((r,i)=>({source:NEWS_SOURCES[i].name,status:r.status==='fulfilled'?(r.value.length?'available':'empty'):'unavailable',code:r.status==='rejected'?String(r.reason?.message||'SOURCE').slice(0,100):null}))},rows.length?200:503);
}
export const onRequest=({request})=>handleNews(request);
