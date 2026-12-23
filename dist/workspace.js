'use strict';
// Only local settings and drafts go here. The user's existing sewing library
// remains authoritative, including its stored measurements and order history.
const workspace=(()=>{
 const key='atelier-workspace-v1';
 let data={fits:{},draft:{camera:{}},history:[],stars:[],recent:[],lists:{}};
 try{Object.assign(data,JSON.parse(localStorage.getItem(key))||{})}catch{}
 let timer,page,returnPage,fromOrder,applyNext,focusTarget,initial=!location.hash;
 const offsets={},$=s=>document.querySelector(s);
 function persist(){
   clearTimeout(timer);timer=null;
   try{
     localStorage.setItem(key,JSON.stringify(data));
     if(editing()&&$('#draft-status'))$('#draft-status').textContent='Saved locally';
     return true
   }
   catch{if($('#draft-status'))$('#draft-status').textContent='Session only';notify('Storage full. Draft changes are only available in this window.');return false}
 }
 function schedule(){if(!timer)timer=setTimeout(persist,280)}
 window.addEventListener('pagehide',()=>{if(timer)persist()});
 const defaultModel=()=>activeChoices(allModels(),'models').find(b=>/^jessica\b/i.test(b.name))?.id||activeChoices(allModels(),'models')[0]?.id||'studio-form';
 const blank=()=>({...studioDesign.defaults(),name:'',reference:'',fitModelId:defaultModel()});
 const fit=()=>data.fits[fitPattern]??={camera:{...getPattern(fitPattern)?.look}};
 function snapshot(){
   const {fan,faces,mode,...rest}=page==='design'?data.draft.camera:fit().camera;
   return {...rest};
 }
 function inherit(id){data.fits[id]={camera:structuredClone(fit().camera)}}
 function start(id){data.pattern=id;data.active='fitting';schedule()}
 function go(dest){if(location.hash==='#'+dest)render();else location.hash=dest}
 function adopt(pattern,model,size,angle,pitch,temp,pose){
   start(pattern.id);
   const look=data.fits[pattern.id]??={camera:{}};
   look.model=model;
   look.camera={...look.camera,...temp,size,angle:angle*Math.PI/180,pitch:pitch*Math.PI/180,pose};
   startFit(pattern.id,model);
 }
 function copySnapshot(pattern){
   const copy={...structuredClone(pattern),id:'copy-'+createId(),name:pattern.name+' copy'};
   delete copy.family;delete copy.revision;
   state.custom.push(copy);save('Editable copy saved');return copy;
 }
 function keepDraft(){
   if(data.design)data.history.unshift({design:designDraft,draft:data.draft});
   data.draft={camera:{}};
 }
 function useDraft(){
   data.design=designDraft;data.active='design';schedule();go('design');
 }
 function fresh(){keepDraft();designDraft=blank();useDraft()}
 function route(){
   let dest=location.hash.slice(1);
   if(!dest)dest=initial&&data.order?'orders':data.active||'overview';
   if(dest==='drape'&&!data.active){data.pattern='dress';dest='fitting'}
   if(['studio','drape'].includes(dest))dest=data.active||'design';
   if(dest==='fitting'){
     fitPattern=data.pattern||'dress';
     if(!getPattern(fitPattern)||!canTryOn(getPattern(fitPattern)))dest='library';
   }
   if(location.hash!=='#'+dest)history.replaceState(null,'','#'+dest);
   return dest;
 }
 const editing=()=>['design','fitting'].includes(page);
 function enter(dest){
   if($('.unit-choice'))$('.header-actions').append($('.unit-choice'));
   if(page)offsets[page]=window.scrollY;
   if(!editing()&&page){returnPage=page;if(['design','fitting'].includes(dest))data.from=page}
   page=dest;returnPage||=data.from;
   if(editing()){data.active=page;delete data.order;schedule()}
   $('body').dataset.page=page;
   for(const a of document.querySelectorAll('nav a')){
     a.classList.remove('in-library');
     if(a.hash==='#'+(editing()?'studio':page))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
   }
 }
 function position(){
   window.scrollTo(0,editing()?0:offsets[page]||0);
   if(focusTarget?.page===page){
     [...view.querySelectorAll('[data-id]')].find(b=>b.dataset.id===focusTarget.id&&b.dataset.action===focusTarget.action)?.focus({preventScroll:true});
   }
 }
 function resume(){
   const order=initial&&state.orders.find(o=>o.id===data.order&&!isArchived('orders',o.id));
   initial=false;
   if(order){orderDetails(order);if(order.done.length)modal.querySelector('[data-jump=steps]').click()}
 }
 const fields=form=>Object.fromEntries([...form.elements].filter(e=>e.name&&!e.matches('button,[data-fit-slider]')&&!['pattern','model','productionSize','dye'].includes(e.name)&&!e.name.startsWith('fabric')).map(e=>[e.name,e.type==='checkbox'?e.checked:e.matches('[data-length-input]')?studioUnits.lengthValue(e):e.value]));
 function restoreFields(form,saved){
   for(const [name,value] of Object.entries(saved||{})){
     const e=form.elements.namedItem(name);
     if(e)e[e.type==='checkbox'?'checked':'value']=value??'';
   }
 }
 function editor(form,scratch){
   const design=form.id==='design-form';
   const model=design?form.elements.fitModelId:form.elements.model;
   const modelLink=form.querySelector('.model-link');
   const viewer=view.querySelector('.fitting-viewer');
   if(viewer&&matchMedia('(max-width:960px)').matches){
     const handle=document.createElement('button');
     handle.type='button';handle.className='pane-handle';handle.textContent='⇅ Resize';
     viewer.after(handle);
     function adjust(height){
       const h=Math.max(180,Math.min(innerHeight*.58,height));
       viewer.style.height=h+'px';viewer.style.maxHeight=h+'px';
       view.style.setProperty('--viewer-height',h+'px');
       viewer.querySelector('canvas').style.height=Math.max(100,h-125)+'px';
     }
     handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId)};
     handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))adjust(e.clientY-viewer.getBoundingClientRect().top)};
     handle.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();adjust(viewer.offsetHeight+(e.key==='ArrowUp'?-24:24))}};
   }
   modelLink.innerHTML='<button type="button" class="link" data-action="add-model">＋ Model</button> <button type="button" class="link" data-edit-body>Edit model</button> <button type="button" class="link" data-face>Appearance</button>';
   modelLink.querySelector('[data-face]').onclick=()=>{
     const options=view.querySelector('.loom-options');
     if(options.hidden)view.querySelector('[data-control=settings]').click();
     const p=options.querySelector('details');p.open=true;p.scrollIntoView({block:'nearest'});
   };
   modelLink.querySelector('[data-edit-body]').onclick=()=>addModel(state.models.find(m=>m.id===model.value));
   function modelNote(){
     const b=getModel(model.value);
     modelLink.querySelector('[data-edit-body]').hidden=!state.models.includes(b);
     let note=modelLink.querySelector('small');
     if(!note){note=document.createElement('small');modelLink.append(note)}
     note.textContent=b.sample||!b.height?' Check estimated measurements before cutting.':'';
   }
   modelNote();model.addEventListener('input',modelNote);
   const setup=()=>{
     for(const [select,kind] of [[model,'model'],[form.elements.fabric,'fabric'],[form.elements.pattern,'pattern']]){
       if(select)picker(select,kind);
     }
     const details=form.querySelector('[data-fit-fabric-details]');
     if(details&&!details.querySelector('[data-restore]')){
       details.insertAdjacentHTML('beforeend','<button type="button" class="secondary" data-restore>Restore fabric defaults</button> <button type="button" class="link" data-action="upload-fabric">＋ Fabric</button>');
       details.querySelector('[data-restore]').onclick=()=>trigger(form.elements.fabric);
     }
     if(details){
       const e=form.elements,m=getFabric(e.fabric.value);
       const custom=Number(e.fabricWeight.value)!==m.gsm||['Cross','Length'].some(k=>+e['fabric'+k].value!==stretchPercent(m[k.toLowerCase()]))||+e.fabricBend.value!==m.bend;
       const label='Stretch & drape'+(custom?' · custom':'');
       if(details.firstChild.textContent!==label)details.firstChild.textContent=label;
     }
   };
   setup();
   form.addEventListener('input',()=>{setup();schedule()});
   const find=document.createElement('button');
   find.className='link find-control';find.type='button';find.textContent='Find control';
   find.onclick=()=>searchControls(form);
   (design?$('.design-editor-toolbar .actions'):$('.fitting-controls h2')).append(find);
   if(design){
     $('.design-panel-tabs').after($('.design-editor-toolbar'));
     const upload=$('#design-file-button');
     const quick=$('#design-manual-mode');
     quick.textContent='Upload reference';
     quick.onclick=()=>{if($('#design-photo-options').hidden)$('#design-photo-mode').click();upload.click()};
     $('#design-photo-mode').textContent='Camera & photo';
     form.querySelector('[name=save][value=library]').textContent='Save pattern';
     form.querySelector('[name=save][value=order]').textContent='Create order';
   }
   const identifier=d=>d.id||d.closest('[data-design-panel]')?.dataset.designPanel+' '+d.querySelector('summary')?.textContent.trim();
   const memo=()=>{scratch.sections=[...form.querySelectorAll('details[open]')].map(identifier);schedule()};
   for(const d of form.querySelectorAll('details'))if(scratch.sections?.includes(identifier(d)))d.open=true;
   form.addEventListener('toggle',memo,true);
   if(applyNext){const {kind,id}=applyNext;applyNext=null;applyInline(kind,id)}
 }
 function searchControls(form){
   const d=$('#picker');
   d.innerHTML='<div class="dialog-head"><h2>Find a control</h2><button class="secondary close">×</button></div><input type="search" autofocus placeholder="Try waist, hem or neckline"><div class="pick-list"></div>';
   const results=d.lastElementChild,input=d.querySelector('input');
   const all=[...form.querySelectorAll('label.field, label.sleeve-choice')].filter(label=>!label.closest('[hidden]:not([data-design-panel])')&&label.querySelector('input:not([disabled]),select,textarea'));
   const draw=()=>{
     results.replaceChildren();
     for(const label of all){
       const title=label.firstChild.textContent.trim()||label.textContent.trim();
       const name=(label.closest('[data-design-panel]')?.getAttribute('aria-label')||'Fit')+' · '+title;
       if(!title||!name.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
       const btn=document.createElement('button');btn.className='secondary';btn.textContent=name;
       btn.onclick=()=>{
         d.close();const tab=label.closest('[data-design-panel]')?.dataset.designPanel;
         if(tab)view.querySelector('[data-design-panel-tab="'+tab+'"]').click();
         const target=label.querySelector('input,select,textarea');openSliderSections(target);
         target.focus({preventScroll:true});label.scrollIntoView({block:'center'});
       };
       results.append(btn);
     }
   };
   d.querySelector('.close').onclick=()=>d.close();input.oninput=draw;
   d.onkeydown=e=>{if(e.key==='Enter'&&e.target===input){e.preventDefault();results.firstChild?.click()}};
   d.showModal();draw();
 }
 function trigger(e){
   for(const type of ['input','change'])e.dispatchEvent(new Event(type,{bubbles:true}));
 }
 function applyInline(kind,id){
   if(!editing())return false;
   const form=view.querySelector('#design-form,#fitting-form');
   const el=form.elements[kind==='fabric'?'fabric':page==='design'?'fitModelId':'model'];
   if(kind==='fabric')el.innerHTML=fabricOptions(id);else el.innerHTML=modelOptions(id);
   el.value=id;trigger(el);return true;
 }
 function apply(kind,id){
   applyNext={kind,id};
   if(data.active)go(data.active);
   else {showDialog('Choose garment','<p>Apply your selection to a new design or a saved garment.</p><div class="actions"><button data-action="fresh">New design</button>'+activeChoices(allPatterns(),'patterns').filter(canTryOn).sort((a,b)=>Number(state.custom.includes(b))-Number(state.custom.includes(a))).map(p=>'<button class="secondary" data-action="fit" data-id="'+escape(p.id)+'">'+escape(p.name)+'</button>').join('')+'</div>');
     modal.addEventListener('cancel',()=>{applyNext=null},{once:true});
     modal.querySelector('.close').onclick=()=>{applyNext=null};
   }
 }
 function picker(select,kind){
   if(select.dataset.searchable)return;
   select.dataset.searchable='true';
   const btn=document.createElement('button');
   btn.className='link find';btn.type='button';btn.textContent='Browse';
   btn.setAttribute('aria-label','Browse '+kind+'s');
   select.before(btn);
   btn.onclick=e=>{
     e.preventDefault();
     const dialog=$('#picker');
     dialog.innerHTML='<div class="dialog-head"><h2>Choose '+kind+'</h2><button class="secondary close" aria-label="Close">×</button></div><input type="search" autofocus placeholder="Search"><div class="pick-list"></div>';
     dialog.querySelector('button').onclick=()=>dialog.close();
     const input=dialog.querySelector('input'),results=dialog.lastElementChild;
     const items=[...select.options].map(o=>({name:o.textContent,id:o.value,key:kind+'/'+o.value}));
     function rank(t){return t.id===select.value?-100:data.stars.includes(t.key)?-50:data.recent.includes(t.key)?data.recent.indexOf(t.key)-20:0}
     function draw(){
       const matches=items.filter(t=>t.name.toLowerCase().includes(input.value.toLowerCase())).sort((a,b)=>rank(a)-rank(b));
       results.innerHTML=matches.map((t,i)=>`<div><button class="secondary" data-use="${i}">${kind==='fabric'?'<span class="fabric-swatch"></span>':'<canvas width="80" height="86"></canvas>'}${escape(t.name)} ${t.id===select.value?'✓':''}</button><button class="link" aria-label="Favorite ${escape(t.name)}" aria-pressed="${data.stars.includes(t.key)}" data-star="${i}">${data.stars.includes(t.key)?'★':'☆'}</button></div>`).join('')||'No matches';
       for(const el of results.querySelectorAll('[data-use]')){
         const t=matches[el.dataset.use];
         if(kind==='fabric'){
           const sw=el.firstChild,f=getFabric(t.id);
           sw.dataset.weave=fabricFit.weave(t.id,f.category||fabricFit.categoryOf(t.id));
           if(f.photo){const img=new Image();img.src=f.photo;sw.append(img)}
         }else{
           const p=kind==='pattern'?getPattern(t.id):null;
           const thumb=el.firstChild;
           const observer=new IntersectionObserver(entries=>{
             if(!entries.some(e=>e.isIntersecting))return;
             observer.disconnect();
             if(thumb.isConnected)drawModel(thumb,p,-.2,p?garmentPreviewChanges(p):{},p?garmentReference(p):getModel(t.id),true);
           });
           observer.observe(thumb);
         }
       }
       results.onclick=e=>{
         const b=e.target.closest('button');if(!b)return;
         const t=matches[b.dataset.use??b.dataset.star];
         if(b.hasAttribute('data-star')){
           data.stars=data.stars.includes(t.key)?data.stars.filter(k=>k!==t.key):[t.key,...data.stars];draw();
         }else{
           data.recent=[t.key,...data.recent.filter(k=>k!==t.key)].slice(0,12);
           dialog.close();select.value=t.id;trigger(select);
         }
         schedule();
       };
     }
     dialog.onclose=null;dialog.onkeydown=e=>{
       if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
       const list=[...results.querySelectorAll('[data-use]')];
       if(e.key==='Enter'){if(e.target===input)list[0]?.click();return}
       e.preventDefault();(list[list.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)]||input).focus();
     };
     input.oninput=draw;dialog.showModal();draw();
   };
 }
 function undoArchive(k,ids,restore){
   const button=document.createElement('button');button.textContent='Undo';
   button.onclick=()=>{moveArchive(k,ids,!restore);render()};notice.append(' ',button);
 }
 function openOrder(order){
   if(modal.open)modal.close();
   if(page==='orders'||page==='overview'){render();orderDetails(order)}
   else {window.addEventListener('hashchange',()=>orderDetails(order),{once:true});go('orders')}
 }
 function decorate(p){
   for(const b of view.querySelectorAll('button[data-action*="archive-toggle"],button[data-action^="toggle-"]')){
     const filter=document.createElement('select');
     filter.setAttribute('aria-label','Archive status');filter.className='archive-filter';
     filter.add(new Option('Active','active'));filter.add(new Option('Archived','archived'));
     filter.value=b.textContent.includes('active')?'archived':'active';
     filter.onchange=()=>b.click();b.hidden=true;b.before(filter);
   }
   if(['library','fabrics','models','basics','brand'].includes(p)){
     const mobile=document.createElement('div');mobile.className='mobile-tabs';
     for(const a of [...document.querySelectorAll('nav a')].slice(3)){
       const b=a.cloneNode(true);b.firstChild.remove();mobile.append(b);
       if(b.hasAttribute('aria-current'))$('nav a[href="#library"]').classList.add('in-library');
     }
     view.prepend(mobile);
   }
   const title=editing()?p==='design'?designDraft.name||'New design':getPattern(fitPattern).name:titles[p];
   $('#page-name').textContent=title;
   $('#page-name').hidden=!editing();
   if(editing()&&!$('#draft-status'))$('#page-name').insertAdjacentHTML('afterend','<small id="draft-status">Saving…</small>');
   $('header').hidden=!editing()&&!['models','orders'].includes(p);
   if(!editing())$('#draft-status')?.remove();
   $('#trail').hidden=!editing();
   $('#trail').href='#'+(returnPage||'overview');
   $('#trail').textContent='← '+(titles[returnPage]||'Home');
   $('.unit-choice').hidden=!editing()&&!['models','orders'].includes(p);
   $('#new-project').hidden=!editing();
   if(!editing()&&['models','orders'].includes(p)){
     view.querySelector('.page-title')?.append($('.unit-choice'));
     $('header').hidden=true;
   }
   $('#jump-draft').hidden=!editing()||!(data.history.length||p==='fitting'&&data.design||p==='design'&&data.pattern);
   if(editing()){
     view.querySelector('.page-title')?.remove();
     view.querySelector('[name=name]')?.addEventListener('input',e=>$('#page-name').textContent=e.target.value||'New design');
   }
 }
 function drafts(){
   showDialog('Recent projects','<div class="actions">'+(data.pattern&&getPattern(data.pattern)?'<a class="button" href="#fitting">'+escape(getPattern(data.pattern).name)+'</a>':'')+(data.design?'<a class="button" href="#design">'+escape(data.design.name||'Current design')+'</a>':'')+data.history.map(({design},i)=>'<button class="secondary" data-draft="'+i+'">'+escape(design.name||'Untitled '+design.model)+'</button>').join('')+'</div>');
   for(const b of modal.querySelectorAll('[data-draft]'))b.onclick=()=>{
     const [item]=data.history.splice(+b.dataset.draft,1);keepDraft();data.draft=item.draft;designDraft=item.design;modal.close();useDraft();
   };
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-action]');
   if(b?.dataset.id&&view.contains(b))focusTarget={page,id:b.dataset.id,action:b.dataset.action};
   if(b?.dataset.action==='fresh'){if(modal.open)modal.close();fresh()}
   if(b?.id==='jump-draft')drafts();
 });
 function remember(name,limit){
   data.lists[name]={limit,...Object.fromEntries([...view.querySelectorAll('.toolbar input,.toolbar select[id]')].map(e=>[e.id,e.value]))};schedule();
 }
 function filters(name,draw){
   const saved=data.lists[name]||{};
   const controls=view.querySelectorAll('.toolbar input,.toolbar select[id]');
   for(const e of controls)if(saved[e.id]){
     if(e.id==='pattern-category')e.add(new Option(saved[e.id],saved[e.id]));
     e.value=saved[e.id];
   }
   const clear=document.createElement('button');
   clear.className='link';clear.textContent='Clear filters';
   clear.onclick=()=>{for(const e of controls)e.value='';draw()};
   view.querySelector('#'+name+'-count').after(clear);
 }
 function fabricInfo(id){
   const item=allFabrics().find(f=>f.name===id),archived=isArchived('fabrics',id);
   showDialog(id,`<div class="fabric-swatch" data-weave="${fabricFit.weave(id,item.category)}"></div>
     <p>${escape(item.category)} · ${item.gsm} g/m²</p><p>${stretchPercent(item.cross)}% crosswise · ${stretchPercent(item.length)}% lengthwise · ${stretchPercent(item.bend)}% firmness</p>
     <div class="actions">${archived?'':'<button id="use-swatch">Apply fabric</button>'}<button class="secondary" data-action="archive-fabric" data-id="${escape(id)}">${archived?'Restore':'Archive'}</button></div>`);
   if(item.photo){const img=new Image();img.src=item.photo;modal.querySelector('.fabric-swatch').append(img)}
   if(!archived)$('#use-swatch').onclick=()=>{modal.close();apply('fabric',id)};
 }
 function bookmark(){
   fromOrder={scroll:modal.scrollTop,open:[...modal.querySelectorAll('details')].map(d=>d.open)};
 }
 function packet(order,pattern,restore){
   const list=modal.querySelector('.check-list');
   const editPlan=modal.querySelector('[data-edit-material-plan]');
   editPlan?.addEventListener('click',()=>{modal.querySelector('#cut').open=true},true);
   for(const btn of modal.querySelectorAll('[data-jump]'))btn.onclick=()=>{
     const id=btn.dataset.jump;
     const section=id==='steps'?list.querySelector('input:not(:checked)')?.closest('li')||$('#order-progress'):modal.querySelector('#'+id);
     if(section.matches('details'))section.open=true;
     section.scrollIntoView({block:'start'});
   };
   for(const [i,li] of [...list.children].entries()){
     const step=pattern.steps[i];
     const vid=/sleeve/i.test(step)?5:/neck|binding|facing/i.test(step)?4:/hem/i.test(step)?3:/zigzag|raw edge/i.test(step)?2:/thread|machine/i.test(step)?0:/seam|stitch/i.test(step)?1:-1;
     const lesson=/cut|measur/i.test(step)?1:vid===0?0:2;
     if(vid<0&&lesson!==1)continue;
     const b=document.createElement('button');b.textContent=vid>=0?'Watch · '+basicVideos[vid][0]+' (YouTube)':basicLessons[lesson].title;
     b.className='link';li.append(b);
     b.onclick=()=>{
       const d=$('#picker'),l=basicLessons[lesson];
       d.innerHTML='<div class="dialog-head"><h2>'+escape(vid>=0?basicVideos[vid][0]:l.title)+'</h2><button>Back to step</button></div>'+(vid>=0?'<iframe width="100%" height="320" title="Sewing lesson" allowfullscreen src="https://www.youtube-nocookie.com/embed/'+basicVideos[vid][2]+'"></iframe>':workFigures.lessonSteps(l));
       d.querySelector('button').onclick=()=>d.close();d.onkeydown=null;d.onclose=()=>d.replaceChildren();d.showModal();
     };
   }
   if(restore&&fromOrder){
     modal.querySelectorAll('details').forEach((d,i)=>d.open=!!fromOrder.open[i]);
     modal.scrollTop=fromOrder.scroll;
   }else modal.scrollTop=0;
 }
 return {remember,filters,packet,bookmark,fabricInfo,data,persist,schedule,defaultModel,blank,fit,snapshot,inherit,start,adopt,copySnapshot,keepDraft,useDraft,route,enter,position,resume,fields,restoreFields,editor,applyInline,apply,picker,undoArchive,openOrder,decorate};
})();
