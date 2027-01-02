// One task per workspace. Existing visual nodes and event handlers are preserved.
export const WORKSPACE_LINKS=[['overview','Overview'],['market','Markets'],['live-observations','Network'],['transaction-inspector','Inspector'],['research','Research']];
export function workspaceForHash(hash){
 const id=String(hash||'').replace(/^#/,'');
 if(/^(market|market-structure|market-map|trending-intelligence)$/.test(id))return 'markets';
 if(/^(network-activity|live-observations|neural-atlas|atlas-workspace|blockchain-terminal|explorer-workspace|network-observation-details)$/.test(id))return 'network';
 if(/^(transaction-inspector|bitcoin-blockspace)$/.test(id))return 'inspector';
 if(/^(research|intelligence|portfolio|analytics-workspace|advanced-terminal|spatial-workspace)$/.test(id))return 'research';
 return 'overview';
}
function mount(){
 const main=document.querySelector('main'),nav=document.querySelector('.topbar nav');if(!main||!nav)return;
 nav.replaceChildren(...WORKSPACE_LINKS.map(([id,label])=>{const a=document.createElement('a');a.href='#'+id;a.textContent=label;return a;}));
 const routes=[['.reference-hero,.status-strip,#data-status,#signal-radar,#company-banners,#crypto-news,.ecosystem','overview'],['#market,#market-structure,.heatmap-panel,#trending-intelligence','markets'],['#network-activity,#live-observations,#atlas-workspace,#explorer-workspace','network'],['#transaction-inspector','inspector'],['#research,#analytics-workspace,#spatial-workspace','research']];
 const quick=document.querySelector('#network-activity .activity-detail');
 if(quick){const box=document.createElement('details');box.className='network-quick-details visual-information';const summary=document.createElement('summary');summary.textContent='Detail jaringan terpilih';quick.before(box);box.append(summary,quick);}
 let workspace='',mapView=false;
 function marketViews(){const market=document.querySelector('#market'),map=document.querySelector('.heatmap-panel');if(!market||!map)return;
  map.id='market-map';
  if(!document.querySelector('#market-view-control')){const group=document.createElement('div');group.id='market-view-control';group.className='workspace-view-control';group.setAttribute('role','group');group.setAttribute('aria-label','Tampilan pasar');for(const [label,value]of [['Tabel',false],['Peta',true]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.marketView=String(value);b.onclick=()=>{mapView=value;sync();};group.append(b);}market.before(group);}
  market.classList.toggle('market-view-hidden',mapView);map.classList.toggle('market-view-hidden',!mapView);
  document.querySelectorAll('[data-market-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.marketView===String(mapView))));
 }
 function sync(){
  workspace=workspaceForHash(location.hash);document.body.dataset.workspace=workspace;
  for(const [selector,scope]of routes)for(const n of document.querySelectorAll(selector)){n.dataset.workspaceScope=scope;n.classList.toggle('workspace-hidden',scope!==workspace);}
  marketViews();const control=document.querySelector('#market-view-control');if(control)control.classList.toggle('workspace-hidden',workspace!=='markets');
  nav.querySelectorAll('a').forEach(a=>{const active=workspaceForHash(a.hash)===workspace;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 }
 const observer=new MutationObserver(()=>sync());observer.observe(main,{childList:true,subtree:true});
 window.addEventListener('hashchange',()=>{if(location.hash==='#market-map')mapView=true;sync();requestAnimationFrame(()=>{let n;try{n=document.querySelector(location.hash);}catch{}if(n&&!n.classList.contains('workspace-hidden'))n.scrollIntoView({block:'start'});window.dispatchEvent(new Event('resize'));});});
 if(location.hash==='#market-map')mapView=true;sync();window.dispatchEvent(new Event('resize'));
 window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
}
if(typeof document!=='undefined')mount();
// Cross-workspace actions retain their selected transaction and open its inspector.
if(typeof document!=='undefined')document.addEventListener('kriptoaman:inspect-bitcoin',()=>{if(workspaceForHash(location.hash)!=='inspector')location.hash='transaction-inspector';});
if(typeof document!=='undefined')document.addEventListener('click',e=>{const button=e.target.closest('#live-transactions button');if(button&&document.querySelector('#live-card-BTC')?.getAttribute('aria-pressed')==='true'&&/^[a-f0-9]{64}$/i.test(button.title))document.dispatchEvent(new CustomEvent('kriptoaman:inspect-bitcoin',{detail:{txid:button.title}}));},true);

