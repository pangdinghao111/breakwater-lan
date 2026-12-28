// Windows one-click launcher. Stop commands are local to this copy of the game.
// The LAN HTTP service has no stop endpoint and does not serve the server folder.
import { startServer } from './main.js';
import { createServer,connect } from 'node:net';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const here=fileURLToPath(new URL('.',import.meta.url)).toLowerCase();
const key=createHash('sha256').update(here).digest('hex').slice(0,22);
const endpoint='\\\\.\\pipe\\Breakwater-'+key;
const mode=process.argv[2] || 'start';
function openBrowser(port){
 if(process.env.BW_NO_BROWSER==='1')return;
 const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://localhost:'+port+'/'],{windowsHide:true,stdio:'ignore'});
 browser.on('error',()=>console.log('请在浏览器中手动打开本机游戏地址。'));
 browser.unref();
}
function existing(cmd){
 return new Promise(resolve=>{
   const conn=connect(endpoint);let reply='';
   conn.setTimeout(2600,()=>conn.destroy());
   conn.once('connect',()=>conn.write(cmd+'\n'));
   conn.on('data',buf=>reply+=buf.toString());
   conn.on('error',()=>resolve(''));
   conn.on('close',()=>resolve(reply));
 });
}
function addresses(game){
 return ['断潮行动   /   BREAKWATER','游戏服务已启动','','本机游戏地址　 http://localhost:'+game.port,
  ...game.ips.map(url=>'局域网游戏地址 '+url),game.ips.length?'同事打开局域网地址后，选择「加入房间」。':'请检查以太网或 Wi-Fi 连接。',
  '请保留本窗口。按 Ctrl+C 或双击「停止游戏」关闭服务。'].join('\n');
}
async function launch(){
 const previous=await existing(mode==='stop'?'stop':'show');
 if(previous){console.log(previous);return}
 if(mode==='stop'){console.log('本目录的游戏服务未运行。');return}
 const service=await startServer();
 const message=addresses(service);
 let closing=false;
 async function stop(socket){
   if(closing)return;closing=true;
   control.close();
   await service.close();
   socket?.end('游戏服务已停止。');
   console.log('游戏服务已停止。');
 }
 const control=createServer(socket=>{
   socket.setTimeout(1200,()=>socket.destroy());
   socket.on('error',()=>socket.destroy());
   socket.once('data',data=>{
    if(data.toString().trim()==='stop')stop(socket);
    else {socket.end(message);openBrowser(service.port)}
   });
 });
 control.on('error',e=>{console.error(e.message);service.close();process.exitCode=1});
 control.listen(endpoint,()=>{console.log(message);openBrowser(service.port)});
 process.once('SIGINT',()=>stop());
 process.once('SIGTERM',()=>stop());
}
launch().catch(e=>{
 console.error(e.code==='EADDRINUSE'?'端口已被其他程序占用，请在 config.json 修改 port 后重试。':e.message);
 process.exitCode=1;
});
