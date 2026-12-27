'use strict';
const designRoom=(()=>{
 const D=studioDesign,$=(s,r=document)=>r.querySelector(s),esc=v=>escape(v??'');
 const db=key=>state[key]||=[];
 const box=document.createElement('dialog');
 box.id='design-room';box.setAttribute('aria-label','Design inbox');document.body.append(box);
 const time=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 const current=()=>workspace.data.draft;
 const root=()=>current().projectId||=createId();
 const id=()=>current().checkpoint;
 const active=()=>db('checkpoints').find(c=>c.id===id());
 const snapshot=()=>{const {reference,photoOutline,...d}=designDraft;return structuredClone(d)};
 const saveItems=()=>{
   try{localStorage.setItem(storageKey,JSON.stringify(state));return true}
   catch{alert('Browser storage is full. Back up before continuing.');return false}
 };
 function write(key,data){
   const list=db(key);list.push(data);
   if(!saveItems()){list.pop();return false}return true
 }
 function checkpoint(label,info={}){
   const node={id:createId(),project:root(),parent:id()||null,name:label.slice(0,90),time:Date.now(),design:snapshot(),...info};
   if(!write('checkpoints',node))return;
   current().checkpoint=node.id;workspace.data.design=designDraft;workspace.persist();return node;
 }
 function differences(a,b){
   const changed=[];
   for(const field of ['model','name','cut','length','neckline','back','support','sleeve','fabric','closure','hemStyle','primary','accent','pocket','rise']){
     if(a[field]!==b[field]&&b[field])changed.push(String(b[field]));
   }
   const x=a.fitAdjustments||{},y=b.fitAdjustments||{};
   for(const k of Object.keys(garmentFit.fields)){
     const delta=(y[k]||0)-(x[k]||0);
     if(delta)changed.push(garmentFit.fields[k][0]+' '+(delta>0?'+':'')+delta+' cm');
   }
   for(const key of ['layers','slits','laceTrims','stitchDetails','seams','details','asymmetry']){
     if(JSON.stringify(a[key])!==JSON.stringify(b[key]))changed.push(key+' updated');
   }
   return changed.join(' · ')||'Manual edits';
 }
 function anchor(){
   const old=active();
   return old&&JSON.stringify(old.design)===JSON.stringify(snapshot())?old:checkpoint(old?differences(old.design,designDraft):designDraft.name||'Starting design')
 }
 function switchDesign(d,node){
   const prev=designDraft;
   designDraft={...structuredClone(d),reference:prev.reference||'',photoOutline:prev.photoOutline};
   workspace.data.design=designDraft;
   workspace.data.draft={camera:{...current().camera},projectId:node.project,checkpoint:node.id};
   workspace.persist();render();
 }
 function commit(d,label,info={}){
   if(!anchor())return false;
   const {reference,photoOutline,...clean}=d;
   const c=checkpoint(label,{...info,design:structuredClone(clean)});
   if(!c)return false;
   switchDesign(clean,c);return true
 }
 function schema(d){
   const s=D.silhouettes[d.model],bodice=D.isBodice(d.model);
   const choices={cut:s.cuts,length:s.lengths,closure:D.closureChoices(d.model),finish:D.finishes,
    fabric:allFabrics().filter(f=>!isArchived('fabrics',f.name)).map(f=>f.name).slice(0,60),
    addLayer:D.layerKindChoices(d.model),pocket:D.pocketChoices(d.model)};
   if(bodice)Object.assign(choices,{neckline:D.necklines,back:D.backs,support:D.supportChoices(d.model)});
   if(bodice&&d.model!=='corset')choices.sleeve=D.sleeves;
   if(['dress','skirt'].includes(d.model))choices.hemStyle=D.hemStyles;
   if(d.model==='trousers')choices.rise=D.rises;
   const limits=Object.fromEntries(garmentFit.keys(D.baseModel(d.model),D.isSleeved(d)).map(k=>[k,garmentFit.fields[k][1]]));
   return {choices,limits}
 }
 function validate(d,raw){
   const {choices,limits}=schema(d),patch={},missing=[];
   if(!raw||typeof raw!=='object'||Array.isArray(raw))return {patch,missing};
   for(const [k,v] of Object.entries(raw)){
     if(Object.hasOwn(choices,k)&&choices[k].includes(v)){
       if(k==='addLayer'&&D.layers(d).length>=D.maxLayers)missing.push('Maximum layer count');
       else if(k==='addLayer'||d[k]!==v)patch[k]=v;
     }else if(k==='fitAdjustments'&&v&&typeof v==='object'){
       for(const [key,n] of Object.entries(v)){
         if(Object.hasOwn(limits,key)&&Number.isFinite(n)&&Math.abs(n)<=limits[key]&&Number.isInteger(n*2)){
           if((d.fitAdjustments?.[key]||0)!==n)(patch.fitAdjustments??={})[key]=n;
         }else missing.push(key)
       }
     }else if(['primary','accent'].includes(k)&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))patch[k]=v;
     else if(k==='slitLength'&&Number.isFinite(v)&&v>=1&&v<=65&&['dress','skirt'].includes(d.model))patch[k]=v;
     else missing.push(k);
   }
   return {patch,missing}
 }
 function revise(d,patch){
   const {addLayer,fitAdjustments,slitLength,...values}=patch;
   const next={...structuredClone(d),...values,fitAdjustments:{...d.fitAdjustments,...fitAdjustments}};
   if(values.fabric)delete next.fabricSettings;
   if(values.support&&values.support!=='Integrated shoulders')next.sleeve='Sleeveless';
   if(addLayer)next.layers=[...D.layers(next),{...D.newLayer(addLayer,next.model),color:next.accent}];
   if(slitLength)next.slits=[...D.slits(next),D.newSlit(next,{length:slitLength,section:'body'})];
   return next;
 }
 const summary=p=>Object.entries(p).flatMap(([k,v])=>k==='fitAdjustments'?Object.entries(v).map(([key,n])=>garmentFit.fields[key][0]+' '+(n>0?'+':'')+n+' cm'):[k+' · '+v]).join(' / ');
 const actionsFor=(model,has)=>fitActions.filter(([,models,delta])=>(models==='*'||models.split(' ').includes(model))&&Object.keys(delta).some(has));
 function attachFit(host,isDesign){
   const form=$(isDesign?'#design-form':'#fitting-form');
   if(!form)return;
   const slider=k=>form.querySelector('[data-fit-slider][name="'+k+'"]');
   const model=isDesign?designDraft.model:basePattern(getPattern(fitPattern)).id;
   const actions=actionsFor(model,k=>!!slider(k));
   const key=model+actions.map(a=>a[0]).join();
   if(host.dataset.quick===key)return;
   host.dataset.quick=key;$('.quick-fit',host)?.remove();
   const details=document.createElement('details');details.className='quick-fit';
   details.innerHTML='<summary>Shape & fit · quick adjustments</summary><div></div><small>Tap once for a small change. Review the front, side and back before cutting.</small>';
   host.append(details);const row=$('div',details),report=$('small',details);
   const stack=[];
   function apply(values,undo=false){
     const before={},after={};
     for(const [k,value] of Object.entries(values)){
       const field=slider(k);if(!field)continue;
       before[k]=+field.value;
       after[k]=Math.min(+field.max,Math.max(+field.min,undo?value:before[k]+value));
     }
     if(!undo)stack.push(before);
     for(const [k,n] of Object.entries(after)){
       const field=slider(k);if(field){field.value=n;field.dispatchEvent(new Event('input',{bubbles:true}))}
     }
     report.textContent=Object.entries(after).map(([k,n])=>garmentFit.fields[k][0]+' '+before[k]+' → '+n+' cm').join(' · ');
     back.disabled=!stack.length
   }
   for(const [label,,delta] of actions){
     const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=()=>apply(delta);row.append(b)
   }
   const back=document.createElement('button');back.textContent='Undo adjustment';back.type='button';back.disabled=true;
   back.onclick=()=>{if(stack.length)apply(stack.pop(),true)};row.append(back)
 }
 function lineage(node){
   const result=[],seen=new Set();
   while(node&&!seen.has(node.id)){seen.add(node.id);result.unshift(node);node=db('checkpoints').find(x=>x.id===node.parent)}
   return result
 }
 function tree(){
   const nodes=db('checkpoints').filter(n=>n.project===root()),out=$('#ai-tree');
   const seen=new Set();out.replaceChildren();
   function branch(n,parent){
     if(seen.has(n.id))return;seen.add(n.id);
     const section=document.createElement('section'),now=n.id===id();
     section.innerHTML='<button class="secondary" aria-current="'+now+'">'+esc(n.name)+'<small>'+time(n.time)+(now?' · current':'')+'</small></button>';
     const parentNode=nodes.find(v=>v.id===n.parent);
     if(parentNode){
       const detail=differences(parentNode.design,n.design);
       if(detail!==n.name&&detail!=='Manual edits'){
         const hint=document.createElement('small');hint.textContent=detail;$('button',section).append(hint)
       }
     }
     parent.append(section);
     $('button',section).onclick=()=>{
       if(!anchor())return;switchDesign(n.design,n);display()
     };
     for(const child of nodes.filter(x=>x.parent===n.id))branch(child,section)
   }
   for(const n of nodes.filter(n=>!nodes.some(p=>p.id===n.parent)))branch(n,out)
 }
 const safeList=v=>Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,10):[];
 function messages(){
   const ids=lineage(active()).map(n=>n.id),out=$('#ai-messages');
   const chat=db('consultations').filter(t=>ids.includes(t.node));
   out.replaceChildren();
   if(!chat.length)out.innerHTML='<p>Start with your fabrics, how much you have and the occasion. Ask for one change or compare options. You control which edits reach the garment.</p>';
   for(const t of chat){
     const block=document.createElement('article'),{patch,missing}=validate(designDraft,t.patch);
     const gaps=[...safeList(t.missing),...missing];
     block.innerHTML='<p class="ask">'+esc(t.prompt)+'</p><p>'+esc(t.reply)+'</p>'+
       (t.node===id()&&Object.keys(patch).length?'<p class="changes">'+esc(summary(patch))+'</p><button>Apply as new branch</button>':'')+
       (gaps.length?'<p><b>Needs a new control</b> · '+esc(gaps.join(' · '))+'</p>':'')+
       safeList(t.checks).map(x=>'<p>□ '+esc(x)+'</p>').join('');
     const b=$('button',block);
     if(b)b.onclick=()=>{
       if(commit(revise(designDraft,patch),t.prompt,{consultation:t.id,patch})){box.close();notify('New branch saved. Review the fit in Studio.')}
     };
     out.append(block)
   }
   const todo=$('#ai-missing');
   if(todo)todo.textContent=[...new Set(chat.flatMap(t=>safeList(t.missing)))].join(' · ')||'No new controls requested on this branch.';
   out.scrollTop=out.scrollHeight;
   return chat
 }
 function status(text){$('#ai-status').textContent=text}
 function getProposals(payload,design){
   if(payload?.version!==1||!Array.isArray(payload.proposals))throw Error('Choose a studio proposal file (version 1).');
   const cards=[];
   for(const entry of payload.proposals){
     if(!entry||typeof entry.id!=='string'||!entry.id||typeof entry.title!=='string'||!Object.hasOwn(D.silhouettes,entry.model))continue;
     const match=entry.model===design.model;
     const {patch,missing}=match?validate(design,entry.patch):{patch:{},missing:[]};
     cards.push({id:entry.id,title:entry.title,match,model:entry.model,patch,missing:[...safeList(entry.missing),...missing],
       notes:typeof entry.notes==='string'?entry.notes:'',checks:safeList(entry.checks)});
   }
   return cards;
 }
 function showProposals(data){
   const cards=getProposals(data,designDraft);
   const out=$('#ai-cards');out.replaceChildren();
   status(cards.length?cards.length+' proposal'+(cards.length===1?'':'s')+' available.':'No proposals yet. Describe your project in the original ChatGPT conversation.');
   for(const p of cards.slice().reverse()){
     const a=document.createElement('article');a.className='proposal-card';
     a.innerHTML='<h3>'+esc(p.title)+'</h3><p>'+esc(p.notes)+'</p>';
     out.append(a);
     if(!p.match){a.innerHTML+='<small>Open a '+esc(D.silhouettes[p.model].label)+' draft to use this proposal.</small>';continue}
     const applied=db('checkpoints').find(n=>n.project===root()&&n.proposal===p.id);
     const details=summary(p.patch);
     if(details)a.innerHTML+='<p class="changes">'+esc(details)+'</p>';
     if(p.missing.length)a.innerHTML+='<p><b>Manual review</b> · '+esc(p.missing.join(' · '))+'</p>';
     for(const check of p.checks)a.innerHTML+='<p>□ '+esc(check)+'</p>';
     const b=document.createElement('button');
     b.textContent=applied?'Open saved branch':details?'Apply as new branch':'No changes to apply';
     b.disabled=!applied&&!details;
     b.onclick=()=>{
       if(applied){if(!anchor())return;switchDesign(applied.design,applied);display();return}
       if(commit(revise(designDraft,p.patch),p.title,{proposal:p.id,patch:p.patch,checks:p.checks,missing:p.missing,notes:p.notes})){
         box.close();notify('Saved as a new branch. Check the fit in Studio.')
       }
     };
     a.append(b);
   }
 }
 let requestNo=0;
 async function refresh(){
   const ticket=++requestNo;
   status('Checking private inbox…');
   try{
     const data=await window.readDesignInbox();
     if(ticket===requestNo&&box.open)showProposals(data)
   }catch(e){
     if(ticket===requestNo)status(e.message.startsWith('Studio: ')?e.message.slice(8):'Inbox unavailable. Check Sync or load a proposal file below.')
   }
 }
 function recipes(){
   const el=$('#ai-recipes');
   const items=[...db('recipes'),...db('checkpoints').filter(c=>c.patch)].filter(c=>(c.model||c.design?.model)===designDraft.model);
   el.replaceChildren();
   for(const recipe of items.slice().reverse()){
     const b=document.createElement('button');b.className='secondary';b.textContent=recipe.name;
     b.onclick=()=>{
       const {patch,missing}=validate(designDraft,recipe.patch);
       if(missing.length||!Object.keys(patch).length){status('Already applied or incompatible with this cut.');return}
       if(confirm('Apply '+summary(patch)+'?')&&commit(revise(designDraft,patch),recipe.name)){box.close()}
     };el.append(b)
   }
   if(!el.children.length)el.textContent='Applied AI edits appear here automatically. You can also save manual settings.';
 }
 function display(){
   if(!anchor())return;
   box.innerHTML=`<div class="ai-title"><h2>Design inbox</h2><button class="secondary" id="ai-close">Back to studio</button></div>
   <div class="ai-layout"><section class="ai-main">
   <small>${esc(designDraft.name||'Untitled')} · ${esc(designDraft.cut)} · ${esc(designDraft.fabric)}</small>
   <p>Describe your fabric and ideas in our ChatGPT conversation. Open this inbox to review any proposal saved there. Your current draft stays intact.</p>
   <button id="ai-refresh">Check for designs</button>
   <p id="ai-status" role="status"></p><div id="ai-cards"></div>
   <details><summary>Use a proposal file</summary><p>Load a studio JSON proposal saved from chat, even when offline.</p><input type="file" id="ai-file" accept=".json,application/json"></details>
   <details id="ai-old" hidden><summary>Earlier consultations</summary><div id="ai-messages"></div></details>
   </section><section class="ai-side"><h3>Checkpoints</h3><p>Choose a version, then edit to branch. The original stays here.</p>
   <div id="ai-tree"></div><button id="ai-check">Save checkpoint</button>
   <details><summary>Reusable controls</summary><div id="ai-recipes"></div><button id="ai-remember">Save current settings</button></details>
   <details><summary>New feature requests</summary><div id="ai-missing"></div><button id="ai-export" class="secondary">Export feature list</button></details>
   <details><summary>Prepare to sew</summary><p>Review movement and seam allowances. Custom panels, trims and unusual cuts need their own paper pieces. Verify fit on a test garment.</p><button id="ai-order">Create work order</button><button id="ai-brief" class="secondary">Download design brief</button></details>
   </section></div>`;
   $('#ai-close').onclick=()=>box.close();
   $('#ai-check').onclick=()=>{const name=prompt('Checkpoint name');if(name?.trim()&&checkpoint(name.trim()))tree()};
   $('#ai-remember').onclick=()=>{
     const name=prompt('Name these reusable settings');if(!name?.trim())return;
     const fields=Object.keys(schema(designDraft).choices).filter(k=>k!=='addLayer'&&designDraft[k]!=null);
     const patch=Object.fromEntries([...fields,'primary','accent'].filter(k=>designDraft[k]!=null).map(k=>[k,structuredClone(designDraft[k])]));
     patch.fitAdjustments=Object.fromEntries(Object.keys(schema(designDraft).limits).map(k=>[k,designDraft.fitAdjustments?.[k]||0]));
     if(write('recipes',{id:createId(),name:name.slice(0,80),model:designDraft.model,patch}))recipes()
   };
   $('#ai-order').onclick=()=>{
     if(!designDraft.name?.trim()){status('Enter a garment name in Studio first.');return}
     if(!checkpoint('Construction review'))return;
     box.close();const form=$('#design-form');form.requestSubmit(form.querySelector('button[value="order"]'));
   };
   const trail=()=>lineage(active());const gaps=()=>[...new Set([...trail(),...messages()].flatMap(t=>safeList(t.missing)))];
   $('#ai-export').onclick=()=>cutRoom.download('requested-sewing-controls.json',JSON.stringify({model:designDraft.model,missing:gaps(),settings:schema(designDraft)},null,2),'application/json');
   $('#ai-brief').onclick=()=>cutRoom.download('design-brief.json',JSON.stringify({design:snapshot(),versions:lineage(active()).map(n=>n.name),review:gaps(),checks:[...trail(),...messages()].flatMap(t=>safeList(t.checks)),notes:trail().map(n=>n.notes).filter(Boolean)},null,2),'application/json');
   $('#ai-refresh').onclick=refresh;
   $('#ai-file').onchange=async e=>{
     const file=e.target.files[0];if(!file)return;
     const ticket=++requestNo;
     try{
       if(file.size>300000)throw Error();
       const data=JSON.parse(await file.text());if(ticket===requestNo)showProposals(data)
     }catch{status('Select a valid studio proposal JSON file up to 300 KB.')}
   };
   tree();recipes();$('#ai-old').hidden=!messages().length;
   $('#ai-missing').textContent=gaps().join(' · ')||'No new controls requested on this branch.';
   if(!box.open)box.showModal();
   refresh()
 }
 function mount(){
   for(const prefix of ['design','fit']){
     const host=$('#'+prefix+'-seat-fit');
     if(host)attachFit(host,prefix==='design')
   }
   const form=$('#design-form');
   if(form&&!$('#design-ai')){
     const b=document.createElement('button');b.type='button';b.id='design-ai';b.textContent='Design inbox  ↗';b.onclick=display;form.prepend(b);
   }
   const launch=$('.f-launch');
   if(launch&&!$('.ai-start',launch)){
     const b=document.createElement('button');b.className='ai-start';b.innerHTML='<b>Design inbox</b><small>ChatGPT & checkpoints</small>';
     b.onclick=()=>{
       if(!workspace.data.design){designDraft=workspace.blank();workspace.useDraft()}
       else location.hash='design';
       requestAnimationFrame(()=>{if(!$('#design-form'))render();display()})
     };launch.prepend(b)
   }
 }
 let requested=false;
 new MutationObserver(()=>{if(!requested){requested=true;requestAnimationFrame(()=>{requested=false;mount()})}}).observe(view,{childList:true,subtree:true});
 mount();
 return {validate,revise,schema,getProposals}
})();
