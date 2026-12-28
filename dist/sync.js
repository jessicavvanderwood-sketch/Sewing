'use strict';
(()=>{
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const union=(a,b)=>[...new Set([...a,...b])];
function merge(base,local,remote){
 const result=structuredClone(local);
 const choose=(b,l,r)=>equal(l,b)?r:l===undefined?r:l;
 const map=(b={},l={},r={})=>Object.fromEntries(union(Object.keys(l),Object.keys(r)).map(k=>[k,choose(b[k],l[k],r[k])]));
 const set=(b=[],l=[],r=[])=>union(l,r).filter(x=>!b.includes(x)||(l.includes(x)&&r.includes(x)));
 const before=base.library||{}, here=local.library, there=remote.library;
 const lib=result.library=map(before,here,there);
 lib.next=Math.max(here.next,there.next);
 lib.archive={};
 for(const key of ['models','patterns','fabrics','orders'])lib.archive[key]=set(before.archive?.[key],here.archive[key],there.archive[key]);
 lib.projectNotes=map(before.projectNotes,here.projectNotes,there.projectNotes);
 for(const key of ['custom','orders','models','fabrics','sketches','checkpoints','recipes','consultations']){
   const byId=items=>new Map((items||[]).map(x=>[x.id,x]));
   const b=byId(before[key]),l=byId(here[key]),r=byId(there[key]);
   const rows=lib[key]=[];
   for(const id of union([...l.keys()],[...r.keys()])){
     const x=l.get(id),y=r.get(id),old=b.get(id);
     if(!x||!y){if(!equal(old,x||y))rows.push(x||y);continue}
     if(equal(x,y)||equal(y,old)){rows.push(x);continue}
     if(equal(x,old)){rows.push(y);continue}
     // Two offline edits, or two devices using the same sequential order number.
     const label=key==='orders'?'title':'name';
     let newId='copy-'+crypto.randomUUID();
     if(key==='orders')do{newId='WO-'+String(lib.next++).padStart(3,'0')}while(l.has(newId)||r.has(newId));
     rows.push(y,{...x,id:newId,[label]:(x[label]||id)+' (device copy)'});
   }
 }
 const w=result.work, b=base.work||{}, l=local.work,r=remote.work;
 w.fits=map(b.fits,l.fits,r.fits);
 w.stars=set(b.stars,l.stars,r.stars);
 const pair=v=>v.design?{design:v.design,draft:v.draft}:null;
 const current=equal(l.design,b.design)?pair(r)||pair(l):pair(l)||pair(r);
 const history=[...(l.history||[]),...(r.history||[]),...[pair(l),pair(r)].filter(x=>x&&!equal(x.design,b.design))];
 if(current)Object.assign(w,current);
 w.history=[...new Map(history.filter(x=>!equal(x.design,current?.design)).map(x=>[JSON.stringify(x),x])).values()];
 result.portraits=map(base.portraits,local.portraits,remote.portraits);
 return result;
}
if(typeof document==='undefined'){module.exports=merge;return}
const repo='jessicavvanderwood-sketch/Sewing-Private';
const endpoint='https://api.github.com/repos/'+repo;
const file='/contents/studio-v1.json';
const keys=['jessicas-sewing-v1','atelier-workspace-v1','jessica.portraits.v1'];
const read=()=>keys.map(k=>localStorage.getItem(k));
const snapshot=raw=>({library:JSON.parse(raw[0])||structuredClone(state),work:JSON.parse(raw[1])||structuredClone(workspace.data),portraits:JSON.parse(raw[2])||{}});
const $=id=>document.getElementById('sew-'+id);
const panel=$('panel'),button=$('sync');
let pending=false,busy=false,connected=false,previous='',last=0,started=Date.now(),stale=false;
let db;
function status(label,detail){
 button.textContent=label;button.title=detail;$('message').textContent=detail;
 $('off').hidden=!connected;$('now').hidden=!connected;
}
async function storage(key,value){
 if(!db)db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('sewing-private-sync',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('local');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('local',value===undefined?'readonly':'readwrite'),s=tx.objectStore('local');
   const req=value===undefined?s.get(key):value===null?s.delete(key):s.put(value,key);
   tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
 });
}
function fail(message){throw new Error('Studio: '+message)}
async function request(token,path='',options={}){
 const {raw,...init}=options;
 const response=await fetch(endpoint+path,{...init,cache:'no-store',redirect:'error',credentials:'omit',
   signal:AbortSignal.timeout(30000),
   headers:{Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+token,...(init.body?{'Content-Type':'application/json'}:{})}});
 if(response.status===404&&path===file&&!init.method)return null;
 if(response.status===409||response.status===422)fail('Another save may have arrived. Retrying shortly.');
 if(!response.ok)fail(response.status===403||response.status===401||response.status===404?'Check the private repository, token expiry and Contents read/write access.':'GitHub returned '+response.status+'. Your local files remain here.');
 return response.status===204?null:response.json();
}
async function verify(token){
 const info=await request(token);
 if(info.private!==true||info.full_name!==repo||!info.permissions?.push)fail('Use the private Sewing-Private repository with write access.');
 return info;
}
window.readStudioLooks=async ()=>{
 const link=await storage('link');
 if(!link)return null;
 const info=await verify(link.token);
 if(info.id!==link.id)fail('Check your private repository.');
 const data=await request(link.token,'/contents/studio-looks-v1.json',{raw:true});
 return data?.version===1?data.looks:null;
};
window.readDesignInbox=async ()=>{
 const link=await storage('link');
 if(!link)fail('Connect this device through Sync on Home or use a proposal file.');
 const info=await verify(link.token);
 if(info.id!==link.id)fail('Check your private repository.');
 return request(link.token,'/contents/design-inbox.json',{raw:true});
};
function encode(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));let s='';
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(s);
}
async function download(token,meta){
 const data=meta.encoding==='base64'?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(meta.content),c=>c.charCodeAt(0)))):await request(token,'/git/blobs/'+meta.sha,{raw:true});
 if(data?.version!==1||!data.work||!data.library?.archive||!['orders','custom','models','fabrics'].every(k=>Array.isArray(data.library[k])))fail('Unrecognized backup. No files replaced.');
 return {library:data.library,work:data.work,portraits:data.portraits||{}};
}
function safe(){
 return !document.hidden&&!document.querySelector('dialog[open],input:focus,textarea:focus,select:focus,[contenteditable]:focus')&&
 ['','#overview','#library'].includes(location.hash)&&Date.now()-started>2200;
}
function install(raw,next){
 const values=[next.library,next.work,next.portraits].map(x=>JSON.stringify(x));
 try{keys.forEach((key,i)=>localStorage.setItem(key,values[i]))}
 catch(e){keys.forEach((key,i)=>{if(raw[i]===null)localStorage.removeItem(key);else localStorage.setItem(key,raw[i])});fail('Device storage full. Free space to receive changes.')}
 location.reload();
}
async function sync(force=false){
 if(busy||!connected||stale||document.hidden)return;
 busy=true;
 try{
   const raw=read(),stamp=JSON.stringify(raw);
   if(!force&&!(pending&&safe())&&stamp===previous&&Date.now()-last<45000)return;
   if(!navigator.onLine)fail('Offline. Changes will retry when connected.');
   const config=await storage('link');if(!config)return;
   const {token,base,sha}=config;
   status('Syncing…','Checking your private studio.');
   const info=await verify(token);
   if(info.id!==config.id)fail('Repository changed. Reconnect to verify.');
   const meta=await request(token,file);
   if(!meta&&sha)fail('Cloud file missing. Check the repository before reconnecting.');
   const local=snapshot(raw);
   const cloud=meta?(meta.sha===sha&&base?base:await download(token,meta)):null;
   const incomingLocal=cloud&&!base?{library:raw[0]?local.library:cloud.library,work:raw[1]?local.work:cloud.work,portraits:raw[2]?local.portraits:cloud.portraits}:local;
   const next=cloud?(equal(incomingLocal,cloud)||equal(local,base)?cloud:equal(cloud,base)?local:merge(base||{},incomingLocal,cloud)):local;
   const incoming=!equal(local,next);
   if(!equal(raw,read())||stale)return;
   if(incoming&&!safe()){
     previous=stamp;last=Date.now();pending=true;status('Updates ready','Finish your edits and return Home to merge changes.');return;
   }
   pending=false;
   if(incoming){await storage('undo',raw);if(typeof folio!=='undefined')await folio.backup(true)}
   let revision=meta?.sha;
   if(!equal(next,cloud)){
     const result=await request(token,file,{method:'PUT',body:JSON.stringify({message:'Save sewing studio',content:encode({version:1,...next}),sha:revision})});
     revision=result.content.sha;
   }
   if(!equal(raw,read())||stale||incoming&&!safe())return;
   if(revision!==sha)await storage('link',{...config,base:next,sha:revision});
   if(incoming){
     if(!equal(raw,read())||stale||!safe()){await storage('link',config);return}
     install(raw,next);return;
   }
   last=Date.now();previous=stamp;
   status('✓ Synced','Last checked '+new Date().toLocaleTimeString()+'. Changes sync while this app is open.');
 }catch(e){
   last=Date.now();previous=JSON.stringify(read());
   status('Sync paused',e.message?.startsWith('Studio: ')?e.message.slice(8):'Could not sync. Check the connection and browser storage. Retrying automatically.');
 }finally{busy=false}
}
function placeButton(){
 const home=document.querySelector('#view .hero-link[data-action="fresh"]');
 if(home){if(home.nextElementSibling!==button)home.after(button)}
 else if(!button.isConnected)document.querySelector('.header-actions').prepend(button);
}
if(typeof MutationObserver!=='undefined'){
 new MutationObserver(placeButton).observe(document.getElementById('view'),{childList:true});
 placeButton();
}
button.onclick=()=>panel.showModal();
$('close').onclick=()=>panel.close();
$('connect').onclick=async()=>{
 if(busy)return;
 const token=$('token').value.trim();
 $('token').value='';
 if(!/^github_pat_[a-zA-Z0-9_]+$/.test(token)){status('Check setup','Enter a fine-grained GitHub token for Sewing-Private only.');return}
 busy=true;
 try{
   status('Checking…','Checking private repository…');
   const info=await verify(token);
   const old=await storage('link');
   if(old&&old.id!==info.id)fail('Repository changed. Disconnect first.');
   await storage('link',{...old,token,id:info.id});connected=true;window.dispatchEvent?.(new Event("studio-link-change"));
   status('Syncing…','Connected. Return Home to load updates.');
   panel.close();previous='';started=0;
 }catch(e){status('Check setup',e.message?.startsWith('Studio: ')?e.message.slice(8):'Could not connect. Check network and browser storage.');return}
 finally{busy=false}
 sync(true);
};
$('off').onclick=async()=>{
 if(busy)return;
 await storage('link',null);connected=false;window.dispatchEvent?.(new Event("studio-link-change"));
 status('Sync','Disconnected on this device. Private GitHub history and local designs were kept.');
};
$('now').onclick=()=>{panel.close();started=0;sync(true)};
$('backup').onclick=()=>{
 const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(read()))],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='private-sewing-studio.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
panel.onclose=()=>{$('token').value=''};
window.addEventListener('storage',e=>{
 if(connected&&keys.includes(e.key)){stale=true;status('Reload needed','Another tab has changed this studio. Reload before editing.')}
});
for(const event of ['pointerdown','keydown','input','hashchange'])window.addEventListener(event,()=>{started=Date.now()});
window.addEventListener('online',()=>sync(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync(true)});
setInterval(()=>sync(),3500);
storage('link').then(link=>{connected=!!link;if(connected)sync(true);else status('Sync','Save privately across your laptop and iPad.')}).catch(()=>status('Local only','Enable browser storage to use sync.'));
})();
