'use strict';
// Private, read-only studio look. No image bytes in public assets or the offline cache.
(()=>{
 const id='jessica-studio',view=document.getElementById('view');
 const dialog=document.createElement('dialog');
 dialog.id='rose-look';dialog.setAttribute('aria-label','Jessica wearing the Rose mini');
 dialog.innerHTML=`<div class="rose-head"><div><small>JESSICA　 /　 PRIVATE LOOKBOOK</small><h2>Rose mini</h2></div><button class="secondary" data-close>Done</button></div>
 <div class="rose-angles" aria-label="Dress views"><button data-angle="all">All views</button><button data-angle="0">Front</button><button data-angle="1">Back</button><button data-angle="2">Side</button></div>
 <div class="rose-stage"><canvas width="1" height="1" hidden aria-label="Jessica’s dress preview"></canvas>
 <div class="rose-load"><p role="status"></p><button data-retry>Retry</button> <button class="secondary" data-sync>Studio sync</button></div></div>
 <p class="rose-caption">One shoulder · Pearl trim · Ivory satin pleats</p><small>Generated fitting reference. Use the 3D controls for live edits.</small>`;
 document.body.append(dialog);
 const $=q=>dialog.querySelector(q),canvas=$('canvas');
 let card,returnAfterSync=false,attempted=false;
 let photo,pending,epoch=0,angle='all',start;
 function paint(c,key){
  if(!photo)return;
  const all=key==='all',w=all?photo.naturalWidth:Math.floor(photo.naturalWidth/3),h=photo.naturalHeight;
  c.width=w;c.height=h;
  c.getContext('2d').drawImage(photo,all?0:Math.round(+key*photo.naturalWidth/3),0,w,h,0,0,w,h);
 }
 function show(key){
  angle=key;paint(canvas,key);
  for(const b of dialog.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',String(b.dataset.angle===key));
  canvas.setAttribute('aria-label','Jessica in the Rose mini · '+({'0':'front','1':'back','2':'right side',all:'all views'})[key]);
 }
 function status(message,busy=false){
  if(card){
   const label=photo?'View front, back & side':message;
   const sub=card.querySelector('small');
   if(sub.textContent!==label)sub.textContent=label;
   if(photo&&!card.querySelector('canvas')){
    const c=document.createElement('canvas');paint(c,'all');card.prepend(c);
   }
  }
  $('.rose-load').hidden=!!photo;canvas.hidden=!photo;
  $('[role=status]').textContent=message;
  $('[data-retry]').hidden=busy;$('[data-sync]').hidden=busy;
 }
 function load(){
  if(photo){show(angle);status('');return}
  if(pending)return pending;
  attempted=true;
  const ticket=epoch;
  status('Opening your private preview…',true);
  pending=(async()=>{
   try{
    const data=await window.readStudioLooks();
    if(ticket!==epoch)return;
    if(!data){status('Connect Studio sync on this device to see Jessica’s private preview.');return}
    const src=data[id];
    if(typeof src!=='string'||src.length>1500000||!/^UklGR[\w+/]+=*$/.test(src))throw Error();
    const image=new Image();image.src='data:image/webp;base64,'+src;await image.decode();
    if(ticket!==epoch)return;
    photo=image;show(angle);status('');mount();
   }catch{if(ticket===epoch)status('Could not open the private preview. Check your connection and Studio sync, then retry.')}
   finally{if(ticket===epoch)pending=null}
  })();
  return pending;
 }
 function open(){
  angle=matchMedia('(max-width: 650px)').matches?'0':'all';
  if(!dialog.open)dialog.showModal();
  show(angle);load();
 }
 function clear(){
  attempted=false;card?.remove();card=null;epoch++;photo=pending=null;canvas.width=1;
  document.querySelectorAll('.rose-portrait').forEach(x=>x.remove());
  if(dialog.open)dialog.close();
 }
 function add(target,where){
  if(!target||target.querySelector('[data-show-rose]'))return;
  const b=document.createElement('button');b.type='button';b.dataset.showRose='';b.textContent='Jessica · Rose mini';b.onclick=open;
  if(where==='first')target.prepend(b);else target.append(b);
 }
 function mount(){
  const anchor=view.querySelector('.hero')||view.querySelector('#model-search')?.closest('.section-head');
  if(anchor){
   if(!card){
    card=document.createElement('button');card.type='button';card.className='rose-feature';
    card.innerHTML='<span>Jessica · Rose mini<small></small></span><strong>Open preview ↗</strong>';
    card.onclick=open;
   }
   if(!card.isConnected)anchor.before(card);
   if(!attempted)load();
   else status($('[role=status]').textContent,!!pending&&!photo);
  }
  const model=view.querySelector('canvas[data-form="jessica-studio"]');
  if(model){
    add(model.closest('article')?.querySelector('.actions'),'first');
    if(photo&&!model.parentNode.querySelector('.rose-portrait')){
      const b=document.createElement('button');b.type='button';b.className='rose-portrait';b.setAttribute('aria-label','Open Jessica in Rose mini');
      const c=document.createElement('canvas');paint(c,'0');b.append(c);b.onclick=open;model.after(b);
    }
    if(!attempted&&navigator.onLine)load();
  }
  const preview=document.getElementById('garment-preview-dialog');
  const list=preview?.querySelector('.preview-links');
  if(list){
   if(preview.querySelector('#preview-model')?.value===id)add(list);
   else list.querySelector('[data-show-rose]')?.remove();
  }
 }
 dialog.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-close'))dialog.close();
  if(b.dataset.angle)show(b.dataset.angle);
  if(b.hasAttribute('data-retry'))load();
  if(b.hasAttribute('data-sync')){returnAfterSync=true;dialog.close();document.getElementById('sew-sync').click()}
 };
 function step(dir){show(String(angle==='all'?0:(Number(angle)+dir+3)%3))}
 dialog.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}};
 canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointerup=e=>{if(start!=null&&Math.abs(e.clientX-start)>35)step(e.clientX<start?1:-1);start=null};
 canvas.onpointercancel=()=>start=null;
 const watcher=new MutationObserver(mount);
 watcher.observe(view,{childList:true,subtree:true});
 watcher.observe(document.getElementById('garment-preview-dialog'),{childList:true,subtree:true});
 document.addEventListener('change',e=>{if(e.target.id==='preview-model')mount()});
 document.getElementById('sew-panel').addEventListener?.('close',()=>{returnAfterSync=false});
 window.addEventListener('studio-link-change',()=>{
  const resume=returnAfterSync;returnAfterSync=false;
  clear();mount();if(resume)setTimeout(open,0);
 });
 window.addEventListener('online',()=>{if(dialog.open||card?.isConnected)load()});
 mount();
 let launch=new URLSearchParams(location.search).get('look')==='rose';
 if(navigator.standalone||matchMedia('(display-mode: standalone)').matches){
  try{
   const key='rose-intro-v58';
   if(!localStorage.getItem(key)&&!document.querySelector('dialog[open]')){
    launch=true;localStorage.setItem(key,'1');
   }
  }catch{}
 }
 if(launch)open();
})();

