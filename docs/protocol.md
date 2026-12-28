# 灯塔港 · 网络协议
同源 /ws JSON。id 是数字，mode 为 tdm / bomb / train。phase 为 lobby / buy / live / planted / end (回合结束) / over (整局结束)。时间戳为服务器毫秒 Date.now()，朝向为弧度。

## 客户端消息
- {t:'p',ts} 回 {t:'p',ts,now}
- {t:'j',name,code?,mode?,room?,token?} 有 code 加入/恢复，无则以 mode 创建名为 room 的房间。train 自动开始。
- {t:'team',team}，{t:'ready',ready:boolean}，{t:'mode',mode}，{t:'start'}，{t:'again'} 返回大厅，{t:'leave'}
- {t:'i',seq,x,z,yaw,pitch,walk,crouch,jump,use,ads,fire,at} 每步，x 右1，z 前1。at 为客户端估计的服务器时间，服务端再减插值时间 85ms，输入角度已经包含客户端可控的视角反冲，勿二次加后坐。服务端每tick消耗一份，缺包短暂沿用。
- {t:'buy',weapon} 可用 armor / helmet / kit，{t:'switch',weapon}，{t:'reload'}，{t:'drop'}，{t:'infinite',value:boolean}

## 服务端消息
- {t:'w',id,token,code}，{t:'error',message}，{t:'full'}
- {t:'r',host,code,name,mode,p:[{id,name,team,ready,online,bot}]} roster 改变和加入后发
- {t:'s',now,full:boolean,p:[{id,x,y,z,yaw,pitch,vx,vy,vz,grounded,crouch,hp,armor,helmet,weapon,reload,ads,kills,deaths,cash,seq,respawn,kit,shots,hits,headshots,streak,inv}],phase,until,round,score:[0,0],winner,bomb,drops,grenades,smokes,reason,infinite} 支持增量，full 时重建，否则 p 按id合并属性，其余存在就替换，roster 移除则删人。inv 为 {r1:{ammo,reserve},...}，reload/respawn/until 绝对结束毫秒无则0。streak 连发数。winner 0/1/平局 -1。bomb 为 null 或 {carrier,x,y,z,site,planted,actor,action,progress} action=plant/defuse，progress 0..1。drops/烟/投掷数组元素 {x,y,z,weapon,id,until?}。掉落和安装长按 E(use)。比分按攻守，换边同步换分。
- {t:'e',type,...} type=shot {id,weapon,x,y,z,hits:[{x,y,z,mat,id?,head?,damage?}]} 每发一次含末端坐标，mat为 flesh 表示人物，id为受害人。kill {id,victim,weapon,head}，hurt {id,victim,damage,x,y,z} xyz为来源，blast {x,y,z,weapon,id}，flash {victim,duration} 毫秒，reload/switch/jump/land/step/bounce {id,x,y,z,weapon?,mat?}，tip {message}。如有新增告诉前端。

## 共用代码
- shared/weapons.js exports W 字典 W.r1 等，条目 {name,slot,damage,delay,mag,reserve,reload,spread,range,pen,price,speed,pellets,auto,draw}，slot 1..5，delay/reload/draw 毫秒，pen 穿甲比例0..1，speed m/s，刀与道具 mag=1。export function spread(p,input,streak) 返回弧度散布。export function direction(yaw,pitch,spread=0) 返回 {x,y,z}。护具价格另 export const gear={armor:650,helmet:350,kit:400}
- shared/physics.js export function move(p,input,dt,others=[]) 原地修改 p，dt 秒，others 为其他玩家对象数组(可不传)，p={x,y,z,yaw,pitch,vx,vy,vz,grounded,crouch,weapon}，jump 按住自动跳。export function eye(p) 返回 {x,y,z}。export function trace(origin,dir,maxDistance,players=[],ignoreId=0,pierce=false) 返回 {x,y,z,distance,mat,id?,head?,mult,nx,ny,nz}。mat='air' 未命中，'flesh' 角色，mult 已含部位倍率与穿透(头4，腿0.73，胸1，腹1.2)，pierce=true 可穿薄木/玻璃，方向归一化。玩家需 hp>0。export function floorAt(x,z,limit=Infinity) 最高不超过limit的地板高度。
- shared/map.js exports boxes,spawns,sites,bounds,waypoints，单位米。

