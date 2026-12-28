// Delta snapshots are ordered by WebSocket. The roster owns identity and team.
export class Link {
  constructor(onChange,onEvent,notify){
    this.onChange=onChange;this.onEvent=onEvent;this.notify=notify;
    this.clear();this.ping=0;this.offset=0;
    setInterval(()=>this.send({t:'p',ts:Date.now()}),1000);
  }
  clear(){
    this.people=new Map();this.frames=[];this.id=0;this.ticket=null;
    this.retry=0;this.roster=null;this.state={phase:'home'};this.seq=0;this.online=false;
  }
  now(){return Date.now()+this.offset}
  send(m){if(this.ws?.readyState===1)this.ws.send(JSON.stringify(m))}
  join(request){
    if(this.ws)this.ws.onclose=null,this.ws.close();
    clearTimeout(this.retryTimer);
    const ws=this.ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
    ws.onopen=()=>{this.send({t:'p',ts:Date.now()});this.send({t:'j',...request})};
    ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.t==='w'){
        this.ticket={code:m.code,token:m.token,name:request.name};
        sessionStorage.setItem('bwTicket',JSON.stringify(this.ticket));
        this.id=m.id;this.online=true;this.seq=0;this.frames.length=0;
        if(this.retry)this.notify('连接已恢复');
        this.retry=0;this.onChange('identity');return;
      }
      if(m.t==='r'){
        this.roster=m;
        for(const [id] of this.people)if(!m.p.some(a=>a.id===id&&a.online))this.people.delete(id);
        this.onChange('roster');return;
      }
      if(m.t==='s'){
        const {t,p,full,...fields}=m;
        const old=this.state,oldSelf=this.people.get(this.id);
        if(full)this.people.clear();
        for(const a of p)this.people.set(a.id,{...this.people.get(a.id),...a});
        this.state={...(full?{}:old),...fields};
        this.frames.push({time:m.now,people:new Map(this.people)});
        if(this.frames.length>12)this.frames.shift();
        this.onChange('snapshot',old,oldSelf);return;
      }
      if(m.t==='p'){
        const rtt=Date.now()-m.ts;
        if(rtt<2000){
          const delta=m.now+rtt/2-Date.now();
          this.offset=this.ping?this.offset*.85+delta*.15:delta;
          this.ping=rtt;
        }
      }
      if(m.t==='e')this.onEvent(m);
      if(m.t==='error'||m.t==='full'){
        this.notify(m.message||'房间已满');
        if(!this.online)this.leave();
      }
    };
    ws.onclose=e=>{
      this.online=false;this.onChange('offline');
      if(e.code===1000&&this.ticket){this.leave();this.notify('本次会话已在另一页面打开');return}
      if(!this.ticket&&!request.token){this.leave();this.notify('无法连接主机，请检查服务');return}
      this.retryTimer=setTimeout(()=>this.join(this.ticket||request),Math.min(4500,500*(++this.retry)));
    };
  }
  restore(){
    const stored=sessionStorage.getItem('bwTicket');
    if(stored)this.join(JSON.parse(stored));
  }
  leave(){
    sessionStorage.removeItem('bwTicket');clearTimeout(this.retryTimer);
    if(this.ws){this.ws.onclose=this.ws.onmessage=null;this.send({t:'leave'});this.ws.close();this.ws=null}
    this.clear();this.onChange('leave');
  }
  sample(){
    const at=this.now()-85,frames=this.frames;
    let a=frames[0],b=a;
    if(!a)return [];
    for(const f of frames){b=f;if(f.time>=at)break;a=f}
    const k=Math.max(0,Math.min(1,(at-a.time)/Math.max(1,b.time-a.time)));
    const result=[];
    for(const meta of this.roster?.p||[]){
      const id=meta.id,p=a.people.get(id),q=b.people.get(id)||this.people.get(id);
      if(!q||!meta.online||!this.people.has(id))continue;
      const r={...meta,...q};
      if(p&&Math.hypot(p.x-q.x,p.z-q.z)<2.5&&p.deaths===q.deaths&&!!q.hp===!!p.hp){
        for(const key of ['x','y','z','pitch'])r[key]=p[key]+(q[key]-p[key])*k;
        r.yaw=p.yaw+Math.atan2(Math.sin(q.yaw-p.yaw),Math.cos(q.yaw-p.yaw))*k;
      }
      result.push(r);
    }
    return result;
  }
  get me(){return this.people.get(this.id)}
  get meta(){return this.roster?.p.find(p=>p.id===this.id)}
}
