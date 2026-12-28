import { waypoints } from '../shared/map.js';
import { trace,eye } from '../shared/physics.js';
import { reload,equip } from './combat.js';

// A bot uses sight lines and reaction time. Smoke and flash use the same
// server state as the human clients' visual effects.
function obscured(smokes,from,dx,dy,dz,d) {
  return smokes.some(s => {
    const x=s.x-from.x,y=s.y+1.1-from.y,z=s.z-from.z;
    const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(d*d)));
    return Math.hypot(x-t*dx,y-t*dy,z-t*dz)<2.55;
  });
}
function turn(yaw,target) {
  const diff=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
  return yaw+Math.max(-.112,Math.min(.112,diff));
}

// Training actors exist only in private train matches. Both the lobby and the
// score table get the explicit bot/target fields. Never backfill multiplayer.
export function addTrainers(game,createPlayer,includeTargets=true) {
  const add=(name,x,z,target,index=0)=>{
    const p=createPlayer(game.room.newId(),name,1,true);
    p.target=target;
    p.spawn={x,y:0,z,yaw:Math.PI};
    p.patrol=index%2?[7,8,9,1,0,1,9,8]:[4,3,2,1,0,1,2,3];
    p.destination=0;
    p.loadout='smg';
    game.players.set(p.id,p);
  };
  if(includeTargets) {
    add('固定靶',-1.42,19.25,'static');
    add('移动靶',0,11.15,'moving');
  }
  for(let i=0;i<Math.min(4,game.config.training.bots);i++)
    add('训练 AI '+(i+1),i%2?4.35:-4.35,-7-Math.floor(i/2)*2,'',i);
}

export function trainerInput(game,p,now) {
  const cmd={x:0,z:0,yaw:p.yaw,pitch:0,fire:false,at:now};
  if(p.hp<=0 || p.target==='static') return cmd;
  if(p.target==='moving') {
    const time=now-p.spawnAt;
    const x=p.spawn.x+2.2*Math.sin(time*.00127);
    p.vx=2.794*Math.cos(time*.00127);
    p.x=x;
    return cmd;
  }
  if(p.flinchUntil>now) {
    p.alertAt=0;
    cmd.crouch=true;
    return cmd;
  }
  const foe=game.living.find(o=>!o.bot);
  if(foe) {
    const head=eye(p), dst=eye(foe);
    dst.y-=.35;
    const dx=dst.x-head.x, dy=dst.y-head.y, dz=dst.z-head.z;
    const d=Math.hypot(dx,dy,dz)||.01;
    if (d<27 && !obscured(game.smokes,head,dx,dy,dz,d) &&
      trace(head,{x:dx/d,y:dy/d,z:dz/d},d).mat==='air') {
      if(!p.alertAt) p.alertAt=now+1050;
      const target=Math.atan2(-dx,-dz);
      cmd.yaw=turn(p.yaw,target);
      cmd.pitch=Math.asin(dy/d);
      const phase=(now-p.alertAt)%2400;
      cmd.fire=phase>=0 && phase<330 && Math.cos(cmd.yaw-target)>.999;
      if(phase>490 && phase<1650) cmd.x=.33*Math.sin((phase-490)*.00542+p.id);
      if(!p.inv[p.weapon].ammo) {
        if(p.inv[p.weapon].reserve) reload(game,p,now);
        else equip(game,p,'p1',now);
      }
      return cmd;
    }
  }
  p.alertAt=0;
  const [x,z]=waypoints[p.patrol[p.destination]];
  const dx=x-p.x,dz=z-p.z;
  if(Math.hypot(dx,dz)<.55) p.destination=(p.destination+1)%p.patrol.length;
  const target=Math.atan2(-dx,-dz);
  cmd.yaw=turn(p.yaw,target);
  cmd.z=Math.cos(cmd.yaw-target)>.90?.66:0;
  return cmd;
}
