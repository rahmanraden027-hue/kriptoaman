import {renderNetworkFlow} from './network-flow.js';
import {coinImage} from './coin-branding.js';
import {renderIntelligenceLab} from './intelligence-lab.js';
// A view of the existing validated observations; no additional requests or synthetic metrics.
export function activityMetrics(observation,now=Date.now()){
 if(!observation||!['OBSERVED','PARTIAL'].includes(observation.status))return null;
 const age=now-Date.parse(observation.observedAt);
 if(!Number.isFinite(age)||age< -30000||age>=120000)return null;
 return {height:observation.height,count:Number.isSafeInteger(observation.txCount)?observation.txCount:null,samples:observation.ids.length,responseMs:observation.responseMs,age:Math.max(0,Math.floor(age/1000)),partial:observation.status==='PARTIAL'};
}
export function renderNetworkActivity({networks,observations,selected,onSelect,explorerUrl,now=Date.now()}){
 const panel=document.querySelector('#network-activity');if(!panel)return;
 const $=s=>panel.querySelector(s),format=n=>n.toLocaleString('id-ID'),codes=Object.keys(networks),valid=Object.fromEntries(codes.map(n=>[n,activityMetrics(observations[n],now)]));
 $('#activity-coverage').textContent=codes.filter(n=>valid[n]).length+' / '+codes.length+' TERAMATI';
 renderNetworkFlow({panel,codes,networks,observations,valid,selected,onSelect});
 const lanes=$('#activity-lanes');
 // Retain DOM focus and running CSS animations between data refreshes.
 for(const n of codes){let button=lanes.querySelector('[data-network="'+n+'"]');if(!button){button=document.createElement('button');button.type='button';button.dataset.network=n;button.innerHTML='<span class="activity-lane-top"><b></b><small></small></span><span class="activity-route"><span><i></i>Provider</span><span><i></i><em></em></span><span><i></i><em></em></span></span>';lanes.append(button)}
  const d=valid[n],config=networks[n];button.className='activity-lane '+(!d?'unavailable':d.partial?'partial':'observed');button.style.setProperty('--chain',config.color);button.setAttribute('aria-pressed',String(selected===n));const title=button.querySelector('b');title.replaceChildren(coinImage(n),document.createTextNode(' '+n));button.querySelector('small').textContent=!d?'Sinkronisasi':d.partial?'Header / slot':'Blok & transaksi';const captions=button.querySelectorAll('em');captions[0].textContent=d?format(d.height):config.unit;captions[1].textContent=d&&!d.partial?d.samples+' ID sampel':'Sinkronisasi';captions.forEach(x=>x.style.fontStyle='normal');button.onclick=()=>onSelect(n);
 }
 const d=valid[selected],raw=observations[selected],c=networks[selected];$('#activity-chain').textContent=c.name;$('#activity-state').textContent=!d?'Sinkronisasi':d.partial?'Cakupan header / slot':'Teramati';$('#activity-height-label').textContent=c.unit;$('#activity-height').textContent=d?format(d.height):'—';$('#activity-count').textContent=d&&d.count!==null?format(d.count):'—';$('#activity-response').textContent=d?format(d.responseMs)+' ms':'—';$('#activity-age').textContent=d?d.age+' detik':'—';$('#activity-observed').textContent=d?'Observasi '+new Date(raw.observedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour12:false})+' WIB':'Sinkronisasi';$('#activity-source').textContent=d?raw.source+(raw.fallbackUsed?' · cadangan':''):c.source;$('#activity-source').href=d?raw.sourceUrl:c.url;
 const url=d?explorerUrl(selected,'block',selected==='SOL'||c.blockRef==='height'?raw.height:raw.blockHash):null;$('#activity-explorer').hidden=!url;if(url)$('#activity-explorer').href=url;else $('#activity-explorer').removeAttribute('href');
 $('#activity-note').textContent=d?.partial?c.unit+' · Header/Slot':'Sumber → blok → transaksi · 60 detik';
 // Add the approved Lab tabs to this same Network workspace, reusing its validated observations.
 try{renderIntelligenceLab({panel,observations,explorerUrl,now});}catch(error){console.warn('Intelligence Lab: render unavailable',error);const lab=panel.querySelector('#intelligence-lab');if(lab)lab.dataset.state='unavailable';}
}



