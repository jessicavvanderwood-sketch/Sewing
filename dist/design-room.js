'use strict';
const designRoom=(()=>{
 const D=studioDesign,$=(s,r=document)=>r.querySelector(s),esc=v=>escape(v??'');
 const db=key=>state[key]||=[];
 const box=document.createElement('dialog');
 box.id='design-room';box.setAttribute('aria-label','Design with AI');document.body.append(box);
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
 const pendingKey='atelier-consult-pending';
 let polling=false;
 function pending(){return JSON.parse(localStorage.getItem(pendingKey)||'null')}
 function status(text){const el=$('#ai-status');if(el)el.textContent=text}
 async function receive(){
   if(polling)return;
   const job=pending();if(!job)return;
   polling=true;
   try{
     for(let n=0;n<30&&pending()?.id===job.id;n++){
       const result=await window.studioConsult(job.id);
       if(result){
         if(result.error){status(String(result.error));localStorage.removeItem(pendingKey);return}
         if(!db('consultations').some(c=>c.id===job.id)&&!write('consultations',{...result,...job}))return;
         localStorage.removeItem(pendingKey);
         if(box.open){messages();status('Reply received. Review the changes before applying.')}
         else notify('Reply saved in Design with AI.');
         return
       }
       if(document.hidden)return;
       await new Promise(resolve=>setTimeout(resolve,4500));
     }
     status('Still waiting. Check the reply again without resending.')
   }catch(e){status('Check your connection and tap Check reply. '+e.message)}
   finally{polling=false;updateSend()}
 }
 function updateSend(){
   const send=$('#ai-send');if(!send)return;
   send.textContent=pending()?'Check reply':'Send';send.disabled=polling;
   $('#ai-dismiss').hidden=!pending();
 }
 async function send(){
   if(pending()){receive();updateSend();return}
   const input=$('#ai-input'),prompt=input.value.trim();
   if(!prompt){input.focus();return}
   const node=anchor();if(!node)return;
   const {choices,limits}=schema(designDraft);
   const values=Object.fromEntries([...Object.keys(choices),'primary','accent','fitAdjustments','fabricSettings'].filter(k=>designDraft[k]!==undefined).map(k=>[k,designDraft[k]]));
   values.layers=D.layers(designDraft).map(l=>l.kind);
   values.slits=D.slits(designDraft).map(s=>[s.section,s.length]);
   const history=messages().slice(-5).map(t=>({user:t.prompt.slice(0,850),designer:String(t.reply).slice(0,750)}));
   const brief={model:designDraft.model,values,choices,limits,history,prompt};
   if(JSON.stringify(brief).length>18000){status('Shorten your brief or reduce the recent context.');return}
   const job={id:crypto.randomUUID(),node:node.id,prompt,time:Date.now()};
   $('#ai-send').disabled=true;
   try{
     localStorage.setItem(pendingKey,JSON.stringify(job));
     await window.studioConsult(job.id,brief);
     input.value='';status('Sent. Waiting for the private designer…');receive()
   }catch(e){
     if(e.message.startsWith('Studio:'))localStorage.removeItem(pendingKey);
     status(e.message+' Check the private workflow before resending.')
   }finally{updateSend()}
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
   box.innerHTML=`<div class="ai-title"><h2>Design with AI</h2><button class="secondary" id="ai-close">Back to studio</button></div>
   <div class="ai-layout"><section class="ai-main">
   <small>${esc(designDraft.name||'Untitled')} · ${esc(designDraft.cut)} · ${esc(designDraft.fabric)}</small>
   <div id="ai-messages"></div>
   <textarea id="ai-input" rows="3" maxlength="1800" aria-label="Message designer" placeholder="Tell me about the fabric you bought and the dress you imagine…"></textarea>
   <div class="ai-sendbar"><button id="ai-send">Send</button><button id="ai-dismiss" class="secondary" hidden>Stop waiting</button><span id="ai-status" role="status"></span></div>
   <small>Send shares your prompt, recent exchange, design settings and fabric choices with OpenAI through your private GitHub workflow. Private history retains replies. API usage is billed separately. Replies may take a minute.</small>
   <details><summary>Connect the designer</summary>On a synced device, add your OpenAI project key as a <a target="_blank" rel="noreferrer" href="https://github.com/jessicavvanderwood-sketch/Sewing-Private/settings/secrets/actions/new">private GitHub Actions secret</a> named OPENAI_API_KEY. Never put the key in a prompt.</details>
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
   const gaps=()=>[...new Set(messages().flatMap(t=>safeList(t.missing)))];
   $('#ai-export').onclick=()=>cutRoom.download('requested-sewing-controls.json',JSON.stringify({model:designDraft.model,missing:gaps(),settings:schema(designDraft)},null,2),'application/json');
   $('#ai-brief').onclick=()=>cutRoom.download('design-brief.json',JSON.stringify({design:snapshot(),versions:lineage(active()).map(n=>n.name),review:gaps(),checks:messages().flatMap(t=>safeList(t.checks))},null,2),'application/json');
   $('#ai-send').onclick=send;
   $('#ai-dismiss').onclick=()=>{if(confirm('Stop checking for this reply? A submitted request may still be billed.')){localStorage.removeItem(pendingKey);updateSend();status('Stopped waiting.')}};
   tree();recipes();messages();updateSend();
   $('#ai-missing').textContent=gaps().join(' · ')||'No new controls requested on this branch.';
   if(!box.open)box.showModal();$('#ai-messages').scrollTop=$('#ai-messages').scrollHeight;
   if(pending())receive()
 }
 function mount(){
   for(const prefix of ['design','fit']){
     const host=$('#'+prefix+'-seat-fit');
     if(host)attachFit(host,prefix==='design')
   }
   const form=$('#design-form');
   if(form&&!$('#design-ai')){
     const b=document.createElement('button');b.type='button';b.id='design-ai';b.textContent='Design with AI  ↗';b.onclick=display;form.prepend(b);
   }
   const launch=$('.f-launch');
   if(launch&&!$('.ai-start',launch)){
     const b=document.createElement('button');b.className='ai-start';b.innerHTML='<b>Design with AI</b><small>Chat & checkpoints</small>';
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
 return {validate,revise,schema}
})();
