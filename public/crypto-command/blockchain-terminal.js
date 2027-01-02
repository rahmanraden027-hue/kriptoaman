import {COIN_LOGOS,coinImage} from './coin-branding.js';
import {loadHistory,saveHistory} from './observation-history.js';
import {NETWORK_CATALOG,catalogCoverage,atlasPosition} from './network-catalog.js';
// Session observations only. No synthetic block history, health percentages or throughput.
const NS='http://www.w3.org/2000/svg';
export function rememberBlocks(history,observations){
 const next=Object.fromEntries(Object.entries(history).map(([n,rows])=>[n,[...rows]]));
 for(const [n,d] of Object.entries(observations)){
  if(!d||!['OBSERVED','PARTIAL'].includes(d.status))continue;
  const rows=next[n]??=[];const found=rows.findIndex(x=>x.height===d.height&&x.blockHash===d.blockHash);
  if(found<0)rows.push({...d,ids:[...d.ids]});else if(rows[found].status==='PARTIAL'&&d.status==='OBSERVED')rows[found]={...d,ids:[...d.ids]};
  next[n]=rows.slice(-12);
 }
 return next;
}
// Use observation times, not inferred consecutive blocks or transactions per second.
export function observationSeries(history,codes){
 const series=codes.map(code=>({code,rows:(history[code]||[]).filter(d=>Number.isSafeInteger(d.txCount)&&d.txCount>=0&&Number.isFinite(Date.parse(d.observedAt))).map(d=>({time:Date.parse(d.observedAt),count:d.txCount,height:d.height})).sort((a,b)=>a.time-b.time)}));
 const points=series.flatMap(s=>s.rows);return {series,points:points.length,from:points.length?Math.min(...points.map(p=>p.time)):null,to:points.length?Math.max(...points.map(p=>p.time)):null,max:Math.max(1,...points.map(p=>p.count))};
}
const compact=id=>id.slice(0,9)+'…'+id.slice(-6);
const clock=iso=>new Date(iso).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour12:false});
const svg=(tag,attrs={},text)=>{const el=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el};
export function createBlockchainTerminal(){
 let history={BTC:[],ETH:[],SOL:[]},filter='ALL',last=null,atlas=true,catalogSelected='BTC',chartMode='selected';
 const root=document.querySelector('#blockchain-terminal');if(!root)return()=>{};
 const $=s=>root.querySelector(s),format=n=>n.toLocaleString('id-ID');
 let historyStorage=null,historyOk=false,lastHistory='';try{historyStorage=window.localStorage;const loaded=loadHistory(historyStorage);history=loaded.history;historyOk=loaded.ok}catch{}
 function paintMap({networks,observations,selected,onSelect,statuses={}}){
  const map=$('#chain-topology');map.replaceChildren();
  const defs=svg('defs'),pattern=svg('pattern',{id:'chain-grid',width:48,height:32,patternUnits:'userSpaceOnUse',patternTransform:'skewX(-24)'});pattern.append(svg('path',{d:'M48 0H0V32',fill:'none',stroke:'#23718c',opacity:.23,'stroke-width':.6}));defs.append(pattern);map.append(defs,svg('rect',{x:0,y:0,width:720,height:440,fill:'url(#chain-grid)'}));
  // Faint world silhouette is background artwork, not validator geography.
  const land=svg('g',{fill:'#21738c',opacity:.13});for(const d of ['M65 85 100 52 175 60 200 92 175 125 135 135 120 169 90 130Z','M150 182 197 194 219 248 192 295 171 253Z','M294 93 338 64 390 75 409 105 376 128 343 148 322 119Z','M335 164 385 152 408 201 375 260 344 222Z','M410 78 494 51 600 77 650 116 611 150 554 128 500 173 447 134Z','M563 252 614 240 654 272 611 295Z'])land.append(svg('path',{d}));map.append(land,svg('image',{href:'/brand/kriptoaman-mark-premium.webp',x:225,y:145,width:270,height:270,opacity:.1,'pointer-events':'none'}));
  map.setAttribute('viewBox',atlas?'0 0 720 600':'0 0 720 440');
  if(atlas){
   map.append(svg('ellipse',{cx:360,cy:300,rx:305,ry:252,fill:'none',stroke:'#24576b','stroke-dasharray':'2 8',opacity:.7}));
   const outer=NETWORK_CATALOG.filter(n=>!['BTC','ETH','SOL'].includes(n.code));for(let i=0;i<outer.length;i++){const a=atlasPosition(i,outer.length),b=atlasPosition((i+1)%outer.length,outer.length);map.append(svg('path',{d:`M${a.x} ${a.y}Q360 300 ${b.x} ${b.y}`,fill:'none',stroke:outer[i].color,opacity:.16,'stroke-width':.9,'stroke-dasharray':'3 7'}));}
   outer.forEach((c,i,list)=>{
    const {x,y}=atlasPosition(i,list.length),active=c.code===catalogSelected,d=observations[c.code],configured=Object.hasOwn(networks,c.code),g=svg('g',{'class':'chain-atlas-node',role:'button',tabindex:0,'aria-label':'Pilih jaringan '+c.name,'aria-pressed':active});
    g.append(svg('circle',{cx:x,cy:y,r:active?22:18,fill:active?'#10354b':'#0a1a2a',stroke:active||d?c.color:'#365569','stroke-width':active?2:1}),svg('text',{x,y:y+4,'text-anchor':'middle',fill:c.color,'font-size':10,'font-weight':600},c.code),svg('text',{x,y:y+35,'text-anchor':'middle',fill:active?'#d8ecf5':'#8eaec0','font-size':10},c.name));
    g.append(svg('image',{href:COIN_LOGOS[c.code],x:x-12,y:y-12,width:24,height:24}));
    if(d){for(let j=0;j<3;j++){const a=-Math.PI*.8+j*Math.PI*.3,ex=x+Math.cos(a)*30,ey=y-25+Math.sin(a)*13,path=`M${x} ${y-14}Q${x} ${ey-14} ${ex} ${ey}`;g.append(svg('path',{d:path,fill:'none',stroke:c.color,'stroke-width':1,opacity:.55}));const dot=svg('circle',{r:1.6,fill:c.color,'class':'chain-pulse'});dot.append(svg('animateMotion',{dur:(2.5+j*.4)+'s',repeatCount:'indefinite',path}));g.append(dot);}}

    g.append(svg('text',{x,y:y+47,'text-anchor':'middle',fill:d?c.color:'#6a8ea5','font-size':8},d?'# '+format(d.height):configured?(statuses[c.code]==='RATE_LIMITED'?'Kuota sumber':'Sinkronisasi'):'Tahap integrasi'));
    const choose=()=>{catalogSelected=c.code;if(configured)onSelect(c.code);else render(last)};g.onclick=choose;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}};map.append(g);
   });
   
  }
  const hubs=atlas?{BTC:[245,210],ETH:[475,210],SOL:[360,390]}:{BTC:[155,145],ETH:[555,145],SOL:[355,330]};
  // Source-to-block-to-sample spokes stay within their own observed chain.
  for(const n of ['BTC','ETH','SOL']){
   const d=observations[n],c=networks[n],[x,y]=hubs[n],g=svg('g',{'class':'chain-hub '+(d?'observed':'unavailable'),'style':'--node:'+c.color});
   g.append(svg('ellipse',{cx:x,cy:y+12,rx:79,ry:26,fill:'#081f31',stroke:c.color,'stroke-width':2}),svg('ellipse',{cx:x,cy:y+12,rx:92,ry:32,fill:'none',stroke:c.color,opacity:.35}),svg('ellipse',{cx:x,cy:y+12,rx:101,ry:36,fill:'none',stroke:c.color,opacity:.15}));
   for(let i=0;i<(d?Math.min(d.ids.length,8):0);i++){
    const a=i*Math.PI*2/8,px=x+Math.cos(a)*(atlas?82:105),py=y+Math.sin(a)*(atlas?48:61)-37;
    const path='M'+x+' '+(y-5)+' Q'+((x+px)/2)+' '+(Math.min(y,py)-35)+' '+px+' '+py;
    g.append(svg('path',{d:path,fill:'none',stroke:c.color,'stroke-width':5,opacity:.09}),svg('path',{d:path,fill:'none',stroke:c.color,'stroke-width':1.5,opacity:.7}));
    const dot=svg('circle',{r:2,fill:c.color,'class':'chain-pulse'}),motion=svg('animateMotion',{dur:(2+i*.23)+'s',repeatCount:'indefinite',path});dot.append(motion);g.append(dot);
    const link=svg('a',{href:last.explorerUrl(n,'tx',d.ids[i]),target:'_blank',rel:'noopener noreferrer','aria-label':n+' transaksi '+d.ids[i]});link.append(svg('title',{},d.ids[i]),svg('circle',{cx:px,cy:py,r:4,fill:c.color}));g.append(link);
   }
   if(d){const count=1;for(let i=0;i<count;i++){const bx=x-28+i*23,by=y-52-(i===1?18:0);cube(g,bx,by,c.color);}}
   const action=svg('g',{role:'button',tabindex:0,'aria-label':'Pilih '+c.name,'aria-pressed':selected===n});action.append(svg('rect',{x:x-62,y:y-21,width:124,height:47,rx:9,fill:'#071a2b',stroke:c.color,'stroke-width':selected===n?2:1}),svg('text',{x:x+12,y:y-1,'text-anchor':'middle',fill:c.color,'font-size':atlas?18:21,'font-weight':650},n),svg('text',{x,y:y+15,'text-anchor':'middle',fill:'#a9c9dc','font-size':10},c.name));action.append(svg('image',{href:COIN_LOGOS[n],x:x-53,y:y-13,width:24,height:24}));action.onclick=()=>onSelect(n);action.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(n)}};g.append(action);
   g.append(svg('text',{x,y:y+67,'text-anchor':'middle',fill:d?c.color:'#7f9bac','font-size':11},d?c.unit+' '+format(d.height):'Sinkronisasi'));
   map.append(g);
  }
  map.append(svg('text',{x:355,y:atlas?305:223,'text-anchor':'middle',fill:'#6eaac1','font-size':10,'letter-spacing':2},'MULTICHAIN VISUAL ATLAS'));
 }
 function cube(parent,x,y,color){parent.append(svg('path',{d:`M${x} ${y-10}l14 -7 14 7 -14 7Z`,fill:color,'fill-opacity':.6,stroke:color}),svg('path',{d:`M${x} ${y-10}l14 7v22l-14 -7Z`,fill:'#0b4258',stroke:color}),svg('path',{d:`M${x+14} ${y-3}l14 -7v22l-14 7Z`,fill:color,'fill-opacity':.22,stroke:color}));}
 function render(input){last=input;catalogSelected=input.selected;const {networks,observations,selected,onSelect,explorerUrl,statuses={}}=input;history=rememberBlocks(history,observations);const historyText=JSON.stringify(history);if(historyStorage&&historyText!==lastHistory){historyOk=saveHistory(historyStorage,history);if(historyOk)lastHistory=historyText;}$('#chain-history-status').textContent=historyOk?'Riwayat lokal · 12/jaringan · 30 hari':'Riwayat sesi';const codes=Object.keys(networks),coverage=catalogCoverage(NETWORK_CATALOG,networks,observations);$('#chain-terminal-status').textContent=coverage.total+' JARINGAN · '+coverage.configured+' KONEKTOR · '+coverage.observed+' TERAMATI';$('#chain-clock').textContent=new Date().toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB';
  paintMap(input);
  $('#chain-atlas-mode').setAttribute('aria-pressed',String(atlas));$('#chain-core-mode').setAttribute('aria-pressed',String(!atlas));$('#chain-atlas-mode').onclick=()=>{atlas=true;render(last)};$('#chain-core-mode').onclick=()=>{atlas=false;render(last)};
  const catalog=$('#chain-network-catalog');if(!catalog.children.length)for(const c of NETWORK_CATALOG){const b=document.createElement('button');b.type='button';b.dataset.network=c.code;b.style.setProperty('--node',c.color);const title=document.createElement('b'),name=document.createElement('span'),state=document.createElement('small');title.textContent=c.code;name.textContent=c.name;title.prepend(coinImage(c.code),document.createTextNode(' '));b.append(title,name,state);b.onclick=()=>{catalogSelected=c.code;if(Object.hasOwn(networks,c.code))onSelect(c.code);else render(last)};catalog.append(b)}
  for(const b of catalog.children){const configured=Object.hasOwn(networks,b.dataset.network),d=observations[b.dataset.network];b.setAttribute('aria-pressed',String(b.dataset.network===catalogSelected));b.querySelector('small').textContent=!configured?'Tahap integrasi':!d?(statuses[b.dataset.network]==='RATE_LIMITED'?'Kuota sumber':'Sinkronisasi'):d.status==='PARTIAL'?'Header / slot':d.fallbackUsed?'Teramati · cadangan':'Teramati';}
  const chosen=NETWORK_CATALOG.find(c=>c.code===catalogSelected),connected=Object.hasOwn(networks,catalogSelected),chosenData=observations[catalogSelected];$('#chain-catalog-title').textContent=chosen.name+' · '+chosen.family;$('#chain-catalog-state').textContent=!connected?'Katalog · Tahap integrasi':!chosenData?(statuses[catalogSelected]==='RATE_LIMITED'?'Kuota sumber · Terjadwal':'Sinkronisasi sumber'):chosenData.status==='PARTIAL'?networks[catalogSelected].unit+' · Header/Slot':'Blok · Transaksi · Sumber publik';

  const filters=$('#chain-filters');if(!filters.children.length)for(const n of ['ALL',...codes]){const button=document.createElement('button');button.type='button';button.textContent=n==='ALL'?'Semua':n;button.dataset.chain=n;button.onclick=()=>{filter=n;render(last)};filters.append(button)}for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.chain===filter));
  const stream=$('#chain-stream-body');stream.replaceChildren();let total=0;
  for(const n of codes){const d=observations[n];if(!d||filter!=='ALL'&&filter!==n)continue;for(const id of d.ids.slice(0,filter==='ALL'?4:12)){
   const row=document.createElement('tr');const tm=document.createElement('td');tm.textContent=clock(d.observedAt);const tx=document.createElement('td'),a=document.createElement('a');a.textContent=compact(id);a.title=id;a.href=explorerUrl(n,'tx',id);a.target='_blank';a.rel='noopener noreferrer';tx.append(a);const chain=document.createElement('td');chain.textContent=n;chain.style.color=networks[n].color;const state=document.createElement('td');state.textContent=networks[n].unit==='Checkpoint'?'Checkpoint':n==='XRP'?'Dalam ledger':'Dalam blok';row.append(tm,tx,chain,state);stream.append(row);total++;
  }}if(!total){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=4;cell.textContent='Sinkronisasi transaksi';row.append(cell);stream.append(row)}
  $('#chain-stream-count').textContent=total+' ID ditampilkan · waktu observasi WIB';
  const statusList=$('#chain-statuses');statusList.replaceChildren();for(const n of codes){if(!['BTC','ETH','SOL',selected].includes(n))continue;const d=observations[n],card=document.createElement('button');card.type='button';card.className='chain-status-card';card.style.setProperty('--node',networks[n].color);card.setAttribute('aria-pressed',String(selected===n));const head=document.createElement('b');head.textContent=n+' · '+(!d?(statuses[n]==='RATE_LIMITED'?'Kuota sumber':'Sinkronisasi'):d.status==='PARTIAL'?'Header / slot':'Teramati');const body=document.createElement('span');body.textContent=d?networks[n].unit+' '+format(d.height):'Sinkronisasi observasi';const detail=document.createElement('small');detail.textContent=d?'Respons '+format(d.responseMs)+' ms · '+clock(d.observedAt)+' WIB':networks[n].source;detail.textContent+=(d?.fallbackUsed?' · cadangan':'');card.append(head,body,detail);card.onclick=()=>onSelect(n);statusList.append(card)}
  $('#chain-total-ids').textContent=codes.reduce((sum,n)=>sum+(observations[n]?.ids.length??0),0);$('#chain-total-ids-note').textContent='ID sampel dalam snapshot aktif';
  const timeline=$('#chain-timeline');timeline.replaceChildren();for(const n of codes){const line=document.createElement('div');line.className='chain-timeline-lane';const name=document.createElement('b');name.textContent=n;name.style.color=networks[n].color;name.prepend(coinImage(n),document.createTextNode(' '));line.append(name);const rows=history[n]||[];if(!rows.length){const empty=document.createElement('span');empty.textContent='Sinkronisasi riwayat';line.append(empty)}for(const d of rows){const a=document.createElement('a');a.className='chain-block';a.style.setProperty('--node',networks[n].color);a.dataset.coverage=d.status==='PARTIAL'?'header':'complete';a.dataset.latest=String(d===rows.at(-1));const marker=document.createElement('i'),number=document.createElement('strong'),stamp=document.createElement('small');marker.setAttribute('aria-hidden','true');number.textContent=format(d.height);stamp.textContent=clock(d.observedAt)+' WIB';a.append(marker,number,stamp);a.title=networks[n].unit+' '+d.height+' · '+clock(d.observedAt)+' WIB · '+(d.status==='PARTIAL'?'Header / slot':format(d.txCount)+' transaksi');a.setAttribute('aria-label',a.title);const url=explorerUrl(n,'block',(n==='SOL'||networks[n].blockRef==='height')?d.height:d.blockHash);if(url){a.href=url;a.target='_blank';a.rel='noopener noreferrer';}line.append(a)}timeline.append(line)}
  const chart=$('#chain-observation-chart'),chartBox=chart.closest('.chain-chart-box');let toolbar=chartBox.querySelector('.chain-chart-controls');
  if(!toolbar){toolbar=document.createElement('div');toolbar.className='chain-chart-controls';toolbar.innerHTML='<div role="group" aria-label="Cakupan grafik transaksi"><button type="button" data-observation-mode="selected">Terpilih</button><button type="button" data-observation-mode="all">Semua jaringan</button></div><b data-observation-label></b>';chart.before(toolbar);for(const b of toolbar.querySelectorAll('button'))b.onclick=()=>{chartMode=b.dataset.observationMode;render(last);};}
  for(const b of toolbar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.observationMode===chartMode));
  const chartCodes=chartMode==='all'?codes:[selected],series=observationSeries(history,chartCodes);toolbar.querySelector('[data-observation-label]').textContent=chartMode==='all'?series.points+' observasi':selected+' · '+series.points+' observasi';chart.replaceChildren();
  const left=65,right=560,base=160,top=20,x=t=>series.from===series.to?(left+right)/2:left+(t-series.from)/(series.to-series.from)*(right-left),y=c=>base-c/series.max*(base-top);
  for(let j=0;j<=4;j++){const yy=base-j*(base-top)/4;chart.append(svg('path',{d:`M${left} ${yy}H${right}`,stroke:'#23475a','stroke-width':.7}),svg('text',{x:left-8,y:yy+4,fill:'#a2bbcb','font-size':12,'text-anchor':'end'},format(Math.round(series.max*j/4))))}
  if(series.points){for(let j=0;j<=3;j++){const t=series.from+(series.to-series.from)*j/3;if(series.from===series.to&&j!==1)continue;const xx=x(t);chart.append(svg('path',{d:`M${xx} ${top}V${base}`,stroke:'#203a4c','stroke-width':.7,'stroke-dasharray':'3 4'}),svg('text',{x:xx,y:180,fill:'#91aebf','font-size':10,'text-anchor':j===0?'start':j===3?'end':'middle'},new Date(t).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})));}}
  for(const {code,rows} of series.series){const color=networks[code].color,path=rows.map(p=>[x(p.time),y(p.count)]);if(path.length>1){const pts=path.map(p=>p.join(',')).join(' ');chart.append(svg('polyline',{points:pts,fill:'none',stroke:color,'stroke-width':6,opacity:.12}),svg('polyline',{points:pts,fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));}
   for(let i=0;i<path.length;i++){const p=path[i],dot=svg('circle',{cx:p[0],cy:p[1],r:i===path.length-1?4.4:3.2,fill:color,stroke:'#071725','stroke-width':1});dot.append(svg('title',{},code+' · '+format(rows[i].count)+' transaksi · '+format(rows[i].height)+' · '+clock(rows[i].time)+' WIB'));chart.append(dot);}
  }
  if(!series.points)chart.append(svg('text',{x:312,y:92,'text-anchor':'middle',fill:'#adc7d4','font-size':13},'Menunggu observasi transaksi'));
  $('#chain-chart-note').textContent=(chartMode==='all'?'Semua jaringan':selected)+' · '+series.points+' observasi tersimpan · waktu WIB · bukan TPS';

 }
 return render;
}



