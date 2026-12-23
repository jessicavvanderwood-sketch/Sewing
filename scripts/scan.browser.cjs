const {chromium}=require('playwright'),assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../dist');
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+req.url.split('?')[0]);if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('content-type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 try{
 const p=await browser.newPage({viewport:{width:1280,height:910},serviceWorkers:'block'});p.setDefaultTimeout(8000);
 p.on('pageerror',e=>console.log('ERROR',e.stack.slice(0,340)));
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,185))});
 await p.route('https://fonts.**',r=>r.abort());
 await p.goto((process.env.APP_URL||'http://127.0.0.1:'+server.address().port+'/index.html')+'#models');
 await p.evaluate(async()=>{
   const frame=document.createElement('canvas');frame.width=960;frame.height=720;
   const ctx=frame.getContext('2d');
   window.stance=angle=>{
     const c=document.createElement('canvas');c.width=450;c.height=720;
     humanPreview.draw(c,getModel('jessica-studio'),angle);
     ctx.fillStyle='#fafafa';ctx.fillRect(0,0,960,720);ctx.drawImage(c,255,0);
   };
   stance(0);
   const stream=frame.captureStream(25);window.track=stream.getVideoTracks()[0];
   navigator.mediaDevices.getUserMedia=async()=>stream;
   await modelPerson.prepare();
 });
 await p.click('[data-action=add-model]');await p.fill('#model-form [name=name]','Example scan');await p.fill('#model-form [name=height]','170');await p.click('[data-model-camera] summary');await p.selectOption('[data-scan-mode]','quick');await p.selectOption('[data-countdown]','0');
 await p.click('[data-camera-start]');await p.evaluate(()=>stance(0));
 async function capture(k){
   await p.click('[data-camera-'+k+']');await p.waitForFunction(()=>!document.querySelector('[data-camera-clear]').disabled||!document.querySelector('[data-camera-front]').disabled);
   console.log(k,await p.innerText('[data-model-camera] [role=status]'),await p.innerText('[data-scan-summary]'))
 }
 await capture('front');await capture('side');
 assert.match(await p.innerText('[data-model-camera] [role=status]'),/identical/);
 await p.evaluate(()=>stance(Math.PI/2));await p.waitForTimeout(400);await capture('side');
 assert.equal(await p.evaluate(()=>track.readyState),'ended');
 await p.click('#model-form button:not([type])');
 await p.reload();assert(await p.evaluate(()=>{const b=state.models.at(-1);if(!b.scan)return false;
 const a=humanPreview.fittingSurface(b,sewingModels.proportions(b)),c=humanPreview.fittingSurface({...b,scan:null},sewingModels.proportions(b));
 return b.scan.personViews.front&&b.scan.personViews.side&&b.height===170&&b.bust===92&&b.scan.front.length===9&&b.scan.side.length===9&&a.vertices.some(([x],i)=>Math.abs(x-c.vertices[i][0])>.0001);
 }));console.log('PASS two-view scan, reload and mesh change');
 await p.click('[data-action=add-model]');await p.click('[data-model-camera] summary');
 await p.selectOption('[data-scan-mode]','quick');
 await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError'))});
 await p.click('[data-camera-start]');assert.match(await p.innerText('[data-model-camera] [role=status]'),/declined/);
 console.log('PASS camera denial');
 }finally{await browser.close();server.close()}
})()
