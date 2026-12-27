'use strict';
const folio=(()=>{
 const $=(s,r=document)=>r.querySelector(s), esc=x=>escape(x??'');
 const dialog=document.createElement('dialog');
 dialog.id='folio';dialog.setAttribute('aria-label','Studio notebook');document.body.append(dialog);
 const sketches=()=>state.sketches??=[];
 const dates=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 function open(title,content,wide=false){
   dialog.classList.toggle('drawing',wide);
   dialog.innerHTML='<div class="f-head"><strong>'+esc(title)+'</strong><button class="secondary" id="f-close">Done</button></div>'+content;
   $('#f-close').onclick=()=>dialog.close();
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
 }
 function store(){
   save();
   return localStorage.getItem(storageKey)===JSON.stringify(state);
 }
 function path(ctx,s){
   ctx.strokeStyle=ctx.fillStyle=s.color;ctx.lineCap='round';ctx.lineJoin='round';
   let a=s.pts[0];if(!a)return;
   ctx.beginPath();ctx.arc(a[0],a[1],a[2]/2,0,Math.PI*2);ctx.fill();
   for(const b of s.pts.slice(1)){
     ctx.lineWidth=(a[2]+b[2])/2;
     ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();a=b;
   }
 }
 function image(ctx,item,bg,opacity=1){
   ctx.fillStyle='#fffef9';ctx.fillRect(0,0,900,1200);
   if(bg?.naturalWidth){ctx.globalAlpha=opacity;ctx.drawImage(bg,0,0,900,1200);ctx.globalAlpha=1}
   for(const s of item.strokes)path(ctx,s);
 }
 function trace(source){
   const c=document.createElement('canvas');c.width=900;c.height=1200;
   const g=c.getContext('2d'), k=Math.min(900/source.width,1200/source.height);
   g.fillStyle='#fffef9';g.fillRect(0,0,900,1200);
   g.drawImage(source,(900-source.width*k)/2,(1200-source.height*k)/2,source.width*k,source.height*k);
   sketch(null,c.toDataURL('image/jpeg',.78));
 }
 function sketch(existing,background=''){
   const item=structuredClone(existing||{id:createId(),name:'Sketch '+(sketches().length+1),strokes:[],background,opacity:.45});
   open('Sketchbook',`<div class="f-tools">
   <input id="f-name" aria-label="Sketch name" maxlength="80" value="${esc(item.name)}">
   <input type="color" id="f-ink" aria-label="Ink" value="#343c24">
   <label>Nib <input id="f-size" type="range" min="1" max="26" value="5"></label>
   <button id="f-rub" aria-pressed="false">Eraser</button>
   <button id="f-undo">Undo</button><button id="f-redo">Redo</button>
   <label><input type="checkbox" id="f-pen"> Pencil only</label>
   ${item.background?'<label>Guide <input type="range" id="f-guide" min="0" max="100" value="'+Math.round(item.opacity*100)+'"></label>':''}
   <button id="f-fit">Fit</button><button id="f-export">PNG</button><button id="f-use">Use in design</button></div>
   <div class="f-page"><canvas width="900" height="1200" aria-label="Drawing paper"></canvas></div>
   <small id="f-msg" role="status">Draw with Pencil or a finger. Pinch to zoom and move. Eraser removes a stroke.</small>`,true);
   const canvas=$('#folio canvas'),g=canvas.getContext('2d'),bg=new Image(),msg=$('#f-msg'),pen=$('#f-pen');
   const undo=[],redo=[],points=new Map();
   let active,stroke,rub=false,gesture,z=1,x=0,y=0,dirty=false,timer;
   const paint=()=>image(g,item,bg,item.opacity);
   bg.onload=paint;if(item.background)bg.src=item.background;paint();
   const transform=()=>canvas.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
   $('#f-fit').onclick=()=>{z=1;x=y=0;transform()};
   function commit(){
     clearTimeout(timer);if(!dirty)return true;
     item.updated=Date.now();
     const list=sketches(),i=list.findIndex(a=>a.id===item.id);
     if(i===-1)list.unshift(structuredClone(item));else list[i]=structuredClone(item);
     let ok=false;try{ok=store()}catch{}
     msg.textContent=ok?'Saved on this device · '+dates(item.updated):'Storage full. Export PNG before closing.';
     dirty=!ok;return ok;
   }
   function mark(){dirty=true;clearTimeout(timer);timer=setTimeout(commit,450)}
   function record(){undo.push(item.strokes.slice());if(undo.length>60)undo.shift();redo.length=0}
   function swap(a,b){if(!a.length)return;b.push(item.strokes);item.strokes=a.pop();mark();paint()}
   $('#f-undo').onclick=()=>swap(undo,redo);$('#f-redo').onclick=()=>swap(redo,undo);
   $('#f-rub').onclick=e=>{rub=!rub;e.target.setAttribute('aria-pressed',rub)};
   $('#f-name').oninput=e=>{item.name=e.target.value.trim()||'Untitled sketch';mark()};
   if(item.background)$('#f-guide').oninput=e=>{item.opacity=+e.target.value/100;paint();mark()};
   $('#f-export').onclick=()=>canvas.toBlob(blob=>cutRoom.download(item.name+'.png',blob,'image/png'));
   $('#f-use').onclick=()=>{
     dirty=true;if(!commit())return;
     const ref=canvas.toDataURL('image/jpeg',.82);
     dialog.close();if(previewDialog.open)previewDialog.close();if(modal.open)modal.close();
     workspace.keepDraft();designDraft={...workspace.blank(),name:item.name,reference:ref};workspace.useDraft();
     workspace.persist();
   };
   function place(e){
     const r=canvas.getBoundingClientRect();
     const px=Math.round((e.clientX-r.left)*900/r.width),py=Math.round((e.clientY-r.top)*1200/r.height);
     if(rub||e.buttons===32){
       const i=item.strokes.findLastIndex(a=>a.pts.some(p=>Math.hypot(p[0]-px,p[1]-py)<18/z+p[2]/2));
       if(i>=0){item.strokes.splice(i,1);paint();mark()}return;
     }
     if(!stroke)return;
     const prev=stroke.pts.at(-1);
     if(prev&&Math.hypot(px-prev[0],py-prev[1])<1.5)return;
     const w=+$('#f-size').value*(e.pointerType==='pen'?.18+1.45*e.pressure:1);
     const next=[px,py,Math.round(w*10)/10];stroke.pts.push(next);
     path(g,{color:stroke.color,pts:prev?[prev,next]:[next]});mark()
   }
   function pinch(){
     const [a,b]=points.values(),r=canvas.parentElement.getBoundingClientRect();
     return {d:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),cx:(a[0]+b[0]-r.left-r.right)/2,cy:(a[1]+b[1]-r.top-r.bottom)/2,x,y,z}
   }
   const page=canvas.parentElement;
   page.onpointerdown=e=>{
     if(e.button!==0&&e.button!==5)return;
     page.setPointerCapture(e.pointerId);
     if(e.pointerType==='touch'){
       if(active?.pen)return;
       points.set(e.pointerId,[e.clientX,e.clientY]);
       if(points.size===2){
         if(active){item.strokes=undo.pop()||[];paint();active=stroke=null;mark()}
         gesture=pinch();return;
       }
       if(pen.checked||points.size>1)return;
     }
     if(active&&e.pointerType==='pen'&&!active.pen){item.strokes=undo.pop()||[];active=stroke=null;paint()}
     if(active)return;
     record();active={id:e.pointerId,pen:e.pointerType==='pen'};
     if(active.pen){pen.checked=true;gesture=null;points.clear()}
     if(!rub&&e.buttons!==32){stroke={color:$('#f-ink').value,pts:[]};item.strokes.push(stroke)}
     place(e);
   };
   page.onpointermove=e=>{
     if(points.has(e.pointerId))points.set(e.pointerId,[e.clientX,e.clientY]);
     if(gesture&&points.size===2){
       const t=pinch();z=Math.max(1,Math.min(6,gesture.z*t.d/gesture.d));
       x=t.cx-(gesture.cx-gesture.x)*z/gesture.z;y=t.cy-(gesture.cy-gesture.y)*z/gesture.z;transform();
     }else if(active?.id===e.pointerId){
       const seq=e.getCoalescedEvents?.();for(const p of seq?.length?seq:[e])place(p)
     }
   };
   page.onpointerup=page.onpointercancel=page.onlostpointercapture=e=>{
     points.delete(e.pointerId);if(points.size<2)gesture=null;
     if(active?.id===e.pointerId){stroke=active=null;mark()}
   };
   $('#f-close').onclick=()=>{if(commit())dialog.close()};
   dialog.oncancel=e=>{if(!commit())e.preventDefault()};
   const flush=()=>commit();window.addEventListener('pagehide',flush);
   dialog.addEventListener('close',()=>{flush();dialog.oncancel=null;window.removeEventListener('pagehide',flush)},{once:true});
 }
 function projects(){
   open('Projects',`<div class="f-tools"><input type="search" id="f-search" placeholder="Search projects" aria-label="Search projects"><select id="f-group" aria-label="Collection"></select><button id="f-new">New sketch</button><button id="f-history">Backups</button></div><div class="f-grid"></div><datalist id="f-names"></datalist>`);
   const meta=state.projectNotes||={},grid=$('.f-grid',dialog),group=$('#f-group');
   const list=[
     ...sketches().map(s=>['Sketch',s]),
     ...state.custom.map(s=>['Design',s]),
     ...state.orders.map(s=>['Order',s])];
   const drafts=[...(workspace.data.design?[{design:workspace.data.design,current:true}]:[]),...workspace.data.history];
   function groups(){
     const prev=group.value;
     const names=[...new Set(Object.values(meta).map(m=>m.collection).filter(Boolean))].sort();
     $('#f-names').innerHTML=names.map(n=>'<option value="'+esc(n)+'"></option>').join('');
     group.innerHTML='<option value="">All collections</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('');
     group.value=names.includes(prev)?prev:'';
   }
   function draw(){
     grid.replaceChildren();
     if(!group.value)for(const draft of drafts){
       const name=draft.design.name||'Untitled draft';
       if(!('draft '+name).toLowerCase().includes($('#f-search').value.toLowerCase()))continue;
       const card=document.createElement('article');card.className='f-card';
       card.innerHTML='<small>'+(draft.current?'Current draft':'Draft')+'</small><h3>'+esc(name)+'</h3><button>Resume draft</button>';
       $('button',card).onclick=()=>{
         dialog.close();
         if(!draft.current){
           const i=workspace.data.history.indexOf(draft);if(i<0)return;
           workspace.data.history.splice(i,1);workspace.keepDraft();workspace.data.draft=draft.draft;designDraft=draft.design;
         }
         workspace.useDraft();workspace.persist();
       };
       grid.append(card)
     }
     for(const [type,item] of list){
       const k=type+'-'+item.id, m=meta[k]||{},name=item.name||item.title||item.id;
       const kind=type==='Sketch'?null:type==='Order'?'orders':'patterns';
       const archived=kind?isArchived(kind,item.id):item.archived;
       if(group.value&&m.collection!==group.value)continue;
       if(!(name+' '+type+' '+(m.collection||'')).toLowerCase().includes($('#f-search').value.toLowerCase()))continue;
       const card=document.createElement('article'),stages=['Idea','Design','Cutting','Sewing','Finished'];
       card.className='f-card';
       const progress=type==='Order'?Math.round(100*(item.done||[]).length/Math.max(1,getOrderPattern(item)?.steps?.length||1)):null;
       card.innerHTML=`<small>${type} · ${archived?'Archived':item.revision?'Revision '+esc(item.revision):item.updated?dates(item.updated):'Studio'}</small><h3>${esc(name)}</h3>
         ${!kind?'<canvas width="180" height="240"></canvas>':''}
         <label>Collection<input list="f-names" maxlength="55" placeholder="e.g. Spring" value="${esc(m.collection)}"></label>
         ${progress!==null?'<label>Order progress · '+progress+'%<progress max="100" value="'+progress+'"></progress></label>':'<label>Stage<select>'+stages.map(s=>'<option '+(s===m.stage?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'}
         <div><button class="f-open">Open</button> <button class="secondary f-toggle">${archived?'Restore':'Archive'}</button></div>`;
       grid.append(card);
       if(!kind){
         const g=$('canvas',card).getContext('2d'),im=new Image();g.scale(.2,.2);
         im.onload=()=>image(g,item,im,item.opacity);if(item.background)im.src=item.background;image(g,item);
       }
       card.onchange=()=>{
         meta[k]={collection:$('input',card).value.trim(),stage:$('select',card)?.value||''};
         state.projectNotes=meta;if(!store())notify('Storage full');groups();
       };
       $('.f-open',card).onclick=()=>{
         if(!kind){sketch(item);return}
         dialog.close();if(type==='Order')orderDetails(item);else patternDetails(item)
       };
       $('.f-toggle',card).onclick=()=>{
         if(!kind){item.archived=!archived;save()}else archiveItem(kind,item.id);
         draw()
       };
     }
     if(!grid.children.length)grid.textContent='No matching projects.';
   }
   $('#f-new').onclick=()=>sketch();$('#f-history').onclick=historyPanel;
   $('#f-search').oninput=group.onchange=draw;
   groups();draw();
 }
 const ids=[storageKey,'atelier-workspace-v1','jessica.portraits.v1'];
 const grab=()=>ids.map(k=>localStorage.getItem(k));
 let db,prior='',last=0;
 function connect(){
   return db||=new Promise((resolve,reject)=>{
     const req=indexedDB.open('atelier-restore',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('versions',{autoIncrement:true});
     req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
   });
 }
 async function versions(add){
   const source=await connect();
   return new Promise((resolve,reject)=>{
     const tx=source.transaction('versions',add?'readwrite':'readonly'),s=tx.objectStore('versions');
     if(add)s.add(add);
     const req=s.getAllKeys();req.onsuccess=()=>{if(add)for(const k of req.result.slice(0,-12))s.delete(k)};
     const all=s.getAll();tx.oncomplete=()=>resolve(all.result.slice(-12).reverse());tx.onabort=()=>reject(tx.error);
   });
 }
 async function backup(force=false){
   if(!force&&Date.now()-last<60000)return;
   const raw=grab(),str=JSON.stringify(raw);
   if(!raw.some(Boolean)||!force&&str===prior)return;
   await versions({raw,time:Date.now()});prior=str;last=Date.now()
 }
 function safeBackup(){backup().catch(()=>{})}
 setInterval(safeBackup,12000);safeBackup();
 document.addEventListener('visibilitychange',()=>{if(document.hidden)safeBackup()});
 async function historyPanel(){
   open('Device backups','<p>Saved locally when your work changes, up to 12 snapshots. Recover a copy without replacing current projects.</p><button id="f-snap">Back up now</button><section id="f-results"></section>');
   const out=$('#f-results');
   $('#f-snap').onclick=async()=>{try{await backup(true);historyPanel()}catch{out.textContent='Backup unavailable. Check device storage.'}};
   try{
     const rows=await versions();
     if(!rows.length)out.textContent='No snapshots yet.';
     for(const {time,raw} of rows){
       const lib=JSON.parse(raw[0])||{},w=JSON.parse(raw[1])||{};
       const items=[...['custom','sketches','orders','models','fabrics'].flatMap(k=>(lib[k]||[]).map(x=>[k,x])),
        ...[w,...(w.history||[])].filter(x=>x.design).map(x=>['draft',x])];
       const section=document.createElement('details');section.className='f-card';
       section.innerHTML='<summary>'+dates(time)+' · '+items.length+' items</summary><button class="secondary">Download snapshot</button>';
       $('button',section).onclick=()=>cutRoom.download('studio-'+time+'.json',JSON.stringify({library:lib,work:w,portraits:JSON.parse(raw[2])}),'application/json');
       for(const [k,x] of items){
         const b=document.createElement('button');b.textContent='Recover · '+k+' / '+(x.design?.name||x.title||x.name||x.id||'Untitled');
         b.onclick=()=>{
           const copy=structuredClone(x);
           let ok;
           if(k==='draft'){
             copy.design.name=(copy.design.name||'Draft')+' (restored)';
             workspace.data.history.unshift({design:copy.design,draft:copy.draft||{camera:{}}});ok=workspace.persist();
           }else{
             copy.id=k==='orders'?'WO-'+String(state.next++).padStart(3,'0'):createId();
             const label=k==='orders'?'title':'name';copy[label]=(copy[label]||k)+' (restored)';
             delete copy.archived;
             if(k==='custom'){copy.family=copy.id;copy.revision=1}
             (state[k]||=[]).unshift(copy);ok=store();
           }
           b.disabled=true;b.textContent=ok?'Recovered as a copy':'Storage full · download snapshot';
         };
         section.append(b)
       }
       out.append(section);
     }
   }catch{out.textContent='Device backups require available browser storage.'}
 }
 const tools=document.createElement('section');tools.className='f-launch';
 for(const [label,detail,fn] of [['Sketchbook','Pencil & ink',()=>sketch()],['Projects','Collections & progress',projects],['Pattern room','Draft, print & yardage',()=>cutRoom.open()],['Backups','Recover past work',historyPanel]]){
   const b=document.createElement('button');b.innerHTML='<b>'+label+'</b><small>'+detail+'</small>';b.onclick=fn;tools.append(b);
 }
 function place(){
   const hero=$('#view .hero');if(hero&&hero.nextElementSibling!==tools)hero.after(tools)
 }
 new MutationObserver(place).observe(view,{childList:true});place();
 return {trace,projects,sketch,backup};
})();
