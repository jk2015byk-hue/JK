/* ===== APP LOGIC ===== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS='flightscan.v2';
const AM_HOST={test:'https://test.travel.api.amadeus.com',prod:'https://api.amadeus.com'};
const LCC_CODES=Object.keys(AIRLINES).filter(k=>AIRLINES[k].t==='LCC');
const LL={ICN:[37.46,126.44],GMP:[37.56,126.79],PUS:[35.18,128.94],CJU:[33.51,126.49],ZUH:[22.01,113.38],MFM:[22.15,113.59],HKG:[22.31,113.91],CAN:[23.39,113.30],SZX:[22.64,113.81],PVG:[31.14,121.81],SHA:[31.20,121.34],PEK:[40.08,116.58],PKX:[39.51,116.41],NRT:[35.77,140.39],HND:[35.55,139.78],KIX:[34.43,135.23],FUK:[33.59,130.45],CTS:[42.78,141.69],TPE:[25.08,121.23],TSA:[25.06,121.55],BKK:[13.69,100.75],DMK:[13.91,100.60],SIN:[1.36,103.99],DAD:[16.04,108.20],HAN:[21.22,105.81],SGN:[10.82,106.65],MNL:[14.51,121.02],KUL:[2.75,101.71],DPS:[-8.75,115.17],GUM:[13.48,144.80]};
const AIRPORT_ORDER=['ICN','GMP','PUS','CJU','ZUH','MFM','HKG','CAN','SZX','PVG','SHA','PEK','PKX','NRT','HND','KIX','FUK','CTS','TPE','TSA','BKK','DMK','SIN','DAD','HAN','SGN','MNL','KUL','DPS','GUM'];

/* ---------- i18n ---------- */
const I18N={
 ko:{app_title:'최저가 항공권 스캐너',app_sub:'FLIGHT FARE SCANNER · LCC FILTER · TRIP PLANNER',
  tab_search:'항공권',tab_deals:'항공사·특가',tab_transport:'교통·결제',tab_hotel:'숙박',tab_plan:'일정',tab_settings:'설정',
  rt:'왕복',ow:'편도',from:'출발지',to:'목적지',dep_date:'가는 날',ret_date:'오는 날',adults:'성인',cabin:'좌석 등급',
  cb_eco:'이코노미',cb_prem:'프리미엄',cb_biz:'비즈니스',cb_first:'퍼스트',stops:'경유',st_any:'전체',st_direct:'직항만',
  scan:'실시간 최저가 스캔',sample:'샘플로 미리보기',auto:'자동 업데이트',auto_off:'수동',airline_filter:'항공사 필터',
  lcc_all:'전체 (FSC+LCC)',lcc_only:'저가항공만',lcc_excl:'LCC 제외',select_all:'LCC 전체 선택',clear_all:'전체 해제',
  alert_h:'목표가 알림',target:'목표가 (KRW)',save:'저장',notify:'화면 알림(앱이 열려 있을 때) 표시',
  spark_title:'스캔한 최저가 추이 (이 기기 기록)',compare_h:'비교 사이트에서 실시간 확인',compare_note:'입력한 조건 그대로 검색되는 링크입니다. 실제 최종 요금은 각 사이트에서 결제 직전에 확인하세요.',
  tp_title:'목적지 교통·예상 요금',dest_label:'목적지 도시/공항',tp_disc:'요금은 2026-12 기준 대표값(1인·일반실)이며, 심야·수하물·통행료에 따라 달라집니다. 출발 전 공식 안내나 지도 링크에서 실시간 확인을 권합니다.',
  tp_list_h:'추천 교통수단 비교',pay_h:'사용 가능 결제수단',fx_h:'환율 참고',
  ht_title:'숙박(호텔·리조트) 추천',ht_disc:'1박 요금대는 2026-12 기준 성수기·비수기 평균의 추정 범위입니다(세금·조식 별도일 수 있음). 실제 요금은 아래 실시간 최저가 링크에서 확인하세요.',
  ht_list_h:'추천 숙소 유형',
  pl_title:'주변 관광지 · 최적 동선 일정표',style:'여행 스타일',st_sight:'핵심 관광',st_food:'미식',st_relax:'휴양·여유',
  trip_days:'여행 일수',start_day:'1일차 날짜',plan_make:'최적 동선 일정표 만들기',plan_copy:'일정 복사',plan_save:'내 일정에 저장',
  pl_disc:'같은 권역(도보권)끼리 묶어 되돌아가는 이동을 줄인 순서입니다. 실제 운영시간·휴무일·예약은 방문 전에 지도/공식 사이트에서 확인하세요.',
  pl_out_h:'일정표',pl_empty:'목적지와 일수를 정하고 <b>일정표 만들기</b>를 누르면 Day 1부터 날짜별 동선이 만들어집니다.',saved_h:'저장한 일정',
  am_h:'Amadeus 무료 API 연결 (모드 A)',am_intro:'내 무료 키를 넣으면 실제 항공사 요금(Flight Offers Search)을 이 앱에서 직접 조회합니다. 키가 없으면 모드 B(비교 사이트 딥링크)만 동작합니다.',
  am_env:'환경',am_test:'테스트(무료·샌드박스)',am_prod:'운영(실제 요금)',am_cur:'표시 통화',am_test_btn:'연결 테스트',am_clear:'키 삭제',
  am_how:'무료 키 발급 방법 (3분)',am_s1:'developers.amadeus.com 접속 → 무료 회원가입',am_s2:'Self-Service → My Self-Service Workspace → Create new app',
  am_s3:'생성된 API Key / API Secret을 위에 붙여넣기 (테스트 키)',am_s4:'실제 요금이 필요하면 앱 상세에서 Move to production 신청 → 운영 키를 "운영" 환경에 입력',
  am_caveat:'테스트 환경은 일부 노선만 샌드박스 데이터가 있고, 월 호출 한도가 있습니다. 운영 무료 티어도 월 한도가 있으니 자동 스캔 주기를 3~5분 이상으로 두세요.',
  am_sec_h:'키 보안 안내',am_sec:'입력한 키는 이 브라우저의 localStorage에만 저장되고 서버로 보내지 않습니다. 다만 브라우저에 저장된 비밀키는 기기를 함께 쓰는 사람이 볼 수 있으니, 공용 기기에서는 쓰지 말고 필요 없으면 "키 삭제"를 누르세요. Amadeus는 브라우저 직접 호출(CORS)을 허용하므로 별도 서버 없이 동작합니다.',
  data_h:'데이터·알림',k_lang:'언어',k_scans:'저장된 스캔 기록',k_saved:'저장한 일정',notify_perm:'브라우저 알림 허용',reset:'모두 초기화',
  about_h:'이 앱은 이렇게 동작합니다',about_mode:'모드 A · 모드 B (정직한 데이터 구분)',
  about_a1:'<b>모드 A</b> — 내 Amadeus 키가 있으면 실제 Flight Offers Search 응답을 그대로 표시합니다. 출처 배지에 "AMADEUS 실시간"이 붙습니다.',
  about_a2:'<b>모드 B</b> — 키가 없으면 Google Flights·Skyscanner·네이버 항공권·카약·트립닷컴으로 조건이 그대로 들어간 링크를 만들어 넘깁니다. 앱은 요금을 지어내지 않습니다.',
  about_a3:'<b>샘플</b> — "샘플로 미리보기"는 거리 기반으로 만든 가상 데이터이며, 화면 곳곳에 "샘플(실제 요금 아님)" 배지가 붙습니다.',
  about_auto:'자동 업데이트의 한계',about_auto_t:'주기 스캔은 이 앱이 화면에 열려 있는 동안만 동작합니다(백그라운드 서버 없음). 앱을 닫으면 멈추고, 다시 열면 저장된 마지막 결과를 보여준 뒤 새로 스캔합니다. 앱 안의 "실시간"은 "내가 설정한 주기로 API를 다시 호출한다"는 뜻입니다.',
  about_price:'표시되는 가격의 기준',about_price_t:'Amadeus 응답의 grandTotal(성인 1인, 세금 포함, 수하물·좌석지정 별도)입니다. 인원이 여러 명이면 1인 요금 × 인원으로 안내합니다. 실제 결제 금액은 항공사·OTA에서 달라질 수 있습니다.',
  about_place:'교통·숙박·일정 데이터',about_place_t:'공항→시내 교통, 숙소 유형, 관광지는 2026-12 기준 대표값을 앱에 내장한 것입니다(실시간 아님). 요금은 추정 범위로 표기하고, 지도·예약 링크로 실제 확인을 안내합니다. 일정 순서는 같은 권역을 묶는 규칙으로 자동 배열합니다.',
  foot1:'항공권 요금은 Amadeus API 응답 또는 각 비교 사이트에서 확인하세요. 이 앱은 예약·결제를 대행하지 않습니다.',
  deal_note_b:'항공사 직접 조회',deal_note:'선택한 노선 권역에 취항하는 항공사를 보여줍니다. 링크는 항공사 공식 예매/이벤트 페이지이며, 운항 여부·운임은 공식 사이트에서 확인하세요.',
  deal_h:'항공사 공식 예매·특가',deal_all:'전체',deal_lcc:'LCC',deal_fsc:'대형항공사',meta_h:'글로벌 메타서치 모든 곳',
  meta_note:'같은 조건으로 각 사이트를 바로 열어 비교합니다. 사이트마다 재고·수수료·표시 통화가 달라 최저가가 다를 수 있습니다.',
  hub_h:'특가 항공권 허브',hub_note:'국내 LCC 대형 특가는 보통 1월(하계 스케줄)과 7월(동계 스케줄)에 열리고, 예고는 시작 1~7일 전입니다. 진에어·에어부산·에어서울은 2027-03-17 통합 진에어 출범 예정이라 이후 특가 방식이 바뀔 수 있습니다.',
  wl_h:'특가·목표가 워치리스트',wl_note:'저장해 두면 앱이 열려 있는 동안 자동 스캔 때마다 함께 확인하고, 목표가 이하가 되면 알림·화면 반짝임으로 알려줍니다. (Amadeus 키 필요)',
  wl_lcc:'LCC 허용',wl_add:'워치리스트에 추가'},
 en:{app_title:'Flight Fare Scanner',app_sub:'REAL-TIME FARES · LCC FILTER · TRIP PLANNER',
  tab_search:'Flights',tab_deals:'Airlines & Deals',tab_transport:'Transport',tab_hotel:'Hotels',tab_plan:'Itinerary',tab_settings:'Settings',
  rt:'Round trip',ow:'One way',from:'From',to:'To',dep_date:'Departure',ret_date:'Return',adults:'Adults',cabin:'Cabin',
  cb_eco:'Economy',cb_prem:'Premium',cb_biz:'Business',cb_first:'First',stops:'Stops',st_any:'Any',st_direct:'Nonstop only',
  scan:'Scan live lowest fares',sample:'Preview sample',auto:'Auto refresh',auto_off:'Manual',airline_filter:'Airline filter',
  lcc_all:'All (FSC+LCC)',lcc_only:'LCC only',lcc_excl:'Exclude LCC',select_all:'Select all LCC',clear_all:'Clear all',
  alert_h:'Target price alert',target:'Target price (KRW)',save:'Save',notify:'Show in-app alert while open',
  spark_title:'Lowest price history (this device)',compare_h:'Check live on comparison sites',compare_note:'These links carry your exact search. Final fares are confirmed at each site\u2019s checkout.',
  tp_title:'Getting to the city · fares',dest_label:'Destination city / airport',tp_disc:'Fares are representative values as of Dec 2026 (per adult, standard). Night surcharges, luggage and tolls vary. Confirm with official info or the map links before you go.',
  tp_list_h:'Transport options compared',pay_h:'Accepted payment methods',fx_h:'Exchange rates',
  ht_title:'Where to stay (hotels & resorts)',ht_disc:'Nightly ranges are estimates for Dec 2026 (season average; taxes/breakfast may be extra). Check live rates with the links below.',
  ht_list_h:'Recommended stay types',
  pl_title:'Nearby sights · optimised itinerary',style:'Travel style',st_sight:'Sightseeing',st_food:'Food',st_relax:'Relaxed',
  trip_days:'Trip length',start_day:'Day 1 date',plan_make:'Build optimised itinerary',plan_copy:'Copy itinerary',plan_save:'Save itinerary',
  pl_disc:'Spots are grouped by district so you do not backtrack. Check opening hours, closing days and reservations before you go.',
  pl_out_h:'Itinerary',pl_empty:'Pick a destination and length, then tap <b>Build optimised itinerary</b>.',saved_h:'Saved itineraries',
  am_h:'Amadeus free API (Mode A)',am_intro:'Add your free key to query real airline fares (Flight Offers Search) right here. Without a key, only Mode B (metasearch deep links) works.',
  am_env:'Environment',am_test:'Test (free sandbox)',am_prod:'Production (real fares)',am_cur:'Display currency',am_test_btn:'Test connection',am_clear:'Delete keys',
  am_how:'Get a free key (3 min)',am_s1:'Go to developers.amadeus.com and sign up free',am_s2:'Self-Service → My Self-Service Workspace → Create new app',
  am_s3:'Paste the API Key / Secret above (test key)',am_s4:'For real fares, Move to production in the app page, then enter the production key with Environment = Production',
  am_caveat:'The test environment only has sandbox data for some routes and has a monthly quota. Production free tier also has a quota, so keep auto-refresh at 3–5 min or slower.',
  am_sec_h:'Key security',am_sec:'Keys are stored only in this browser\u2019s localStorage and are never sent to our servers. Anyone using this device can read them, so avoid shared devices and press "Delete keys" when done. Amadeus allows direct browser calls (CORS), so no server is needed.',
  data_h:'Data & alerts',k_lang:'Language',k_scans:'Stored scans',k_saved:'Saved itineraries',notify_perm:'Allow browser notifications',reset:'Reset everything',
  about_h:'How this app works',about_mode:'Mode A · Mode B (honest data)',
  about_a1:'<b>Mode A</b> — with your Amadeus key, real Flight Offers Search responses are shown as-is, badged "AMADEUS LIVE".',
  about_a2:'<b>Mode B</b> — without a key, the app hands you deep links to Google Flights, Skyscanner, Naver, Kayak and Trip.com with your exact search. It never invents fares.',
  about_a3:'<b>Sample</b> — "Preview sample" generates distance-based fictional rows, badged "SAMPLE (not a real fare)" everywhere.',
  about_auto:'Limits of auto-refresh',about_auto_t:'Scheduled scans run only while this app is open (there is no background server). Close it and scanning stops; reopen and it shows the last stored result, then rescans. "Live" means "the API is called again at your chosen interval".',
  about_price:'What the price means',about_price_t:'It is the grandTotal per adult from Amadeus (taxes included, baggage/seat extra). With more travellers the app shows per-person × count. Final amounts can differ at the airline or OTA.',
  about_place:'Transport / hotel / itinerary data',about_place_t:'Airport transport, stay types and sights are built-in representative values as of Dec 2026 (not live). Fares are labelled as estimates and linked to maps and booking sites for verification. Itinerary order follows a same-district grouping rule.',
  foot1:'Confirm fares with the Amadeus response or each comparison site. This app does not book or pay.',
  deal_note_b:'Airline direct',deal_note:'Airlines that serve this route region. Links go to official booking/event pages; check schedules and fares there.',
  deal_h:'Airline official booking & deals',deal_all:'All',deal_lcc:'LCC',deal_fsc:'Full service',meta_h:'Every global metasearch',
  meta_note:'Opens each site with your exact search. Inventory, fees and currencies differ, so the lowest fare can differ too.',
  hub_h:'Deal hubs',hub_note:'Korean LCC mega-sales usually open in January (summer schedule) and July (winter schedule), announced 1–7 days ahead. Jin Air, Air Busan and Air Seoul merge into a single Jin Air on 2027-03-17, so deal formats may change.',
  wl_h:'Deal & target-price watchlist',wl_note:'While the app is open, every auto-scan also checks these and alerts you with a flash when the fare is at or below target. (Amadeus key required)',
  wl_lcc:'Allow LCC',wl_add:'Add to watchlist'}
};
let LANG=(localStorage.getItem(LS+'.lang')||'ko');
const t=k=>(I18N[LANG]&&I18N[LANG][k])||I18N.ko[k]||k;
const L=(ko,en)=>LANG==='ko'?ko:en;

/* ---------- state ---------- */
const today=new Date();
const iso=d=>d.toISOString().slice(0,10);
const addDays=(d,n)=>{const x=new Date(d.getTime()+n*864e5);return iso(x)};
const DEF_DEP=addDays(today,14), DEF_RET=addDays(today,21);
let state={
 from:'ICN',to:'HKG',trip:'RT',dep:DEF_DEP,ret:DEF_RET,adults:1,cabin:'ECONOMY',stops:'',
 lccMode:'all',lccOn:new Set(LCC_CODES),
 am:{id:'',secret:'',env:'test',cur:'KRW'},
 autoMin:3,target:0,notify:false,
 dest:'hongkong',style:'sight',planDays:0,planStart:DEF_DEP,
 dealFilter:'all',wlFilter:'all',
 results:[],sample:false,source:'none',updated:0,
 history:{},prev:{},recent:[],wl:[],savedPlans:[],rates:null
};
let token={tk:'',exp:0,host:'',id:''};

function save(){
 try{
  localStorage.setItem(LS,JSON.stringify({
   from:state.from,to:state.to,trip:state.trip,dep:state.dep,ret:state.ret,adults:state.adults,cabin:state.cabin,stops:state.stops,
   lccMode:state.lccMode,lccOn:[...state.lccOn],am:state.am,autoMin:state.autoMin,target:state.target,notify:state.notify,
   dest:state.dest,style:state.style,planDays:state.planDays,planStart:state.planStart,
   history:state.history,prev:state.prev,recent:state.recent,wl:state.wl,savedPlans:state.savedPlans,
   lastResults:state.results.slice(0,20),sample:state.sample,source:state.source,updated:state.updated
  }));
 }catch(e){}
}
function load(){
 try{
  const j=JSON.parse(localStorage.getItem(LS)||'{}');
  Object.assign(state,j);
  state.lccOn=new Set(Array.isArray(j.lccOn)&&j.lccOn.length?j.lccOn:LCC_CODES);
  state.am=Object.assign({id:'',secret:'',env:'test',cur:'KRW'},j.am||{});
  state.history=j.history||{}; state.prev=j.prev||{}; state.recent=j.recent||[]; state.wl=j.wl||[]; state.savedPlans=j.savedPlans||[];
  state.results=j.lastResults||[]; state.sample=!!j.sample; state.source=j.source||'none'; state.updated=j.updated||0;
 }catch(e){}
}

/* ---------- helpers ---------- */
const nf=n=>Number(n||0).toLocaleString('ko-KR');
function money(v,cur){
 if(cur==='KRW') return '₩'+nf(Math.round(v));
 const sym={USD:'$',CNY:'¥',HKD:'HK$',JPY:'¥',TWD:'NT$',THB:'฿',SGD:'S$',VND:'₫',MOP:'MOP ',PHP:'₱',MYR:'RM ',IDR:'Rp '}[cur]||cur+' ';
 return sym+nf(Math.round(v));
}
const RATE_FALLBACK={KRW:1,USD:1319,CNY:198,HKD:168,MOP:170,JPY:8.2,TWD:40,THB:39,SGD:1020,VND:0.0506,PHP:27,IDR:0.095,MYR:318};
function rateOf(cur){
 if(cur==='KRW')return 1;
 if(state.rates&&Number(state.rates[cur]))return Number(state.rates[cur]);
 return RATE_FALLBACK[cur]||1;
}
const toKRW=(amt,cur)=>Math.round(Number(amt||0)*rateOf(cur));
const ap=code=>AIRPORTS[code];
const cityOf=code=>{const a=ap(code);return a?CITIES[a.city]:null};
const acName=code=>{const a=ap(code);return a?L(a.ko,a.en):code};
const cityName=code=>{const c=cityOf(code);return c?L(c.ko,c.en):code};

function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967295}
function distKm(a,b){
 const A=LL[a],B=LL[b]; if(!A||!B) return 2500;
 const r=Math.PI/180, R=6371, dLat=(B[0]-A[0])*r, dLon=(B[1]-A[1])*r;
 const x=Math.sin(dLat/2)**2+Math.cos(A[0]*r)*Math.cos(B[0]*r)*Math.sin(dLon/2)**2;
 return Math.round(2*R*Math.asin(Math.sqrt(x)));
}
function durMin(iso1,iso2){ if(!iso1||!iso2)return 0; return Math.round((new Date(iso2)-new Date(iso1))/60000) }
function hm(min){ if(!min&&min!==0)return ''; const h=Math.floor(min/60),m=min%60; return (h?h+'시간 ':'')+m+'분' }
function hhmm(s){ return s? s.slice(11,16):'—' }
function dayShift(s,e){ if(!s||!e)return ''; const a=new Date(s),b=new Date(e); const d=Math.round((new Date(b.toDateString())-new Date(a.toDateString()))/864e5); return d>0?' +'+d:'' }
function isoDur(d){ if(!d)return 0; const m=/PT(?:(\d+)H)?(?:(\d+)M)?/.exec(d); return m?(+m[1]||0)*60+(+m[2]||0):0 }

/* ---------- notices / banner ---------- */
let bannerTimer=null;
function banner(msg,kind='info',ms=4200){
 const b=$('#banner'); b.className='banner show '+kind; b.innerHTML=msg;
 clearTimeout(bannerTimer); bannerTimer=setTimeout(()=>{b.className='banner'},ms);
}
function flash(sel){
 const el=$(sel); if(!el)return; el.classList.remove('flashcard'); void el.offsetWidth; el.classList.add('flashcard');
 setTimeout(()=>el.classList.remove('flashcard'),3600);
}
function notify(title,body){
 try{ if(state.notify && 'Notification' in window && Notification.permission==='granted') new Notification(title,{body,icon:'icon-192.png'}); }catch(e){}
}

/* ---------- views ---------- */
function showView(id){
 $$('.view').forEach(v=>v.classList.add('hide'));
 const el=$('#view-'+id); if(el) el.classList.remove('hide');
 $$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));
 window.scrollTo({top:0,behavior:'smooth'});
}
$('#tabs').addEventListener('click',e=>{
 const b=e.target.closest('button[data-tab]'); if(!b)return;
 showView(b.dataset.tab);
 if(b.dataset.tab==='deals'){ renderDeals(); renderMeta(); renderHubs(); renderWL(); }
 if(b.dataset.tab==='transport'){ renderTransport(); }
 if(b.dataset.tab==='hotel'){ renderHotel(); }
 if(b.dataset.tab==='plan'){ syncPlanControls(); renderPlan(); }
});

/* ---------- language ---------- */
function applyI18n(){
 $$('[data-i18n]').forEach(el=>{ const html=t(el.dataset.i18n); if(html.indexOf('<')>=0) el.innerHTML=html; else el.textContent=html; });
 $('#langBtn').textContent=LANG==='ko'?'EN':'한';
 document.documentElement.lang=LANG;
 $('#kvLang').textContent=LANG==='ko'?'한국어':'English';
}
function setLang(l){
 LANG=l; localStorage.setItem(LS+'.lang',l); applyI18n();
 fillInputs(); renderLCC(); renderDeepLinks(); renderResults(); renderTransport(); renderHotel(); renderDeals(); renderMeta(); renderHubs(); renderWL(); renderPlan(); renderSaved(); setModeNotice();
}
$('#langBtn').onclick=()=>setLang(LANG==='ko'?'en':'ko');

/* ---------- airport combobox ---------- */
function acList(q){
 const k=(q||'').trim().toLowerCase();
 const all=AIRPORT_ORDER.map(c=>ap(c)).filter(Boolean);
 const scored=all.map(a=>{
  const hay=(a.c+' '+a.ko+' '+a.en+' '+a.ap+' '+a.apE+' '+(CITIES[a.city]?CITIES[a.city].ko+' '+CITIES[a.city].en:'')).toLowerCase();
  let s=0;
  if(!k) s=1;
  else if(a.c.toLowerCase()===k) s=100;
  else if(a.c.toLowerCase().startsWith(k)) s=90;
  else if(hay.startsWith(k)) s=70;
  else if(hay.includes(k)) s=50;
  return {a,s};
 }).filter(x=>x.s>0).sort((x,y)=>y.s-x.s||AIRPORT_ORDER.indexOf(x.a.c)-AIRPORT_ORDER.indexOf(y.a.c));
 return scored.slice(0,8).map(x=>x.a);
}
function combo(input,box,onPick){
 let idx=0,list=[];
 const close=()=>{box.classList.remove('show');box.innerHTML='';};
 const draw=()=>{
  if(!list.length){box.innerHTML='<div class="empty">'+L('검색 결과가 없습니다. 공항 코드(예: ICN)로 입력해 보세요.','No match. Try an airport code, e.g. ICN.')+'</div>';}
  else box.innerHTML=list.map((a,i)=>`<button data-c="${a.c}" class="${i===idx?'cur':''}"><span class="code">${a.c}</span><span class="city">${esc(L(a.ko,a.en))} · ${esc(L(a.ap,a.apE))}</span><span class="cc">${a.cc}</span></button>`).join('');
  box.classList.add('show');
 };
 const pick=a=>{ if(!a)return; input.value=LANG==='ko'?a.c+' · '+a.ko:a.c+' · '+a.en; close(); onPick(a.c); };
 input.addEventListener('input',()=>{ list=acList(input.value); idx=0; draw(); });
 input.addEventListener('focus',()=>{ list=acList(input.value.replace(/[^A-Za-z가-힣]/g,'')); idx=0; draw(); });
 input.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();idx=Math.min(idx+1,list.length-1);draw();}
  else if(e.key==='ArrowUp'){e.preventDefault();idx=Math.max(idx-1,0);draw();}
  else if(e.key==='Enter'){e.preventDefault();pick(list[idx]);}
  else if(e.key==='Escape'){close();}
 });
 input.addEventListener('blur',()=>setTimeout(close,160));
 box.addEventListener('mousedown',e=>{const b=e.target.closest('button[data-c]'); if(b){e.preventDefault();pick(ap(b.dataset.c))}});
}
