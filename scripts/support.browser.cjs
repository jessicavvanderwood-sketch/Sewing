// Run with Playwright and Chrome against an isolated, disposable browser profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 const base=process.env.APP_URL||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
 const errors=[];
 const p=await browser.newPage({viewport:{width:1320,height:840},reducedMotion:'reduce'});p.setDefaultTimeout(18000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,500))});
 if(!process.env.APP_URL)await p.route('https://**',r=>r.abort());
 const L=s=>p.locator(s).first(),click=s=>L(s).click(),sel=(s,x)=>L(s).selectOption(x);
 const ctrl=k=>'[data-control="'+k+'"]',field=k=>'main [name="'+k+'"]';
 try{

 await p.goto(base+'#library');
 await click('main [data-action=fit][data-id=skirt]');
 await p.waitForSelector('#model');
 const getCanvas=()=>p.evaluate(()=>{
   const c=document.querySelector('#model'),ctx=c.getContext('2d');
   return ctx.getImageData(0,0,c.width,c.height).data.reduce((s,v)=>s+v,0);
 });
 const before=await getCanvas();
 await click(ctrl('settings'));
 await sel(ctrl('lighting'),'2');assert.notEqual(await getCanvas(),before);
 await click('.pressure-options:not([data-slip]) summary');
 await L(ctrl('reduction')).fill('15');
 const rigid=await L(ctrl('loads')).innerText();
 assert.match(rigid,/Waist [1-9]/);
 await L(ctrl('softness')).fill('85');
 assert.notEqual(await L(ctrl('loads')).innerText(),rigid);
 console.log('PASS lighting, compression & compliance',rigid,await L(ctrl('loads')).innerText());
 await click(ctrl('relax'));
 await click('[data-slip] summary');
 await sel(ctrl('friction'),'0.12');
 async function run(){
   await click(ctrl('support-test'));
   await p.waitForFunction(()=>document.querySelector('[data-control=shift]').textContent.includes('peak shift'));
   await p.waitForTimeout(2500);
   const text=await L(ctrl('shift')).innerText();
   console.log(text);
   return parseFloat(text.match(/shift ([\d.]+)/)[1]);
 }
 const first=await run();
 await L(ctrl('reinforce')).check();
 const reinforced=await run();
 assert(reinforced<first);
 await click(ctrl('settings'));await sel('#fit-pose','sit');
 await click('[value=make]');await p.waitForSelector('#save-fit-form');
 await click('#save-fit-form button');await p.waitForSelector('#modal .check-list');
 async function verify(){
   const packet=await p.evaluate(()=>{
     const pattern=getOrderPattern(state.orders[0]);
     return [pattern.steps.filter(s=>s.startsWith('Support fitting ·')).length,
       pattern.steps.some(s=>s.startsWith('Basted fit check.')),pattern.tools.includes('Petersham'),
       pattern.steps.length===pattern.visuals.length];
   });
   assert.deepEqual(packet,[1,true,true,true]);
 }
 await verify();await p.reload();await verify();
 console.log('PASS support comparison and saved fitting WO');
 await p.goto(base+'#overview');await p.reload();await click('main [data-action=fresh]');
 await p.fill(field('name'),'Test reinforced skirt');await sel(field('model'),'skirt');
 await click(ctrl('settings'));await click('[data-slip] summary');await L(ctrl('reinforce')).check();
 await click(ctrl('settings'));await click('[name=save][value=order]');await p.waitForSelector('#modal .check-list');
 await verify();assert.deepEqual(errors,[]);
 console.log('PASS design WO with illustrated support steps');
 }finally{await browser.close()}
})()
