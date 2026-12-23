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
 await p.click('[data-action=add-model]');
 const height='#model-form [name=height]';
 await p.click('[data-model-camera] summary');
 await p.click('[data-camera-start]');
 assert.match(await p.innerText('[data-model-camera] [role=status]'),/height/);
 await p.fill(height,'168');
 await p.selectOption('[data-countdown]','0');
 await p.click('[data-camera-start]');
 const take=async angle=>{
   await p.evaluate(i=>stance(Math.PI*i/4),angle);await p.waitForTimeout(250);
   await p.click('[data-camera-turn]');
   await p.waitForFunction(()=>!document.querySelector('[data-camera-turn]').disabled||track.readyState==='ended');
   console.log(angle,await p.innerText('[data-model-camera] [role=status]'));
 };
 await take(0);await take(0);
 assert.match(await p.innerText('[data-model-camera] [role=status]'),/previous angle/);
 await p.click('[data-camera-undo]');
 for(let i=0;i<8;i++){
   await take(i);
   assert.equal(await p.locator('[data-camera-progress]').evaluate(el=>el.value),i+1);
 }
 assert.equal(await p.evaluate(()=>track.readyState),'ended');
 console.log(await p.innerText('.scan-report'));
 const measure=k=>p.locator('#model-form [name='+k+']').inputValue().then(Number);
 for(const [k,n] of Object.entries({bust:92,waist:74,hip:98,shoulder:39}))assert(Math.abs(await measure(k)-n)<=6,k);
 const waist=await measure('waist');
 await p.fill('#model-form [name=bust]','96');
 await p.fill(height,'176');
 assert.equal(await measure('bust'),96);
 assert(Math.abs(await measure('waist')-waist*176/168)<.6);
 await p.fill(height,'168');
 await p.locator('[data-posture=forward]').fill('4');
 await p.locator('[data-posture=shoulder]').fill('2.5');
 await p.click('#model-form button:not([type])');
 await p.waitForSelector('#model-form',{state:'hidden'});
 await p.reload();
 assert(await p.evaluate(()=>{
   const b=state.models.at(-1);
   if(b?.scan?.mode!=='360'||b.bust!==96||b.posture?.forward!==4||b.posture.shoulder!==2.5||
     b.scan.calibration.spans.length!==8||JSON.stringify(b.scan).length>2400)return false;
   const a=humanPreview.fittingSurface(b,sewingModels.proportions(b));
   const c=humanPreview.fittingSurface({...b,posture:{}},sewingModels.proportions(b));
   return a.vertices.some((v,i)=>Math.abs(v[2]-c.vertices[i][2])>.04)&&
      a.vertices.every((v,i)=>v[1]<.9||Math.abs(v[2]-c.vertices[i][2])<.0001);
 }));
 console.log('PASS 360 scan with only height, calibrated dimensions, protected edits, posture and persistence');
 }finally{await browser.close();server.close()}
})()
