// Simulation units: metres, seconds for movement, milliseconds for actions.
function spec(name,slot,damage,delay,mag,reserve,reload,spread,range,pen,price,speed,auto,kick,move,draw=390,pellets=1){
  return Object.freeze({name,slot,damage,delay,mag,reserve,reload,spread,range,pen,price,speed,auto,kick,move,draw,pellets});
}
export const W=Object.freeze({
  r1:spec('K-41 潮锋',1,34,101,30,90,2180,.0009,110,.73,2700,4.95,true,.0078,.023),
  r2:spec('AR-9 枭隼',1,30,85,30,90,1970,.0007,100,.78,2950,5.02,true,.0062,.019),
  sniper:spec('S-80 远礁',1,115,1370,5,25,3030,.0001,180,.93,4750,4.32,false,.032,.09,670),
  smg:spec('VX-7 海蜂',1,24,68,32,128,1650,.0021,68,.58,1350,5.6,true,.004,.011,295),
  shotgun:spec('F-12 岩锤',1,17,770,7,28,2520,.052,33,.51,1600,4.91,false,.021,.016,485,9),
  p1:spec('P-16 雨燕',2,29,154,16,64,1540,.0016,62,.61,250,5.63,false,.008,.015,235),
  p2:spec('H-7 黑鲨',2,54,290,7,35,1860,.0012,83,.85,700,5.38,false,.018,.03,320),
  knife:spec('破浪刃',3,56,405,1,0,0,0,2.07,.8,0,6.15,true,0,0,210),
  he:spec('高爆手雷',4,94,650,1,0,0,0,8,.68,300,5.6,false,0,0,310),
  smoke:spec('烟雾弹',4,0,670,1,0,0,0,4,0,300,5.68,false,0,0,330),
  flash:spec('闪光弹',4,0,630,1,0,0,0,15,0,200,5.7,false,0,0,290),
  bomb:spec('信标装置',5,0,1000,1,0,0,0,0,0,0,5.52,false,0,0,340)
});
export const gear=Object.freeze({armor:650,helmet:350,kit:400});
export function spread(p,input,streak=0){
  const w=W[p.weapon]||W.r1;
  if(w.slot>2)return 0;
  const movement=Math.max(0,Math.hypot(p.vx,p.vz)/w.speed-.08);
  return (w.spread+(p.weapon==='sniper'&&!input.ads?.046:0)+
    Math.min(12,streak)*w.kick*.103+movement*w.move)*(p.crouch?.68:1)*(input.ads?.77:1)+(p.grounded?0:.085);
}
export function direction(yaw,pitch,spread=0){
  if(spread){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*spread; yaw+=Math.cos(a)*r;pitch+=Math.sin(a)*r;}
  const c=Math.cos(pitch);
  return {x:-Math.sin(yaw)*c,y:Math.sin(pitch),z:-Math.cos(yaw)*c};
}
const patterns={
 r1:[0,.15,-.18,.17,-.35,-.55,-.84,-.35,.64,.86,1,.87,.47,-.01,-.55,-1,-.86,-.35,.42,.79],
 r2:[0,-.18,.15,-.1,.34,.49,.64,-.26,-.56,-.72,-.82,-.46,.28,.59,.6,.82],
 smg:[0,.24,.38,-.16,-.42,-.5,.35,.55,.75,.32,-.58,-.61]
};
export function recoil(id,n){
 const a=patterns[id]||[0,.08,-.12],k=W[id].kick;
 return [k*a[n%a.length],k*(n<5?.84+n*.12:Math.max(.27,1.24-(n-4)*.135))];
}
