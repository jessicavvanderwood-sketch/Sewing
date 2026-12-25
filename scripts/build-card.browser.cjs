const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 const base=process.env.APP_URL||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
 const errors=[];
 const p=await browser.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack.slice(0,500))});
 if(!process.env.APP_URL)await p.route('https://**',r=>r.abort());
 const L=s=>p.locator(s).first(),click=s=>L(s).click(),v=s=>L(s).inputValue(),sel=(s,x)=>L(s).selectOption(x);
 const op=s=>click('#cut-room [data-do="'+s+'"]'),shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+name+'50.png'})};
 const get=async s=>{const [f]=await Promise.all([p.waitForEvent('download'),op(s)]);return fs.readFileSync(await f.path())};
 p.setDefaultNavigationTimeout(60000);
 const tab=i=>click('#build50 [data-page="'+i+'"]'),key=k=>'#build50 [data-value="'+k+'"]',enter=(k,x)=>p.fill(key(k),String(x)),use=k=>click('#build50 [data-do="'+k+'"]');
 try{
  await p.goto(base+'#orders');await click('.toolbar .cut-start');await op('save');await click('.jumps [data-do=record], .manual-tools [data-do=record]');
  await enter('price',12);await enter('rate',15);await enter('budget',100);await enter('hours',2);assert.match(await L('#live-cost').innerText(),/planned/);
  await tab(1);await enter('scan',86);await enter('tape',85);assert.match(await L('#live-scan').innerText(),/1 cm/);await use('log');
  await tab(2);await enter('pull',12);await enter('return',10.2);await enter('afterY',18);await enter('afterX',19);
  await shot('swatch');await use('apply');assert.deepEqual(await p.evaluate(()=>[state.orders[0].plan.shrinkLength,state.orders[0].plan.shrinkWidth]),[10,5]);
  await click('.manual-tools [data-do=record]');await tab(3);await click(key('cut_0_0'));await tab(4);await sel(key('join'),'Waist');await sel(key('seam5'),'French');await enter('run',100);
  assert.match(await L('#live-band').innerText(),/87 cm/);await shot('seams');await tab(5);await enter('machineName','Sample');await use('remember');await tab(6);await enter('actual0',71);await enter('wash0',70);assert.match(await L('#live-qc').innerText(),/RECHECK/);
  await use('save');assert.deepEqual(await p.evaluate(()=>[state.orders[0].build.seam5,state.orders[0].build.cut_0_0,state.setup50.length]),['French',true,1]);
  await click('.manual-tools [data-do=record]');await tab(7);
  const [f]=await Promise.all([p.waitForEvent('download'),use('export')]);const buffer=fs.readFileSync(await f.path());
  const data=JSON.parse(buffer);assert(!('modelId' in data.block));assert(!('source' in data.block));
  await p.setInputFiles('#restore50',{name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"format":"studio-block-1","block":{"style":"constructor"}}')});
  await p.waitForFunction(()=>document.querySelector('#confirm50').textContent.includes('No changes'));
  await p.setInputFiles('#restore50',{name:'test.json',mimeType:'application/json',buffer});await use('restore');
  await p.waitForFunction(()=>state.orders[0].draft?.source?.includes('Imported'));await click('.manual-tools [data-do=record]');await tab(7);await enter('repairs','Replace button');await use('repair');await p.waitForFunction(()=>state.orders[0].kind==='Tailoring');await p.waitForSelector('.visual50');
  const out=await p.evaluate(()=>{
    const styles=Object.keys(drafting.styles);const failures=[];
    for(const style of styles){
      try{
        const args={...drafting.defaults,...cutRoom.mode(style),size:'Custom',sources:{},grade:0,gWaist:5,gHip:5,gLength:1,gBust:5,stretch:30};
        const q=buildCard.readBlock({format:'studio-block-1',block:args});
        const o=cutRoom.makeOrder(q);
        const draft=cutRoom.build(o.draft);
        if(draft.errors.length||!o.snapshot.steps.length)throw Error(draft.errors);
        orderDetails(o);
        if(!modal.querySelector('.frame50 svg'))throw Error('missing drawings');
        if(modal.querySelectorAll('.visual50>li').length!==o.snapshot.steps.length)throw Error('action count');
      }catch(e){failures.push([style,e.message])}
    }
    return failures;
  });console.log('Order & import errors',out);assert.deepEqual(out,[]);
  await p.keyboard.press('Escape');await p.goto(base+'#drape');await p.waitForSelector('[data-control=fan]');
  await sel('main [name=pattern]','skirt');await click('main [data-control=settings]');await click('main .pressure-options:not([data-slip]) summary');
  await p.fill('main [data-control=reduction]','8');await click('main [data-control=make-block]');assert.equal(await v('[data-key=negative]'),'8');await op('close');
  assert.deepEqual(errors,[]);console.log('PASS build card, 39 order / block round trips, private export, repair and preview transfer');
 }finally{await browser.close()}
})()
