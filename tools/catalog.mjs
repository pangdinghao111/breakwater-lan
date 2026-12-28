// Render shopping thumbnails directly from the in-game weapon meshes.
import {startServer} from '../server/main.js';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.BW_PLAYWRIGHT||'playwright-core');
const server=await startServer(0,undefined,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.BW_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-proxy-server']});
try{
 const page=await browser.newPage();
 await page.route('**/catalog',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script><body></body>'}));
 await page.goto('http://127.0.0.1:'+server.port+'/catalog');
 const images=await page.evaluate(async()=>{
   const T=await import('three');
   const {specs,createGun}=await import('/client/meshArsenal.js');
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(720,260);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
   const s=new T.Scene(),sky=new T.HemisphereLight(0xffffff,0xf0deca,2.4);
   const {RGBELoader}=await import('/vendor/addons/loaders/RGBELoader.js');
   const env=await new RGBELoader().loadAsync('/assets/sky.hdr');env.mapping=T.EquirectangularReflectionMapping;s.environment=env;
   const sun=new T.DirectionalLight(0xffe7cc,4),rim=new T.DirectionalLight(0xb0d4ff,5);
   sun.position.set(-3,4,-2);rim.position.set(2,1,0);
   s.add(sky,sun,rim);
   const all={};
   for(const k of Object.keys(specs)){
     const root=createGun(k,true).root;
     root.rotation.z=.13;root.rotation.y=.15;s.add(root);
     const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
     const w=Math.max(size.z,size.y*720/260)*.56,h=w*260/720;
     const cam=new T.OrthographicCamera(-w,w,h,-h,.01,7);
     cam.position.copy(center);cam.position.x-=2;cam.lookAt(center);
     renderer.render(s,cam);
     all[k]=renderer.domElement.toDataURL('image/webp',.94).split(',')[1];
     s.remove(root);
   }
   renderer.dispose();
   return all;
 });
 for(const [key,content] of Object.entries(images)){
  writeFileSync(new URL('../assets/catalog/'+key+'.webp',import.meta.url),Buffer.from(content,'base64'));
 }
 console.log(Object.keys(images));
}finally{await browser.close();await server.close()}
