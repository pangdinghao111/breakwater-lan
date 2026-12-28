import {boxes,sites} from '../shared/map.js';
import {W,spread} from '../shared/weapons.js';
import {$,esc,modes,squads} from './ui.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const timecode=t=>[Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
function write(id,html){const e=$(id);if(e._html!==html){e._html=html;e.innerHTML=html}}
const endButton=(id,title,cls='')=>'<button class="'+cls+'" data-do="'+id+'">'+title+'</button>';
export class Hud{
 constructor(){this.frames=0;this.start=0;this.fps=0;this.score=false;this.resetHud()}
 resetHud(){
   this.hold=0;this.flashEnd=0;this.redEnd=0;this.marker=0;this.nextHud=0;this.nextBoard=0;this.nextBeep=0;
 }
 hit(head,value){
   this.marker=performance.now()+320;
   $('hit').className=head?'gold':'';$('hit').innerHTML='<i></i><b>'+value+'</b>';
 }
 damage(rad){
   this.redEnd=performance.now()+550;
   $('direction').style.transform='translate(-50%,-50%) rotate('+rad+'rad)';
 }
 flash(ms){this.flashEnd=performance.now()+ms}
 kill(m){
   const row=document.createElement('div'),l=this.link;
   const label=id=>{const p=l.roster.p.find(p=>p.id===id);return '<span class="t'+p?.team+'">'+esc(p?.name||'环境')+'</span>'};
   row.innerHTML=label(m.id)+'<small>'+esc(W[m.weapon]?.name||'装置')+(m.head?'　◎ 爆头':'')+'</small>'+label(m.victim);
   if(m.id===l.id)row.classList.add('mykill');
   $('feed').prepend(row);setTimeout(()=>row.remove(),5200);
   if($('feed').children.length>5)$('feed').lastChild.remove();
 }
 ranking(final=false){
   const l=this.link,s=l.state,r=l.roster,me=l.meta;
   const all=r.p.map(m=>({...m,...l.people.get(m.id)})).filter(v=>v.online)
     .sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths||b.hits-a.hits);
   const rows=all.map((p,i)=>`<div class="rank ${p.id===l.id?'marked':''}">
    <small>${String(i+1).padStart(2,'0')}</small><span class="t${p.team}">${squads[p.team]}</span>
    <b>${esc(p.name)}${p.bot?' <small>AI</small>':''}</b><span>${p.kills}</span><span>${p.deaths}</span>
    <span>${p.headshots}</span><span>${p.shots?Math.round(p.hits/p.shots*100):0}%</span></div>`).join('');
   const title=final?(s.winner===-1?'平局':me.team===s.winner?'行动胜利':'行动失利'):modes[r.mode];
   return `<article class="results"><header><div><small>灯塔港　 / 　${final?modes[r.mode]+' · '+esc(s.reason):'房间 '+esc(r.code)}</small><h2>${title}</h2></div>
    <strong><span class="t0">${s.score[0]}</span>　∶　<span class="t1">${s.score[1]}</span></strong></header>
    <div class="rank labels"><span>#</span><span>阵营</span><span>队员</span><span>击杀</span><span>死亡</span><span>爆头命中</span><span>命中率</span></div>
    ${rows}${final?'<div class="bottom">'+endButton('leave','退出房间')+(r.host===l.id?endButton('again','再来一局','primary'):'<span>等待房主再开一局</span>')+'</div>':''}</article>`;
 }
 over(){
   this.score=false;this.close();
   $('hud').hidden=$('board').hidden=true;$('screen').hidden=false;$('screen').className='finish';
   $('screen').innerHTML=this.ranking(true);
 }
 radar(p,l){
   const cv=$('radar'),c=cv.getContext('2d');
   if(!this.base){
     const b=this.base=document.createElement('canvas');b.width=b.height=360;
     const g=b.getContext('2d');
     g.translate(180,180);g.scale(5.24,5.24);
     g.fillStyle='#17252b';g.fillRect(-35,-35,70,70);g.fillStyle='#738183';g.fillRect(-28,-32,56,64);
     for(const a of boxes){
      if(a.y-a.h/2>1.95)continue;
      g.fillStyle=a.h>2.2?'#283337':'#46575b';
      g.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,a.d);
     }
     for(const site of sites){
       g.beginPath();g.arc(site.x,site.z,site.r+1,0,7);g.fillStyle='#d18929';g.fill();
       g.font='bold 6px Arial';g.textAlign='center';g.fillStyle='white';g.fillText(site.name,site.x,site.z+2);
     }
   }
   c.clearRect(0,0,360,360);c.drawImage(this.base,0,0);
   c.save();c.translate(180,180);c.scale(5.24,5.24);
   const b=l.state.bomb;
   if(b&&!b.carrier&&(b.planted||l.meta.team===0)){
     c.fillStyle='#ff5647';c.fillRect(b.x-1.2,b.z-1.2,2.4,2.4);
   }
   for(const m of l.roster.p){
    const q=m.id===p.id?p:l.people.get(m.id);
    if(!q||q.hp<=0||m.team!==l.meta.team||!m.online)continue;
    c.save();c.translate(q.x,q.z);c.rotate(-q.yaw);
    c.fillStyle=q.id===p.id?'#fff':'#3dfbff';c.strokeStyle='#142124';c.lineWidth=.4;
    c.beginPath();c.moveTo(0,-2.6);c.lineTo(1.68,1.7);c.lineTo(0,1.1);c.lineTo(-1.68,1.7);c.closePath();c.fill();c.stroke();
    c.restore();
   }
   c.restore();
 }
 tick(t){
   const g=this.game,l=g.link,s=l.state,p=g.self;
   this.frames++;
   if(t-this.start>600){this.fps=Math.round(this.frames*1000/(t-this.start));this.frames=0;this.start=t}
   if(!l.online&&l.ticket){write('hint','连接已中断，正在重连…');return}
   if(!p||!g.inGame||s.phase==='over')return;
   const now=l.now(),train=l.roster.mode==='train',plant=l.roster.mode==='bomb',q=g.watching||p;
   const w=W[q.weapon],inv=q.inv,ammo=inv[q.weapon],scope=q.weapon==='sniper'&&q.hp>0&&(g.watching?q.ads:g.ads>.9);
   $('scope').hidden=!scope;
   const aim=$('reticle');aim.hidden=!!(p.hp<=0||scope||g.ads>.83||w.slot>2);
   aim.className=['dynamic','dot','thin'][this.opts.cross];
   const bloom=spread(q,{ads:g.aim},q.streak);
   aim.style.setProperty('--gap',(this.opts.cross?3:clamp(4+bloom*360+Math.max(0,1-(now-g.shot)/140)*5,4,32))+'px');
   $('smoke').style.opacity=g.smoke;
   $('flash').style.opacity=clamp((this.flashEnd-t)/590,0,1);
   $('injured').style.opacity=$('direction').style.opacity=clamp((this.redEnd-t)/460,0,1);
   $('hit').style.opacity=clamp((this.marker-t)/125,0,1);
   if(t<this.nextHud)return;this.nextHud=t+42;
   this.radar(q,l);
   const spot=sites.find(a=>Math.hypot(q.x-a.x,q.z-a.z)<a.r);
   const zone=spot?spot.name+' 装置区':q.x>12?(q.z<4&&q.z>-10?'保税仓库':'东港码头'):q.x<-12?(q.y>2?'西侧高廊':'旧鱼市'):Math.abs(q.z)>17?(q.z>0?'南门广场':'北门广场'):'钟楼中路';
   write('place',zone);
   const time=Math.max(0,Math.ceil((s.until-now)/1000)),bomb=s.bomb;
   if(s.phase==='planted'&&now>this.nextBeep){this.audio.cue('beep');this.nextBeep=now+Math.min(930,140+time*46)}
   const phase=({buy:'购买阶段',end:'回合结束',planted:'装置已启动'})[s.phase];
   write('top',`<div><b class="t0">${s.score[0]}</b><strong class="${time<=10&&!train?'urgent':''}">${train?'训练':timecode(time)}</strong><b class="t1">${s.score[1]}</b></div>
    <small>${phase||(train?'灯塔港':plant?'第 '+s.round+' 回合':'先到 '+s.goal+' 击杀')}</small>`);
   write('health',`<div>${plant?'$ '+p.cash:train?'练习模式':squads[l.meta.team]}　<small>${p.shield>now?'出生保护':p.helmet?'头盔':''} ${p.kit?'拆除工具':''}</small></div>
   <strong class="${p.hp<30?'urgent':''}"><i>✚</i> ${p.hp}</strong><b>⛨ ${p.armor}</b><meter min="0" max="100" value="${p.hp}"></meter>`);
   write('ammo',`<div>${w.name}</div>${ammo&&w.slot<=2?'<strong class="'+(ammo.ammo<=w.mag*.2?'urgent':'')+'">'+ammo.ammo+'</strong> <span>/ '+(train&&s.infinite?'∞':ammo.reserve)+'</span>':''}`);
   write('slots',Object.keys(inv).sort((a,b)=>W[a].slot-W[b].slot).map(k=>`<div class="${q.weapon===k?'selected':''} ${W[k].slot===4?'grenade':''}"><span>${W[k].name.split(' ')[0]}</span><img src="/assets/catalog/${k}.webp" alt=""><b>${W[k].slot}</b></div>`).join(''));
   write('perf',(this.opts.showfps?this.fps+' FPS　':'')+l.ping+' ms');
   write('training',train?`命中 ${p.hits} / ${p.shots}　·　命中率 ${p.shots?Math.round(100*p.hits/p.shots):0}%<br>爆头 ${p.headshots}　·　${s.infinite?'无限弹药':'有限弹药'}<br>${s.bots?'AI 交战':'靶场练习'}`:'');
   const progress=(label,x)=>label+'<progress max="1" value="'+x+'"></progress>';
   let action='',hint='';
   const key=id=>'<kbd>'+keyName(this.opts.bindings[id])+'</kbd>';
   if(s.phase==='end')action=(s.winner===l.meta.team?'回合胜利':'回合失利')+'　'+esc(s.reason);
   else if(s.phase==='buy')action=key('buy')+' 购买装备';
   else if(bomb?.actor===p.id)action=progress(bomb.action==='plant'?'正在安装':'正在拆除',bomb.progress);
   else if(p.reload)action=progress('更换弹匣',clamp(1-(p.reload-now)/w.reload,0,1));
   else if(spot&&bomb?.carrier===p.id)action='长按 '+key('use')+' 安装装置';
   else if(bomb&&!bomb.carrier&&Math.hypot(p.x-bomb.x,p.z-bomb.z)<1.85&&!!l.meta.team===bomb.planted)action='长按 '+key('use')+(bomb.planted?' 拆除装置':' 拾取装置');
   else {
    const drop=s.drops.find(d=>Math.hypot(d.x-p.x,d.z-p.z,d.y-p.y)<1.8);
    if(drop)action=key('use')+' 拾取 '+W[drop.weapon].name;
    else if(w.slot<=2&&ammo?.ammo===0)action=key('reload')+' 换弹';
   }
   if(bomb?.carrier===p.id)hint='携带装置　·　前往 A 或 B 点';
   else if(s.phase==='planted')hint=bomb.site+' 点　·　'+(l.meta.team?'拆除装置':'保护装置');
   else if(now-g.epoch<6500)hint=key('buy')+' 军械库　'+key('score')+' 计分板　'+key('inspect')+' 检视';
   if(!g.locked&&!this.modal)hint='<strong>单击画面进入鼠标控制</strong>';
   $('hint').className=!g.locked?'unlock':'';
   write('hint',hint);write('action',p.hp>0||s.phase==='end'?action:'');
   write('death',p.hp<=0?`<b>已阵亡</b>　${p.respawn?'复活 '+Math.max(0,(p.respawn-now)/1000).toFixed(1)+' 秒':'等待下一回合'}
    ${g.watching?'<br>观战 '+esc(q.name)+'　·　左键切换':''}`:'');
   $('board').hidden=!this.score;
   if(this.score&&t>=this.nextBoard){write('board',this.ranking());this.nextBoard=t+160}
 }
}
function keyName(k){return k.replace(/^Key|^Digit/,'').replace('Left','').replace('Control','Ctrl')}
