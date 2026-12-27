'use strict';
const cutRoom=(()=>{
 const names={bridge:'Gusset width',torso:'Torso loop',legDrop:'Waist to leg',depth:'Waist to full hip',arm:'Upper arm girth',neck:'Half neck width',scye:'Armhole depth',waistDrop:'Shoulder to waist',dart:'Dart intake',dartPosition:'Dart center %',negative:'Reduction %',lengthL:'Left length Δ',lengthR:'Right length Δ',seam:'Standard seam',zip:'Zip length',band:'Finished band',hand:'Palm girth',palm:'Wrist to web',foot:'Foot length',ball:'Ball girth',heel:'Heel diagonal',wide:'Width',tall:'Height',stretch:'Stretch %',qty:'Sets',f0:'Index',f1:'Middle',f2:'Ring',f3:'Little',grade:'Size steps',gWaist:'Waist / step',gHip:'Hip / step',gBust:'Bust / step',gLength:'Length / step',flap:'Pocket count',pockets:'Patches',plunge:'Neck drop'};
 const label=k=>names[k]||k.replace(/([A-Z])/g,' $1').replace(/^./,m=>m.toUpperCase());
 const btn=(id,text,primary=false)=>'<button type="button" data-do="'+id+'" class="'+(primary?'':'secondary')+'">'+text+'</button>';
 const opt=(values,v)=>Object.entries(values).map(([key,text])=>'<option value="'+escape(key)+'" '+(key===String(v)?'selected':'')+'>'+escape(text)+'</option>').join('');
 function dialog(id,title){
   const el=document.createElement('dialog');el.id=id;el.className='atelier50';el.setAttribute('aria-label',title);
   document.body.append(el);el.onclose=()=>el.remove();return el;
 }
 function download(name,content,type){
   const url=URL.createObjectURL(new Blob([content],{type}));
   const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
 }
 function print(title,html,css=''){
   const iframe=document.createElement('iframe');iframe.style='width:1px;height:1px;position:fixed;right:0;bottom:0;opacity:0;border:0';document.body.append(iframe);
   const doc=iframe.contentDocument;
   doc.open();doc.write('<!doctype html><meta charset="utf-8"><title>'+escape(title)+'</title><style>@page{margin:12mm}body{font:11pt/1.4 system-ui;color:#182b3a}h1,h2,h3{break-after:avoid}article,figure,tr{break-inside:avoid}svg{max-width:100%;max-height:65mm}article{padding:4mm;border:1px solid #888;margin-bottom:4mm}p{white-space:pre-line}*{box-sizing:border-box;print-color-adjust:exact}'+css+'</style><body><h1>'+escape(title)+'</h1>'+html+'</body>');doc.close();
   iframe.contentWindow.onafterprint=()=>setTimeout(()=>iframe.remove(),100);
   setTimeout(()=>iframe.contentWindow.print(),200);
 }
 function mode(style){
   const small=drafting.hand.includes(style)||drafting.feet.includes(style)||['brief','swim','leotard','crop'].includes(style);
   const length=({dress:99,slip:94,coat:105,robe:115,beanie:21,shirt:68,hoodie:68,jacket:68,gaiter:32})[style]||60;
   return {style,length,seam:small?.5:1.5,hem:['circle','cape'].includes(style)?1:3,negative:['sock','stocking','leggings','beanie','brief','leotard','swim','crop'].includes(style)?8:0,
     sleeve:['hoodie','jacket','coat','robe','raglan'].includes(style)?56:24,cuff:style==='stocking'?32:6,
     ...(style==='shorts'?{inseam:20}:{}),...(style==='apron'?{wide:70,tall:82}:{}),allow:{},changes:{},extra:[],pins:{},lining:false};
 }
 function fields(s){
   if(['brief','swim','leotard','crop'].includes(s)){
      const a=s==='brief'?'':'bust bustEase shoulder slope neck plunge scye waistDrop ';
      return a+(s==='crop'?'underbust band':'hip hipEase waist waistEase legDrop bridge frontRise backRise'+(s==='brief'?'':' torso'));
   }
   if(drafting.hand.includes(s))return 'hand palm thumb thumbGirth cuff f0 f1 f2 f3 lengthL lengthR';
   if(drafting.feet.includes(s))return s==='gaiter'?'calf ankle length':'foot ball instep heel ankle cuff stretch lengthL lengthR'+(s==='stocking'?' calf':'');
   if(s==='circle')return 'waist waistEase length band overlap waistSeam zip';
   if(s==='skirt'||s==='aline')return 'waist hip length depth waistEase hipEase dart dartLength dartPosition zip zipSeam waistSeam band overlap'+(s==='aline'?' flare':'');
   const legs='waist waistEase hip hipEase rise inseam knee ankle waistSeam band';
   if(drafting.lower.includes(s))return legs;
   if(drafting.upper.includes(s))return 'bust bustEase shoulder slope neck plunge scye '+(s==='jumpsuit'?legs+' waistDrop':'hip hipEase length')+
    (['dress','slip'].includes(s)?' waist waistEase waistDrop depth flare':'')+(!['slip','vest','top'].includes(s)?' sleeve arm wrist':'')+' overlap';
   return ({beanie:'head cuff length',bucket:'head gusset',cape:'head length waistSeam',belt:'waist strap strapWidth',apron:'wide tall strap strapWidth',tote:'wide tall gusset strap strapWidth',pouch:'wide tall gusset',quilt:'wide tall gusset',curtain:'wide tall cuff',veil:'wide tall cuff'})[s]||'wide tall';
 }
 function graded(p){
   const data={...p};
   for(const k of ['waist','hip','bust','length'])data[k]=+(p[k]+(p.grade||0)*(p['g'+k[0].toUpperCase()+k.slice(1)]||0)).toFixed(3);
   return data;
 }
 function build(p){
   const data=graded(p);
   if(data.style==='quilt'&&data.gusset<.1)data.gusset=.1;
   const d=drafting.draft(data);
   for(const k of fields(p.style).split(' ')){
     if(!/Ease|^length[LR]|^dart$|^slope$|^stretch$|^sleeve$|^flare$|^overlap$/.test(k)&&!(k.match(/^f\d$/)?p.fingers[k[1]]>0:d.p[k]>0))d.errors.push('Check '+label(k)+'.');
   }
   for(const q of d.pieces)for(const m of p.pins?.[q.id]||[]){
     const [x,y]=q.ps[m.i]||[];if(!Number.isFinite(x)){d.errors.push('Reset marks for '+q.id);continue}
     const [u,v]=q.ps[(m.i+1)%q.ps.length],a=x+(u-x)*m.t,b=y+(v-y)*m.t,h=Math.hypot(u-x,v-y)||1;
     q.marks.push({label:m.label,points:[[a-(v-y)/h*.6,b+(u-x)/h*.6],[a,b]]});
   }
   return d;
 }
 function makeOrder(p,source){
   const d=build(p),id='WO-'+String(state.next++).padStart(3,'0'),name=p.title||drafting.styles[p.style],instructions=visualOrders.instructions(d);
   const snapshot={id:'block-'+id,name,cut:drafting.styles[p.style]+' · R'+p.revision,type:'Draft',nativeCut:true,cutRows:drafting.rows(d),
     fabric:'Use sample fabric with the intended weight and stretch. Confirm width and shrinkage before buying.',tools:'Tape, paper, square, pins, marking tools, machine and iron.',
     steps:instructions.map(t=>t.text),visuals:instructions.map(t=>t.id),cards:instructions.map(t=>({title:t.title,parts:t.parts,art:t.art,check:t.check}))};
   const old=source?.plan||{};
   const plan={usableWidth:old.usableWidth||140,materialWidths:old.materialWidths,oneWay:old.oneWay,shrinkLength:old.shrinkLength,shrinkWidth:old.shrinkWidth,reserve:old.reserve??10,square:old.square,modelId:p.modelId,
     pieces:drafting.rows(d),layout:'single',generatedCut:true,listConfirmed:false,...(['skirt','aline'].includes(p.style)?{zipperOpening:p.zip}:{})};
   if(p.rollWidth)Object.assign(plan,{usableWidth:p.rollWidth*2.54,shrinkLength:p.rollLoss,shrinkWidth:p.rollLoss,reserve:p.rollExtra});
   const order={id,pattern:snapshot.id,snapshot,title:name+' · R'+p.revision,kind:'Construction',draft:structuredClone(p),size:p.size||'Custom',parent:source?.id,updated:Date.now(),done:[],plan,
     notes:[source?'From '+source.id:'',p.source,'Test block · confirm scale and sew a sample before cutting final fabric.'].filter(Boolean).join('\n')};
   state.orders.unshift(order);save('New cutting order saved');return order;
 }
 function loadBody(p,b,changes={}){
   p.modelId=b.id;
   const mapping={upperArm:'arm',waistToHip:'depth',shoulderToWaist:'waistDrop',footLength:'foot'};
   p.sources={};
   for(const key of 'bust hip waist underbust shoulder height knee calf ankle inseam wrist upperArm waistToHip shoulderToWaist footLength'.split(' ')){
     if(Number.isFinite(b[key])){
       const k=mapping[key]||key;p[k]=b[key];p.sources[k]=b.sample||sewingModels.defaults.some(x=>x.id===b.id)?'Sample':b.scan?.estimatedKeys?.includes(key)?'Estimated':b.scan?'Scan / verify':'Saved';
     }
   }
   const applied=[];
   for(const k of ['waist','hip','bust','length','knee','rise','shoulder']){
     const v=changes[k];if(Number.isFinite(v)&&v){p[k]=+(p[k]+v).toFixed(3);applied.push(k+' '+(v>0?'+':'')+v);p.sources[k]='Adjusted'}
   }
   p.source=b.name+(applied.length?' · fit changes in cm · '+applied.join(', '):'');
 }
 function open(order,pattern,transfer){
   const base=pattern&&(pattern.design?.model||basePattern(pattern).id);
   const style=pattern?(/shirt/i.test(pattern.name)?'shirt':Object.hasOwn(drafting.styles,base)?base:'top'):'skirt';
   let p=structuredClone(order?.draft||{...drafting.defaults,...mode(style),grade:0,gWaist:5,gHip:5,gBust:5,gLength:1,stretch:25,size:order?.size||'Custom'});
   if(!order?.draft)loadBody(p,pattern?garmentReference(pattern,order?.plan?.modelId):allModels()[0],pattern?garmentPreviewChanges(pattern,order?.size):{});
   if(transfer){
     loadBody(p,transfer.body,transfer.changes);p.size=transfer.size||'Custom';p.negative=transfer.reduction;
     p.source+=' · Preview transfer · '+p.negative+'% reduction on supported girths. Confirm the finished targets.';
     p.support=transfer.support;
   }
   p.rollWidth??=+(order?.plan?.usableWidth?order.plan.usableWidth/2.54:58).toFixed(3);
   p.rollLoss??=order?.plan?.shrinkLength??3;p.rollExtra??=order?.plan?.reserve??10;
   const root=dialog('cut-room','Draft and print'),$=s=>root.querySelector(s);
   let pieceId='',point=0,d,selection,paper='Letter',changed=false,source=order;
   const number=(k,min=0,max=400)=>'<label>'+escape(label(k))+'<input data-key="'+k+'" type="number" min="'+min+'" max="'+max+'" step="'+(['pockets','qty'].includes(k)?1:'any')+'" required value="'+(k.match(/^f\d$/)?p.fingers[k[1]]:p[k])+'"><small>'+escape(p.sources?.[k]||'')+'</small></label>';
   function renderRoom(){
    const keys=fields(p.style).split(' ');
    const presets=state.orders.filter(o=>o.draft);
    root.innerHTML='<header><div><small>PATTERN STUDIO &nbsp; / &nbsp; CENTIMETRES</small><h2>Draft & print</h2></div>'+btn('close','Close')+'</header><div class="cut-layout"><section class="cut-controls">'+
     (presets.length?'<label>Reuse a saved block<select id="master">'+opt({'':'Choose a work order',...Object.fromEntries(presets.map(o=>[o.id,o.id+' · '+o.title]))},source?.draft?source.id:'')+'</select></label>':'')+
     '<label>Starting block<select id="block">'+opt(drafting.styles,p.style)+'</select></label><label>Body measurements<select id="body-source">'+opt(Object.fromEntries(allModels().map(b=>[b.id,b.name])),p.modelId)+'</select></label>'+
     '<p class="muted">'+escape(p.source)+' · Unmarked values are starter dimensions. Check against tape.</p>'+
     (pattern&&!order?.draft?'<p>Closest base for '+escape(pattern.name)+'. Review ease, lengths and design details separately.</p>':'')+
     '<div class="cut-fields">'+keys.map(k=>number(k,/Ease|^length[LR]$/.test(k)?-25:0,k==='dartPosition'?100:400)).join('')+'</div>'+
     (['skirt','aline'].includes(p.style)?'<label><input type="checkbox" id="split-dart" '+(p.splitDart?'checked':'')+'> Divide each dart in two</label>':'')+
     ((drafting.hand.includes(p.style)||drafting.feet.includes(p.style)&&p.style!=='gaiter')?'<details><summary>Left and right overrides</summary><p>Blank uses the shared measurement. A side value replaces any length adjustment.</p>'+keys.filter(k=>['hand','thumbGirth','palm','f0','f1','f2','f3','foot','ball','instep','ankle','calf','heel'].includes(k)).map(k=>'<div class="cut-fields">'+['L','R'].map(s=>'<label>'+s+' · '+label(k)+'<input type="number" min="0.5" max="100" step="any" data-side="'+s+'" data-measure="'+k+'" value="'+(p.sides?.[s]?.[k]||'')+'"></label>').join('')+'</div>').join('')+'</details>':'')+
     '<div class="cut-actions"><button type="button" data-seam="0.9525">⅜″ seam</button><button type="button" data-seam="1.5875">⅝″ seam</button><button type="button" data-seam="1">1 cm seam</button></div>'+
     '<small>Presets change the standard seam only. Review hems and edge overrides.</small>'+
     '<details open><summary>Cut & finish</summary><div class="cut-fields">'+number('seam',0,12)+number('hem',0,12)+number('negative',0,35)+number('qty',1,100)+
     number('pockets',0,6)+(p.pockets?number('pocketWidth',2)+number('pocketHeight',2):'')+'</div>'+
     (['aline','skirt','tote','pouch','crop','leotard'].includes(p.style)?'<label><input id="lined" type="checkbox" '+(p.lining?'checked':'')+'> Add lining</label>':'')+'</details>'+
     '<details><summary>Grade by size</summary><p>Use fractional steps to blend sizes. Applied after the saved fit.</p><div class="cut-fields">'+['grade','gWaist','gHip','gBust','gLength'].map(k=>number(k,-12,12)).join('')+'</div></details>'+
     '<details><summary>Additional pieces</summary>'+btn('trace','Trace from image')+' '+btn('strip','Add rectangle')+
     (p.extra?.length?'<p>'+p.extra.map(q=>escape(q.name)).join(' · ')+'</p>'+btn('undo-extra','Remove last'):'')+'</details>'+
     '<label>Project<input id="draft-title" maxlength="80" value="'+escape(p.title||'')+'" placeholder="'+escape(drafting.styles[p.style])+'"></label>'+
     '<label>Size label<input id="draft-size" value="'+escape(p.size||'Custom')+'" maxlength="18"></label></section>'+
     '<section class="cut-board"><div class="cut-actions"><select id="active-piece" aria-label="Piece to export"></select>'+btn('edit','Points & edges')+btn('project','Project')+(['skirt','aline'].includes(p.style)?btn('joined','Joined 3D'):'')+'</div>'+
     '<div class="f-roll"><strong>Fabric to buy</strong><div class="cut-fields">'+
     '<label>Usable width · in<input type="number" min="6" max="190" step="any" id="roll-in" value="'+(+p.rollWidth||58)+'"></label>'+
     '<label>Shrinkage · %<input type="number" min="0" max="40" step="any" id="roll-loss" value="'+(p.rollLoss??3)+'"></label>'+
     '<label>Extra · %<input type="number" min="0" max="100" step="any" id="roll-extra" value="'+(p.rollExtra??10)+'"></label></div>'+
     '<div role="status" id="roll-totals"></div><small>All pieces · single layer, same width for each material. Both axes shrink. Buy to the next ¼ yd. Check print matching separately.</small></div>'+
     '<div id="draft-view"></div><div class="cut-key"><b>━ Cut</b><b>┄ Sew</b><b>━ Marks</b><b>↕ Grain</b></div>'+
     '<div id="point-editor"></div><div id="checks" role="status"></div>'+
     '<div class="export50"><div class="cut-actions"><select aria-label="Paper" id="paper">'+opt({Letter:'US Letter',A4:'A4',A0:'A0'},paper)+'</select>'+btn('test','Scale test')+btn('pdf','Full-size PDF',true)+btn('svg','SVG')+btn('dxf','DXF')+'</div>'+
     '<small>Print at 100% · Measure both axes of the 10 cm test square. Trim borders and overlap 1 cm. Export follows piece selection.</small></div>'+
     '<div class="cut-actions">'+btn('save',source?.draft?'Save as new revision':'Create cutting order',true)+'<span id="rev"></span></div><div role="alert" id="cut-error"></div></section></div>';
    $('#block').onchange=e=>{Object.assign(p,mode(e.target.value),{title:''});pieceId='';changed=true;renderRoom()};
    $('#body-source').onchange=e=>{loadBody(p,getModel(e.target.value));changed=true;renderRoom()};
    if($('#master'))$('#master').onchange=e=>{const o=presets.find(o=>o.id===e.target.value);if(o){source=o;p=structuredClone(o.draft);pieceId='';changed=false;renderRoom()}};
    $('#paper').onchange=e=>paper=e.target.value;
    $('#active-piece').onchange=e=>{pieceId=e.target.value;point=0;$('#point-editor').innerHTML='';refresh()};
    refresh();
   }
   function refresh(){
    p.revision=(source?.draft?.revision||0)+(source?.draft&&!changed?0:1);
    $('#rev').textContent='R'+p.revision+(changed?' · unsaved':'');
    d=build(p);
    const q=d.pieces.find(x=>x.id===pieceId);if(!q)pieceId='';
    selection=q?{...d,pieces:[q]}:d;
    $('#active-piece').innerHTML=opt({'':'All pieces · '+d.pieces.length,...Object.fromEntries(d.pieces.map(x=>[x.id,x.id+' · '+x.name]))},pieceId);
    const l=patternPlot.layout(selection,150);
    if(p.changes&&Object.values(p.changes).length>0&&d.pieces.some(q=>q.ps.some(pt=>pt.some(n=>!Number.isFinite(n)))))d.errors.push('Invalid point data.');
    const invalid=root.querySelector('.cut-controls input:invalid');if(invalid)d.errors.unshift('Review '+invalid.parentElement.firstChild.textContent+'.');
    const receipt=$('#roll-totals');
    if([...root.querySelectorAll('.f-roll input')].some(i=>!i.value||!i.validity.valid))d.errors.push('Check roll width, shrinkage and extra fabric.');
    try{
      const roll=+$('#roll-in').value,loss=1-$('#roll-loss').value/100,extra=1+$('#roll-extra').value/100;
      if(d.errors.length||!d.pieces.length||[...root.querySelectorAll('.f-roll input')].some(i=>!i.value||!i.validity.valid))throw Error('Review measurements and roll details first.');
      receipt.innerHTML=[...new Set(d.pieces.map(q=>q.material))].map(mat=>{
        const fit=patternTools.nest(d.pieces.filter(q=>q.material===mat),roll*2.54*loss);
        const yards=Math.ceil(fit.length*extra/loss/91.44*4)/4;
        if(!Number.isFinite(yards)||yards<=0)throw Error('Check pattern dimensions.');
        return '<p>'+escape(mat)+' · <b>'+yards+' yd</b> ('+(yards*.9144).toFixed(2)+' m) · '+fit.placed.length+' pieces</p>'
      }).join('')
    }catch(err){receipt.textContent=err.message}
    $('#draft-view').innerHTML=Number.isFinite(l.h+l.w)&&l.w*l.h>0?patternPlot.svg(l.a,l.w,l.h):'Enter all dimensions.';
    if(!q&&d.pieces.length&&d.pieces.length<35){
      const maxH=Math.max(...d.pieces.map(z=>z.bounds.h));
      $('#draft-view').innerHTML='<div class="draft-tiles">'+d.pieces.map(item=>{
        const a=patternPlot.drawing(item,p.revision);
        return '<button type="button" class="draft-tile" data-part="'+escape(item.id)+'">'+patternPlot.svg(a,item.bounds.w,item.bounds.h).replace('<svg ','<svg style="height:'+Math.max(60,Math.min(260,item.bounds.h/maxH*260))+'px" ')+'<b>'+escape(item.id+' · '+item.name)+'</b><small>'+item.count+' × '+item.mode+' · '+item.material+'</small></button>';
      }).join('')+'</div>';
    }
    $('#checks').innerHTML='<div class="cut-metrics">'+Object.entries(d.targets).map(([k,n])=>'<b>'+label(k)+' '+n.toFixed(1)+' cm</b>').join('')+
      (q?'<b>'+q.bounds.w.toFixed(1)+' × '+q.bounds.h.toFixed(1)+' cm · '+q.count+' '+q.mode+'</b>':'')+'</div>'+
      d.errors.map(x=>'<p class="error50">'+escape(x)+'</p>').join('')+
      '<details><summary>Seam checks · '+d.checks.length+' &nbsp; / &nbsp; Fit notes · '+d.warnings.length+'</summary>'+
      d.checks.map(c=>'<p>'+escape(c.name)+' · '+c.a.toFixed(2)+' / '+c.b.toFixed(2)+' cm · ease '+c.ease+' · Δ '+c.delta.toFixed(2)+'</p>').join('')+
      d.warnings.map(x=>'<p>'+escape(x)+'</p>').join('')+'<p>Verify openings, marks and any unpaired edges on a toile.</p></details>';
    root.querySelectorAll('[data-do=pdf],[data-do=svg],[data-do=dxf],[data-do=save],[data-do=project],[data-do=joined]').forEach(b=>b.disabled=!!d.errors.length);
   }
   function edit(){
     if(!pieceId){pieceId=d.pieces[0].id;refresh()}
     refresh();const q=selection.pieces[0];point=Math.min(q.ps.length-1,point);
     const [dx,dy]=p.changes[q.id]?.[point]||[0,0];
     $('#point-editor').innerHTML='<details open><summary>'+escape(q.id)+' · points clockwise from 1</summary><div class="cut-fields"><label>Start point<select id="vertex">'+
       opt(Object.fromEntries(q.ps.map(([x,y],i)=>[i,'#'+(i+1)+' · '+x.toFixed(1)+', '+y.toFixed(1)])),point)+'</select></label>'+
       [['dx','Move X',dx],['dy','Move Y',dy],['width','To next · seam',q.widths[point]]].map(([k,s,v])=>'<label>'+s+'<input type="number" step="any" id="'+k+'" value="'+v+'" '+(k==='width'&&point===q.fold?'disabled':'')+'></label>').join('')+
       '</div><div class="cut-actions">'+btn('apply','Apply',true)+btn('notch','Midpoint notch')+btn('reset','Reset piece')+'</div></details>';
     $('#vertex').onchange=e=>{point=+e.target.value;edit()};
     const svg=$('#draft-view svg');
     if(svg)q.ps.forEach(([x,y],i)=>{
       const c=document.createElementNS(svg.namespaceURI,'circle');c.setAttribute('cx',x-q.bounds.x+1);c.setAttribute('cy',y-q.bounds.y+2);
       c.setAttribute('r',i===point?.65:.36);c.setAttribute('fill',i===point?'#d34912':'#392649');c.style.cursor='pointer';c.onclick=()=>{point=i;edit()};svg.append(c);
     });
   }
   root.oninput=e=>{
     const el=e.target,k=el.dataset.key;
     if(el.id.startsWith('roll-')){
       p.rollWidth=+$('#roll-in').value;p.rollLoss=+$('#roll-loss').value;p.rollExtra=+$('#roll-extra').value;
       changed=true;refresh();return;
     }
     if(k){
       if(/^f\d$/.test(k))p.fingers[k[1]]=+el.value;
       else {p[k]=+el.value;p.sources[k]='Edited';el.nextElementSibling.textContent='Edited'}
     }else if(el.dataset.side){
       const side=((p.sides??={})[el.dataset.side]??={});
       if(el.value)side[el.dataset.measure]=+el.value;else delete side[el.dataset.measure];
     }else if(el.id==='split-dart')p.splitDart=el.checked;
     else if(el.id==='draft-size')p.size=el.value;
     else if(el.id==='draft-title')p.title=el.value;
     else if(el.id==='lined')p.lining=el.checked;
     else return;
     changed=true;refresh();
   };
   root.onchange=e=>{if(e.target.dataset.key==='pockets')renderRoom()};
   root.onclick=e=>{
    if(e.target.dataset.seam){
      const field=$('[data-key="seam"]');field.value=e.target.dataset.seam;field.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    const part=e.target.closest('[data-part]');if(part){pieceId=part.dataset.part;point=0;refresh();return}
    const op=e.target.closest('button')?.dataset.do;if(!op)return;
    const name=p.style+'-R'+p.revision+(pieceId?'-'+pieceId:'');
    try{
     if(op==='close')root.close();
     if(op==='test')download('calibration-'+paper+'.pdf',patternPlot.calibration(paper),'application/pdf');
     if(op==='pdf')download(name+'-'+paper+'.pdf',patternPlot.pdf(selection,paper),'application/pdf');
     if(op==='svg'||op==='dxf'){
       const l=patternPlot.layout(selection,150);
       download(name+'.'+op,op==='svg'?patternPlot.svg(l.a,l.w,l.h):patternPlot.dxf(l),op==='svg'?'image/svg+xml':'application/dxf');
     }
     if(op==='project')project(selection);
     if(op==='joined')patternTools.view3d(d);
     if(op==='save'){
       if(source?.draft&&!changed)p.revision++;
       const o=makeOrder(p,source);root.close();workspace.openOrder(o);
     }
     if(op==='edit'){refresh();edit()}
     if(['reset','apply','notch'].includes(op)){
       if(op==='reset')for(const obj of [p.changes,p.allow,p.pins])delete obj[pieceId];
       if(op==='apply'){
         (p.changes[pieceId]??={})[point]=[+$('#dx').value,+$('#dy').value];
         (p.allow[pieceId]??={})[point]=+$('#width').value;
       }
       if(op==='notch')(p.pins[pieceId]??=[]).push({i:point,t:.5,label:'Notch'});
       changed=true;refresh();edit();
     }
     if(op==='strip'||op==='trace')extraPiece(op,q=>{p.extra.push({...q,id:'X'+(p.extra.length+1)});changed=true;renderRoom()});
     if(op==='undo-extra'){p.extra.pop();changed=true;renderRoom()}
    }catch(err){$('#cut-error').textContent=err.message}
   };
   renderRoom();root.showModal();
 }

 function project(d){
   const r=dialog('projection50','Project pattern'),l=patternPlot.layout(d);
   r.innerHTML='<header>'+btn('close','Close')+'<label>10 cm square measures (cm)<input type="number" min="1" max="100" step="any" value="10"></label>'+btn('adjust','Calibrate')+btn('flip','Mirror')+btn('screen','Full screen')+'</header><div style="overflow:auto;max-height:80vh"><div style="width:max-content"><div style="border:1px solid black;box-sizing:border-box">10 cm</div>'+patternPlot.svg(l.a,l.w,l.h)+'</div></div>';
   const svg=r.querySelector('svg'),box=svg.previousElementSibling,entry=r.querySelector('input');let scale=1;
   function draw(){box.style.width=box.style.height=10*scale+'cm';svg.style.cssText='display:block;max-width:none;width:'+l.w*scale+'cm;height:'+l.h*scale+'cm';entry.value=10}
   draw();
   r.onclick=e=>{
     const op=e.target.dataset.do;
     if(op==='close')r.close();
     if(op==='screen')r.requestFullscreen?.().catch(()=>{});
     if(op==='flip')svg.style.transform=svg.style.transform?'':'scaleX(-1)';
     if(op==='adjust'&&entry.checkValidity()&&+entry.value){scale=Math.max(.05,Math.min(12,scale*10/+entry.value));draw()}
   };r.showModal();
 }
 function extraPiece(type,add){
   const tr=type==='trace',r=dialog('trace50','Extra pattern piece'),$=s=>r.querySelector(s);
   r.innerHTML='<header><h2>Add a piece</h2>'+btn('close','Cancel')+'</header><div class="trace-in"><label>Piece name<input maxlength="48" id="name" value="Pocket bag"></label><div class="cut-fields"><label>Quantity<input type="number" id="quantity" min="1" max="100" value="2"></label><label>Material<select id="mat">'+opt({main:'Main',pocketing:'Pocketing',lining:'Lining',interfacing:'Interfacing'})+'</select></label></div>'+
     (tr?'<p>Use an overhead image with vertical grain. Click both ends of a known length, then outline the sewing line in order. The last point closes automatically. Check for perspective distortion.</p><input type="file" accept="image/png,image/jpeg,image/webp"><label>Reference cm<input id="scale" value="10" type="number" min=".1" max="200" step="any"></label><canvas style="width:100%;cursor:crosshair"></canvas><span></span>'+btn('undo','Undo'):
     '<div class="cut-fields"><label>Finished width<input type="number" id="w" value="14" min="1" max="250"></label><label>Finished length<input type="number" id="h" value="20" min="1" max="400"></label></div>')+btn('add','Add piece',true)+'<p role="alert"></p></div>';
   let points=[],im;
   const draw=()=>{const c=$('canvas'),ctx=c.getContext('2d');if(!im)return;ctx.drawImage(im,0,0,c.width,c.height);ctx.lineWidth=3;
     points.forEach(([x,y],i)=>{ctx.strokeStyle=i<2?'orange':'#00f2ee';if(i===0||i===2){ctx.beginPath();ctx.moveTo(x,y)}else ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x-4,y-4,8,8)});
     $('span').textContent=points.length<2?'Mark scale':'Outline · '+(points.length-2)+' points ';
   };
   if(tr){
     $('input[type=file]').onchange=async e=>{const f=e.target.files[0];if(!f)return;
       try{im=await createImageBitmap(f);points=[];$('canvas').width=1000;$('canvas').height=1000*im.height/im.width;draw()}catch{$('[role=alert]').textContent='Choose a JPEG or PNG photograph.'}};
     $('canvas').onclick=e=>{const c=e.target;if(im&&points.length<202){points.push([e.offsetX*c.width/c.clientWidth,e.offsetY*c.height/c.clientHeight]);draw()}};
   }
   r.onclick=e=>{
     const op=e.target.dataset.do;
     if(op==='close')r.close();
     if(op==='undo'){points.pop();draw()}
     if(op!=='add')return;
     if(r.querySelector('input:invalid')||tr&&(points.length<5||drafting.dist(points[0],points[1])<5)){$('[role=alert]').textContent='Review dimensions and trace at least three vertices after the reference.';return}
     let ps;
     if(tr){
       const scale=+$('#scale').value/drafting.dist(points[0],points[1]),b=drafting.box(points.slice(2));
       ps=points.slice(2).map(([x,y])=>[(x-b.x)*scale,(y-b.y)*scale]);if(drafting.area(ps)<0)ps.reverse();
     }else ps=drafting.rect(+$('#w').value,+$('#h').value);
     add({points:ps,name:$('#name').value,quantity:+$('#quantity').value,material:$('#mat').value});r.close();
   };r.showModal();
 }
 function button(container,order,pattern){
   const b=document.createElement('button');b.type='button';b.textContent=order?.draft?'Open draft & print':'Draft & print';b.className='cut-start';b.onclick=()=>open(order,pattern);container.append(b);
 }
 return {button,open,makeOrder,mode,build,print,dialog,download,btn,opt,fields,graded};
})();
