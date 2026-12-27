'use strict';
const atelier=(()=>{
 const key='jessica.portraits.v1';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const signature={tone:'#c98c71',shape:'oval',jaw:-32,nose:-16,mouth:21,age:5,hair:'ponytail'};
 function appearance(body){
   return body.portrait||saved[body.id]||(/^jessica\b/i.test(body.name||'')?signature:undefined);
 }
 const targets=Object.fromEntries(Object.entries(portraitTargets).map(([k,v])=>{
   const bytes=Uint8Array.from(atob(v),c=>c.charCodeAt(0));
   return [k,new Int16Array(bytes.buffer)];
 }));
 function sculpt(vertices,body,scale){
   const face=appearance(body)||{shape:'oval'};
   function apply(name,amount){
     const data=targets[name];
     if(!data||!amount)return;
     for(let i=0;i<data.length;i+=4){
       const v=vertices[data[i]],factor=scale*amount*.001;
       v[0]+=factor*data[i+1];v[1]-=factor*data[i+2];v[2]+=factor*data[i+3];
     }
   }
   apply('head-'+face.shape,.78);
   apply('head-age-incr',face.age/100);
   // Work from the common mesh's bind coordinates, before rigging the head.
   for(let i=0;i<vertices.length;i++){
     const x=Math.abs(profile[3*i]),y=profile[3*i+1],z=profile[3*i+2];
     if(y<5.92||z<.88)continue;
     const region=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
     const eye=region(.302,6.79,.215,.108);
     const mouth=region(.18,6.185,.085,.075);
     const v=vertices[i];
     v[1]+=scale*(eye*((y-6.79)*.32-(x-.3)*.14)-.016*mouth);
     if(/^jessica\b/i.test(body.name||'')||face.hair==='ponytail'){
       v[2]+=scale*(.034*region(.37,6.54,.175,.17)+.028*region(.06,6.18,.2,.055));
       v[1]-=scale*(.018*region(.37,6.98,.165,.09)+.006*mouth);
       v[0]*=1-.055*region(.46,6.25,.19,.24);
     }
   }
   for(const [id,target] of [['jaw','chin-width'],['nose','nose-scale-horiz'],['mouth','mouth-scale-horiz']])
     apply(target+(face[id]>0?'-incr':'-decr'),Math.abs(face[id])/100);
 }
 // Tint in bind space so details stay attached through rotation and poses.
 const profile=humanMeshData.profiles[0],tints=[];
 for(let i=0;i<profile.length;i+=3){
   const x=Math.abs(profile[i]),y=profile[i+1],z=profile[i+2];
   if(y<5.86)continue;
   const ellipse=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
   if(y>6.24+Math.max(0,z-.17)*.85+.095*Math.cos(x*4)&&z<1.35&&y>6.42){
     tints[i/3]=[.135,.079,.064,.96];continue;
   }
   if(z<.89)continue;
   const brow=ellipse(.315,6.965+.03*Math.cos((x-.37)*14),.205,.051);
   const eye=ellipse(.306,6.79,.177,.059);
   const lips=ellipse(0,6.182,.213,.067);
   const cheek=ellipse(.43,6.51,.215,.16);
   if(lips>.08)tints[i/3]=[.5,.11,.115,lips*.84];
   else if(eye+brow>.06)tints[i/3]=[.13,.068,.065,Math.min(.96,eye*.88+brow*.94)];
   else if(cheek>.1)tints[i/3]=[.86,.32,.245,cheek*.23];
 }
 function tint(i,c){
   const t=tints[i];if(!t)return c;
   return [0,1,2,3].map(j=>j===3?1:c[j]+(t[j]-c[j])*t[3]);
 }

 // The editor owns the pattern. A viewer receives the actual mesh on each
 // redraw, including unsaved alterations and frozen work order geometry.
 const viewers=new WeakMap();
 const portraitFields=()=>`<small data-control="basis" hidden>Jessica uses studio sample measurements. Edit them in Model Library for fit.</small><details data-control="portrait"><summary>Appearance · temporary until saved</summary>
   <label>Hair<select data-control="hair"><option value="close">Close crop</option><option value="ponytail">Ponytail</option><option value="waves">Long waves · espresso & honey</option></select></label>
   <div class="pair"><label>Face shape<select data-control="shape">${['oval','round','square','diamond','natural'].map(v=>option(v,v)).join('')}</select></label><label>Skin tone<input type="color" data-control="tone"></label></div>
   ${[['age','Maturity'],['jaw','Chin width'],['mouth','Mouth width'],['nose','Nose width']].map(([k,l])=>`<label>${l}<input type="range" data-control="${k}" min="${k==='age'?0:-100}" max="100"></label>`).join('')}
   <button data-control="save-look">Save appearance</button>
   <button class="secondary" data-control="signature-look" type="button">Try Jessica’s look</button>
   <label>Load appearance from this device<input type="file" accept=".json" data-control="import-look"></label></details>
   `;
 function mount(canvas,{prefix,draw,rotate,preferences={},onSave=()=>{},model,form,preview=false}){
   const root=canvas.closest('.viewer'),bar=document.createElement('div');
   bar.className='loom';
   const v=preferences;
   bar.innerHTML=`<div class="loom-tools">
    <button data-control="turn">Rotate</button><button data-control="pull">Pull cloth</button>
    <button type="button" data-control="trace">Sketch</button><button data-control="gust">Gust</button><button data-control="fan">Start wind</button>
    <button data-control="settings" aria-expanded="false">Options</button>
    <button data-control="expand" title="Expand viewer" aria-label="Expand viewer">⛶</button>
   </div><div class="loom-options" hidden>
   <div class="wind">
   <label>Cloth preview<select data-control="cloth"><option value="actual">Project fabric</option><option value="silk">Silk · 60 gsm</option><option value="linen">Linen · 165 gsm</option><option value="denim">Denim · 360 gsm</option><option value="knit">Jersey · 190 gsm</option></select></label>
   <label>Wind scene<select data-control="weather"><option value="">Custom</option><option value="breeze">Soft breeze</option><option value="walk">Walk into wind</option><option value="cross">Crosswind</option></select></label><label>Strength <output data-control="power-out"></output><input data-control="power" type="range" value="40"></label>
   <label>Direction<select data-control="direction"><option value="0">From left</option><option value="180">From right</option><option value="90">From behind</option><option value="-90">From front</option></select></label>
   <label><input type="checkbox" data-control="turbulent" checked> Vary gusts</label>
   <label>Grain<select data-control="grain"><option value="0">Straight</option><option value="45">Bias · 45°</option><option value="90">Crossgrain</option></select></label>
   <label>Lighting<select data-control="lighting"><option value="0">Soft studio</option><option value="1">Daylight</option><option value="2">Warm side light</option></select></label>
   <label><input type="checkbox" data-control="heat"> Strain · 0 to 25%+</label>
   <button data-control="test-pull">Pull test</button><button data-control="reset">Reset cloth</button></div>
   <details class="pressure-options" data-slip><summary>Slip &amp; support</summary>
   <label>Surface friction<select data-control="friction"><option value="auto">Match fabric</option><option value="0.12">Low · slippery</option><option value="0.45">Medium</option><option value="0.85">High · grippy</option></select></label>
   <div data-control="shift" class="pressure-report"></div><div data-control="comparison" class="pressure-report"></div>
   <button type="button" data-control="support-test">Test support</button>
   <label><input type="checkbox" data-control="reinforce"> ${preview?'Preview extra support':'Add reinforcement to work order'}</label>
   <p class="lab-note">Compare peak upper-edge movement with the same pull before and after adding support. Estimates are limited to small shifts. Check the basted garment while sitting and moving.</p></details>
   <details class="pressure-options"><summary>Compression &amp; softness</summary>
   <label>Extra negative ease <output data-control="reduction-out"></output><input data-control="reduction" type="range" value="0" max="20"></label>
   <label>Body softness <output data-control="softness-out"></output><input data-control="softness" type="range" value="50"></label>
   <div data-control="loads" class="pressure-report"></div>
   <p class="lab-note">Preview a smaller garment over the bust, waist and hips. The percentages estimate fabric stretch. A warning marks stretch beyond the fabric setting. Test with a physical sample before cutting.</p>
   <p class="lab-note">Compression is preview only. Review a separate base draft before cutting.</p>
   <button type="button" data-control="make-block">Review base draft</button>
   <button type="button" data-control="relax">Reset compression</button></details>
   ${preview?'':portraitFields()}</div>`;
   const foot=document.createElement('div');
   foot.className='loom-camera';
   foot.innerHTML=`<button data-control="front">Front</button><button data-control="side">Side</button><button data-control="back">Back</button>
    <label>Zoom<input aria-label="Zoom" type="range" min="70" max="350" value="100" data-control="zoom"></label>
    <button data-control="home">Fit view</button><span data-control="report" role="status"></span>`;
   const target=canvas.closest('.fit-canvas')||canvas;
   target.before(bar);target.after(foot);
   const $=k=>root.querySelector('[data-control="'+k+'"]'),ctx=canvas.getContext('2d');
   const backdrop=document.createElement('canvas');
   const person=()=>getModel(model.value);
   const faceKeys=['age','jaw','nose','mouth'];
   const panel=bar.querySelector('.loom-options');
   const field=k=>document.getElementById(fitAnalysisId(prefix,k));
   const tilt=document.getElementById(prefix+'-tilt');
   const size=preview?document.getElementById('preview-size'):form.elements.productionSize;
   let fan=!!v.fan,phase=0,scene,sim,grab,drag,mode='turn',raf,frames=0,test,wind=0,peak=0,alive=true;
   let material,type,angle,pitch,prior,modelKey,transfer;
   let comparison={},comparisonKey,supportRun=false;
   function read(k){return $(k).type==='checkbox'?$(k).checked:$(k).value}
   function restore(k,value){if(value!=null)$(k)[$(k).type==='checkbox'?'checked':'value']=value}
   const keys=['cloth','weather','grain','power','turbulent','direction','heat','zoom','lighting','reduction','softness','friction','reinforce'];
   function sync(){
     for(const k of keys)v[k]=read(k);
     Object.assign(v,{fan,mode,angle,pitch,size:size?.value,pose:field('pose').value,
       progress:field('motion-progress').value,speed:field('motion-speed').value,map:field('map')?.checked});
     if(!preview&&modelKey===model.value) v.faces={...v.faces,[model.value]:face()};
     onSave();
   }
   function loadFace(){
     const b=person(),f=v.faces?.[b.id]||appearance(b)||{};
     $('hair').value=f.hair||'close';
     $('basis').hidden=b.id!=='jessica-studio'||b.sample!==true;
     $('tone').value=f.tone||b.skin||'#c98e70';$('shape').value=f.shape||'oval';
     for(const k of faceKeys)$(k).value=f[k]||0;
   }
   function face(){return {hair:$('hair').value,tone:$('tone').value,shape:$('shape').value,...Object.fromEntries(faceKeys.map(k=>[k,+$(k).value]))}}

   function stop(){cancelAnimationFrame(raf);grab=drag=test=null;wind=frames=peak=0}
   function schedule(){draw()}
   function capture(next){
     const old=sim;
     scene=next;sim=null;
     $('support-test').disabled=$('reinforce').disabled=!next.support;
     const movement=next.support?.migration||0;
     $('shift').textContent=next.support?next.support.region+(read('reinforce')?' · reinforced':' · as designed')+
       (movement>.0007?studioUnits.text(' · pose shift '+(movement/drape.cm).toFixed(1)+' cm'):''):'Select a studio body for the slip test.';
     const zones=next.contactFit?.zones.filter(b=>b.covered);
     $('loads').textContent=zones?zones.map(b=>b.key[0].toUpperCase()+b.key.slice(1)+' '+(100*b.strain).toFixed(1)+'%'+(b.load>1?' · over stretch limit':'')).join('  /  '):'Choose a fitted studio model to preview compression.';
     backdrop.width=next.width;backdrop.height=next.height;
     backdrop.getContext('2d').drawImage(canvas,0,0);
     if(old&&prior){
       ensure().inherit(old,prior,next);
       if(grab){
         const n=grab.chosen,k=next.scale/(1-n.z/3.7);
         const fresh=sim.grip(next.cx+k*n.x,next.cy+k*n.y);
         if(fresh)grab={...fresh,dx:grab.dx,dy:grab.dy};
         else grab=test=drag=null;
       }
     }
     prior=next;
   }
   function prepare(p,a,changes,b,analysis){
     angle=a;pitch=analysis.pitch||0;
     if(!preview&&modelKey!==model.value){modelKey=model.value;loadFace()}
     if(!preview){
       const portrait=face();
       b={...b,skin:portrait.tone,portrait};
       const grade=size.value;
       if(grade && grade!=='M'){
         const kind=p.design?.model||basePattern(p).id;
         changes=garmentFit.applyGrade(changes,kind,grade);
         analysis.garmentGrade=garmentFit.grade(kind,grade,changes.hasSleeves);
       }
       if(form.elements.dye)p={...p,color:form.elements.dye.value};
       sync();
     }
     type=basePattern(p).id;material=analysis.material;
     transfer={pattern:p,changes,body:b,reduction:+read('reduction'),size:size?.value,support:read('reinforce')};
     $('make-block').disabled=!['top','dress','skirt','trousers'].includes(p.design?.model||type);
     analysis.studioZoom=+$('zoom').value/100;
     analysis.contact={reduction:+read('reduction'),softness:+read('softness'),grain:+read('grain')};
     analysis.sliding={friction:read('friction'),reinforce:read('reinforce')};
     analysis.lighting=+read('lighting');
     for(const k of ['reduction','softness'])$(k+'-out').textContent=read(k)+'%';
     analysis.capture=capture;
     return [p,changes,b];
   }
   function finish(){
     if(!scene)return;
     if(sim||read('heat'))paint();
     if(fan&&!raf)run();
   }
   const swatches={
     silk:{gsm:60,bend:.08,cross:.04,length:.02},
     linen:{gsm:165,bend:.46,cross:.03,length:.02},
     denim:{gsm:360,bend:.84,cross:.06,length:.02},
     knit:{gsm:190,bend:.18,cross:.55,length:.26}
   };
   function ensure(){return sim||=drape.build(scene,{...material,...swatches[read('cloth')],type,grain:+read('grain')})}
   function paint(){
     const strain=ensure().project($('heat').checked);
     peak=Math.max(strain,peak);
     ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(backdrop,0,0);
     if(!fittingRender.paint(ctx,scene)){
       for(const f of [...scene.faces].sort((a,b)=>a.depth-b.depth)){
         ctx.beginPath();f.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=f.paint;ctx.fill();
       }
     }
     const reading=sim.slide?.reading;
     let supportNote='';
     if(reading){
       const peak=reading.peak/drape.cm;
       supportNote=studioUnits.text(scene.support.region+' · peak shift '+peak.toFixed(1)+' cm');
       if(peak>1)supportNote+=read('reinforce')?' · check fit on a sample':' · try reinforcement';
       $('shift').textContent=supportNote;
       if(supportRun){
         const side=read('reinforce')?'supported':'base';
         comparison[side]=Math.max(comparison[side]||0,peak);
         $('comparison').textContent=studioUnits.text('Same settings · base '+(comparison.base?.toFixed(1)??'—')+' cm / supported '+(comparison.supported?.toFixed(1)??'—')+' cm');
         if(!test)supportRun=false;
       }
     }
     $('report').textContent='Strain (99th percentile) '+(100*strain).toFixed(1)+'%  ·  Peak '+(peak*100).toFixed(1)+'%'+(supportNote?' · '+supportNote:'');
   }
   let lastFrame=0,remainder=0;
   function tick(now){
     raf=0;if(!alive||!scene||!canvas.isConnected)return;
     remainder+=lastFrame?Math.min(4,(now-lastFrame)*.12):2;lastFrame=now;
     const iterations=Math.floor(remainder);remainder-=iterations;
     for(let i=0;i<iterations;i++){
       if(test){
         const t=Math.min(1,++test.time/16);
         grab.dx=(test.support?.08:.205)*t;
         if(test.support)grab.dy=.115*t;
         if(test.time>=42){test=grab=null}
       }
       const angle=+$('direction').value*Math.PI/180;
       phase+=.098;
       const power=+$('power').value/100;
       const pulse=$('turbulent').checked?.78+.26*Math.sin(phase*.64)+.16*Math.sin(phase*1.7):1;
       const force=(fan?pulse:0)+(wind>0?1.6*Math.sin(Math.PI*wind--/35):0);
       ensure().step(grab,force?{force:force*.004*power,x:Math.cos(angle+scene.angle),z:Math.sin(angle+scene.angle),phase}:null);
     }
     paint();
     frames-=iterations*.5; if(fan||grab||wind||frames>0)raf=requestAnimationFrame(tick);
   }
   function run(){if(!alive)return;cancelAnimationFrame(raf);lastFrame=remainder=0;frames=58;raf=requestAnimationFrame(tick)}
   function choose(value){
     mode=value;
     for(const k of ['pull','turn'])$(k).setAttribute('aria-pressed',String(k===mode));
     canvas.style.cursor=value==='pull'?'crosshair':'grab';
     $('report').textContent=value==='pull'?'Pull a fold, then release':'Drag to rotate';
   }

   $('trace').onclick=()=>{if(fan){setFan(false);sync()}folio.trace(canvas)};
   $('cloth').onchange=()=>{sim=null;grab=drag=test=null;sync();draw();if(scene)run()};
   $('weather').onchange=()=>{
     const choice={breeze:[23,0,true],walk:[42,-90,false],cross:[78,180,true]}[read('weather')];
     if(!choice)return;
     $('power').value=choice[0];$('direction').value=choice[1];$('turbulent').checked=choice[2];
     $('power').oninput();setFan(true);sync();run();
   };
   for(const k of ['direction','power','turbulent'])$(k).addEventListener('input',()=>{$('weather').value=''});
   $('pull').onclick=()=>{choose('pull');sync()};
   $('turn').onclick=()=>{choose('turn');sync()};
   const listen=(name,handler)=>canvas.addEventListener(name,handler,true);
   canvas.style.touchAction='none';
   const touches=new Map();
   let pinching=false,span=1,magnification=1,redraw=0;
   function distance(){const [a,b]=touches.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
   listen('pointerdown',e=>{
     if(e.pointerType!=='touch')return;
     touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
     canvas.setPointerCapture(e.pointerId);
     if(touches.size>=2){
       pinching=true;span=distance();magnification=+read('zoom');
       grab=drag=test=null;e.stopImmediatePropagation();e.preventDefault()
     }
   });
   listen('pointermove',e=>{
     if(!touches.has(e.pointerId)||!pinching)return;
     e.stopImmediatePropagation();e.preventDefault();
     touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
     if(touches.size!==2)return;
     $('zoom').value=Math.round(fabricFit.clamp(magnification*distance()/span,70,350));
     if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;if(alive)draw()});
   });
   for(const name of ['pointercancel','pointerup','lostpointercapture'])listen(name,e=>{
     if(touches.delete(e.pointerId)&&!touches.size&&pinching){pinching=false;sync()}
   });
   listen('pointerdown',e=>{
     if(!scene||mode!=='pull'||!e.isPrimary||e.button!==0)return;
     e.stopImmediatePropagation();
     test=null;grab=ensure().grip(e.offsetX*canvas.width/canvas.clientWidth,e.offsetY*canvas.height/canvas.clientHeight);
     if(!grab){$('report').textContent='Grab fabric below the fixed edge';return}
     drag={x:e.clientX,y:e.clientY,id:e.pointerId};
     canvas.setPointerCapture(e.pointerId);peak=0;run();
   });
   listen('pointermove',e=>{
     if(mode!=='pull')return;
     e.stopImmediatePropagation();
     if(!drag||!grab||drag.id!==e.pointerId)return;
     const k=canvas.width/canvas.clientWidth/scene.scale;
     grab.dx=fabricFit.clamp((e.clientX-drag.x)*k,-.45,.45);
     grab.dy=fabricFit.clamp((e.clientY-drag.y)*k,-.45,.45);
   });
   listen('lostpointercapture',()=>{if(drag){drag=grab=null;frames=52}});
   listen('keydown',e=>{if(e.key===' '){e.preventDefault();$('test-pull').click()}});
   $('test-pull').onclick=()=>{
     if(!scene)return;
     const s=ensure(),target=s.bottom-(s.bottom-s.top)*.09;
     const point=s.nodes.filter(n=>!n.pin).sort((a,b)=>Math.abs(a.y-target)-Math.abs(b.y-target)+.33*(b.x-a.x)+.25*(b.z-a.z))[0];
     if(!point){$('report').textContent='No movable fabric on this piece';return}
     const k=scene.scale/(1-point.z/3.7);
     grab=s.grip(scene.cx+k*point.x,scene.cy+k*point.y);
     if(grab){test={time:0};run()}
   };
   function setFan(value){
     fan=value;$('fan').textContent=fan?'Stop wind':'Start wind';$('fan').setAttribute('aria-pressed',String(fan));
   }

   $('fan').onclick=()=>{setFan(!fan);sync();run()};
   $('power').oninput=()=>{$('power-out').textContent=read('power')+'%'};
   $('gust').onclick=()=>{wind=35;run()};
   $('heat').onchange=()=>{if(scene)paint()};
   $('grain').onchange=draw;
   $('lighting').onchange=draw;
   $('friction').onchange=$('reinforce').onchange=()=>{sync();draw()};
   $('support-test').onclick=()=>{
     if(!scene?.support)return;
     setFan(false);stop();raf=0;sim=null;sync();draw();
     const s=ensure();
     // Use the same off-center pull for each construction choice, then
     // release so the user can inspect rebound under gravity.
     const point=s.nodes.filter(n=>n.theta!==undefined&&!n.pin)
       .sort((a,b)=>Math.abs(a.Y-s.top-.18)-Math.abs(b.Y-s.top-.18)+.25*(b.X-a.X)+.16*(b.Z-a.Z))[0];
     if(!point){$('shift').textContent='No movable shell on this pattern.';return}
     const k=scene.scale/(1-point.z/3.7);
     grab=s.grip(scene.cx+k*point.x,scene.cy+k*point.y);
     if(grab){
       const k=JSON.stringify([type,person().id,transfer?.pattern?.id,transfer?.changes,size?.value,field('pose').value,field('motion-progress').value,read('grain'),read('friction'),read('reduction'),read('softness'),angle,pitch,material?.name,material?.stretch,material?.weight,fan,read('power')]);
       if(k!==comparisonKey){comparisonKey=k;comparison={}}
       comparison[read('reinforce')?'supported':'base']=0;supportRun=true;test={time:0,support:true};run()
     }
   };
   for(const k of ['reduction','softness'])$(k).oninput=draw;
   $('make-block').onclick=()=>{if(transfer)cutRoom.open(null,transfer.pattern,transfer)};
   $('relax').onclick=()=>{$('reduction').value=0;$('softness').value=50;sync();draw()};
   $('reset').onclick=()=>{setFan(false);stop();raf=0;sim=null;choose(mode);draw()};
   $('zoom').oninput=()=>{draw();sync()};
   for(const [key,yaw] of [['front',0],['side',90],['back',180],['home',0]]){
     $(key).onclick=()=>{if(key==='home')$('zoom').value=100;tilt.value=0;rotate(yaw,0)};
   }
   function options(open){panel.hidden=!open;$('settings').setAttribute('aria-expanded',String(open))}
   $('settings').onclick=()=>options(panel.hidden);
   function expand(){
     const full=root.classList.toggle('expanded');
     $('expand').setAttribute('aria-label',full?'Exit expanded view':'Expand viewer');
     $('expand').textContent=full?'×':'⛶';
   }
   $('expand').onclick=expand;
   root.addEventListener('keydown',e=>{
     if(e.key!=='Escape')return;
     if(!panel.hidden)options(false);
     else if(root.classList.contains('expanded'))expand();else return;
     e.preventDefault();
   });
   bar.addEventListener('input',sync);
   if(!preview){
     for(const k of ['tone','hair','shape',...faceKeys])$(k).oninput=draw;
   $('signature-look').onclick=()=>{
     for(const k of ['hair','tone','shape',...faceKeys])$(k).value=signature[k];
     draw();notify('Previewing Jessica’s look. Save appearance to keep it.');
   };
   $('import-look').onchange=async e=>{
     const file=e.target.files[0];if(!file)return;
     try{
       if(file.size>4096)throw Error();
       const v=JSON.parse(await file.text());
       if(!alive)return;
       if(!/^#[0-9a-f]{6}$/i.test(v.tone)||!['ponytail','waves','close'].includes(v.hair)||!['oval','round','diamond','square','natural'].includes(v.shape)||!faceKeys.every(k=>Number.isFinite(v[k])&&Math.abs(v[k])<=100))throw Error();
       for(const k of ['hair','tone','shape',...faceKeys])$(k).value=v[k];
       draw();notify('Preview loaded. Save appearance to keep this look.');
     }catch{notify('Choose a valid appearance file.')}
   };
   $('save-look').onclick=()=>{
     saved[person().id]=face();
     try{localStorage.setItem(key,JSON.stringify(saved));notify('Appearance saved for '+person().name)}catch{notify('Storage full. Appearance is temporary.')}
   };

     loadFace();modelKey=model.value;
   }
   for(const k of keys)restore(k,v[k]);
   $('power').oninput();choose(v.mode||'turn');setFan(fan);
   const initial={...v};
   viewers.set(canvas,{prepare,finish});
   if(!preview){
     if(v.size!=null)size.value=v.size;
     if(initial.pitch!=null)tilt.value=initial.pitch*180/Math.PI;
     if(initial.map!=null)field('map').checked=initial.map;
     field('legend').hidden=!field('map').checked;
     if(initial.angle!=null)rotate(initial.angle*180/Math.PI,initial.pitch*180/Math.PI);
     if(initial.speed)field('motion-speed').value=initial.speed;
     if(initial.pose&&initial.pose!=='stand'){
       field('pose').value=initial.pose;field('pose').dispatchEvent(new Event('change'));
       if(initial.progress&&fabricFit.motions[initial.pose]){
         field('motion-progress').value=initial.progress;field('motion-progress').dispatchEvent(new Event('input'));
       }
     }
   }
   return ()=>{alive=false;stop();viewers.delete(canvas)};
 }
 return {mount,viewers,sculpt,tint,appearance};
})();
