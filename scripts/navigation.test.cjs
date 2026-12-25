// Run with Playwright and Chrome against an isolated, disposable browser profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 const base=process.env.APP_URL||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
 const errors=[];
 const p=await browser.newPage({viewport:{width:1320,height:840},reducedMotion:'reduce'});p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(45000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,500))});
 if(!process.env.APP_URL)await p.route('https://**',r=>r.abort());
 const L=s=>p.locator(s).first(),click=s=>L(s).click(),v=s=>L(s).inputValue(),sel=(s,x)=>L(s).selectOption(x);
 const go=async k=>{await click('nav a[href="#'+k+'"]');await p.waitForTimeout(180)};
 const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+name+'48.jpg',quality:80})};
 const ctrl=k=>'[data-control="'+k+'"]',field=k=>'main [name="'+k+'"]';
 async function test(label,fn,route='overview'){
   try{
     await p.goto(base+'#'+route);await p.reload();await p.waitForSelector('main > *:visible');
     await fn();console.log('PASS '+label);
   }catch(e){errors.push(label);console.log('FAIL '+label,e.stack.slice(0,700));await shot('error'+errors.length)}
 }
 try{
 await test('Dashboard, filters, settings and help',async()=>{
   await shot('home');await click('[data-stat="1"]');await p.waitForSelector('#order-status');assert.equal(await v('#order-status'),'Open');
   await go('brand');await p.waitForSelector('#brand-form');await go('basics');await click('.lesson-shortcuts button');await p.waitForSelector('.lesson[open]');
 });
 await test('Design, wind, fit, pull, save and reload',async()=>{
   await click('main [data-action=fresh]');await p.fill(field('name'),'Bias test');await sel(field('model'),'skirt');
   await sel(field('fabric'),'Cotton jersey');await sel(field('productionSize'),'S');
   await click(ctrl('settings'));await sel(ctrl('grain'),'45');await click(ctrl('settings'));
   await click(ctrl('fan'));await p.waitForFunction(()=>document.querySelector('[data-control=report]').textContent.includes('Peak'));
   await click(ctrl('side'));await click('[data-design-panel-tab=fit]');await click(ctrl('pull'));
   const r=await L('#design-model').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height*.63);await p.mouse.down();await p.mouse.move(r.x+r.width*.65,r.y+r.height*.7,{steps:5});await p.mouse.up();
   for(const tab of ['layers','seams','lace','design'])await click('[data-design-panel-tab='+tab+']');
   await go('fabrics');await go('studio');await p.reload();await p.waitForSelector('#design-form');
   for(const [k,x] of [['model','skirt'],['name','Bias test'],['productionSize','S'],['fabric','Cotton jersey']])assert.equal(await v(field(k)),x);
   assert.equal(await v(ctrl('grain')),'45');assert.equal(await L(ctrl('fan')).innerText(),'Stop wind');
   await click(ctrl('fan'));await click('[value=library][name=save]');
   await p.waitForFunction(()=>state.custom.some(o=>o.name==='Bias test'));
   await click('[name=save][value=order]');await p.waitForSelector('#modal .check-list');
   assert.equal(await p.evaluate(()=>state.orders[0].size),'S');
   await click('#modal [data-action=preview-garment]');await click('#garment-preview-dialog '+ctrl('gust'));
   await p.waitForSelector('#garment-preview-dialog [data-control=report]:has-text("Peak")');
   assert.equal(await v('#preview-size'),'S');await p.keyboard.press('Escape');await p.keyboard.press('Escape');
 });
 await test('Fabric, model and part pickers',async()=>{
   await p.fill('#fabric-search','denim');await shot('swatches');await click('.swatch .more');await click('#use-swatch');await p.waitForSelector('#design-form');
   assert.match(await v(field('fabric')),/denim/i);assert.equal(await v(field('model')),'skirt');
   await click('[aria-label="Browse fabrics"]');await p.fill('#picker input','poplin');await click('[data-star]');await click('[data-use]');assert.match(await v(field('fabric')),/poplin/i);
   await click('[aria-label="Browse models"]');await click('[data-use="1"]');await go('models');await p.fill('#model-search','Jess');await click('main .pattern:visible [data-action=apply-model]');await p.waitForSelector('#design-form');
   assert.equal(await v(field('fitModelId')),'jessica-studio');
   await click('main [data-action=add-model]');await p.fill('#model-form [name=name]','New tester');await click('#model-form button[type=submit],#model-form button:not([type])');await p.waitForSelector('#modal:not([open])',{state:'attached'});
   await click('[data-fit-fabric-details] summary');await click('main [data-action=upload-fabric]');await p.fill('#fabric-form [name=name]','Swatch example');await click('#fabric-form [type=submit]');assert.equal(await v(field('fabric')),'Swatch example');
   await go('fabrics');assert.equal(await v('#fabric-search'),'denim');
 },'fabrics');
 await test('Revisions, grading and alterations',async()=>{
   await p.fill('#pattern-search','studio dress');await click('main [data-action=fit][data-id=dress]');
   await sel(field('fabric'),'Cotton jersey');await sel(field('productionSize'),'S');
   await sel('#fit-pose','sit');await click(ctrl('settings'));await sel(ctrl('grain'),'45');await click(ctrl('settings'));
   await L(field('waist')).evaluate(e=>{e.value=2;e.dispatchEvent(new Event('input',{bubbles:true}))});
   await go('library');assert.equal(await v('#pattern-search'),'studio dress');await go('studio');await p.reload();
   assert.equal(await v(field('waist')),'2');assert.equal(await v('#fit-pose'),'sit');assert.equal(await v(ctrl('grain')),'45');
   const count=await p.evaluate(()=>state.orders.length);await click('[value=revision]');
   await p.waitForFunction(()=>getPattern(fitPattern)?.revision===1);assert.equal(await p.evaluate(()=>state.orders.length),count);
   await click('[value=make]');await p.waitForSelector('#save-fit-form');await click('#save-fit-form button');await p.waitForSelector('#modal .check-list');
   assert.equal(await p.evaluate(()=>state.orders[0].size),'S');
 },'library');
 await test('Preview and guide, order progress, edit and return',async()=>{
   await click('#pattern-count + button');await click('[data-action=preview-garment]');await click('.preview-links [data-action=pattern]');await click('#modal [data-action=new]');
   await p.fill('#order-form [name=title]','Demo order');await click('#order-form button');await p.waitForSelector('#modal .check-list');await shot('order');
   for(const k of ['cut','materials','machine','steps'])await click('[data-jump='+k+']');
   await click('.check-list input');await click('[data-action=edit-order]');await p.fill('#order-form [name=title]','Edited order');await click('#order-form button');await p.waitForSelector('.check-list');assert(await L('.check-list input').isChecked());
   await p.keyboard.press('Escape');await go('orders');await click('.wo-card [data-action=resume]');await click('.jumps summary');await click('.jumps [data-action=archive-order]');await click('#notice button');
   assert.equal(await p.evaluate(()=>state.archive.orders.length),0);
 },'library');
 await test('Legacy route, mobile and overflow',async()=>{
   await p.setViewportSize({width:390,height:844});
   await p.waitForSelector('.loom');await shot('mobile');
   for(const k of ['overview','library','fabrics','models','basics','brand','orders','design','fitting']){
     await p.goto(base+'#'+k);await p.waitForTimeout(300);
     const w=await p.evaluate(()=>document.documentElement.scrollWidth);if(w>392)throw Error(k+' width '+w);
     if(['fabrics','design','library'].includes(k))await shot('mobile'+k);
   }
 },'drape');
 }finally{await browser.close()}
 assert.deepEqual(errors,[]);
})()
