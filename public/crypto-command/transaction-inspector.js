import './blockspace-map.js';
// Additive single-transaction workspace; existing visuals and source handlers stay intact.
const HASH=/^[a-f0-9]{64}$/;
const btc=n=>Number.isSafeInteger(n)?(n/1e8).toLocaleString('en-US',{minimumFractionDigits:8,maximumFractionDigits:8})+' BTC':'—';
const short=s=>s?s.slice(0,10)+'…'+s.slice(-7):'Script tanpa alamat';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const svg=(tag,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
function mount(anchor){
 if(document.querySelector('#transaction-inspector'))return;
 const link=el('link');link.rel='stylesheet';link.href='/crypto-command/transaction-inspector.css';document.head.append(link);
 const section=el('section',undefined,'ti-workspace');section.id='transaction-inspector';section.setAttribute('aria-label','Bitcoin Transaction Inspector');
 section.innerHTML=`<header class="ti-header"><div><p class="eyebrow">KRIPTOAMAN · TRANSACTION INTELLIGENCE</p><h2>Bitcoin Transaction Inspector</h2><p class="ti-intro">Telusuri input, output, dan biaya transaksi dalam satu ruang analisis.</p></div><span class="ti-badge">AKSES BACA · BITCOIN</span></header><form class="ti-search"><label for="ti-txid">Hash transaksi Bitcoin</label><div><input id="ti-txid" name="txid" autocomplete="off" spellcheck="false" placeholder="Masukkan 64 karakter hash transaksi Bitcoin" maxlength="64" required pattern="[a-fA-F0-9]{64}"><button type="submit">Periksa transaksi</button><button type="button" id="ti-sample">Gunakan sampel BTC</button></div></form><p id="ti-status" class="ti-status" role="status" aria-live="polite">Sinkronisasi sampel transaksi Bitcoin dari sumber.</p><div id="ti-results" hidden><div class="ti-kpis" id="ti-kpis"></div><div class="ti-analysis"><div class="ti-graph-panel"><div class="ti-panel-head"><h3>UTXO Flow Explorer</h3><span>INPUT → TRANSAKSI → OUTPUT</span></div><div class="ti-graph-toolbar" role="group" aria-label="Kontrol graf transaksi"><button type="button" id="ti-fit">Pas ke layar</button><button type="button" id="ti-zoom-out" aria-label="Perkecil graf transaksi">−</button><output id="ti-zoom-label" aria-live="polite">100%</output><button type="button" id="ti-zoom-in" aria-label="Perbesar graf transaksi">+</button><button type="button" id="ti-reset">Reset graf</button></div><p class="ti-graph-help">Pilih node untuk detail · Perbesar untuk membaca, lalu geser diagram.</p><div class="ti-graph-scroll" tabindex="0" role="region" aria-label="Area graf transaksi yang dapat digeser"><svg id="ti-graph" role="group" aria-label="Graf input dan output satu transaksi Bitcoin"></svg></div><p id="ti-graph-scope" class="ti-footnote"></p></div><aside class="ti-node-panel" aria-label="Detail node terpilih"><h3>Detail node</h3><div id="ti-node-detail"></div></aside></div><details class="ti-ledger"><summary>Daftar lengkap input & output</summary><div id="ti-ledger-rows"></div></details><footer class="ti-provenance"><span id="ti-source"></span><a id="ti-explorer" target="_blank" rel="noopener noreferrer">Verifikasi di explorer ↗</a></footer><details class="visual-information ti-analysis-scope"><summary>Cakupan analisis</summary><p class="ti-footnote">Graf menelusuri input dan output satu transaksi. Output mencakup kemungkinan kembalian. Nilai ditampilkan dalam BTC. Identitas alamat ditelusuri melalui bukti tambahan.</p></details></div>`;
 anchor.after(section);const q=s=>section.querySelector(s),form=q('form'),input=q('input'),status=q('#ti-status'),results=q('#ti-results');
 const nav=document.querySelector('nav');if(nav){const a=el('a','Inspector');a.href='#transaction-inspector';nav.append(a);}
 let controller=null,generation=0,current=null,autoStarted=false,graphZoom=1;
 function setGraphZoom(value,reset=false){
  const area=q('.ti-graph-scroll'),root=q('#ti-graph'),old=graphZoom;
  graphZoom=Math.max(1,Math.min(2.5,value));root.style.width=(graphZoom*100)+'%';
  q('#ti-zoom-label').textContent=Math.round(graphZoom*100)+'%';
  q('#ti-zoom-out').disabled=graphZoom===1;q('#ti-zoom-in').disabled=graphZoom===2.5;
  area.scrollLeft=reset?0:(area.scrollLeft+area.clientWidth/2)*graphZoom/old-area.clientWidth/2;
 }
 q('#ti-fit').onclick=()=>setGraphZoom(1,true);
 q('#ti-zoom-in').onclick=()=>setGraphZoom(graphZoom+.25);
 q('#ti-zoom-out').onclick=()=>setGraphZoom(graphZoom-.25);
 q('#ti-reset').onclick=()=>{setGraphZoom(1,true);if(current)detail('transaction',null);};
 function detail(side,node){
  const box=q('#ti-node-detail');box.replaceChildren();
  box.append(el('span',side==='transaction'?'TRANSAKSI':side==='input'?'INPUT UTXO':'OUTPUT UTXO','ti-node-kind'));
  const rows=side==='transaction'?[['Hash',current.txid],['Status',current.confirmed?'Dalam blok':'Mempool'],['Blok',current.blockHeight??'Menunggu blok'],['Ukuran virtual',current.virtualBytes+' vB']]:[['Posisi',String(node.index)],['Alamat',node.coinbase?'Coinbase · penerbitan blok':node.address||'Script tanpa alamat'],['Nilai',btc(node.valueSats)],...(side==='input'&&!node.coinbase?[['UTXO sebelumnya',node.previousTxid+':'+node.previousOutput]]:[])];
  const dl=el('dl');for(const [label,value]of rows){dl.append(el('dt',label),el('dd',String(value)));}box.append(dl);
  if(node?.address){const a=el('a','Lihat alamat di explorer ↗');a.href='https://mempool.space/address/'+encodeURIComponent(node.address);a.target='_blank';a.rel='noopener noreferrer';box.append(a);}
  q('#ti-graph').querySelectorAll('[aria-pressed]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.node===side+':'+(node?.index??0))));
 }
 function graph(d){
  const root=q('#ti-graph');root.replaceChildren();const cap=6,left=d.inputs.slice(0,cap),right=d.outputs.slice(0,cap),rows=Math.max(left.length,right.length),height=Math.max(330,rows*76+90),cy=height/2;
  root.setAttribute('viewBox','0 0 840 '+height);root.setAttribute('width','840');root.setAttribute('height',String(height));root.style.height='auto';setGraphZoom(1,true);
  root.append(svg('title',{},'Input dan output transaksi '+d.txid));
  const defs=svg('defs',{}),marker=svg('marker',{id:'ti-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});marker.append(svg('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#58cedd'}));defs.append(marker);root.append(defs);
  const edges=svg('g',{'aria-hidden':'true'});root.append(edges);
  function makeNode(side,n,x,y){
   const g=svg('g',{class:'ti-graph-node ti-'+side,role:'button',tabindex:0,'aria-label':side==='transaction'?'Detail transaksi':(side==='input'?'Input ':'Output ')+n.index+', '+btc(n.valueSats),'aria-pressed':false});g.dataset.node=side+':'+(n?.index??0);
   g.append(svg('rect',{x,y,width:side==='transaction'?180:220,height:56,rx:10}));
   const title=side==='transaction'?'BITCOIN TRANSACTION':n.coinbase?'COINBASE':(side==='input'?'INPUT ':'OUTPUT ')+n.index;
   g.append(svg('text',{x:x+12,y:y+19,class:'ti-svg-kind'},title),svg('text',{x:x+12,y:y+39,class:'ti-svg-value'},side==='transaction'?short(d.txid):btc(n.valueSats)));
   g.append(svg('title',{},side==='transaction'?d.txid:n.address||'Script tanpa alamat'));
   g.addEventListener('click',()=>detail(side,n));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();detail(side,n);}});root.append(g);
  }
  function side(nodes,type,x){nodes.forEach((n,i)=>{const y=(height-nodes.length*76)/2+i*76;edges.append(svg('path',{d:type==='input'?`M 240 ${y+28} C 300 ${y+28}, 290 ${cy}, 330 ${cy}`:`M 510 ${cy} C 550 ${cy}, 550 ${y+28}, 600 ${y+28}`,class:'ti-flow-edge','marker-end':'url(#ti-arrow)'}));makeNode(type,n,x,y);});}
  side(left,'input',20);side(right,'output',600);makeNode('transaction',null,330,cy-28);
  q('#ti-graph-scope').textContent=`Ditampilkan ${left.length}/${d.inputCount} input dan ${right.length}/${d.outputCount} output · Seluruh nilai tersedia pada daftar lengkap · Posisi node ditata untuk keterbacaan.`;
  detail('transaction',null);
 }
 function render(d){
  current=d;results.hidden=false;const kpis=q('#ti-kpis');kpis.replaceChildren();
  for(const [label,value,note]of [['Nilai output',btc(d.totalOutputSats),'Termasuk kemungkinan kembalian'],['Biaya transaksi',btc(d.feeSats),d.coinbase?'Transaksi coinbase':(d.feeSats/d.virtualBytes).toFixed(2)+' sat/vB'],['Struktur UTXO',d.inputCount+' → '+d.outputCount,'Input → output'],['Status blok',d.confirmed?'Dalam blok':'Mempool',d.confirmed?'Blok '+d.blockHeight:'Menunggu konfirmasi']]){const card=el('article');card.append(el('span',label),el('strong',value),el('small',note));kpis.append(card);}
  graph(d);const ledger=q('#ti-ledger-rows');ledger.replaceChildren();
  // Render the full ledger on demand, in bounded pages.
  let shown=0;const entries=[...d.inputs.map(n=>['input',n]),...d.outputs.map(n=>['output',n])];
  function more(){ledger.querySelector('.ti-more')?.remove();const part=entries.slice(shown,shown+50);for(const [side,n]of part){const b=el('button',undefined,'ti-ledger-row');b.type='button';b.append(el('b',(side==='input'?'Input ':'Output ')+n.index),el('span',n.coinbase?'Coinbase':short(n.address)),el('span',btc(n.valueSats)));b.onclick=()=>detail(side,n);ledger.append(b);}shown+=part.length;if(shown<entries.length){const b=el('button','Tampilkan 50 berikutnya','ti-more');b.type='button';b.onclick=more;ledger.append(b);}}
  q('.ti-ledger').ontoggle=()=>{if(q('.ti-ledger').open&&shown===0)more();};if(q('.ti-ledger').open)more();
  q('#ti-source').textContent=d.source+' · Diambil '+new Date(d.retrievedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';q('#ti-explorer').href=d.explorerUrl;
  status.textContent='Transaksi tersedia · Pilih node untuk detail.';section.dataset.state='available';
 }
 async function inspect(value){
  const txid=value.trim().toLowerCase();if(!HASH.test(txid)){status.textContent='Gunakan hash transaksi Bitcoin sepanjang 64 karakter heksadesimal.';return;}
  controller?.abort();controller=new AbortController();const id=++generation;input.value=txid;results.hidden=true;section.dataset.state='loading';status.textContent='Membaca transaksi Bitcoin dari Mempool.space…';form.setAttribute('aria-busy','true');const activeController=controller;const timer=setTimeout(()=>activeController.abort(),15000);
  try{const r=await fetch('/api/bitcoin-transaction?txid='+txid,{signal:controller.signal});const d=await r.json();if(id!==generation)return;if(!r.ok||d.status!=='available'||d.txid!==txid)throw Error(d.code||'SOURCE_UNAVAILABLE');render(d);}catch(e){if(id!==generation)return;section.dataset.state='pending';status.textContent=e.message==='TX_NOT_FOUND'?'Pencarian hash memerlukan kecocokan sumber Bitcoin · Periksa hash atau gunakan sampel BTC.':'Sinkronisasi transaksi memerlukan respons sumber · Pilih Periksa transaksi.';}finally{clearTimeout(timer);if(id===generation)form.removeAttribute('aria-busy');}
 }
 function sample(){const card=document.querySelector('#live-card-BTC');if(card?.getAttribute('aria-pressed')!=='true')return null;const ids=[...document.querySelectorAll('#live-transactions button')].map(b=>b.title).filter(t=>HASH.test(t));return ids[1]||ids[0]||null;}
 document.addEventListener('kriptoaman:inspect-bitcoin',async e=>{const txid=e.detail?.txid;if(typeof txid==='string'&&HASH.test(txid)){await inspect(txid);if(!results.hidden)results.scrollIntoView({behavior:'smooth',block:'start'});}});
 form.onsubmit=e=>{e.preventDefault();inspect(input.value);};q('#ti-sample').onclick=()=>{const id=sample();if(id)inspect(id);else status.textContent='Pilih Bitcoin pada Multichain Live Observatory, lalu gunakan sampel BTC.';};
 anchor.addEventListener('click',e=>{const b=e.target.closest('#live-transactions button');if(b&&HASH.test(b.title)&&document.querySelector('#live-card-BTC')?.getAttribute('aria-pressed')==='true')inspect(b.title);});
 const observer=new MutationObserver(()=>{if(!autoStarted){const id=sample();if(id){autoStarted=true;observer.disconnect();inspect(id);}}});observer.observe(anchor,{childList:true,subtree:true});const first=sample();if(first){autoStarted=true;observer.disconnect();inspect(first);}
 window.addEventListener('pagehide',()=>{controller?.abort();observer.disconnect();},{once:true});
}
const anchor=document.querySelector('#live-observations');if(anchor)mount(anchor);else{const observer=new MutationObserver(()=>{const n=document.querySelector('#live-observations');if(n){observer.disconnect();mount(n);}});observer.observe(document.querySelector('main')||document.body,{childList:true,subtree:true});}

