// Presentation only: retain existing nodes, IDs, handlers, visuals and source labels.
function disclosure(id,title,description,node){
 const box=document.createElement('details');box.id=id;box.className='executive-disclosure';
 const summary=document.createElement('summary'),heading=document.createElement('b'),note=document.createElement('span');heading.textContent=title;note.textContent=description;summary.append(heading,note);box.append(summary);node.before(box);box.append(node);return box;
}
function mount(){
 const dashboard=document.querySelector('.dashboard-grid');if(!dashboard)return;
 // Decorative brand identity: no pointer capture and no changes to the globe.
 const hero=document.querySelector('.reference-hero');
 if(hero&&!hero.querySelector('.ka-brand-watermark')){const mark=document.createElement('div');mark.className='ka-brand-watermark';mark.setAttribute('aria-hidden','true');mark.innerHTML='<img src="/brand/kriptoaman-mark-premium.webp" alt="" width="260" height="290"><span>KRIPTOAMAN</span>';hero.prepend(mark);}

 // Put market intelligence before the detailed chain and transaction workspaces.
 const observations=document.querySelector('#live-observations');if(observations)dashboard.before(observations);
 const models=[...dashboard.children].filter(n=>['intelligence','portfolio'].includes(n.id)||/Risk & Security Center|On-Chain Intelligence/.test(n.querySelector('h2')?.textContent||''));
 if(models.length){const group=document.createElement('div');group.className='executive-model-grid';dashboard.after(group);const box=disclosure('analytics-workspace','Analitik & Portofolio','Model analitik',group);for(const n of models)group.append(n);box.querySelector('summary span').textContent='Model analitik';}
 for(const [selector,id,title,note]of [
  ['#blockchain-terminal','explorer-workspace','Explorer Multichain','Blok · Transaksi'],
  ['#advanced-terminal','spatial-workspace','Spatial Analytics','Model analitik']
 ]){const n=document.querySelector(selector);if(n)disclosure(id,title,note,n);}
 function wrapAtlas(){const atlas=document.querySelector('#neural-atlas');if(atlas&&!atlas.closest('details'))disclosure('atlas-workspace','Neural Atlas 3D','20 jaringan',atlas);return !!atlas;}
 if(!wrapAtlas()){const observer=new MutationObserver(()=>{if(wrapAtlas())observer.disconnect();});observer.observe(document.querySelector('main'),{childList:true});}
 const lanes=document.querySelector('#activity-lanes');if(lanes)disclosure('network-observation-details','Rincian Jaringan','Sumber',lanes);
 function flowViews(){const flow=document.querySelector('.network-flow');if(!flow||flow.querySelector('.executive-view-tabs'))return !!flow;const holo=flow.querySelector('.network-hologram'),map=flow.querySelector('.flow-map');if(!holo||!map)return false;
  const tabs=document.createElement('div');tabs.className='executive-view-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Visual jaringan');
  for(const [label,view]of [['Hologram','hologram'],['Aliran','flow']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.networkView=view;b.setAttribute('aria-pressed',String(view==='hologram'));b.onclick=()=>{holo.hidden=view!=='hologram';map.hidden=view!=='flow';tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));};tabs.append(b);}flow.querySelector('.flow-heading').after(tabs);map.hidden=true;return true;
 }
 if(!flowViews()){const observer=new MutationObserver(()=>{if(flowViews())observer.disconnect();});observer.observe(document.querySelector('#network-activity'),{childList:true,subtree:true});}
 // One compact place to read source coverage, without duplicating provider calls.

 // Compact explanatory copy while keeping source and scope descriptions accessible.
 const globe=document.querySelector('.hero-globe'),help=document.querySelector('#globe-help'),corner=globe?.querySelector('.corner-label');
 if(globe&&(help||corner)){const info=document.createElement('details');info.className='visual-information';info.id='globe-information';const summary=document.createElement('summary');summary.textContent='Sumber & visual';info.append(summary);globe.append(info);if(help)info.append(help);if(corner)info.append(corner);}
 const footnote=document.querySelector('.live-footnote');if(footnote){const info=document.createElement('details');info.className='visual-information';const summary=document.createElement('summary');summary.textContent='Sumber data';footnote.before(info);info.append(summary,footnote);}
 function compactFlowInformation(){const holo=document.querySelector('.network-hologram');const note=holo?.querySelector(':scope > p.flow-caption');if(!note||note.closest('.visual-information'))return !!note;const info=document.createElement('details');info.className='visual-information';const summary=document.createElement('summary');summary.textContent='Detail visual jaringan';note.before(info);info.append(summary,note);return true;}
 if(!compactFlowInformation()){const observer=new MutationObserver(()=>{if(compactFlowInformation())observer.disconnect();});observer.observe(document.querySelector('#network-activity'),{childList:true,subtree:true});}

 const health=document.createElement('section');health.id='data-status';health.className='executive-data-status';health.setAttribute('aria-label','Status data');
 health.innerHTML='<div><span>PASAR</span><b id="executive-market-source">Kraken Spot · Sinkronisasi</b><small id="executive-market-age">Pembaruan 60 detik</small></div><div><span>JARINGAN</span><b id="executive-chain-source"></b><small>Multichain</small></div>';
 document.querySelector('.status-strip').after(health);
 const chain=document.querySelector('#live-summary'),chainStatus=health.querySelector('#executive-chain-source');const updateChain=()=>chainStatus.textContent=chain?.textContent||'Observasi sumber';updateChain();if(chain)new MutationObserver(updateChain).observe(chain,{childList:true,subtree:true,characterData:true});
 let market=window.kriptoamanMarketState||null;function marketStatus(){const tickers=market?.tickers||[],age=market?.retrievedAt?Math.max(0,Math.floor((Date.now()-market.retrievedAt)/1000)):null;const fresh=age!==null&&age<=180&&tickers.length;health.querySelector('#executive-market-source').textContent=fresh?'Kraken Spot · '+tickers.length+'/8 aset':age!==null&&age>180?'Kraken Spot · Snapshot tersimpan':'Kraken Spot · Sinkronisasi sumber';health.querySelector('#executive-market-age').textContent=age===null?'Interval 60 dtk':'Usia '+age+' dtk';health.dataset.marketState=fresh?'current':'pending';const feed=document.querySelector('.ecosystem-items>div:nth-child(2) b');if(feed)feed.textContent=fresh?'Kraken Spot · '+tickers.length+'/8 aset':age!==null&&age>180?'Snapshot · '+age+' detik':'Sinkronisasi Kraken Spot';}
 document.addEventListener('kriptoaman:market-data',e=>{market=e.detail;marketStatus();});marketStatus();const timer=setInterval(marketStatus,10000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
 function reveal(hash){let target;try{target=hash&&document.querySelector(hash);}catch{return;}if(!target)return;for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a)reveal(a.hash);});window.addEventListener('hashchange',()=>reveal(location.hash));reveal(location.hash);
}
mount();


