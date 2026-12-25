'use strict';
const buildCard=(()=>{
 const sections=['Project','Fitting','Fabric','Cutting','Sewing','Machine','Inspection','Archive'];
 const stages=['Sample fitted','Approved','Materials bought','Cut complete','Stitched','Inspected','Delivered'];
 const dimensions=['waist','hip','bust','length','inseam','sleeve','wrist','ankle'];
 const joins=['Shoulder','Armhole','Side','Rise','Inseam','Waist','Neck','Closure','Pocket','Hem','Lining','Cuff','Other'];
 const seams={
  'Plain':['Right sides together. Stitch the seam line. Finish the allowances, then press open.','M20 68H130V22M260 68H136V22','M122 56H145'],
  'French':['Wrong sides together. Sew the first pass inside the allowance. Trim and press. Fold right sides together and enclose the cut edges on the final seam line.','M15 70H120V22Q130 10 140 22V70H265M124 54V27M136 54V27','M113 60H147'],
  'Flat fell':['Offset or trim one allowance. Wrap the long allowance over the short one, press flat, then edgestitch through all layers.','M15 74H171V51H128V66H266M134 60H160','M134 44V82M165 42V82'],
  'Bound':['Press the allowances together. Wrap binding around the raw edges. Catch the underside while stitching close to the fold.','M15 70H129V22M265 70H137V22M120 46V21Q133 5 146 21V46','M114 37H154M120 60H148'],
  'Lapped':['Mark overlap on both panels. Press the top edge under, match the placement line, then topstitch both layers.','M15 50H182V61H146M265 73H105','M173 41V82M116 41V82'],
  'Stretch':['Test seam extension and recovery. Sew without pulling the fabric. Stop if the sample ripples or pops.','M15 66H128V22M265 66H137V22','M116 43L150 48L116 53L150 58'],
  'Overlock':['Verify knife clearance on scrap. Align the needle line to the seam, test differential feed and secure the thread tails.','M15 70H128V26M265 70H136V26','M120 53V26Q132 10 144 26V53L120 47L144 41L120 35L144 29']
 };
 const faults={
  'Skipped stitches':'Fit a fresh needle suitable for the fabric. Repeat the exact test seam.',
  'Thread nest':'Raise the presser foot and rethread the upper path. Check bobbin direction before changing tension.',
  'Wavy knit':'Support the garment weight. Repeat without stretching. On a serger test a higher differential feed on a separate strip.',
  'Puckering':'Compare on a fresh strip with one change to upper tension. Check feed and thread weight separately.',
  'Tunneling':'Test a stabilizer strip under the twin needle or cover hem. Check underside tension on scrap.',
  'Uneven feed':'Mark both plies at intervals. Baste, support the fabric, then test a compatible walking foot.',
  'Twisted cuff':'Unpick the cuff join, match the sleeve seam and quarter marks, then baste and flex the wrist.',
  'Caught lining':'Release the affected stitches. Smooth the lining with movement ease and rebaste away from the zip or hem.'
 };
 const alterations={
  'Full bust':'Compare high and full bust. On a test front mark the apex. Spread from hem to apex with an armhole hinge. Restore center length and true the new dart.',
  'Small bust':'Overlap the test front at bust level, keeping the armhole hinge intact. Redraw the dart and match side seams.',
  'Forward shoulder':'Mark the actual shoulder line on the toile. Transfer the wedge from front to back, preserving neck and armhole lengths. Recheck sleeve pitch.',
  'Broad back':'Release across the back of the toile. Add width through the shoulder blade and blend to the original waist. Walk the armhole.',
  'Swayback':'Pin a horizontal wedge at center back, taper to nothing at the side. Transfer to paper and true the center line.',
  'Full seat':'Compare seated and standing pulls. Release the back rise on the toile, then add seat length through a horizontal wedge. Retest sitting.',
  'Leg twist':'Mark grain and knee lines. Baste from the knee both ways. Check both legs for rotation before adjusting inseams and outseams.'
 };
 const recipes={
  'Welt pocket':'Stabilize the opening. Baste welts on parallel lines. Check equal length and corner alignment before slashing. Turn through, secure triangles, then close the bag.',
  'Cargo pocket':'Fold pleats to placement marks. Baste expansion folds, finish the top, then secure the remaining edges and reinforce opening ends.',
  'Collar and stand':'Staystitch neck. Interface one collar and stand. Join and turn collar, sandwich between stands, match center back, join neck and close inner stand.',
  'Two-piece cuff':'Finish placket and baste pleats. Interface outer cuff, stitch to sleeve, attach facing, grade corners, turn and close inside.',
  'Dart and princess seam':'Mark both sides. Sew darts toward the apex. Staystitch concave curves, clip inside allowance and ease over a pressing ham.',
  'Facing':'Stabilize, sew right sides together, grade in steps, notch convex and clip concave curves. Understitch on facing and tack at seams.',
  'Bagged lining':'Fit shell and lining separately. Leave a turning opening. Match facing and sleeve seams, preserve hem ease, turn and slipstitch the gap.',
  'Hidden placket':'Interface folds. Test button spacing on a mock-up. Make buttonholes through inner layers only before catching the placket at top and bottom.',
  'Snap or hook':'Test reinforcement on scrap. Mark mating points while closed. Attach one side, transfer position, then test closure under load.',
  'Elastic casing':'Test a fitted loop for passage. Form the channel with sliding room. Leave an insertion gap, thread and join elastic without twisting.',
  'Blind hem':'Finish raw edge. Baste turn-up, fold back to expose the edge, then catch only a thread of the outer cloth. Open and press.',
  'Bias finish':'Join strips diagonally. Press seams open. Shape with steam on a test piece, sew first fold, then wrap and secure underside.',
  'Box pleat':'Mark center and two fold lines. Bring both folds to center, baste across the top and check the released volume.',
  'Internal support':'Match stay to the fitted seam line. Test compatibility, baste within the allowance, then pull-test again before securing the lining.',
  'Decorative placement':'Mark a center line and registration crosses. Sample the motif with stabilizer on scrap, compare shrinkage and remove marks before pressing.',
  'Hand finishing':'Use ladder stitch across facing folds to close a gap. Use alternating loose catch stitches to support a flexible hem. Test pressing through a cloth.'
 };
 const machineKeys='machine machineName feet needle thread layers foot stitch stitchLength stitchWidth tension differential knife maintenance stripResult'.split(' ');
 const fmt=n=>Number.isFinite(n)?String(+n.toFixed(2)):'—';
 function open(o,pattern){
   const r=cutRoom.dialog('build50','Build card'),$=s=>r.querySelector(s),btn=cutRoom.btn;
   let active=0,dirty=false;
   const x=structuredClone(o.build||{}),p=o.draft,d=p?cutRoom.build(p):null,plan=o.plan||{},parts=plan.pieces||[],estimate=orderMaterialEstimate(o,pattern);
   const id=k=>'data-value="'+k+'"',v=k=>escape(x[k]??''),val=k=>Number(x[k]||0);
   const input=(k,t,kind='text',def='')=>{
     if(x[k]===undefined)x[k]=def;
     return '<label>'+escape(t)+'<input '+id(k)+' type="'+kind+'" '+(kind==='number'?'step="any"':'maxlength="180"')+' value="'+v(k)+'"></label>';
   };
   const n=(k,t,a)=>input(k,t,'number',a);
   const memo=(k,t)=>'<label>'+escape(t)+'<textarea maxlength="4000" '+id(k)+'>'+v(k)+'</textarea></label>';
   const tick=(k,t)=>'<label class="tick50"><input type="checkbox" '+id(k)+(x[k]?' checked':'')+'> '+escape(t)+'</label>';
   const select=(k,t,opts)=>{
     if(!x[k])x[k]=opts[0];return '<label>'+escape(t)+'<select '+id(k)+'>'+cutRoom.opt(Object.fromEntries(opts.map(s=>[s,s])),x[k])+'</select></label>';
   };
   const fields=(...s)=>'<div class="cut-fields">'+s.join('')+'</div>';
   const sub=t=>'<h3>'+escape(t)+'</h3>';
   const live=k=>'<div aria-live="polite" class="live50" id="live-'+k+'"></div>';
   const checks=(k,arr)=>fields(...arr.map((s,i)=>tick(k+i,s)));
   const copyList=parts.flatMap((q,i)=>Array.from({length:Math.min(400,Math.max(0,q.quantity||0))},(_,j)=>({key:'cut_'+i+'_'+j,label:q.name+' · '+q.material+' · '+(q.mode==='pair'?(j%2?'R ':'L '):q.mode==='fold'?'Fold ':'')+(j+1)+' / '+q.quantity})));
   const project=()=>fields(input('name','Project title','text',o.title),input('due','Due','date',o.due||''),input('batch','Batch / station'),input('color','Color / lot'))+
     memo('brief','Purpose, coverage, movement and fit')+sub('Milestones')+checks('stage',stages)+live('stage')+
     sub('Cost & time')+fields(n('budget','Budget'),n('price','Price / metre'),n('notions','Trims & supplies'),n('rate','Hourly rate'),n('hours','Planned hours'),n('used','Fabric used · cm'),n('cutTime','Cut · min'),n('stitchTime','Sew · min'),n('finishTime','Finish · min'),n('otherCost','Other costs'))+live('cost');
   const fitting=()=>fields(input('date','Sample date','date',new Date().toISOString().slice(0,10)),input('layersFit','Underlayers / shoes'),input('sample','Toile / wearer reference'),select('method','Measurement source',['Tape','Scan','Estimate','Sample garment']))+
     sub('Balance · cm')+fields(...['Front waist length','Back waist length','Cross chest','Cross back','Left waist to floor','Right waist to floor','Left bicep','Right bicep','Left calf','Right calf','Front rise','Back rise','Seated depth','Left inseam','Right inseam','Shoulder pitch Δ'].map((t,i)=>n('bal'+i,t)))+
     live('balance')+fields(n('scan','Scan reading'),n('tape','Same point by tape'),input('scanPoint','Point / angle'),n('repeatScan','Repeat scan'))+live('scan')+
     select('adjust','Alteration trial',Object.keys(alterations))+live('fit')+memo('changes','Pin marks, side, amount and corrected piece IDs')+
     sub('Dated fittings')+btn('log','Record fitting')+'<div id="history50"></div>';
   const fabric=()=>fields(input('fabric','Fabric name'),input('lot','Dye lot'),n('gsm','Weight · g/m²'),n('width','Usable width · cm',plan.usableWidth||140),
     n('relaxed','Relaxed · cm',10),n('pull','Stretched · cm'),n('return','Recovered · cm'),select('grain','Direction',['Cross grain','Lengthwise','Bias']),
     n('beforeY','Before wash · length',20),n('afterY','Washed length'),n('beforeX','Before wash · width',20),n('afterX','Washed width'),
     n('repeatX','Repeat across'),n('repeatY','Repeat along'),n('opening','Finished opening'),n('passage','Head, heel, hand or hip'))+live('cloth')+
     btn('apply','Use swatch for this order',true)+sub('Stock & offcuts')+
     fields(input('roll','Stock code'),input('location','Location / defects'),n('stock','Available before cut · cm'),n('reserved','Reserve for order · cm'),n('remWidth','Remnant width'),n('remLength','Remnant length'))+live('stock')+
     memo('extra','Motif anchor, stripe checks, transparency and bulk');
   const cutting=()=>sub('Shopping list')+estimate.groups.map((g,i)=>tick('roll'+i,g.name+' · '+(g.lengthCm?fmt(g.lengthCm/100)+' m':'check list before buying'))).join('')+
     estimate.notions.map((q,i)=>tick('part'+i,q.name+' · '+q.quantity)).join('')+
     fields(...['Thread','Elastic','Zips','Buttons','Stay tape','Hooks','Boning','Spare trim'].map((t,i)=>input('need'+i,t+' · quantity')))+
     memo('shopping','Other materials and suppliers')+sub('Bundles')+btn('labels','Print bundle labels')+live('parts')+
     fields(...copyList.map(q=>tick(q.key,q.label)))+memo('recuts','Missing mates, faults, recuts and assignment')+patternTools.marker(o,d,x);
   const sewing=()=>sub('Seams by join')+'<p>Choose a join and keep its own seam type and allowance. Apply any changes to the paper draft before cutting.</p>'+
     select('join','Join',joins)+'<section id="join50"></section>'+sub('Construction details')+select('detail','Technique',Object.keys(recipes))+live('recipe')+
     fields(n('run','Finished edge · cm'),n('ratio','Band ratio %',85),n('ends','End allowance · cm',1),n('fullness','Fullness ratio',1.5),n('pleats','Pleat count'),n('take','Intake per pleat'))+live('band')+memo('sewingNotes','Placement, press direction and reinforcement checks')+
     '<details><summary>Yarn work · gauge calculator</summary><p>For a swatched tube, before heel, thumb or toe shaping. Measure gauge after washing.</p>'+
     fields(n('gaugeStitches','Stitches per 10 cm'),n('gaugeRows','Rows per 10 cm'),n('yarnWidth','Hand or foot girth'),n('yarnLength','Tube length'),n('yarnEase','Reduction %',8),n('multiple','Repeat multiple',4),input('yarn','Yarn & lot'),input('needleYarn','Needles / machine'))+live('gauge')+'</details>';
   const machine=()=>fields(select('machine','Equipment',['Domestic','Serger','Coverstitch','Hand']),input('machineName','Model'),input('feet','Available feet / attachments'),input('needle','Needle system & size'),input('thread','Thread / weight'),input('layers','Sample layers'),input('foot','Foot / guide'),
     select('stitch','Stitch',['Straight','Zigzag','Stretch','Blind','Twin needle','Baste','Bar tack','Topstitch','Overlock','Cover hem','Hand']),n('stitchLength','Length · mm'),n('stitchWidth','Width · mm'),input('tension','Tension'),input('differential','Differential feed'),input('knife','Knife / seam width'))+live('setup')+
     memo('maintenance','Needle changes and maintenance')+select('fault','What do you see?',Object.keys(faults))+live('fault')+memo('stripResult','Sample result, one change and retest')+btn('remember','Save setup')+
     '<div id="setups50"></div>';
   const quality=['Put on & remove','Sit & bend','Steps & squat','Reach & cross arms','Pocket access','Closures hold','Support & comfort','Match left / right','Secure seams','Clean thread ends','Level hem','No puckers or press marks','Lining free','Hardware secure','Wearer accepted'];
   const inspection=()=>sub('Final measurements · cm')+'<p>Enter the approved targets, tolerance, actual finish and post-wash readings.</p>'+
     dimensions.map((k,i)=>'<div class="spec50"><b>'+k+'</b>'+n('goal'+i,'Target',d?.targets[k]??'')+n('tol'+i,'±',.5)+n('actual'+i,'Made')+n('wash'+i,'Washed')+'</div>').join('')+
     live('qc')+sub('Movement & finish')+checks('qc',quality)+live('inspect')+memo('faultLog','Defect, owner, fix and recheck')+tick('fixed','Rework inspected')+
     fields(input('fiber','Fiber / trim content'),input('label','Maker & label placement'))+memo('care','Tested wash, dry and press method')+memo('washLog','Post-wash appearance, twist and color')+btn('care','Print care card');
   const archive=()=>sub('As made')+memo('record','Approved changes, actual materials, lessons and photos location')+
     memo('repairs','Wear, repairs, replacement parts and remaining fabric')+btn('repair','Create linked repair order')+
     sub('Handoff')+'<p>Print a working specification with your finished targets, cut list and build notes. Review notes for personal details before sharing.</p>'+
     btn('pack','Print specification')+(p?'<p>The block file contains pattern measurements and marks. Photos and body profiles stay on this device.</p>'+btn('export','Export block file'):'')+
     '<p>Import as a separate order. Existing revisions stay in the library.</p><input type="file" id="restore50" accept=".json"><div id="confirm50"></div>'+
     sub('Local storage')+'<p>'+fmt(new Blob([localStorage.getItem(storageKey)||'']).size/1024/1024)+' MB of project data in this browser. The private library copy includes all saved profiles and reference images. Store it securely.</p>'+btn('backup','Download private library copy');
   const pages=[project,fitting,fabric,cutting,sewing,machine,inspection,archive];
   function ratio(a,b){return val(a)>0&&val(b)>0?100*(val(b)/val(a)-1):null}
   const amount=()=>estimate.groups.find(g=>g.id==='main')?.lengthCm;
   const cost=actual=>(actual?val('used'):amount())/100*val('price')+val('notions')+val('otherCost')+val('rate')*(actual?(val('cutTime')+val('stitchTime')+val('finishTime'))/60:val('hours'));
   function join(){
     if(!$('#join50'))return;
     const j=joins.indexOf(x.join);
     $('#join50').innerHTML=fields(select('seam'+j,'Finish',Object.keys(seams)),n('allow'+j,'Allowance · cm',p?.seam||o.allowances?.seam||1.5))+input('location'+j,'Piece IDs and marks')+'<div id="slice50"></div>';
   }
   function output(){
     const set=(k,t)=>{const el=$('#live-'+k);if(el)el.textContent=t};
     const remaining=copyList.filter(q=>!x[q.key]);
     const next=stages.find((s,i)=>!x['stage'+i]);
     set('stage','Next · '+(next||'Archive the build')+(remaining.length&&x.stage3?' · Review incomplete cut bundle.':''));
     set('cost','Main fabric, supplies and time · '+(amount()?'planned '+fmt(cost(false)):'plan pending fabric review')+' · actual '+fmt(cost(true))+' · budget left '+fmt(val('budget')-cost(true)));
     const delta=(a,b)=>x[a]&&x[b]?fmt(val(a)-val(b))+' cm':'—';
     set('balance','Front − back '+delta('bal0','bal1')+' · left − right waist height '+delta('bal4','bal5')+' · inseams '+delta('bal13','bal14'));
     set('scan','Scan − tape '+delta('scan','tape')+' · repeat difference '+delta('repeatScan','scan'));
     set('fit',alterations[x.adjust]);
     const elong=ratio('relaxed','pull'),residual=ratio('relaxed','return'),sx=ratio('beforeX','afterX'),sy=ratio('beforeY','afterY');
     const safe=(value)=>value==null?'—':fmt(value)+'%';
     const room=val('opening')*(1+Math.max(0,elong||0)/100);
     set('cloth','Stretch '+safe(elong)+' · residual growth '+safe(residual)+' · width change '+safe(sx)+' · length change '+safe(sy)+
       (residual>3?' · Poor recovery trial. Test a stay or reduce tension.':'')+
       (p?.negative&&elong!=null&&elong<100*p.negative/(100-p.negative)?' · Stretch below draft demand. Reduce negative ease.':'')+
       (val('opening')&&val('passage')?' · '+fmt(room)+' cm at test stretch. '+(room<val('passage')?'Enlarge or add a closure.':'Baste and check passage.'):'')+
       (val('repeatY')?' · Main length rounded to a repeat '+(amount()?fmt(Math.ceil(amount()/val('repeatY'))*val('repeatY'))+' cm':'pending')+'. Match stripe positions on the layout.':''));
     const allocated=x.roll?state.orders.filter(t=>t!==o&&t.build?.roll===x.roll).reduce((a,t)=>a+Math.max(+t.build.reserved||0,+t.build.used||0),0):0;
     set('stock','On hand after this cut '+fmt(val('stock')-val('used'))+' cm · free after same-code allocations '+fmt(val('stock')-Math.max(val('reserved'),val('used'))-allocated)+' cm');
     set('parts',copyList.length?(copyList.length-remaining.length)+' / '+copyList.length+' cut · '+(remaining.length?'Still needed · '+remaining[0].label:'Bundle complete'):'Enter cutting pieces first.');
     const unit=val('multiple');
     set('gauge',unit>0&&val('gaugeStitches')>0&&val('gaugeRows')>0&&val('yarnWidth')>0&&val('yarnLength')>0&&val('yarnEase')<100?'Cast on '+Math.max(1,Math.round(val('yarnWidth')*val('gaugeStitches')*(1-val('yarnEase')/100)/10/unit))*unit+' stitches · '+Math.round(val('yarnLength')*val('gaugeRows')/10)+' rows':'Enter washed gauge and target dimensions.');
     set('recipe',recipes[x.detail]);set('fault',faults[x.fault]);
     set('band','Test band cut '+fmt(val('run')*val('ratio')/100+2*val('ends'))+' cm · gathered length '+fmt(val('run')*val('fullness'))+' cm · pleated length '+fmt(val('run')+val('pleats')*val('take'))+' cm');
     set('setup',({Serger:'Check threading against the machine chart. Test with the knife clear of pins. Compare differential feed and secure the chain ends.',Coverstitch:'Test the folded hem over a seam. Align the left needle and check underside coverage. Secure tails before trimming.',Hand:'Test thread visibility, tension and give with the intended folds.',Domestic:'Check foot and needle clearance by hand with power off. Test the selected stitch on the full layer stack.'})[x.machine]);
     if($('#slice50')){
       const [guide,a,b]=seams[x['seam'+joins.indexOf(x.join)]]||seams.Plain;
       $('#slice50').innerHTML='<svg viewBox="0 0 280 93" aria-label="Seam cross-section" style="max-height:130px;width:100%"><path d="'+a+'" stroke="#29776f" fill="none" stroke-width="5"/><path d="'+b+'" stroke="#bc3811" fill="none" stroke-width="3" stroke-dasharray="4 2"/></svg><p>'+escape(guide)+'</p>';
     }
     set('qc',dimensions.map((k,i)=>x['actual'+i]!==undefined&&x['actual'+i]!==''&&x['goal'+i]!==''?
       k+' · '+(Math.abs(val('actual'+i)-val('goal'+i))>val('tol'+i)?'RECHECK':'within tolerance')+' · Δ '+delta('actual'+i,'goal'+i)+' · wash Δ '+delta('wash'+i,'actual'+i):'').filter(Boolean).join('\n')||'Record actual sizes to compare.');
     set('inspect',quality.filter((_,i)=>x['qc'+i]).length+' / '+quality.length+' passed'+(x.faultLog&&!x.fixed?' · rework outstanding':''));
   }


   function records(){
     if($('#history50'))$('#history50').innerHTML=state.orders.filter(t=>t===o||(plan.modelId&&plan.modelId===t.plan?.modelId)).flatMap(t=>(t===o?x:t.build)?.fittings?.map(f=>'<p>'+escape(t.id)+' · '+escape(f)+'</p>')||[]).join('');
     if($('#setups50'))$('#setups50').innerHTML=(state.setup50||[]).map((q,i)=>'<button type="button" class="secondary" data-setup="'+i+'">'+escape(q.machineName||q.machine)+' · '+escape(q.stitch)+' · '+escape(q.fabric)+'</button>').join(' ');
   }
   function draw(){
     r.innerHTML='<header><div><small>'+escape(o.id)+' / BUILD CARD · CM</small><h2>'+escape(o.title)+'</h2></div><div>'+btn('close','Cancel')+' '+btn('save','Save card',true)+'</div></header><div class="card-tabs">'+sections.map((s,i)=>'<button type="button" class="'+(active===i?'':'secondary')+'" data-page="'+i+'">'+s+'</button>').join('')+'</div><div class="card-body">'+pages[active]()+'<div role="status" id="card-status"></div></div>';
     join();records();output();r.scrollTop=0;
   }
   function saveCard(){
     o.build=structuredClone(x);if(x.name?.trim())o.title=x.name.trim();if(x.due!==undefined)o.due=x.due;
     o.updated=Date.now();save('Build card saved');dirty=false;
   }
   r.oninput=e=>{
     const k=e.target.dataset.value;if(!k)return;
     x[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;dirty=true;
     if(k==='join')join();output();
   };
   let pending;
   r.onchange=async e=>{
     if(e.target.id!=='restore50')return;
     const f=e.target.files[0];pending=null;
     try{
       if(!f||f.size>500000)throw Error();
       const data=JSON.parse(await f.text());
       pending=readBlock(data);
       $('#confirm50').innerHTML='<p>'+escape(drafting.styles[pending.style])+' · '+cutRoom.build(pending).pieces.length+' pieces · import as a new test order</p>'+btn('restore','Import separate copy',true);
     }catch{$('#confirm50').textContent='Choose a valid exported pattern block (.json). No changes were made.'}
   };
   r.onclick=e=>{
     const t=e.target.closest('button');if(!t)return;
     if(t.dataset.page!==undefined){active=+t.dataset.page;draw();return}
     if(t.dataset.setup!==undefined){const q=state.setup50[+t.dataset.setup];for(const k of machineKeys)x[k]=q[k];dirty=true;draw();return}
     const op=t.dataset.do,notice=s=>$('#card-status').textContent=s;
     if(op==='close'){r.close();return}
     if(op==='save'){saveCard();r.close();render();orderDetails(o,true);return}
     if(op==='apply'){
       const sx=ratio('beforeX','afterX'),sy=ratio('beforeY','afterY');
       if(sx==null||sy==null||sx< -50||sy< -50||val('width')<=0||val('width')>500){notice('Check usable width and all four before / after measurements. Shrinkage above 50% requires a new test.');return}
       o.plan={...plan,shrinkLength:Math.max(0,+fmt(-sy)),shrinkWidth:Math.max(0,+fmt(-sx)),usableWidth:val('width'),listConfirmed:false};
       saveCard();r.close();orderDetails(o,true);modal.querySelector('#materials').open=true;return;
     }
     if(op==='log'){
       (x.fittings??=[]).unshift([x.date,x.sample,x.layersFit,x.method,x.adjust,x.changes].filter(Boolean).join(' · '));dirty=true;records();notice('Fitting added. Save the card to keep it.');
     }
     if(op==='remember'){
       const q=Object.fromEntries([...machineKeys,'fabric'].map(k=>[k,x[k]||'']));
       (state.setup50??=[]).unshift(q);save();records();notice('Setup saved for future projects.');
     }
     if(op==='labels')cutRoom.print(o.id+' · Bundle tickets',copyList.map(q=>'<article><b>'+escape(o.title)+' · '+escape(o.size||'Custom')+'</b><br>'+escape(q.label)+'<br>'+v('batch')+' '+v('color')+' '+v('lot')+'<br>□ Check grain & face &nbsp; □ Cut</article>').join(''),'article{width:47%;margin-right:2%;display:inline-block}');
     if(op==='care')cutRoom.print(o.title,'<article>'+escape(o.size||'Custom')+' · '+v('fiber')+'<p>'+v('care')+'</p>'+v('label')+'</article>');
     if(op==='pack'){
       const specs=dimensions.map((k,i)=>[k,x['goal'+i],x['tol'+i],x['actual'+i],x['wash'+i]]).filter(row=>row[1]||row[3]);
       const seamList=joins.map((k,i)=>x['seam'+i]?k+' · '+x['seam'+i]+' · '+x['allow'+i]+' cm · '+(x['location'+i]||''):'').filter(Boolean);
       const content=Object.entries({'Order':[o.id,o.size,x.batch,x.color,x.brief],'Cut list':parts.map(a=>a.quantity+' × '+a.name+' · '+a.material+' · '+a.mode+' · '+a.width+' × '+a.length+' cm'),
         'Materials':[x.fabric,x.lot,x.fiber,x.shopping,...estimate.groups.map(g=>g.name+' · '+(g.lengthCm?g.lengthCm+' cm':'review quantity'))],
         'Target / tolerance / actual / washed (cm)':specs.map(a=>a.join(' / ')),'Seams':[...seamList,x.sewingNotes],
         'Equipment':machineKeys.filter(k=>x[k]).map(k=>k+' · '+x[k]),'Finish':[x.care,x.record,x.washLog,x.faultLog,x.repairs]}).map(([k,a])=>'<h3>'+k+'</h3><p>'+escape(a.filter(Boolean).join('\n'))+'</p>').join('');
       cutRoom.print(o.title,content);
     }
     if(op==='backup')cutRoom.download('private-studio-library.json',JSON.stringify(state),'application/json');
     if(op==='export'&&p){
       const copy=structuredClone(p);for(const key of ['source','sources','modelId','title'])delete copy[key];
       cutRoom.download(o.id+'-pattern.json',JSON.stringify({format:'studio-block-1',block:copy}),'application/json');
     }
     if(op==='restore'&&pending){
       const order=cutRoom.makeOrder(pending);r.close();workspace.openOrder(order);
     }
     if(op==='repair'){
       saveCard();
       const repair={id:'WO-'+String(state.next++).padStart(3,'0'),title:'Repair · '+o.title,pattern:o.pattern,kind:'Tailoring',parent:o.id,notes:x.repairs||x.faultLog||'',size:o.size,plan:{modelId:plan.modelId},
         done:[],snapshot:{id:'repair-'+o.id,name:o.title,cut:'Repair '+o.id,repair:true,tools:'Seam ripper, matching thread and scrap',fabric:'Match the existing fabric and test on a hidden area.',
           steps:['Check damaged area, measure it and record the original finish.','Unpick only the affected seam and stabilize weak edges.','Baste a test repair and check fit under movement.','Stitch the repair, finish raw edges and press.','Check wear and care, then record the result.'],visuals:['measure','open','fit','seam','press']}};
       state.orders.unshift(repair);save();r.close();workspace.openOrder(repair);
     }
   };
   draw();r.showModal();
 }
 // Import only plain numeric drafting data. Rebuild all HTML and assembly steps locally.
 function readBlock(data){
   const a=data?.block,fail=()=>{throw Error('Invalid block')};
   if(data?.format!=='studio-block-1'||!a||typeof a.style!=='string'||!Object.hasOwn(drafting.styles,a.style))fail();
   const number=(v,min=-500,max=500)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:fail();
   const pair=v=>Array.isArray(v)&&v.length===2?v.map(z=>number(z)):fail();
   const name=v=>typeof v==='string'&&v.length<100?v:fail();
   const p={style:a.style,modelId:'studio-form',source:'Imported measurements · verify on a sample',sources:{},size:name(a.size),lining:!!a.lining,extra:[],allow:{},pins:{},changes:{}};
   for(const [k,v] of Object.entries({...drafting.defaults,grade:0,gWaist:0,gHip:0,gBust:0,gLength:0,stretch:0}))if(typeof v==='number')p[k]=number(a[k]);
   if(!Array.isArray(a.fingers)||a.fingers.length!==4||!Array.isArray(a.extra)||a.extra.length>50)fail();
   p.splitDart=!!a.splitDart;p.support=!!a.support;p.sides={L:{},R:{}};
   for(const side of ['L','R'])for(const key of ['hand','thumbGirth','palm','f0','f1','f2','f3','foot','ball','instep','ankle','calf','heel']){
     if(a.sides?.[side]?.[key]!=null)p.sides[side][key]=number(a.sides[side][key],.5,100);
   }
   p.fingers=a.fingers.map(v=>number(v,.1,50));
   p.qty=number(p.qty,1,100);p.pockets=number(p.pockets,0,6);p.negative=number(p.negative,0,35);p.gusset=number(p.gusset,.1,400);
   for(const q of a.extra){
     if(!Array.isArray(q.points)||q.points.length<3||q.points.length>200||!['main','lining','interfacing','pocketing'].includes(q.material))fail();
     p.extra.push({id:'X'+(p.extra.length+1),material:q.material,name:name(q.name),points:q.points.map(pair),quantity:number(q.quantity,1,100)});
   }
   for(const q of drafting.draft(p).pieces){
     for(const k of ['changes','allow'])if(a[k]?.[q.id])for(const [i,v] of Object.entries(a[k][q.id])){
       if(!/^\d+$/.test(i)||+i>=q.ps.length)fail();
       (p[k][q.id]??={})[i]=k==='changes'?pair(v):number(v,0,12);
     }
     if(a.pins?.[q.id])p.pins[q.id]=a.pins[q.id].map(m=>({i:number(m.i,0,q.ps.length-1),t:number(m.t,0,1),label:'Notch'}));
   }
   if(cutRoom.build(p).errors.length)fail();return p;
 }
 return {open,readBlock};
})();
