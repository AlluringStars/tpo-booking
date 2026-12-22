const {spawn}=require('node:child_process');const path=require('node:path');const fs=require('node:fs');const net=require('node:net');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort(){return await new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{let p=s.address().port;s.close(()=>resolve(p));});});}
async function main(){
 const port=await freePort(),dir=path.resolve(process.env.TPO_LIVE_REPORT||path.join('api-report',new Date().toISOString().replace(/[:.]/g,'-')));fs.mkdirSync(dir,{recursive:true});
 const env={...process.env,PORT:String(port),TEST_PORT:String(port),TPO_LIVE_REPORT:dir,TPO_REPORT_TITLE:'Playwright — API бронирования аудиторий'};
 const server=spawn(process.execPath,[path.join(__dirname,'server.js')],{cwd:__dirname,env,stdio:'inherit'});
 try{
  let ready=false;for(let i=0;i<80;i++){try{const r=await fetch('http://127.0.0.1:'+port+'/api/health');if(r.ok){ready=true;break;}}catch{}await sleep(100);}
  if(!ready)throw Error('Сервер не запустился');
  const cli=path.join(path.dirname(require.resolve('playwright/package.json')),'cli.js');
  const runner=spawn(process.execPath,[cli,'test','--config',path.join(__dirname,'playwright.api.config.js')],{cwd:__dirname,env,stdio:'inherit'});
  const code=await new Promise((resolve,reject)=>{runner.on('exit',resolve);runner.on('error',reject);});
  console.log('API report: '+path.join(dir,'index.html'));process.exitCode=code===0?0:1;
 }finally{server.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
