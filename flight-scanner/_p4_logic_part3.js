/* ---------- airlines / deals / meta / hubs ---------- */
function routeCC(){ const a=ap(state.from),b=ap(state.to); return [a?a.cc:'KR',b?b.cc:'HK'] }
function servingAirlines(){
 const [o,d]=routeCC();
 const all=Object.keys(AIRLINES).map(k=>({k,...AIRLINES[k]}));
 const hit=all.filter(a=>a.rg.includes(o)&&a.rg.includes(d));
 const pool=hit.length?hit:all.filter(a=>a.rg.includes(o)&&['KR','JP','CN','SEA','HK','TW','MO','GU'].some(x=>a.rg.includes(x)));
 const sort=(x,y)=>(x.t===y.t?0:x.t==='LCC'?-1:1);
 return (pool.length?pool:all).slice().sort(sort);
}
function renderDeals(){
 const box=$('#dealList'); if(!box)return;
 $('#dealRouteTag').textContent=`${state.from} → ${state.to}`;
 const list=servingAirlines().filter(a=>state.dealFilter==='all'||a.t===state.dealFilter);
 box.innerHTML=list.map(a=>`<div class="airline">
   <div class="airl ${a.t==='LCC'?'lcc':''}">${a.k}</div>
   <div>
     <div class="nm">${esc(L(a.n,a.e))} <span class="badge ${a.t==='LCC'?'lccb':'fscb'}">${a.t}</span></div>
     <div class="meta">${L(a.t==='LCC'?'저가항공 — 수하물·좌석 별도인 경우 많음':'대형항공사 — 수하물·기내서비스 포함','Low-cost — bags/seats often extra')}</div>
   </div>
   <div class="acts">
     <a class="tinybtn" href="${esc(a.u)}" target="_blank" rel="noopener noreferrer">${L('공식 예매','Book')} ↗</a>
     ${a.ev?`<a class="tinybtn gold" href="${esc(a.ev)}" target="_blank" rel="noopener noreferrer">${L('특가·이벤트','Deals')} ↗</a>`:''}
   </div></div>`).join('')||`<div class="emptypad">${L('이 권역에 표시할 항공사가 없습니다.','No airlines listed for this region.')}</div>`;
}
function renderMeta(){
 const box=$('#metaList'); if(!box)return;
 box.innerHTML=PLATFORMS.map(p=>linkCard(p.k,p.n,p.d)).join('');
}
function renderHubs(){
 const box=$('#hubList'); if(!box)return;
 box.innerHTML=HUBS.map(h=>`<a class="linkbtn solo" href="${esc(h.u)}" target="_blank" rel="noopener noreferrer"><span>${esc(h.n)}<span class="src">${esc(h.d)}</span></span><span class="arr">↗</span></a>`).join('');
}
$('#dealSeg').addEventListener('click',e=>{const b=e.target.closest('button[data-deal]');if(!b)return;state.dealFilter=b.dataset.deal;$$('#dealSeg button').forEach(x=>x.classList.toggle('on',x===b));renderDeals();save()});

/* ---------- watchlist ---------- */
function allowFor(code,mode){
 const al=AIRLINES[code]; const isL=al?al.t==='LCC':LCC_CODES.includes(code);
 if(mode==='fsc')return !isL;
 if(mode==='lcc')return isL;
 return true;
}
function renderWL(){
 const box=$('#wlList'); if(!box)return;
 $('#wlCount').textContent=String(state.wl.length);
 if(!state.wl.length){box.innerHTML=`<div class="tiny muted" style="padding:8px 2px">${L('아직 저장한 알림이 없습니다. 위에서 노선·목표가를 넣고 추가하세요.','No alerts yet. Add a route and target above.')}</div>`;return}
 box.innerHTML=state.wl.map(w=>{
  const last=w.last?money(w.last,'KRW'):'—';
  const hit=w.target&&w.last&&w.last<=w.target;
  const dtxt=w.at?new Date(w.at).toLocaleString('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):L('미확인','not checked');
  return `<div class="wlrow">
   <div><div class="rt">${esc(w.from)} → ${esc(w.to)} <span class="badge ${hit?'best':''}">${hit?L('목표 도달','HIT'):L('추적 중','watching')}</span></div>
   <div class="meta">${L('목표','target')} ${money(w.target,'KRW')} · ${L('최근','last')} <b>${last}</b> · ${L('LCC','LCC')} ${w.lccMode==='all'?'전체':w.lccMode==='lcc'?'만':'제외'} · ${esc(dtxt)}</div></div>
   <div class="acts" style="display:flex;gap:6px">
     <button class="tinybtn" data-wlcheck="${esc(w.id)}">${L('지금 확인','Check')}</button>
     <button class="tinybtn" data-wldel="${esc(w.id)}">✕</button>
   </div></div>`;
 }).join('');
}
$('#wlAddBtn').onclick=()=>{
 const from=(($('#wlFrom').value.match(/[A-Z]{3}/)||[])[0]||state.from);
 const to=(($('#wlTo').value.match(/[A-Z]{3}/)||[])[0]||state.to);
 const target=Number(($('#wlTarget').value||'').replace(/[^0-9]/g,''))||0;
 const lccMode=$('#wlLcc').value;
 if(!ap(from)||!ap(to)||!target){banner(L('출발지·목적지·목표가를 확인하세요.','Check origin, destination and target.'),'bad');return}
 state.wl.push({id:'w'+Date.now(),from,to,dep:state.dep,ret:state.trip==='RT'?state.ret:'',adults:state.adults,cabin:state.cabin,stops:state.stops,target,lccMode,last:0,at:0});
 save();renderWL();banner(L('워치리스트에 추가했습니다.','Added to watchlist.'),'good',2600);
};
$('#wlList').addEventListener('click',async e=>{
 const chk=e.target.closest('[data-wlcheck]'), del=e.target.closest('[data-wldel]');
 if(del){ state.wl=state.wl.filter(x=>x.id!==del.dataset.wldel); save(); renderWL(); return; }
 if(chk){
  const w=state.wl.find(x=>x.id===chk.dataset.wlcheck); if(!w)return;
  if(!hasKey()){banner(L('워치리스트 확인에는 Amadeus 키가 필요합니다.','Checking the watchlist needs an Amadeus key.'),'info');return}
  chk.disabled=true; chk.textContent=L('확인 중…','Checking…');
  try{
   const list=await amSearch(w.from,w.to,w.dep,w.ret,w.adults,w.cabin||'ECONOMY',w.stops||'',state.am.cur);
   const f=list.filter(o=>allowFor(o.carrier,w.lccMode));
   const best=(f.length?f:list).reduce((m,o)=>m&&m<o.price?m:o.price,0);
   w.last=best; w.at=Date.now(); save(); renderWL();
   if(best&&w.target&&best<=w.target){
    banner(`🎯 ${L('워치리스트 목표 도달','Watchlist target hit')} — ${esc(w.from)}→${esc(w.to)} ${money(best,'KRW')}`,'good',9000);
    flash('#wlList');
    notify(L('워치리스트 목표 도달','Watchlist target hit'),`${w.from}→${w.to} ${money(best,'KRW')} ≤ ${money(w.target,'KRW')}`);
   }else banner(`${esc(w.from)}→${esc(w.to)} ${L('최저','lowest')} ${best?money(best,'KRW'):'—'}`,'info',3200);
  }catch(err){ banner(esc(amErrText(err)),'bad',6000); chk.disabled=false; chk.textContent=L('지금 확인','Check'); }
 }
});
async function checkWatchlistAuto(){
 if(!hasKey()||!state.wl.length)return;
 for(const w of state.wl.slice(0,3)){
  try{
   const list=await amSearch(w.from,w.to,w.dep,w.ret,w.adults,w.cabin||'ECONOMY',w.stops||'',state.am.cur);
   const f=list.filter(o=>allowFor(o.carrier,w.lccMode));
   const best=(f.length?f:list).reduce((m,o)=>m&&m<o.price?m:o.price,0);
   const before=w.last; w.last=best; w.at=Date.now();
   if(best&&w.target&&best<=w.target&&(!before||before>w.target)){
    banner(`🎯 ${L('특가 포착','Deal spotted')} — ${esc(w.from)}→${esc(w.to)} <b>${money(best,'KRW')}</b>`,'good',9000);
    flash('#wlList'); notify(L('특가 포착','Deal spotted'),`${w.from}→${w.to} ${money(best,'KRW')}`);
   }
  }catch(e){}
 }
 save(); renderWL();
}

/* ---------- transport ---------- */
function renderTransport(){
 const code=state.to,a=ap(code),c=cityOf(code);
 if(!a||!c){$('#tpList').innerHTML='';return}
 const fare=tp=>{const krw=toKRW(tp.a,tp.c);return tp.c==='KRW'?`${nf(tp.a)}원`:`${money(tp.a,tp.c)}<span class="tiny muted"> ≈ ${nf(krw)}원</span>`};
 $('#tpHead').innerHTML=`<div><div class="big">${esc(a.c)} · ${esc(L(a.ap,a.apE))}</div><div class="tiny muted">→ ${esc(L(c.ko,c.en))} ${esc(L('도심','city centre'))} (${esc(L(c.zone[0],c.zones[0]))})</div></div>`;
 const icons={rail:'🚆',bus:'🚌',taxi:'🚕',car:'🚗',ferry:'⛴️'};
 $('#tpList').innerHTML=a.tp.map(tp=>`<div class="tpopt">
   <div class="h"><div class="ic">${icons[tp.m]||'🚏'}</div><div class="nm">${esc(L(tp.n,tp.e))}</div><div class="fare num">${fare(tp)}</div></div>
   <div class="meta"><span>⏱ ${tp.t}${L('분',' min')}</span><span>${tp.m==='rail'?L('철도','rail'):tp.m==='bus'?L('버스','bus'):tp.m==='taxi'?L('택시','taxi'):tp.m==='car'?L('차량','car'):L('기타','other')}</span></div>
   <div class="note">${esc(L(tp.d,tp.de))}</div>
   <div class="best">👤 ${esc(L(tp.b,tp.be))}</div>
  </div>`).join('');
 const kr=c.cc==='KR';
 const maps=`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a.apE)}&destination=${encodeURIComponent(c.en)}&travelmode=transit`;
 const r2r=`https://www.rome2rio.com/s/${encodeURIComponent(a.apE)}/${encodeURIComponent(c.en)}`;
 $('#tpLinks').innerHTML=
  `<a class="linkbtn" target="_blank" rel="noopener noreferrer" href="${maps}"><span>${L('Google 지도 경로','Google Maps route')}<span class="src">${L('실시간 시간표·요금','live timetable')}</span></span><span class="arr">↗</span></a>`+
  `<a class="linkbtn" target="_blank" rel="noopener noreferrer" href="${r2r}"><span>Rome2Rio<span class="src">${L('대안 경로 비교','compare routes')}</span></span><span class="arr">↗</span></a>`+
  (kr?`<a class="linkbtn" target="_blank" rel="noopener noreferrer" href="https://map.naver.com/p/search/${encodeURIComponent(a.ap)}"><span>${L('네이버 지도','Naver Map')}<span class="src">${L('국내 대중교통','Korean transit')}</span></span><span class="arr">↗</span></a>`:'');

 const p=PAYS[c.cc]||PAYS.KR;
 $('#payCountryTag').textContent=c.cc;
 $('#payList').innerHTML=`
  <div class="payrow"><div class="t">💳 ${L('카드','Cards')}</div><div class="chips">${p.cards.map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div></div>
  <div class="payrow"><div class="t">📱 ${L('모바일 결제','Mobile pay')}</div><div class="chips">${p.mob.map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div></div>
  <div class="payrow"><div class="t">🚇 ${L('교통카드','Transit card')}</div><div class="chips">${p.trans.map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div></div>
  <div class="payrow"><div class="t">💵 ${L('현금','Cash')}</div><div class="chips"><span class="pill">${esc(L(p.cash,p.cashE))}</span></div></div>
  <div class="payrow"><div class="t">🙏 ${L('팁','Tipping')}</div><div class="chips"><span class="pill">${esc(L(p.tip,p.tipE))}</span></div></div>`;
 renderFx();
}
function renderFx(){
 const box=$('#fxBox'); if(!box)return;
 const cur=['USD','CNY','HKD','JPY','TWD','THB','SGD','VND','PHP','MYR','IDR'];
 box.innerHTML=cur.map(c=>`<div><span>${c}</span><b>${c==='VND'?nf(rateOf(c)*1000)+'원/1,000':nf(rateOf(c))+'원</b></div>`).join('');
 $('#fxTag').textContent=state.rates?'LIVE':'APPROX';
 $('#fxNote').textContent=state.rates?L('환율: open.er-api.com (1시간 캐시). 실제 카드 결제는 카드사 환율·수수료가 더해집니다.','Rates from open.er-api.com (hourly). Card issuers add their own spread and fees.'):L('실시간 환율을 불러오지 못해 내장 근사값을 씁니다.','Live rates unavailable; using built-in approximations.');
}
async function loadRates(){
 try{
  const r=await fetch('https://open.er-api.com/v6/latest/KRW',{cache:'no-store'});
  const j=await r.json();
  if(j&&j.rates){
   const o={};
   ['USD','CNY','HKD','MOP','JPY','TWD','THB','SGD','VND','PHP','MYR','IDR'].forEach(c=>{if(j.rates[c])o[c]=1/j.rates[c]});
   state.rates=o; state.ratesAt=j.time_last_update_utc||''; renderFx(); renderTransport(); renderHotel();
  }
 }catch(e){}
}

/* ---------- hotel ---------- */
function nights(){
 const n=Math.round((new Date(state.ret)-new Date(state.dep))/864e5);
 return state.trip==='RT'&&n>0?n:1;
}
function hotelLinks(c){
 const ci=state.dep,co=state.trip==='RT'?state.ret:addDays(new Date(state.dep),1);
 const ad=state.adults,name=encodeURIComponent(c.en);
 return [
  {n:'Agoda',u:`https://www.agoda.com/ko-kr/search?textToSearch=${name}&checkIn=${ci}&checkOut=${co}&adults=${ad}&rooms=1&loss=1`,d:L('아시아 재고·최저가 강함','Strong Asia inventory')},
  {n:'Booking.com',u:`https://www.booking.com/searchresults.ko.html?ss=${name}&checkin=${ci}&checkout=${co}&group_adults=${ad}&no_rooms=1&selected_currency=KRW`,d:L('무료취소 필터·리뷰','Free-cancel filter')},
  {n:'Trip.com',u:`https://kr.trip.com/hotels/list?keyword=${name}&checkin=${ci}&checkout=${co}&adult=${ad}&children=0&crn=1&curr=KRW&locale=ko-KR`,d:L('중화권 재고·묶음 할인','CN inventory & bundles')}
 ];
}
function renderHotel(){
 const c=cityOf(state.to); if(!c)return;
 const n=nights();
 $('#htHead').innerHTML=`<div><div class="big">${esc(L(c.ko,c.en))}</div><div class="tiny muted">${L('추천 숙소 유형 · 1박 요금대','Stay types · nightly range')}</div></div>`;
 $('#htNights').textContent=`${n}${L('박',' nights')} · ${state.dep}${state.trip==='RT'?' → '+state.ret:''} · ${state.adults}${L('인',' pax')}`;
 $('#htList').innerHTML=(c.ht||[]).map(h=>`<div class="tpopt">
   <div class="h"><div class="ic">🏨</div><div class="nm">${esc(L(h.ty,h.te))}</div><div class="fare num">${nf(h.lo)}~${nf(h.hi)}원</div></div>
   <div class="meta"><span>📍 ${esc(L(h.ar,h.ar))}</span><span>${L('1박','per night')}</span></div>
   <div class="note">${esc(h.ex)}</div>
   <div class="best">✳ ${esc(L(h.f,h.fe))}</div>
  </div>`).join('');
 const links=hotelLinks(c);
 $('#htLinks').innerHTML=links.map(l=>`<a class="linkbtn" target="_blank" rel="noopener noreferrer" href="${esc(l.u)}"><span>${esc(l.n)} ${L('최저가','rates')}<span class="src">${esc(l.d)}</span></span><span class="arr">↗</span></a>`).join('')+
  `<a class="linkbtn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/${encodeURIComponent(c.en+' hotels')}"><span>${L('지도에서 보기','Map view')}<span class="src">Google Maps</span></span><span class="arr">↗</span></a>`;
}

/* ---------- itinerary ---------- */
function planDayCount(){
 const n=Number(state.planDays)||0;
 if(n>0)return Math.min(10,Math.max(1,n));
 const d=Math.round((new Date(state.ret)-new Date(state.dep))/864e5);
 return state.trip==='RT'&&d>0?Math.min(10,d+1):3;
}
function syncPlanControls(){
 const sel=$('#planDays');
 if(!sel)return;
 const cur=String(state.planDays||0);
 sel.innerHTML=[0,1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}">${n===0?L('일정에서 자동(항공권 날짜)','Auto from flight dates'):L(n+'일',''+n+' days')}</option>`).join('');
 sel.value=['0','1','2','3','4','5','6','7','8','9','10'].includes(cur)?cur:'0';
 $('#planStart').value=state.planStart||state.dep;
 $('#plDaysTag').textContent=planDayCount()+L('일',' days');
}
function moveBetween(z1,z2,c){
 const d=Math.abs(z1-z2);
 if(d===0) return {mode:L('도보','walk'),min:12,krw:0};
 if(d===1) return {mode:L('지하철/버스','metro/bus'),min:22,krw:toKRW(c.mv.m,c.cc==='KR'?'KRW':c.cc==='JP'?'JPY':c.cc==='CN'?'CNY':c.cc==='HK'?'HKD':c.cc==='TH'?'THB':c.cc==='TW'?'TWD':c.cc==='SG'?'SGD':c.cc==='VN'?'VND':c.cc==='PH'?'PHP':c.cc==='MY'?'MYR':c.cc==='ID'?'IDR':c.cc==='GU'?'USD':'KRW')};
 return {mode:L('택시','taxi'),min:32,krw:toKRW(c.mv.t*2.5,c.cc==='KR'?'KRW':c.cc==='JP'?'JPY':c.cc==='CN'?'CNY':c.cc==='HK'?'HKD':c.cc==='TH'?'THB':c.cc==='TW'?'TWD':c.cc==='SG'?'SGD':c.cc==='VN'?'VND':c.cc==='PH'?'PHP':c.cc==='MY'?'MYR':c.cc==='ID'?'IDR':c.cc==='GU'?'USD':'KRW')};
}
function mapsDir(from,to){
 return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=transit`;
}
function buildPlan(){
 const c=cityOf(state.to); if(!c)return [];
 const days=planDayCount();
 const order={sight:['sight','food','relax','day'],food:['food','sight','relax','day'],relax:['relax','sight','food','day']}[state.style]||['sight','food','relax','day'];
 const spots=(c.sp||[]).map((a,i)=>({i,ko:a[0],en:a[1],z:a[2],min:a[3],cat:a[4],note:a[5],noteE:a[6]}));
 spots.sort((a,b)=>a.z-b.z||order.indexOf(a.cat)-order.indexOf(b.cat));
 const daySpots=[];
 for(let d=0;d<days;d++){
  const n=d===0?1:(d===days-1?(days>1?1:0):3);
  daySpots.push(spots.splice(0,n));
 }
 // 하루라도 남으면 마지막 날에 채움
 if(spots.length&&daySpots.length) daySpots[daySpots.length-1].push(...spots.splice(0,2));
 const out=[];
 const start=state.planStart||state.dep;
 for(let d=0;d<days;d++){
  const date=addDays(new Date(start+'T00:00:00'),d);
  const items=[];
  const ap0=ap(state.to);
  if(d===0){
   const tp=(ap0.tp||[])[0];
   const note=tp?`${L(tp.n,tp.e)} · ${tp.t}${L('분',' min')} · ${tp.c==='KRW'?nf(tp.a)+'원':money(tp.a,tp.c)}`:L('공항에서 숙소까지 이동','Transfer to your hotel');
   items.push({t:'15:00',title:L('공항 도착 → 숙소 체크인','Arrive & check in'),note,move:null});
  }
  let prevZone=null;
  daySpots[d].forEach((s,idx)=>{
   const t=d===0?'18:30':(idx===0?'09:30':idx===1?'12:30':'15:30');
   const mv=prevZone===null?null:moveBetween(prevZone,s.z,c);
   items.push({t,title:L(s.ko,s.en),note:L(s.note,s.noteE),move:mv,maps:prevZone===null?null:null,spot:s});
   prevZone=s.z;
  });
  if(d>0) items[items.length-1]&&(items[items.length-1].dinner=true);
  if(d===days-1&&days>1){
   items.push({t:'17:00',title:L('숙소 → 공항 이동','Head to the airport'),note:L('출발 3시간 전 도착 권장 · 체크인·면세','Arrive 3h before departure'),move:null,air:true});
  }
  out.push({day:d+1,date,items});
 }
 return out;
}
let currentPlan=null;
function planText(plan){
 const c=cityOf(state.to);
 const head=`[${LANG==='ko'?c.ko:c.en} ${plan.length}${L('일',' days')} · ${t('st_'+state.style)}] ${state.from}→${state.to}`;
 return head+'\n'+plan.map(d=>`\nDay ${d.day} (${d.date})\n`+d.items.map(it=>`  ${it.t} ${it.title}${it.note?' — '+it.note:''}${it.move?'  ['+it.move.mode+' '+it.move.min+'분'+(it.move.krw?' '+nf(it.move.krw)+'원':'')+']':''}`).join('\n')).join('\n');
}
function renderPlan(){
 const box=$('#planOut'); if(!box)return;
 if(!currentPlan){return}
 const c=cityOf(state.to);
 $('#plOutTag').textContent=`${state.from}→${state.to}`;
 box.innerHTML=currentPlan.map(d=>`<div class="pday"><h4>Day ${d.day} <span class="d">${d.date} · ${L('권역 묶음 동선','district-grouped route')}</span></h4>
  ${d.items.map((it,i)=>{
    const prev=d.items[i-1];
    const mv=it.move?`<div class="pmove">↳ ${esc(it.move.mode)} ${it.move.min}${L('분',' min')}${it.move.krw?' · '+nf(it.move.krw)+'원':''}${prev&&prev.spot&&it.spot?` · <a href="${esc(mapsDir(L(prev.spot.ko,prev.spot.en),L(it.spot.ko,it.spot.en)))}" target="_blank" rel="noopener noreferrer">${L('지도 경로','map')} ↗</a>`:''}</div>`:'';
    const map=`${it.spot?` · <a href="${esc(mapsDir(L(c.ko,c.en),L(it.spot.ko,it.spot.en)))}" target="_blank" rel="noopener noreferrer">${L('지도','map')} ↗</a>`:''}`;
    return `<div class="pitem"><div class="tm">${it.t}</div><div><div class="ti">${esc(it.title)}</div><div class="nt">${esc(it.note||'')}${it.spot?map:''}</div></div></div>${mv}`;
  }).join('')}
 </div>`).join('');
}
$('#planBtn').onclick=()=>{
 const c=cityOf(state.to);
 if(!c||!c.sp){banner(L('이 목적지의 관광지 데이터가 없습니다. 다른 도시를 선택하세요.','No sight data for this destination.'),'info');return}
 currentPlan=buildPlan(); renderPlan();
 $('#planCard').scrollIntoView({behavior:'smooth',block:'start'});
};
$('#styleSeg').addEventListener('click',e=>{const b=e.target.closest('button[data-style]');if(!b)return;state.style=b.dataset.style;$$('#styleSeg button').forEach(x=>x.classList.toggle('on',x===b));save();if(currentPlan){currentPlan=buildPlan();renderPlan()}});
$('#planDays').onchange=e=>{state.planDays=Number(e.target.value)||0;syncPlanControls();save();if(currentPlan){currentPlan=buildPlan();renderPlan()}};
$('#planStart').onchange=e=>{state.planStart=e.target.value||state.dep;save();if(currentPlan){currentPlan=buildPlan();renderPlan()}};
function planPlain(){ return currentPlan?planText(currentPlan):'' }
async function copyText(txt){
 try{ await navigator.clipboard.writeText(txt); banner(L('일정을 복사했습니다. 메모·카톡에 붙여넣으세요.','Itinerary copied. Paste it anywhere.'),'good',2600); }
 catch(e){
  const ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select();
  try{document.execCommand('copy');banner(L('일정을 복사했습니다.','Copied.'),'good',2600)}catch(e2){banner(L('복사가 차단되었습니다. 길게 눌러 선택해 복사하세요.','Copy blocked. Select the text manually.'),'bad')}
  ta.remove();
 }
}
$('#planCopyBtn').onclick=()=>{ if(!currentPlan){banner(L('먼저 일정표를 만드세요.','Build the itinerary first.'),'info');return} copyText(planPlain()) };
$('#planSaveBtn').onclick=()=>{
 if(!currentPlan){banner(L('먼저 일정표를 만드세요.','Build the itinerary first.'),'info');return}
 const c=cityOf(state.to);
 state.savedPlans.unshift({id:'p'+Date.now(),city:state.to,cityName:L(c.ko,c.en),days:currentPlan.length,style:state.style,start:currentPlan[0].date,text:planPlain()});
 state.savedPlans=state.savedPlans.slice(0,12);
 save(); renderSaved(); banner(L('내 일정에 저장했습니다.','Saved to my itineraries.'),'good',2600);
};
function renderSaved(){
 const box=$('#savedList'); if(!box)return;
 const w=$('#savedWrap');
 if(!state.savedPlans.length){w.classList.add('hide');return}
 w.classList.remove('hide');
 box.innerHTML=state.savedPlans.map(p=>`<div class="wlrow"><div><div class="rt">${esc(p.cityName)} · ${p.days}${L('일','d')}</div><div class="meta">${esc(p.start)} · ${esc(t('st_'+p.style))}</div></div><div class="acts" style="display:flex;gap:6px"><button class="tinybtn" data-pcopy="${p.id}">${L('복사','Copy')}</button><button class="tinybtn" data-pdel="${p.id}">✕</button></div></div>`).join('');
}
$('#savedList').addEventListener('click',e=>{
 const cp=e.target.closest('[data-pcopy]'), dl=e.target.closest('[data-pdel]');
 if(cp){const p=state.savedPlans.find(x=>x.id===cp.dataset.pcopy); if(p) copyText(p.text)}
 if(dl){state.savedPlans=state.savedPlans.filter(x=>x.id!==dl.dataset.pdel);save();renderSaved()}
});
