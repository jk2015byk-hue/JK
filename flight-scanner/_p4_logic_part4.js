/* ---------- destination sync ---------- */
function setDest(code){
 if(!ap(code))return;
 state.to=code;
 if(state.trip==='RT'&&state.ret<state.dep) state.ret=addDays(new Date(state.dep),3);
 save(); fillInputs(); renderTransport(); renderHotel(); renderDeals(); syncPlanControls(); renderMeta(); renderHubs();
 currentPlan=null; renderPlan();
}
function setOrigin(code){ if(!ap(code))return; state.from=code; save(); fillInputs(); renderDeals(); renderDeepLinks(); }

/* ---------- bindings ---------- */
function bind(){
 combo($('#fromInput'),$('#fromAc'),setOrigin);
 combo($('#toInput'),$('#toAc'),c=>{ setDest(c); renderDeepLinks(); });
 combo($('#tpInput'),$('#tpAc'),setDest);
 combo($('#htInput'),$('#htAc'),setDest);
 combo($('#plInput'),$('#plAc'),setDest);
 combo($('#wlFrom'),$('#wlFromAc'),c=>{state.wlFrom=c;$('#wlFrom').value=c});
 combo($('#wlTo'),$('#wlToAc'),c=>{state.wlTo=c;$('#wlTo').value=c});

 $('#swapBtn').onclick=()=>{ const a=state.from;state.from=state.to;state.to=a;save();fillInputs();renderTransport();renderHotel();renderDeals();renderDeepLinks();syncPlanControls() };
 $('#tripSeg').addEventListener('click',e=>{const b=e.target.closest('button[data-trip]');if(!b)return;state.trip=b.dataset.trip;save();fillInputs()});
 $('#depDate').onchange=e=>{state.dep=e.target.value||state.dep;if(state.ret<state.dep)state.ret=state.dep;state.planStart=state.dep;save();fillInputs();renderHotel();syncPlanControls()};
 $('#retDate').onchange=e=>{state.ret=e.target.value||state.ret;save();fillInputs();renderHotel();syncPlanControls()};
 $('#adultSel').onchange=e=>{state.adults=Number(e.target.value)||1;save();fillInputs();renderHotel()};
 $('#cabinSel').onchange=e=>{state.cabin=e.target.value;save();fillInputs()};
 $('#stopSel').onchange=e=>{state.stops=e.target.value;save();fillInputs()};
 $('#autoSel').onchange=e=>{state.autoMin=Number(e.target.value)||0;save();scheduleNext();fillInputs()};
 $('#scanBtn').onclick=()=>runScan();
 $('#targetSaveBtn').onclick=()=>{
  state.target=Number(($('#targetInput').value||'').replace(/[^0-9]/g,''))||0;
  state.notify=$('#notifyChk').checked;
  save(); fillInputs(); setModeNotice();
  banner(state.target?`${L('목표가','Target')} ${money(state.target,'KRW')} ${L('저장','saved')}`:L('목표가를 지웠습니다.','Target cleared'),'good',2400);
  if(state.results.length){const f=filtered(state.results);if(f.length)checkTarget(Math.min(...f.map(o=>o.price)),f)}
 };
 $('#notifyChk').onchange=e=>{state.notify=e.target.checked;save()};

 $('#amSaveBtn').onclick=()=>{
  state.am={id:$('#amId').value.trim(),secret:$('#amSecret').value.trim(),env:$('#amEnv').value,cur:$('#amCur').value};
  token={tk:'',exp:0,host:'',id:''}; save(); setModeNotice();
  banner(hasKey()?L('키를 저장했습니다. 이제 실시간 스캔이 가능합니다.','Keys saved. Live scan is available.'):L('키를 지웠습니다. 모드 B로 동작합니다.','Keys cleared. Running in Mode B.'),'good',3000);
  renderResults();
 };
 $('#amTestBtn').onclick=async()=>{
  state.am={id:$('#amId').value.trim(),secret:$('#amSecret').value.trim(),env:$('#amEnv').value,cur:$('#amCur').value};
  const box=$('#amStatus'); box.style.display='block'; box.className='notice'; box.textContent=L('연결 확인 중…','Checking connection…');
  if(!hasKey()){box.className='notice bad';box.textContent=L('Client ID와 Secret을 먼저 입력하세요.','Enter Client ID and Secret first.');return}
  try{
   token={tk:'',exp:0,host:'',id:''};
   await amToken(true);
   box.className='notice ok';
   box.innerHTML=`${L('연결 성공','Connected')} — ${L('토큰 발급 OK','token OK')} (${state.am.env})`;
   banner(L('Amadeus 연결 성공','Amadeus connected'),'good',3000);
   save(); setModeNotice();
  }catch(e){
   box.className='notice bad';
   box.innerHTML=`${L('연결 실패','Connection failed')} — ${esc(amErrText(e))}<br><span class="tiny">${L('테스트 키는 "테스트" 환경에, 운영 키는 "운영" 환경에 넣어야 합니다.','Test keys must use the Test environment; production keys the Production environment.')}</span>`;
  }
 };
 $('#amClearBtn').onclick=()=>{ state.am={id:'',secret:'',env:'test',cur:'KRW'}; token={tk:'',exp:0,host:'',id:''}; $('#amId').value='';$('#amSecret').value=''; save(); setModeNotice(); renderResults(); banner(L('키를 삭제했습니다.','Keys deleted.'),'good',2400) };

 $('#notifyPermBtn').onclick=async()=>{
  if(!('Notification' in window)){banner(L('이 브라우저는 알림을 지원하지 않습니다.','Notifications unsupported.'),'bad');return}
  const p=await Notification.requestPermission();
  banner(p==='granted'?L('브라우저 알림이 허용되었습니다.','Notifications allowed.'):L('알림이 차단되었습니다. 브라우저 설정에서 허용하세요.','Notifications blocked. Allow them in browser settings.'),p==='granted'?'good':'bad',3200);
 };
 $('#resetBtn').onclick=()=>{
  if(!confirm(L('저장한 키·스캔 기록·일정·워치리스트를 모두 지웁니다. 계속할까요?','Delete keys, scans, itineraries and watchlist. Continue?')))return;
  try{localStorage.removeItem(LS)}catch(e){}
  location.reload();
 };

 $('#recentChips').addEventListener('click',e=>{
  const b=e.target.closest('button[data-recent]'); if(!b)return;
  const r=state.recent[Number(b.dataset.recent)]; if(!r)return;
  state.from=r.from;state.to=r.to;state.dep=r.dep;state.ret=r.ret||r.dep;state.trip=r.trip||'RT';
  save();fillInputs();renderDeepLinks();renderTransport();renderHotel();renderDeals();
 });
}
function renderRecent(){
 const box=$('#recentChips'); if(!box)return;
 if(!state.recent.length){box.innerHTML='';return}
 box.innerHTML=`<span class="tiny muted" style="align-self:center">${L('최근','Recent')}</span>`+state.recent.map((r,i)=>`<button class="chip" data-recent="${i}"><span class="k">${esc(r.from)}→${esc(r.to)}</span><span class="tiny">${esc((r.dep||'').slice(5))}</span></button>`).join('');
}
function pushRecent(){
 const key=[state.from,state.to,state.dep,state.ret,state.trip].join('|');
 state.recent=[{from:state.from,to:state.to,dep:state.dep,ret:state.ret,trip:state.trip}].concat(state.recent.filter(r=>[r.from,r.to,r.dep,r.ret,r.trip].join('|')!==key)).slice(0,4);
 renderRecent();
}

/* ---------- timer ---------- */
function scheduleNext(){
 nextAt=state.autoMin>0?Date.now()+state.autoMin*60000:0;
 const el=$('#nextScan');
 if(el) el.textContent=nextAt?L('다음 자동 스캔 '+Math.ceil(state.autoMin)+'분 후','next in '+state.autoMin+' min'):L('자동 스캔 꺼짐','auto off');
}
setInterval(()=>{
 const el=$('#nextScan');
 if(nextAt&&el){
  const left=Math.max(0,Math.round((nextAt-Date.now())/1000));
  el.textContent=left>0?L('다음 스캔 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),'next '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')):L('스캔 준비…','scanning…');
 }
 if(nextAt&&Date.now()>=nextAt&&!busy&&!document.hidden&&hasKey()){
  nextAt=Date.now()+state.autoMin*60000;
  runScan(); checkWatchlistAuto();
 }
},1000);

/* ---------- init ---------- */
function init(){
 load();
 if(!ap(state.from))state.from='ICN';
 if(!ap(state.to))state.to='HKG';
 state.planStart=state.planStart||state.dep;
 $('#adultSel').innerHTML=Array.from({length:9},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');
 bind(); applyI18n(); fillInputs();
 renderLCC(); renderDeepLinks(); renderMeta(); renderHubs(); renderDeals(); renderWL(); renderRecent();
 syncPlanControls(); renderSaved();
 if(state.results.length) renderResults(); else renderResults();
 renderTransport(); renderHotel();
 setBusy(false);
 loadRates();
 scheduleNext();
 // 재방문 시 마지막 결과가 있으면 조용히 새로 스캔
 if(hasKey()&&state.results.length){ setTimeout(()=>{ if(!document.hidden) runScan(); },1500); }
}
try{ if('serviceWorker' in navigator && location.protocol==='https:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); } }catch(e){}
document.addEventListener('DOMContentLoaded',init);
