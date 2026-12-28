import * as T from 'three';
import {Game,readOptions} from './game.js';
import {Engine} from './engine.js';
import {UI,$} from './ui.js';
import {Sound} from './audio.js';
const opts=readOptions(),audio=new Sound(),ui=new UI(),game=new Game($('world'),ui,audio,opts);
function fail(e){console.error(e);$('loading').hidden=false;$('progress').textContent='加载失败 · '+(e.message||e)+'。请启用浏览器硬件加速并刷新。'}
try{
 audio.volume(opts.volume);
 T.DefaultLoadingManager.onProgress=(_,n,total)=>$('progress').textContent='灯塔港　'+n+' / '+total;
 T.DefaultLoadingManager.onError=url=>fail('资源不可用 '+url);
 let ready=false;
 T.DefaultLoadingManager.onLoad=()=>{ready=true};
 game.engine=new Engine(game.canvas,opts,audio);
 ui.init(game);game.link.restore();
 let last=performance.now(),started=false;
 function draw(t){
   const dt=Math.min(.14,(t-last)/1000);last=t;
   game.frame(dt);game.engine.frame(game,dt,t/1000);ui.tick(t);
   if(ready&&!started){started=true;$('loading').hidden=true}
   requestAnimationFrame(draw);
 }
 requestAnimationFrame(draw);
 // Read-only diagnostics for local performance tests. No authority over simulation.
 window.telemetry=()=>({fps:ui.fps,ping:game.link.ping,meta:game.link.meta,phase:game.link.state.phase,me:game.self,
  score:game.link.state.score,peers:game.link.sample(),draws:game.engine.r.info.render.calls,triangles:game.engine.r.info.render.triangles,
  memory:game.engine.r.info.memory,loaded:game.engine.loaded});
}catch(e){fail(e)}
