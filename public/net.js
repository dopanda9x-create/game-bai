/* Lớp online: chủ phòng chạy ván, người khác gửi nước đi qua server */
(()=>{if(!window.NET_ONLINE)return;
const $=id=>document.getElementById(id),g=()=>window.GAME,K=g().kind,MAXS=g().seats;
const BOT={phom:['','Cô Ba','Chú Tư','Anh Tí'],poker:['','Cô Ba','Chú Tư','Anh Tí','Bà Năm','Bác Sáu']}[K];
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem('net-'+k);localStorage.setItem('net-'+k,v)}catch{}};
const ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem('net-'+k);if(v===null)sessionStorage.removeItem('net-'+k);else sessionStorage.setItem('net-'+k,v)}catch{}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const st={ws:null,code:'',seat:-1,host:false,token:'',players:[],started:false,live:false,last:{},afk:new Set(),curAt:0,curSeat:-1,want:null,retry:0};
let pend=false;
const nameAt=i=>{const p=st.players.find(x=>x.seat==i);return p?p.name:BOT[i]||'Máy '+i};
const NET=window.NET={on:true,client:false,code:'',
 human:p=>st.host&&p>0&&!st.afk.has(p)&&st.players.some(x=>x.seat==p&&x.on),
 minSeats:()=>Math.max(0,...st.players.map(x=>x.seat+1)),
 send:a=>tx({t:'act',a}),
 say:t=>{if(st.host&&st.started)tx({t:'say',text:String(t).slice(0,200)})},
 names:arr=>{if(!st.host||!st.code)return;for(let i=0;i<arr.length;i++)arr[i]=nameAt(i)},
 sync:()=>{if(!st.host||!st.started||pend)return;pend=true;queueMicrotask(()=>{pend=false;push()})}};
function tx(m){if(st.ws&&st.ws.readyState==1)st.ws.send(JSON.stringify(m))}

/* ---- góc nhìn của từng người: xoay ghế cho người đó ngồi số 0, úp bài người khác ---- */
const clone=o=>JSON.parse(JSON.stringify(o));
function view(G,s){const v=clone(G);
 if(K=='phom'){const n=4,rot=a=>a&&a.map((_,i)=>a[(i+s)%n]),ix=x=>x==null||x<0?x:(x-s+n)%n,end=G.phase=='end';
  v.h=G.h.map((h,q)=>q==s||end?h:h.map(()=>-1));v.deck=G.deck.map(()=>-1);
  for(const k of ['h','eat','disc','laid','t','xu','d'])v[k]=rot(v[k]);
  for(const k of ['cur','from','win','start'])v[k]=ix(v[k]);v.order=(v.order||[]).map(ix);
  if(v.res){v.res.u=ix(v.res.u);if(v.res.den!=null)v.res.den=ix(v.res.den);v.res.rows=v.res.rows.map(r=>({...r,p:ix(r.p)}))}
  const gt=G.gotA?.[s];v.got=gt?gt.c:null;v.gotEat=!!gt?.e;delete v.gotA;delete v.ord;v.dead=[]}
 else{const n=G.n,rot=a=>a&&a.map((x,i)=>i<n?a[(i+s)%n]:x),ix=x=>x==null||x<0?x:(x-s+n)%n;
  v.hole=G.hole.map((h,q)=>q==s||(G.show&&!G.fold[q])?h:h.map(()=>-1));v.d=[];
  for(const k of ['ch','hole','bet','tot','fold','acted','act'])v[k]=rot(v[k]);
  v.btn=ix(v.btn);v.cur=ix(v.cur);if(v.res){v.res.w=v.res.w.map(ix);v.res.net=rot(v.res.net)}
  v.T=null;v.susp=null;v.bank=null;v.inv=0}
 return v}
function push(){const G=g().G;if(!G)return;
 for(const p of st.players){if(p.seat==st.seat||!p.on)continue;let m;
  if(K=='poker'&&p.seat>=G.n)m={t:'wait',to:p.seat};
  else{const n=K=='phom'?4:G.n;m={t:'state',to:p.seat,v:view(G,p.seat),names:[...Array(K=='phom'?4:6)].map((_,i)=>nameAt(i<n?(i+p.seat)%n:i))}}
  const j=JSON.stringify(m);if(st.last[p.seat]!==j){st.last[p.seat]=j;st.ws?.readyState==1&&st.ws.send(j)}}
 if(G.cur!==st.curSeat){st.curSeat=G.cur;st.curAt=Date.now()}}
function kick(){const G=g().G;if(!G)return;if(K=='phom'){if(G.phase!='end')g().step()}else if(G.phase=='bet'&&G.cur>=0)g().turn()}
setInterval(()=>{const G=g().G;if(!st.host||!st.started||!G)return;const c=G.cur;if(c>0&&st.players.some(x=>x.seat==c&&x.on)&&!st.afk.has(c)&&G.phase!='end'&&Date.now()-st.curAt>60000){st.afk.add(c);g().say?.(nameAt(c)+' lâu quá, máy đánh hộ');kick()}},4000);
function act(seat,a){const G=g().G;if(!G||G.cur!==seat||!a)return;st.afk.delete(seat);st.curAt=Date.now();
 if(K=='phom'){if(a.a=='take'&&G.phase=='take'){if(a.eat&&!g().canEat(seat))return;g().take(seat,!!a.eat)}
  else if(a.a=='disc'&&G.phase=='disc'){if(g().legal(seat).includes(a.c))g().discard(seat,a.c)}
  else if(a.a=='lay'&&G.phase=='lay'){const o=g().layOpts(seat);g().lay(seat,o.find(x=>[...x.rest].sort((p,q)=>p-q).join()==a.k)||o[0])}}
 else if(G.phase=='bet'&&['fold','call','raise'].includes(a.a))g().move(seat,a.a,+a.to||0)}
function apply(m){const G0=g().G,v=m.v;if(K=='phom'){v.ord=G0?.ord;v.dead=G0?.dead||[]}
 m.names.forEach((n,i)=>g().NAMES[i]=n);g().G=v;
 if(K=='poker'&&v.cur===0&&G0?.cur!==0)g().resetTurn();
 hideLobby();g().render();
 if(K=='phom'){if(v.phase=='end'&&G0?.phase!='end')setTimeout(()=>g().showEnd(),900);if(v.phase!='end'&&$('end').open)$('end').close();
  if(v.got!=null&&v.got!==G0?.got&&!v.gotEat)g().say('Bốc được '+g().label(v.got))}
 else if(v.phase=='end')$('act').innerHTML='<span class="netw">Chờ chủ phòng chia ván mới</span>'}

/* ---- kết nối ---- */
function connect(first){const ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/ws');st.ws=ws;
 ws.onopen=()=>{st.retry=0;if(st.want)tx(st.want);chip()};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}
  if(m.t=='joined'){st.code=m.code;st.seat=m.seat;st.host=m.host;st.token=m.token;NET.code=m.code;NET.client=!m.host;document.body.classList.toggle('netc',!m.host);
   st.want={t:'rejoin',code:m.code,token:m.token};ss('room',JSON.stringify({code:m.code,token:m.token,game:K}));history.replaceState(null,'','?online=1&code='+m.code)}
  else if(m.t=='room'){const was=st.players;st.players=m.players;st.started=m.started&&(st.host?st.live:true);
   if(st.host&&st.live){for(const p of m.players){const o=was.find(x=>x.seat==p.seat);if(o&&o.on&&!p.on&&g().G?.cur==p.seat)setTimeout(kick,50);if(!o||!o.on&&p.on)delete st.last[p.seat]}g().NAMES&&NET.names(g().NAMES);g().G&&g().render()}
   lobby();chip()}
  else if(m.t=='act'&&st.host)act(m.seat,m.a);
  else if(m.t=='state'&&!st.host)apply(m);
  else if(m.t=='wait'&&!st.host){lobby('Bàn đang chơi dở, bạn vào từ ván sau')}
  else if(m.t=='say'&&!st.host)g().say?.(m.text);
  else if(m.t=='err'){if(m.gone){ss('room',null);st.want=null;st.code='';history.replaceState(null,'','?online=1')}lobby(null,m.m)}
  else if(m.t=='closed'){ss('room',null);st.want=null;st.code='';st.players=[];lobby(null,'Chủ phòng đã rời, phòng đóng')}};
 ws.onclose=()=>{st.ws=null;chip();if(st.want){setTimeout(()=>connect(),Math.min(8000,1000*++st.retry))}}}

/* ---- giao diện phòng ---- */
/* online: tắt hết gợi ý cho công bằng, chỉ giữ bảng chọn cách hạ phỏm */
const NOHINT=K=='phom'?{qw:'off',nc:0,ng:0,chip:0,hint:0}:{pc:0,hb:0};Object.assign(g().cfg,NOHINT);
const hideSet=Object.keys(NOHINT).map(k=>`label[for=s-${k}]`).join(',')+(K=='phom'?',label[for=s-qp],label[for=s-qc],label[for=s-qz],#sf h3:has(+label[for=s-qw])':'');
const css=document.createElement('style');css.textContent=`
#net{position:fixed;inset:0;z-index:40;background:#000b;display:grid;place-items:center;padding:12px}#net[hidden]{display:none}
#net .bx{background:#fff7ea;color:#26121f;border-radius:16px;padding:18px 20px;width:min(440px,100%);max-height:100%;overflow:auto;font:500 16px/1.4 system-ui,sans-serif;box-shadow:0 10px 40px #000a}
#net h2{margin:0 0 12px;font:800 24px/1.1 system-ui,sans-serif}#net h3{margin:16px 0 6px;font-size:15px}
#net input{width:100%;min-height:46px;font:600 17px system-ui,sans-serif;border:2px solid #c9ab86;border-radius:10px;padding:0 12px;background:#fff;color:#26121f}
#net .row2{display:flex;gap:8px;margin-top:8px}#net .row2 input{flex:1}
#net button{min-height:46px;border:0;border-radius:10px;padding:0 16px;font:800 16px system-ui,sans-serif;cursor:pointer;background:#0d7d58;color:#fff}
#net button.alt{background:#e7d6bf;color:#26121f}#net button.big{width:100%;margin-top:10px;background:#ff6a4d;color:#2a0c05}
#net .code{font:800 44px/1 system-ui,monospace;letter-spacing:.12em;text-align:center;margin:4px 0 8px}
#net ul{list-style:none;padding:0;margin:0}#net li{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #ead8bf}
#net li i{width:10px;height:10px;border-radius:50%;background:#bbb;flex:none}#net li i.on{background:#19a463}#net li small{margin-left:auto;font-size:13px;color:#7a5c48}
#net .er{background:#ffd9d2;color:#8a1a0a;border-radius:10px;padding:8px 12px;margin-bottom:10px;font-weight:700}#net .tip{font-size:14px;color:#6b5040;margin-top:8px}
#net a{color:#0a5a54;font-weight:700}
body:has(#netchip:not([hidden])) header h1{display:none}#netchip{margin-right:auto;flex:none;white-space:nowrap;min-height:40px;border:0;border-radius:10px;padding:0 12px;font:800 14px system-ui,sans-serif;background:#ffd45e;color:#3b1208;cursor:pointer;box-shadow:0 2px 6px #0006}#netchip.off{background:#ff6a4d}#netchip[hidden]{display:none}
.netc #again,.netc #reset,.netc #redeal,.netc #lv,.netc #sr{display:none}#md{display:none}.netw{font-weight:800;color:#ffe3a0;align-self:center}
[data-a=hint],#ca,${hideSet}{display:none!important}#hand s{display:none!important}[data-e]::after{display:none!important}[data-e]{cursor:default!important}
.netc #end menu::after{content:'Chờ chủ phòng chia ván mới';align-self:center;font-weight:700}`;document.head.append(css);
const box=document.createElement('div');box.id='net';box.innerHTML='<div class="bx" id="netbx"></div>';document.body.append(box);
const cb=document.createElement('button');cb.id='netchip';cb.hidden=true;cb.onclick=()=>lobby(null,null,true);(document.querySelector('header')||document.body).prepend(cb);
const TITLE=K=='phom'?'Phỏm':'Poker';
function chip(){if(!st.code||!box.hidden){cb.hidden=true;return}cb.hidden=false;const on=st.players.filter(p=>p.on).length;cb.className=st.ws?.readyState==1?'':'off';cb.textContent=st.ws?.readyState==1?`Phòng ${st.code} · ${on} người`:'Mất mạng, đang nối lại…'}
function hideLobby(){box.hidden=true;chip()}
function lobby(note,err,peek){if(st.code&&st.started&&!note&&!err&&!peek){hideLobby();return}box.hidden=false;cb.hidden=true;const b=$('netbx'),E=err?`<div class="er">${esc(err)}</div>`:'';
 if(!st.code){const q=new URLSearchParams(location.search).get('code')||'';
  b.innerHTML=`<h2>${TITLE} online</h2>${E}<h3>Tên của bạn</h3><input id="nn" maxlength="14" autocomplete="nickname" value="${esc(ls('name')||'')}" placeholder="Ví dụ: Tuấn">
  <h3>Vào phòng của bạn bè</h3><div class="row2"><input id="nc" inputmode="numeric" maxlength="4" placeholder="Mã 4 số" value="${esc(q)}"><button id="nj">Vào</button></div>
  <button class="big" id="nh">Tạo phòng mới</button><p class="tip">Tạo phòng xong gửi mã hoặc link cho bạn bè. Thiếu người thì máy ngồi thay. <a href="./">Về menu</a></p>`;
  const nm=()=>{const v=$('nn').value.trim();if(!v){$('nn').focus();return null}ls('name',v);return v};
  $('nh').onclick=()=>{const n=nm();if(n)go({t:'create',game:K,name:n})};
  $('nj').onclick=()=>{const n=nm(),c=$('nc').value.trim();if(!n)return;if(!/^\d{4}$/.test(c)){$('nc').focus();return}go({t:'join',game:K,code:c,name:n})};
  $(q?'nj':'nh').focus();return}
 const link=location.origin+location.pathname+'?online=1&code='+st.code,seats=[...Array(MAXS).keys()];
 b.innerHTML=`<h2>Phòng ${TITLE}</h2>${E}${note?`<div class="er" style="background:#fff0b8;color:#5a3b00">${esc(note)}</div>`:''}<div class="code">${esc(st.code)}</div>
  <div class="row2"><input readonly id="nl" value="${esc(link)}"><button class="alt" id="ncp">Copy link</button></div>
  <h3>Người chơi</h3><ul>${seats.map(i=>{const p=st.players.find(x=>x.seat==i);return`<li><i class="${p&&p.on?'on':''}"></i><b>${esc(p?p.name:BOT[i]||'Máy')}</b><small>${p?(p.host?'chủ phòng':'')+(i==st.seat?' (bạn)':'')+(p.on?'':' mất mạng'):'máy chơi thay'}</small></li>`}).join('')}</ul>
  ${st.host?`<button class="big" id="ngo">${st.started?'Chơi tiếp':'Bắt đầu chơi'}</button>`:`<p class="tip"><b>${st.started?'Đang vào bàn…':'Chờ chủ phòng bắt đầu…'}</b></p>`}
  ${peek&&st.started?'<button class="alt big" id="nx">Đóng</button>':''}<p class="tip"><a href="#" id="nq">Rời phòng</a></p>`;
 $('ncp').onclick=async()=>{try{await navigator.clipboard.writeText(link);$('ncp').textContent='Đã copy'}catch{$('nl').select()}};
 $('nq').onclick=e=>{e.preventDefault();tx({t:'leave'});st.want=null;ss('room',null);location.href='./'};
 if($('nx'))$('nx').onclick=hideLobby;
 if($('ngo'))$('ngo').onclick=()=>{if(!st.live){st.live=true;st.started=true;tx({t:'start'});NET.names(g().NAMES);K=='phom'?g().deal():g().newHand()}hideLobby()}}
function go(m){st.want=m;if(st.ws?.readyState==1)tx(m);else if(!st.ws)connect();$('netbx').insertAdjacentHTML('beforeend','<p class="tip">Đang kết nối…</p>')}
const sv=(()=>{try{return JSON.parse(ss('room'))}catch{return null}})();
if(sv&&sv.game==K){st.want={t:'rejoin',code:sv.code,token:sv.token};connect()}
lobby();
})();
