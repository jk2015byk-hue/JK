/* ---------- form fill / route ---------- */
function fillInputs(){
 const fmt=(c)=>c?LANG==='ko'?c+' · '+ap(c).ko:c+' · '+ap(c).en:'';
 $('#fromInput').value=fmt(state.from);
 $('#toInput').value=fmt(state.to);
 $('#tpInput').value=fmt(state.to);
 $('#htInput').value=fmt(state.to);
 $('#plInput').value=fmt(state.to);
 $('#wlFrom').value=state.from||'';
 $('#wlTo').value=state.to||'';
 $('#depDate').value=state.dep; $('#retDate').value=state.ret;
 $('#retWrap').style.display=state.trip==='RT'?'':'none';
 $$('#tripSeg button').forEach(b=>b.classList.toggle('on',b.dataset.trip===state.trip));
 $('#adultSel').value=String(state.adults);
 $('#cabinSel').value=state.cabin;
 $('#stopSel').value=state.stops;
 $('#autoSel').value=String(state.autoMin);
 $('#targetInput').value=state.target?nf(state.target):'';
 $('#notifyChk').checked=!!state.notify;
 $('#amId').value=state.am.id; $('#amSecret').value=state.am.secret;
 $('#amEnv').value=state.am.env; $('#amCur').value=state.am.cur;
 $('#planStart').value=state.planStart||state.dep;
 $$('#styleSeg button').forEach(b=>b.classList.toggle('on',b.dataset.style===state.style));
 $$('#lccSeg button').forEach(b=>b.classList.toggle('on',b.dataset.lcc===state.lccMode));
 $$('#dealSeg button').forEach(b=>b.classList.toggle('on',b.dataset.deal===state.dealFilter));
 const nights=Math.max(0,Math.round((new Date(state.ret)-new Date(state.dep))/864e5));
 $('#routeInfo').textContent=`${state.from} → ${state.to} · ${state.trip==='RT'?L(nights+'박 '+(nights+1)+'일',''+nights+' nights'):L('편도','one way')}`;
 updateModeNotice();
}
function setModeNotice(){
 const has=!!(state.am.id&&state.am.secret);
 let html;
 if(state.sample&&state.results.length){
  html=`<div class="notice sample" style="margin:0"><b>${L('샘플 시뮬레이션 데이터 (실제 요금 아님)','SAMPLE simulation data (not a real fare)')}</b> — ${L('거리 기반으로 만든 가상 결과입니다. 실제 최저가는 아래 비교 사이트나 Amadeus 키로 확인하세요.','Generated from distance, not real inventory. Check real fares via the comparison sites or your Amadeus key.')}</div>`;
 }else if(has){
  html=`<div class="notice ok" style="margin:0"><b>${L('모드 A 준비됨','Mode A ready')}</b> — ${L('Amadeus '+state.am.env+' 환경 키로 실제 요금을 조회합니다. 자동 업데이트 '+state.autoMin+'분.','Querying real fares with your Amadeus '+state.am.env+' key. Auto-refresh '+state.autoMin+' min.')}</div>`;
 }else{
  html=`<div class="notice warn" style="margin:0"><b>${L('모드 B (키 없음)','Mode B (no key)')}</b> — ${L('앱이 요금을 지어내지 않습니다. 조건이 담긴 비교 사이트 링크로 실제 최저가를 확인하세요. 실시간 자동 스캔은 설정에서 Amadeus 무료 키를 넣으면 켜집니다.','This app never invents fares. Use the deep links with your exact search. Add a free Amadeus key in Settings to enable live auto-scan.')}</div>`;
 }
 const el=$('#modeNotice'); if(el) el.innerHTML=html;
 const tag=$('#amTag'); if(tag){tag.textContent=has?state.am.env.toUpperCase():'NO KEY';tag.className='tag'+(has?'':' gold')}
}
function updateModeNotice(){ setModeNotice(); }

/* ---------- LCC filter ---------- */
function renderLCC(){
 const box=$('#lccChips');
 box.innerHTML=LCC_CODES.map(c=>{
  const a=AIRLINES[c],on=state.lccOn.has(c);
  return `<button class="chip ${on?'on':'off'}" data-lcc="${c}"><span class="k">${c}</span><span>${esc(L(a.n,a.e))}</span><span class="tick">${on?'✓':''}</span></button>`;
 }).join('');
 $('#lccCountTag').textContent=state.lccMode==='all'?L('전체','ALL'):state.lccMode==='lcc'?L('LCC만','LCC only'):L('LCC 제외','No LCC');
 $$('#lccSeg button').forEach(b=>b.classList.toggle('on',b.dataset.lcc===state.lccMode));
}
$('#lccChips').addEventListener('click',e=>{
 const b=e.target.closest('button[data-lcc]'); if(!b)return;
 const c=b.dataset.lcc;
 if(state.lccOn.has(c))state.lccOn.delete(c); else state.lccOn.add(c);
 renderLCC(); applyFilter(); save();
});
$('#lccSeg').addEventListener('click',e=>{const b=e.target.closest('button[data-lcc]');if(!b)return;state.lccMode=b.dataset.lcc;renderLCC();applyFilter();save()});
$('#lccAllBtn').onclick=()=>{state.lccOn=new Set(LCC_CODES);renderLCC();applyFilter();save()};
$('#lccNoneBtn').onclick=()=>{state.lccOn=new Set();renderLCC();applyFilter();save()};

function allowCarrier(code){
 const al=AIRLINES[code];
 const isL=al?al.t==='LCC':LCC_CODES.includes(code);
 if(state.lccMode==='fsc') return !isL;
 if(state.lccMode==='lcc') return isL&&state.lccOn.has(code);
 return !isL||state.lccOn.has(code);
}
function filtered(list){ return list.filter(o=>allowCarrier(o.carrier)) }

/* ---------- Amadeus ---------- */
class AmErr extends Error{constructor(msg,status,payload){super(msg);this.status=status;this.payload=payload}}
async function amToken(force){
 const s=state.am;
 if(!s.id||!s.secret) throw new AmErr('NO_KEY');
 const host=AM_HOST[s.env]||AM_HOST.test;
 if(!force&&token.tk&&token.host===host&&token.id===s.id&&token.exp>Date.now()+30000) return token.tk;
 let r,j;
 try{
  r=await fetch(host+'/v1/security/oauth2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({grant_type:'client_credentials',client_id:s.id,client_secret:s.secret}).toString()});
  j=await r.json().catch(()=>({}));
 }catch(e){ throw new AmErr('NETWORK'); }
 if(!r.ok){ throw new AmErr((j.errors&&j.errors[0]&&(j.errors[0].detail||j.errors[0].title))||('HTTP '+r.status),r.status,j); }
 token={tk:j.access_token,exp:Date.now()+(j.expires_in||1799)*1000,host,id:s.id};
 return token.tk;
}
function searchBody(o,d,dep,ret,ad,cabin,nonstop,cur){
 const ods=[{id:'1',originLocationCode:o,destinationLocationCode:d,departureDateTimeRange:{date:dep}}];
 if(ret) ods.push({id:'2',originLocationCode:d,destinationLocationCode:o,departureDateTimeRange:{date:ret}});
 const sc={maxFlightOffers:30};
 const fl={};
 fl.cabinRestrictions=[{cabin,coverage:'MOST_SEGMENTS',originDestinationIds:ods.map(x=>x.id)}];
 if(nonstop==='0') fl.connectionRestriction={maxNumberOfConnections:0};
 sc.flightFilters=fl;
 return {currencyCode:cur,originDestinations:ods,
  travelers:Array.from({length:ad},(_,i)=>({id:String(i+1),travelerType:'ADULT'})),
  sources:['GDS'],searchCriteria:sc};
}
function parseOffers(j){
 return (j&&j.data||[]).map(o=>{
  const it=o.itineraries||[], out=(it[0]&&it[0].segments)||[], back=(it[1]&&it[1].segments)||[];
  const seg=out[0]||{}, last=out[out.length-1]||{}, bseg=back[0]||{}, blast=back[back.length-1]||{};
  const carriers=[...new Set(it.reduce((a,x)=>a.concat((x.segments||[]).map(s=>s.carrierCode)),[]))];
  return {id:o.id,carrier:(o.validatingAirlineCodes&&o.validatingAirlineCodes[0])||seg.carrierCode||'',carriers,
   price:Number(o.price&&(o.price.grandTotal||o.price.total))||0,cur:(o.price&&o.price.currency)||state.am.cur,
   seats:o.numberOfBookableSeats,
   out:{dep:seg.departure&&seg.departure.at,arr:last.arrival&&last.arrival.at,stops:Math.max(0,out.length-1),
    fn:out.map(s=>s.carrierCode+s.flightNumber).join(' '),from:seg.departure&&seg.departure.iataCode,to:last.arrival&&last.arrival.iataCode,dur:isoDur(it[0]&&it[0].duration)},
   back:back.length?{dep:bseg.departure&&bseg.departure.at,arr:blast.arrival&&blast.arrival.at,stops:Math.max(0,back.length-1),dur:isoDur(it[1]&&it[1].duration),fn:back.map(s=>s.carrierCode+s.flightNumber).join(' ')}:null};
 }).filter(o=>o.price>0);
}
async function amSearch(from,to,dep,ret,ad,cabin,nonstop,cur){
 const host=AM_HOST[state.am.env]||AM_HOST.test;
 const tk=await amToken();
 let r,j;
 try{
  r=await fetch(host+'/v2/shopping/flight-offers?max=30',{method:'POST',
   headers:{'Authorization':'Bearer '+tk,'Content-Type':'application/vnd.amadeus+json','Accept':'application/vnd.amadeus+json'},
   body:JSON.stringify(searchBody(from,to,dep,ret,ad,cabin,nonstop,cur))});
  j=await r.json().catch(()=>({}));
 }catch(e){ throw new AmErr('NETWORK'); }
 if(!r.ok){ throw new AmErr((j.errors&&j.errors[0]&&(j.errors[0].detail||j.errors[0].title))||('HTTP '+r.status),r.status,j); }
 return parseOffers(j);
}
const hasKey=()=>!!(state.am.id&&state.am.secret);
function amErrText(e){
 if(!e||e.message==='NO_KEY') return L('Amadeus 키가 없습니다. 설정에서 무료 키를 넣거나 비교 사이트 링크를 쓰세요.','No Amadeus key. Add a free key in Settings or use the comparison links.');
 if(e.message==='NETWORK') return L('네트워크 오류로 응답을 받지 못했습니다. 브라우저·네트워크를 확인하고 다시 시도하세요. (사내망·해외 IP 차단 시 Amadeus가 막을 수 있습니다)','Network error. Check your connection and retry (Amadeus may block some corporate/VPN IPs).');
 const s=e.status?('HTTP '+e.status+': '):'';
 let hint='';
 if(e.status===401) hint=L(' — 키/환경이 맞는지 확인하세요(테스트 키는 테스트 환경에).',' — check the key matches the environment.');
 if(e.status===403||e.status===410) hint=L(' — Amadeus가 이 네트워크를 차단했을 수 있습니다. 모바일 데이터로 시도하거나 모드 B를 쓰세요.',' — Amadeus may be blocking this network. Try mobile data or Mode B.');
 if(e.status===429) hint=L(' — 월/분당 호출 한도를 넘었습니다. 자동 업데이트 주기를 늘리세요.',' — quota exceeded. Slow down auto-refresh.');
 return s+(e.message||'')+hint;
}
function routeKey(o=state.from,d=state.to,dep=state.dep,ret=state.ret,ad=state.adults,cb=state.cabin,st=state.stops){
 return [o,d,dep,state.trip==='RT'?ret:'',ad,cb,st].join('|');
}
function setBusy(b,label){
 const btn=$('#scanBtn');
 if(!btn)return;
 btn.disabled=b;
 btn.innerHTML=b?`<span class="spin"></span> ${L('스캔 중…','Scanning…')}`:`<span>${esc(t('scan'))}</span>`;
 const sb=$('#sampleBtn'); if(sb) sb.disabled=b;
}

/* ---------- scanning ---------- */
let scanTimer=null, tickTimer=null, nextAt=0, busy=false;
async function runScan(opts={}){
 if(busy) return;
 if(!hasKey()){ banner(L('Amadeus 키가 없어 실시간 스캔을 할 수 없습니다. 설정에서 키를 넣거나 <b>샘플</b>·비교 사이트를 쓰세요.','No Amadeus key, so live scan is unavailable. Add one in Settings, or use <b>sample</b> / comparison links.'),'info'); setModeNotice(); renderResults(); return; }
 busy=true; setBusy(true);
 try{
  const list=await amSearch(state.from,state.to,state.dep,state.trip==='RT'?state.ret:'',state.adults,state.cabin,state.stops,state.am.cur);
  applyResult(list,false,'amadeus');
  if(!list.length) banner(L('이 조건의 요금이 없습니다. 날짜·직항 조건을 바꿔 보세요.','No fares for this search. Try other dates or allow stops.'),'info');
 }catch(e){
  banner(esc(amErrText(e)),'bad',7000);
  const el=$('#resList'); if(el&&!state.results.length) el.innerHTML=`<div class="emptypad">${esc(amErrText(e))}</div>`;
 }finally{ busy=false; setBusy(false); scheduleNext(); }
}
function applyResult(list,sample,source){
 const key=routeKey();
 const prevMap=state.prev[key]||{};
 const nextMap={};
 list.forEach((o,i)=>{ o.key=o.carrier+'|'+(o.out.dep||'')+'|'+(o.out.fn||''); nextMap[o.key]=o.price; if(prevMap[o.key]) o.delta=o.price-prevMap[o.key]; });
 state.prev[key]=nextMap;
 state.results=list; state.sample=sample; state.source=source; state.updated=Date.now();
 if(list.length){
  const filteredList=filtered(list);
  const best=filteredList.length?Math.min(...filteredList.map(o=>o.price)):Math.min(...list.map(o=>o.price));
  const h=state.history[key]||[]; h.push({t:Date.now(),p:best}); state.history[key]=h.slice(-40);
  checkTarget(best,list);
 }
 save(); renderResults(); setModeNotice(); scheduleNext();
}
function applyFilter(){ if(!state.results.length){renderResults();return} renderResults(); }

function checkTarget(best,list){
 const tgt=Number(state.target)||0;
 if(!tgt||!best)return;
 if(best<=tgt){
  const c=cityName(state.to);
  banner(`🎯 ${L('목표가 도달!','Target reached!')} <b>${money(best,state.am.cur)}</b> ≤ ${money(tgt,state.am.cur)} · ${esc(state.from)}→${esc(state.to)} ${esc(c)}`,'good',9000);
  flash('#resCard');
  notify(L('목표가 도달 · ','Target reached · ')+state.from+'→'+state.to, money(best,state.am.cur)+' ≤ '+money(tgt,state.am.cur));
 }
}

function renderResults(){
 const route=`${state.from} ${L(acName(state.from),acName(state.from))} → ${state.to} ${cityName(state.to)}`;
 const span=state.trip==='RT'?`${state.dep} ~ ${state.ret}`:state.dep;
 $('#resRoute').textContent=`${state.from} → ${state.to} · ${span} · ${L('성인','adults')} ${state.adults}`;
 const list=filtered(state.results);
 const best=list.length?Math.min(...list.map(o=>o.price)):0;
 $('#bestPrice').innerHTML=list.length?`${money(best,state.am.cur)}<small>${state.sample?L('샘플','sample'):L('최저가','lowest')}</small>`:'—';
 const src=state.source==='amadeus'?`<span class="badge fscb">AMADEUS ${L('실시간','LIVE')}</span>`:state.sample?`<span class="badge samp">${L('샘플(실제 요금 아님)','SAMPLE (not real)')}</span>`:'<span class="badge">MODE B</span>';
 $('#resSource').innerHTML=src;
 $('#resUpdated').textContent=state.updated?new Date(state.updated).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+L(' 갱신',' updated'):'—';

 const box=$('#resList');
 if(!list.length){
  const msg=state.results.length?L('필터에 맞는 항공편이 없습니다. LCC 필터를 조정해 보세요.','No flights match the filter. Adjust the LCC filter.'):
   hasKey()?L('스캔을 눌러 최저가를 불러오세요.','Press scan to load the lowest fares.'):
   L('키 없이도 아래 비교 사이트 링크로 실제 최저가를 볼 수 있습니다. <b>샘플로 미리보기</b>는 화면 확인용 가상 데이터입니다.','Without a key you can still open the comparison links below. <b>Preview sample</b> shows fictional data for layout only.');
  box.innerHTML=`<div class="emptypad">${msg}</div>`;
  $('#sparkWrap').classList.add('hide');
  return;
 }
 const cur=state.am.cur;
 box.innerHTML=list.slice(0,14).map(o=>{
  const al=AIRLINES[o.carrier];
  const isL=al?al.t==='LCC':false;
  const nm=al?L(al.n,al.e):o.carrier;
  const d=o.delta||0;
  const dcls=d<0?'down':d>0?'up':'flat';
  const dtxt=d?`${d<0?'▼':'▲'} ${money(Math.abs(d),cur)}`:'';
  const per=state.adults>1?`<div class="tiny muted">${L('1인','each')} ${money(o.price/state.adults,cur)}</div>`:'';
  return `<div class="ofrow">
   <div class="airl ${isL?'lcc':''}">${esc(o.carrier||'??')}</div>
   <div class="ofmain">
    <div class="ofname"><b>${esc(nm)}</b> ${isL?'<span class="badge lccb">LCC</span>':'<span class="badge fscb">FSC</span>'} ${state.sample?'<span class="badge samp">'+L('샘플','sample')+'</span>':''} ${o.seats&&o.seats<5?'<span class="badge">'+L('잔여 '+o.seats+'석',''+o.seats+' seats')+'</span>':''}</div>
    <div class="time">${hhmm(o.out.dep)} → ${hhmm(o.out.arr)}${dayShift(o.out.dep,o.out.arr)} <span class="dur">${hm(o.out.dur||durMin(o.out.dep,o.out.arr))}</span> <span class="stop ${o.out.stops?'':'direct'}">${o.out.stops?L(o.out.stops+'회 경유',o.out.stops+' stop'):L('직항','direct')}</span></div>
    ${o.back?`<div class="time">${hhmm(o.back.dep)} → ${hhmm(o.back.arr)} <span class="dur">${hm(o.back.dur)}</span> <span class="stop ${o.back.stops?'':'direct'}">${o.back.stops?L(o.back.stops+'회 경유',o.back.stops+' stop'):L('직항','direct')}</span></div>`:''}
   </div>
   <div class="ofprice"><div class="p num">${money(o.price,cur)}</div><div class="d num ${dcls}">${dtxt}</div>${per}</div>
  </div>`;
 }).join('');

 // sparkline
 const h=(state.history[routeKey()]||[]).slice(-30);
 if(h.length>2){
  const vals=h.map(x=>x.p), mn=Math.min(...vals), mx=Math.max(...vals), rg=Math.max(1,mx-mn);
  const pts=vals.map((v,i)=>`${(i/(vals.length-1))*298+1},${52-((v-mn)/rg)*44}`).join(' ');
  $('#sparkSvg').innerHTML=`<polyline points="${pts}" fill="none" stroke="#4ea8ff" stroke-width="2"/><circle cx="${(vals.length-1)/(vals.length-1)*298+1}" cy="${52-((vals[vals.length-1]-mn)/rg)*44}" r="3" fill="#1fd1a5"/>`;
  $('#sparkWrap').classList.remove('hide');
 } else $('#sparkWrap').classList.add('hide');
}

/* ---------- sample data (clearly fictional) ---------- */
function makeSample(){
 const o=state.from,d=state.to,km=distKm(o,d),seed=hashStr(routeKey())+0.13;
 const cands=Object.keys(AIRLINES).map(k=>({k,...AIRLINES[k]})).filter(a=>a.rg.includes(ap(o).cc)&&a.rg.includes(ap(d).cc));
 const pool=cands.length?cands:Object.keys(AIRLINES).map(k=>({k,...AIRLINES[k]}));
 const lcc=pool.filter(a=>a.t==='LCC'), fsc=pool.filter(a=>a.t==='FSC');
 const base=52000+km*72;
 const dur=Math.round(km/760*60+45);
 const rows=[];
 const pick=(arr,n)=>{const out=[];for(let i=0;i<n&&arr.length;i++){const idx=Math.floor((seed*(i+3.7)*61)%arr.length);out.push(arr.splice(idx,1)[0])}return out};
 const list=[...pick(lcc.slice(),4),...pick(fsc.slice(),3)];
 list.forEach((a,i)=>{
  const r=(Math.sin((seed+i*7.13)*90)+1)/2;
  const factor=(a.t==='LCC'?0.62:1)*(0.82+r*0.5)*(state.cabin==='BUSINESS'?3.2:state.cabin==='PREMIUM_ECONOMY'?1.6:1);
  const price=Math.round((base*factor)/1000)*1000;
  const depMin=6*60+Math.round(r*15)*30;
  const stops=(km>4800&&i%4===0)?1:0;
  const d1=new Date(state.dep+'T00:00:00'); d1.setMinutes(depMin);
  const d2=new Date(d1.getTime()+(dur+(stops?95:0))*60000);
  const pad=n=>String(n).padStart(2,'0');
  const f=s=>`${s.getFullYear()}-${pad(s.getMonth()+1)}-${pad(s.getDate())}T${pad(s.getHours())}:${pad(s.getMinutes())}:00`;
  rows.push({id:'S'+(i+1),carrier:a.k,carriers:[a.k],price:price*state.adults,cur:'KRW',seats:2+Math.round(r*8),
   out:{dep:f(d1),arr:f(d2),stops,dur:dur+(stops?95:0),fn:a.k+(100+i*13),from:o,to:d},
   back:state.trip==='RT'?(()=>{const b1=new Date(state.dep+'T00:00:00');b1.setDate(b1.getDate()+Math.round((new Date(state.ret)-new Date(state.dep))/864e5));b1.setMinutes(depMin+120);const b2=new Date(b1.getTime()+(dur+(stops?95:0))*60000);return {dep:f(b1),arr:f(b2),stops,dur:dur+(stops?95:0),fn:a.k+(200+i*13)}})():null});
 });
 return rows.sort((a,b)=>a.price-b.price);
}
$('#sampleBtn').onclick=()=>{
 const rows=makeSample();
 if(!rows.length){banner(L('샘플을 만들 수 없습니다.','Cannot build sample.'),'bad');return}
 applyResult(rows,true,'sample');
 banner(L('<b>샘플 시뮬레이션 데이터</b>입니다. 실제 요금이 아니며, 진짜 최저가는 아래 비교 사이트에서 확인하세요.','<b>Sample simulation data</b> — not a real fare. Check real prices on the comparison sites below.'),'info',6500);
};

/* ---------- deep links ---------- */
function plainDates(){return {dep:state.dep,ret:state.trip==='RT'?state.ret:''}}
function dlUrl(kind){
 const o=state.from,d=state.to,{dep,ret}=plainDates(),ad=state.adults,ns=state.stops==='0',rt=!!ret;
 const yymmdd=s=>s.slice(2).replace(/-/g,'');
 switch(kind){
  case 'google': return 'https://www.google.com/travel/flights?q='+encodeURIComponent(`Flights to ${d} from ${o} on ${dep}${rt?' through '+ret:''}`)+'&curr=KRW&hl='+(LANG==='ko'?'ko':'en');
  case 'skyscanner': return `https://www.skyscanner.co.kr/transport/flights/${o.toLowerCase()}/${d.toLowerCase()}/${yymmdd(dep)}/${rt?yymmdd(ret)+'/':''}?adultsv2=${ad}&cabinclass=${state.cabin==='ECONOMY'?'economy':state.cabin==='BUSINESS'?'business':'premiumeconomy'}&rtn=${rt?1:0}&preferdirects=${ns?'true':'false'}`;
  case 'naver': return `https://flight.naver.com/flights/international/${o}-${d}-${dep.replace(/-/g,'')}${rt?'/'+d+'-'+o+'-'+ret.replace(/-/g,''):''}?adult=${ad}&child=0&infant=0&fareType=Y&isDirect=${ns}`;
  case 'kayak': return `https://www.kayak.co.kr/flights/${o}-${d}/${dep}${rt?'/'+ret:''}?adults=${ad}&sort=price_a${ns?'&fs=stops=0':''}`;
  case 'momondo': return `https://www.momondo.co.kr/flight-search/${o}-${d}/${dep}${rt?'/'+ret:''}?sort=price_a`;
  case 'trip': return `https://kr.trip.com/flights/showfarefirst?dcity=${o.toLowerCase()}&acity=${d.toLowerCase()}&ddate=${dep}${rt?'&rdate='+ret:''}&triptype=${rt?'rt':'ow'}&class=${state.cabin==='BUSINESS'?'c':'y'}&quantity=${ad}&locale=ko-KR&curr=KRW`;
  case 'kiwi': return `https://www.kiwi.com/ko/search/results/${o.toLowerCase()}/${d.toLowerCase()}/${dep}${rt?'/'+ret:''}?adults=${ad}`;
  case 'expedia': return `https://www.expedia.co.kr/Flights-Search?trip=${rt?'roundtrip':'oneway'}&leg1=from:${o},to:${d},departure:${dep}TANYT&${rt?`leg2=from:${d},to:${o},departure:${ret}TANYT&`:''}passengers=adults:${ad}&mode=search`;
  case 'wego': return `https://www.wego.co.kr/flights/search?from=${o}&to=${d}&departure=${dep}${rt?'&return='+ret:''}&adults=${ad}`;
 }
 return '#';
}
function linkCard(kind,label,sub,cls){
 return `<a class="linkbtn ${cls||''}" href="${esc(dlUrl(kind))}" target="_blank" rel="noopener noreferrer"><span>${esc(label)}<span class="src">${esc(sub||'')}</span></span><span class="arr">↗</span></a>`;
}
function renderDeepLinks(){
 const box=$('#deepLinks'); if(!box)return;
 box.innerHTML=PLATFORMS.filter(p=>p.k!=='naver').slice(0,6).map(p=>linkCard(p.k,p.n,p.d)).join('')+linkCard('naver','네이버 항공권',L('국내 OTA·한국 결제','Korean OTAs'));
}
