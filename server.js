/* Server Game Bài online: phục vụ trang web và chuyển tin giữa người chơi trong phòng */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const PUB=path.join(__dirname,'public'),PORT=process.env.PORT||3000,MAX={phom:4,poker:6};
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.json':'application/json','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  let u;try{u=decodeURIComponent(req.url.split('?')[0])}catch{res.writeHead(400);return res.end()}
  if(u=='/healthz'){res.writeHead(200);return res.end('ok')}
  if(u.endsWith('/'))u+='index.html';
  const f=path.join(PUB,path.normalize(u).replace(/^(\.\.[\/\\])+/,''));
  if(!f.startsWith(PUB+path.sep)){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,d)=>{if(e){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Không có trang này')}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(d)})});
const wss=new WebSocketServer({server,path:'/ws',maxPayload:200*1024});
const rooms=new Map();
const send=(ws,m)=>{if(ws&&ws.readyState==1)ws.send(typeof m=='string'?m:JSON.stringify(m))};
const clean=s=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,14)||'Khách';
function info(r){const m={t:'room',code:r.code,game:r.game,started:r.started,players:r.players.map(p=>({seat:p.seat,name:p.name,on:!!p.ws,host:p.host}))};for(const p of r.players)send(p.ws,m)}
function newCode(){for(let i=0;i<200;i++){const c=String(1000+crypto.randomInt(9000));if(!rooms.has(c))return c}return null}
function enter(ws,r,p){ws.room=r;ws.player=p;p.ws=ws;p.seen=Date.now();send(ws,{t:'joined',code:r.code,seat:p.seat,host:p.host,token:p.token});info(r)}
function closeRoom(r){for(const p of r.players){send(p.ws,{t:'closed'});if(p.ws){p.ws.room=null;p.ws.player=null}}rooms.delete(r.code)}
wss.on('connection',ws=>{ws.alive=true;ws.n=0;ws.t0=Date.now();ws.on('pong',()=>ws.alive=true);
  ws.on('message',raw=>{
    const now=Date.now();if(now-ws.t0>1000){ws.t0=now;ws.n=0}if(++ws.n>60)return;
    let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m!='object')return;
    const r=ws.room,p=ws.player;
    if(m.t=='create'){if(r||!MAX[m.game])return;const code=newCode();if(!code)return send(ws,{t:'err',m:'Server đầy, thử lại sau'});
      const R={code,game:m.game,started:false,players:[],hostGone:null};rooms.set(code,R);const P={seat:0,name:clean(m.name),host:true,token:crypto.randomBytes(12).toString('hex')};R.players.push(P);enter(ws,R,P)}
    else if(m.t=='join'){if(r)return;const R=rooms.get(String(m.code));if(!R)return send(ws,{t:'err',m:'Không có phòng này, kiểm tra lại mã'});
      if(R.game!=m.game)return send(ws,{t:'err',m:'Mã này là phòng '+(R.game=='phom'?'Phỏm':'Poker')+', vào nhầm game rồi'});
      let s=1;while(R.players.some(x=>x.seat==s))s++;if(s>=MAX[R.game])return send(ws,{t:'err',m:'Phòng đủ người rồi'});
      const P={seat:s,name:clean(m.name),host:false,token:crypto.randomBytes(12).toString('hex')};R.players.push(P);enter(ws,R,P)}
    else if(m.t=='rejoin'){if(r)return;const R=rooms.get(String(m.code)),P=R&&R.players.find(x=>x.token===m.token);if(!P)return send(ws,{t:'err',m:'Phòng cũ đã đóng',gone:1});
      if(P.ws&&P.ws!==ws){P.ws.room=null;P.ws.player=null;try{P.ws.close()}catch{}}if(P.host)R.hostGone=null;enter(ws,R,P)}
    else if(!r||!p)return;
    else if(m.t=='leave'){r.players=r.players.filter(x=>x!==p);ws.room=ws.player=null;if(p.host)closeRoom(r);else info(r)}
    else if(m.t=='start'&&p.host){r.started=true;info(r)}
    else if(m.t=='state'&&p.host){const q=r.players.find(x=>x.seat===m.to&&!x.host);if(q)send(q.ws,{t:'state',v:m.v,names:m.names})}
    else if(m.t=='wait'&&p.host){const q=r.players.find(x=>x.seat===m.to&&!x.host);if(q)send(q.ws,{t:'wait'})}
    else if(m.t=='say'&&p.host){const j=JSON.stringify({t:'say',text:String(m.text||'').slice(0,200)});for(const q of r.players)if(!q.host)send(q.ws,j)}
    else if(m.t=='act'&&!p.host){const h=r.players.find(x=>x.host);send(h&&h.ws,{t:'act',seat:p.seat,a:m.a})}});
  ws.on('close',()=>{const r=ws.room,p=ws.player;if(!r||!p||p.ws!==ws)return;p.ws=null;p.seen=Date.now();if(p.host)r.hostGone=Date.now();info(r)})});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}
  const now=Date.now();for(const r of rooms.values()){if(r.hostGone&&now-r.hostGone>90000){closeRoom(r);continue}
    const old=r.players.filter(p=>!p.ws&&!p.host&&now-p.seen>10*60000);if(old.length){r.players=r.players.filter(p=>!old.includes(p));info(r)}}},25000);
server.listen(PORT,()=>console.log('Game Bài đang chạy ở cổng '+PORT));
