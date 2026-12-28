import {W,gear} from '../shared/weapons.js';
import {initial,binds} from './game.js';
import {Hud} from './hud.js';
export const $=id=>document.getElementById(id);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const modes={train:'单人训练',tdm:'团队死斗',bomb:'竞技爆破'};
export const squads=['突击组','守备组'];
const paths={plus:'M3 12h18M12 3v18',aim:'M12 1v6m0 10v6M1 12h6m10 0h6M12 4a8 8 0 1 0 .01 0M12 11v2',team:'M2 20v-2q0-5 6-5t6 5v2M8 4a3 3 0 1 0 .01 0M17 6a3 3 0 0 1 0 6m0 2q5 0 5 6',
setup:'M3 5h6m4 0h8M3 12h12m4 0h2M3 19h2m4 0h12M10 3v4m7 3v4M7 17v4',
exit:'M10 2v10M5 6a9 9 0 1 0 12 0',copy:'M8 8h12v13H8zM4 16V3h12',arrow:'M4 12h16m-6-6 6 6-6 6',
user:'M5 21v-2a7 6 0 0 1 14 0v2M12 3a4 4 0 1 0 .1 0',back:'M20 12H4m6-6-6 6 6 6',
lan:'M8 3h8v6H8zM12 9v4M5 16v-3h14v3M2 16h6v5H2zM16 16h6v5h-6z'};
export const icon=k=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const btn=(id,label,c='',i='')=>'<button data-do="'+id+'" class="'+c+'">'+(i?icon(i):'')+label+'</button>';
const brand='<div class="brand"><img src="/assets/mark.svg"><strong>BREAKWATER</strong></div>';
const bnames=['前进','后退','左移','右移','跳跃','下蹲','静步','换弹','上把武器','丢弃','交互 / 安拆','检视','军械库','计分板','主武器','副武器','近战','投掷物','任务装置'];
const gnames={armor:'防弹背心',helmet:'战术头盔',kit:'拆除工具'};
const keyName=k=>k.replace(/^Key|^Digit/,'').replace('Left',' 左').replace('Control','Ctrl');
const grades=['低','中','高','极高'];
export class UI extends Hud{
 init(game){
   this.game=game;this.link=game.link;this.opts=game.opts;this.audio=game.audio;
   this.mode='tdm';this.modal='';this.info={ips:[],rooms:[]};
   this.nick=localStorage.getItem('bwNick')||'';
   this.invite=new URLSearchParams(location.search).get('room')?.toUpperCase()||'';
   document.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-do]');
    if(btn&&!btn.disabled){this.audio.unlock();this.audio.cue('ui');this.do(btn.dataset.do)}
   });
   document.addEventListener('input',e=>{
     const el=e.target;
     if(el.id==='nick'){this.nick=el.value;localStorage.setItem('bwNick',this.nick)}
     if(el.type==='range'){
       el.nextElementSibling.textContent=el.value;
       if(el.id==='volume')this.audio.volume(+el.value);
     }
   });
   document.addEventListener('change',e=>{
    if(e.target.id==='quality'){for(const k of ['shadow','textures'])$(k).value=e.target.value;$('aa').value=+e.target.value>0?1:0}
   });
   document.addEventListener('keydown',e=>{
     if(e.code==='Enter'&&this.modal==='create')this.do('make');
     else if(e.code==='Enter'&&this.modal==='rooms'&&$('code')?.value)this.do('connect');
   });
   this.home();this.refresh();setInterval(()=>{if(!game.inGame)this.refresh()},3000);
 }
 async refresh(){
  try{
   this.info=await (await fetch('/info')).json();
   if($('address'))$('address').textContent=this.address();
   if($('status'))$('status').textContent='局域网在线';
   if($('rooms'))this.roomList();
  }catch{if($('status'))$('status').textContent='主机离线'}
 }
 address(){
  return this.info.ips.find(url=>url===location.origin)||this.info.ips[0]||location.origin;
 }
 share(){return '<div class="share">'+icon('lan')+'<span id="address">'+esc(this.address())+'</span>'+btn('copy','复制地址','inline','copy')+'</div>'}
 toast(s){
   $('toast').textContent=s;$('toast').classList.add('on');
   clearTimeout(this.timer);this.timer=setTimeout(()=>$('toast').classList.remove('on'),3100);
 }
 home(){
  this.close();this.score=false;
  $('hud').hidden=$('board').hidden=true;
  $('screen').hidden=false;$('screen').className='home';
  $('screen').innerHTML=`<div class="flag"><i></i><span id="status">局域网在线</span></div>
  <div class="menu">${brand}<h1>断潮行动</h1>
   <label class="nick">${icon('user')}<input id="nick" maxlength="12" autocomplete="off" value="${esc(this.nick)}" placeholder="输入作战昵称"></label>
   <nav>${btn('create','创建房间'+icon('arrow'),'primary','plus')}${btn('rooms','加入房间','','team')}${btn('train','单人训练','','aim')}</nav>
   <div class="small">${btn('settings','游戏设置','inline','setup')}${btn('exit','退出游戏','inline','exit')}</div>
  </div>
  <footer>${this.share()}<div class="mapname"><b>灯塔港</b> PORTO LUME</div></footer>`;
  if(this.invite)this.open('rooms');
 }
 roomList(){
   const rooms=this.info.rooms;
   $('rooms').innerHTML=rooms.length?rooms.map(r=>`<button data-do="join-${esc(r.code)}" class="roomitem">
   <b>${esc(r.name)}</b><span>${modes[r.mode]} · ${r.phase==='lobby'?'等待中':'比赛中'}</span>
   <strong>${r.count} / 10</strong>${icon('arrow')}</button>`).join(''):'<p>这台主机还没有公开房间。创建房间后，同事就能从这里加入。</p>';
 }
 lobby(){
  const l=this.link,r=l.roster;
  if(!r||!l.meta)return;
  const host=r.host===l.id,me=l.meta;
  const all=r.p.filter(p=>p.online);
  const teams=[0,1].map(n=>{
   const t=r.p.filter(p=>p.team===n);
   return `<div class="team t${n}"><h3>${squads[n]} <small>${t.length} / 5</small>
    ${btn('team-'+n,me.team===n?'我的阵营':'加入阵营','slim')}</h3>
    ${t.map(p=>`<div class="member ${p.id===l.id?'mine':''}">${icon('user')}<b>${esc(p.name)}</b>
    <small>${p.id===r.host?'房主':''}${p.id===l.id?' · 我':''}</small>
    <span class="${p.ready&&p.online?'ok':''}">${!p.online?'重连中':p.ready?'已准备':'未准备'}</span></div>`).join('')}
    ${Array(5-t.length).fill('<div class="member vacant">等待加入</div>').join('')}</div>`;
  }).join('');
  this.close();$('hud').hidden=$('board').hidden=true;
  $('screen').hidden=false;$('screen').className='lobby';
  $('screen').innerHTML=`<header>${brand}${btn('leave','离开房间','inline','back')}</header>
  <div class="room"><div class="roomtop"><div><small>房间代码　${esc(r.code)}</small><h2>${esc(r.name)}</h2></div>
  ${this.share()}</div>
  <div class="settingsrow"><strong>灯塔港　<small>PORTO LUME</small></strong><div>${host?['tdm','bomb'].map(k=>btn('mode-'+k,modes[k],k===r.mode?'chosen':'')).join(''):modes[r.mode]}</div></div>
  <div class="teams">${teams}</div>
  <div class="roomactions"><span>${all.filter(p=>p.ready).length} / ${all.length} 已准备　·　双方各需至少一人</span>
  ${btn('ready',me.ready?'取消准备':'准备',me.ready?'':'primary')}${host?btn('start','开始比赛',me.ready?'primary':''):''}</div></div>`;
 }
 play(){
  this.close();this.score=false;
  $('screen').hidden=$('board').hidden=true;$('hud').hidden=false;
  $('feed').replaceChildren();this.resetHud();
 }
 close(){this.modal='';this.binding=null;$('panel').hidden=true;$('panel').replaceChildren()}
 back(){
   const prev=this.modal;
   this.audio.volume(this.opts.volume);this.close();
   if(prev==='settings'&&this.game.inGame){this.open('pause');return}
   if(this.game.inGame)this.game.lock();
   if(prev==='rooms')this.invite='';
 }
 open(m){
   this.modal=m;this.game.unlock();
   const l=this.link;
   $('panel').hidden=false;
   let title='',html='';
   if(m==='pause'){
     title='战术菜单';
     html='<p>本场对战仍在进行。</p>'+btn('resume','返回战场','primary')+
       btn('settings','游戏设置')+btn('leave',l.roster?.mode==='train'?'结束训练':'离开比赛');
   }else if(m==='create'){
    title='创建房间';
    html=`<label>房间名称<input id="roomname" maxlength="20" value="${esc((this.nick||'海岸')+'小队')}"></label>
    <label>游戏模式<select id="mode"><option value="tdm">团队死斗</option><option value="bomb">竞技爆破</option></select></label>
    <label>作战地图<select id="map"><option>灯塔港 · Porto Lume</option></select></label>
    ${btn('make','创建房间','primary')}`;
   }else if(m==='rooms'){
    title='加入房间';
    html=`<div class="codebar"><input id="code" placeholder="输入房间代码" maxlength="5" value="${esc(this.invite)}">${btn('connect','加入','primary')}</div>
    <label>作战昵称<input id="joinnick" maxlength="12" value="${esc(this.nick)}" placeholder="输入昵称"></label>
    <div class="listtop">局域网房间列表 ${btn('refresh','刷新','inline')}</div><div id="rooms"></div>`;
   }else if(m==='exit'){
    title='退出游戏';html='<p>关闭此页面即可退出。房主的游戏服务会继续运行，需要时请双击停止脚本。</p>'+btn('closeTab','关闭页面','primary');
   }else if(m==='settings'){
    title='游戏设置';html=this.settings();
   }else if(m==='buy'){
    title='军械库';html=this.shop();
   }
   $('panel').innerHTML=`<article class="${m}"><header><h2>${title}</h2>${btn('back','返回','inline','back')}</header>${html}</article>`;
   if(m==='rooms'){this.roomList();this.refresh()}
 }
 settings(){
   const o=this.opts;
   this.newKeys={...o.bindings};
   const sel=(id,label,items,values=items.map((_,i)=>i))=>`<label>${label}<select id="${id}">${items.map((v,i)=>'<option value="'+values[i]+'" '+(o[id]==values[i]?'selected':'')+'>'+v+'</option>').join('')}</select></label>`;
   const slide=(id,label,min,max,step)=>`<label>${label}<input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${o[id]}"><output>${o[id]}</output></label>`;
   return `<div class="columns"><div>
   ${sel('quality','画质等级',grades)}${sel('resolution','渲染高度',['自动','720p','900p','1080p','1440p','2160p'],[0,720,900,1080,1440,2160])}
   ${slide('scale','渲染比例',.5,1.5,.05)}${sel('shadow','阴影',['关闭','中','高','极高'])}${sel('textures','纹理过滤',grades)}
   ${sel('aa','抗锯齿',['关闭','开启'])}${sel('showfps','帧率显示',['关闭','开启'])}${btn('full','切换全屏','slim')}
   </div><div>${slide('sens','灵敏度',.1,3,.05)}${slide('fov','垂直视野',50,96,1)}${slide('volume','总音量',0,1,.01)}
   ${sel('cross','准星',['动态十字','静态点','细十字'])}
   <p>左键射击，右键瞄准。点击键位可更改绑定，按 Esc 取消。</p>
   <div class="bindings">${Object.keys(binds).map((k,i)=>btn('key-'+k,bnames[i]+'<b id="key-'+k+'">'+keyName(o.bindings[k])+'</b>','slim')).join('')}</div>
   </div></div>
   <div class="bottom"><small>更改渲染设置后会自动刷新并尝试重连。</small>${btn('save','应用设置','primary')}</div>`;
 }
 rebind(code){
   const k=this.binding;if(!k)return;
   if(code!=='Escape'){
    const old=Object.keys(this.newKeys).find(id=>this.newKeys[id]===code);
    if(old)this.newKeys[old]=this.newKeys[k];
    this.newKeys[k]=code;
   }
   this.binding=null;
   for(const id in this.newKeys)$('key-'+id).textContent=keyName(this.newKeys[id]);
 }
 save(){
   const o=this.opts;let reload=false;
   for(const k of Object.keys(initial))if($(k)){
     const value=typeof initial[k]==='boolean'?!!+$(k).value:+$(k).value;
     if(['quality','shadow','textures','aa'].includes(k)&&value!==o[k])reload=true;
     o[k]=value;
   }
   o.bindings=this.newKeys;localStorage.setItem('bwPrefs',JSON.stringify(o));
   this.game.engine.resize();this.back();
   if(reload)location.reload();else this.toast('设置已应用');
 }
 shop(){
   const l=this.link,p=l.me,free=l.roster.mode!=='bomb';
   const keys=[...Object.keys(W).filter(w=>![3,5].includes(W[w].slot)),...Object.keys(gear).filter(k=>k!=='kit'||l.meta.team===1&&!free)];
   return `<div class="bank">${free?'自由配装':'余额 $'+p.cash} ${l.roster.mode==='train'?'<div>'+btn('bots','AI 交战　'+(l.state.bots?'开':'关'),'slim')+' '+btn('infinite','无限弹药　'+(l.state.infinite?'开':'关'),'slim')+'</div>':''}</div>
   <div class="inventory">${keys.map(k=>{
     const w=W[k],price=w?w.price:gear[k];
     const has=p.inv[k]||k==='armor'&&p.armor>=100||p[k]===true;
     return btn('get-'+k,`<small>${w?['','主武器','副武器','','投掷物'][w.slot]:'护具 / 工具'}</small>
     <b>${w?.name||gnames[k]}</b><img draggable="false" src="/assets/catalog/${k}.${w?'webp':'svg'}" alt=""><span>${w?.slot<=2?'伤害 '+w.damage+'　弹匣 '+w.mag:''}</span><em>${has?'已装备':free?'选择':'$'+price}</em>`,has?'owned':'');
   }).join('')}</div><p>选择后自动回到战场，按 B 可再次打开。投掷物用数字键 4 轮换。</p>`;
 }
 async do(action){
   const l=this.link,[k,v]=action.split('-'),name=()=>(this.nick||'').trim()||'队员'+Math.floor(Math.random()*900+100);
   if(['create','rooms','settings','exit','buy'].includes(k))return this.open(k);
   if(k==='back'||k==='resume')return this.back();
   if(k==='closeTab'){window.close();this.toast('浏览器限制自动关闭，可按 Ctrl + W 关闭标签页');return}
   if(k==='refresh')return this.refresh();
   if(k==='copy'){
     const url=this.address()+(l.roster?'/?room='+l.roster.code:'');
     try{await navigator.clipboard.writeText(url)}catch{
      const t=document.createElement('textarea');t.value=url;document.body.appendChild(t);t.select();const ok=document.execCommand('copy');t.remove();
      if(!ok)return this.toast(url);
     }
     return this.toast(l.roster?'已复制含房间代码的邀请地址':'已复制局域网地址');
   }
   if(k==='train')l.join({mode:'train',name:name()});
   if(k==='make')l.join({name:name(),mode:$('mode').value,room:$('roomname').value});
   if(k==='connect'||k==='join'){
     this.nick=$('joinnick').value;localStorage.setItem('bwNick',this.nick);
     const code=(v||$('code').value).trim().toUpperCase();
     if(!code)return this.toast('请输入房间代码或从列表选择');
     this.invite='';history.replaceState({},'','/');l.join({name:name(),code});
   }
   if(k==='leave')l.leave();
   if(k==='team'||k==='mode')l.send({t:k,[k]:k==='team'?+v:v});
   if(k==='ready')l.send({t:k,ready:!l.meta.ready});
   if(k==='start'||k==='again')l.send({t:k});
   if(k==='get'){l.send({t:'buy',weapon:v});this.back()}
   if(k==='infinite'||k==='bots'){l.send({t:k,value:!l.state[k]});this.back();this.toast((k==='bots'?'AI 交战':'无限弹药')+(l.state[k]?'已关闭':'已开启'))}
   if(k==='full')try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{this.toast('请使用 F11 切换全屏')}
   if(k==='save')this.save();
   if(k==='key'){
    if(this.binding)this.rebind('Escape');this.binding=v;$('key-'+v).textContent='按键…';
   }
 }
}
