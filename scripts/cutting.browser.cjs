const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 const base=process.env.APP_URL||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
 const errors=[];
 const p=await browser.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(16000);p.setDefaultNavigationTimeout(60000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,500))});
 if(!process.env.APP_URL)await p.route('https://**',r=>r.abort());
 const L=s=>p.locator(s).first(),click=s=>L(s).click(),v=s=>L(s).inputValue(),sel=(s,x)=>L(s).selectOption(x);
 const op=s=>click('#cut-room [data-do="'+s+'"]'),shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+name+'50.png'})};
 const get=async s=>{const [f]=await Promise.all([p.waitForEvent('download'),op(s)]);return fs.readFileSync(await f.path())};
 try{
 await p.goto(base+'#library',{waitUntil:'domcontentloaded'});await click('main .cut-start');await shot('block');
 const start=await p.evaluate(()=>Object.keys(drafting.styles));const bad=[];
 for(const k of start){
   await sel('#block',k);
   if(await L('#cut-room [data-do=pdf]').isDisabled())bad.push([k,await L('#checks').innerText()]);
 }
 console.log('Drafting',start.length,'styles. Failed',bad);
 await sel('#block','skirt');await p.fill('[data-key=waist]','76');await p.fill('[data-key=hip]','100');await click('#lined');
 await sel('#active-piece','F');await op('edit');await p.fill('#width','1.2');await op('apply');await op('notch');
 await sel('#active-piece','');await shot('blockEdit');
 await p.fill('[data-key=depth]','80');assert(await L('[data-do=save]').isDisabled());await p.fill('[data-key=depth]','20');
 for(const size of ['A4','Letter','A0']){
   await sel('#paper',size);const buf=await get('pdf');const a=buf.toString();assert(a.startsWith('%PDF-'));assert(a.includes('/PrintScaling /None'));console.log(size,buf.length,a.match(/\/Count \d+/)?.[0]);
 }
 const scale=(await get('test')).toString();assert(scale.includes('10 cm'));assert((await get('dxf')).toString().includes('$INSUNITS'));assert((await get('svg')).toString().includes('Notch'));
 await op('joined');await p.fill('#assembly50 input','87');await shot('joined');await click('#assembly50 button');
 await op('project');await click('#projection50 [data-do=flip]');await click('#projection50 [data-do=close]');
 await op('save');await p.waitForSelector('#modal .visual50');await shot('native');
 assert.equal(await p.evaluate(()=>state.orders[0].plan.listConfirmed),false);
 assert.equal(await p.locator('#modal [data-material-source=pieces]').count(),3);
 await click('#modal [data-jump=cut]');await click('#modal .wo-allowances>summary');
 await p.fill('#allowance-form [name=usableWidth]','147');
 await click('#allowance-form button[type=submit]');
 await p.waitForFunction(()=>state.orders[0].plan.usableWidth===147);
 assert.equal(await p.locator('#modal [data-material-source=partial]').count(),3);
 await p.check('#allowance-form [name=listConfirmed]');
 await click('#allowance-form button[type=submit]');
 await p.waitForFunction(()=>state.orders[0].plan.listConfirmed);
 assert.equal(await p.locator('#modal [data-material-source=pieces]').count(),3);
 await p.fill('#allowance-form [name=usableWidth]','141');
 assert(!await p.isChecked('#allowance-form [name=listConfirmed]'));
 await click('#modal [data-jump=steps]');
console.log('created',await p.evaluate(()=>[state.orders[0].id,state.orders[0].title,state.orders[0].plan.pieces.length,state.orders[0].snapshot.steps.length]));
 await click('#modal [data-do=focus]');await shot('focus');await click('#focus50 [data-do=done]');await p.keyboard.press('ArrowRight');await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>state.orders[0].done.length),1);
 await click('#modal .cut-start');await p.fill('[data-key=waist]','80');await op('save');await p.waitForSelector('#modal .visual50');
 assert.deepEqual(await p.evaluate(()=>state.orders.slice(0,2).map(o=>[o.draft.revision,o.draft.waist,o.done.length])),[[2,80,0],[1,76,1]]);
 await p.reload();await p.waitForSelector('main .cut-start');console.log('reload',await p.evaluate(()=>state.orders[0].title));
 await p.evaluate(()=>{if(!modal.open)orderDetails(state.orders[0])});
 await p.setViewportSize({width:390,height:844});await click('#modal .cut-start');await shot('mobile');
 console.log('Mobile overflow',await p.evaluate(()=>document.querySelector('#cut-room').scrollWidth-document.querySelector('#cut-room').clientWidth));await op('close');
 await p.setViewportSize({width:1320,height:900});
 const checks=await p.evaluate(()=>{
   const P=getPattern('catalog-box-shirt'),H=getModel('studio-form');
   const order=withProductionSize({kind:'Construction',id:'TEST',title:'Shirt sample',pattern:P.id,done:[],plan:{usableWidth:140,modelId:H.id,pocket:'patch',pocketWidth:12,pocketHeight:11,pocketAcross:6,pocketDown:20,pocketReference:'Shoulder line'},allowances:{seam:1,topstitch:.2}},P,'M',H.id);
   const M={...P,...getOrderPattern(order)};
   const qty=plan=>orderMaterialEstimate({...order,plan},M,H).groups[0];
   const pieces=[{name:'Front pocket',material:'main',width:14,length:15,quantity:2,mode:'single'}];
   const plan={...order.plan,pieces};
   const a=qty(plan),b=qty({...plan,listConfirmed:true}),c=qty({...plan,listConfirmed:true,pieces:[...pieces,{...pieces[0],width:145}]});
   orderDetails(order);return [a.baseline,a.subtotal,a.lengthCm,b.lengthCm,c.lengthCm,c.details,modal.querySelectorAll('.visual50 li:nth-child(7) .frame50').length];
 });console.log('Fabric',checks);assert.deepEqual(checks.slice(0,5),[110,20,null,20,null]);assert.equal(checks[6],8);
 await click('#modal .visual50 li:nth-child(7) .frame50');await shot('pocket');await p.keyboard.press('Escape');
 assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})()
