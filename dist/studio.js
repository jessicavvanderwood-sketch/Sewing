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
   if(y<5.86){
     const h=(y+8.1899)/16.0542;
     if((h>.407&&h<.569&&x<2.02)||(h>.689&&h<.766&&x<1.8))tints[i/3]=[.27,.206,.21,1];
     continue;
   }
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
 let selection={};
 function open(options={}){
   selection=options;
   if(location.hash==='#drape')render();else location.hash='drape';
 }
 function studio(){
   const items=activeChoices(allPatterns(),'patterns',selection.pattern).filter(canTryOn);
   const pattern=items.find(p=>p.id===selection.pattern)||items[0]||patterns[0];
   const initial=selection.fabric||allFabrics().find(f=>!isArchived('fabrics',f.name)&&f.name==='Cotton poplin')?.name||allFabrics().find(f=>!isArchived('fabrics',f.name))?.name||'Cotton poplin';
   const id=selection.model||pattern.fit?.modelId||pattern.design?.fitModelId||activeChoices(allModels(),'models').find(b=>/^jessica\b/i.test(b.name))?.id||garmentReference(pattern).id;
   view.innerHTML=`<div class="lab-heading"><div><div class="eyebrow">Fitting room &nbsp; / &nbsp; 01</div><h1>Drape studio</h1></div>
   <button id="fit-next" class="secondary">Fit & revise ↗</button></div>
   <div class="lab"><section class="stage">
   <div class="stage-bar"><div class="seg"><button id="pull" aria-pressed="true">Pull cloth</button><button id="turn" aria-pressed="false">Rotate</button></div>
   <button id="reset">Reset</button></div>
   <canvas aria-label="Fitted garment. Drag fabric to pull it. Arrow keys rotate. Press space for a pull test." tabindex="0"></canvas>
   <div class="readout"><span id="report" role="status">Pull a fold, then release</span><span id="strain-key" hidden>0% <i></i> 25%+</span></div>
   <div class="camera-bar"><button id="front">Front</button><input aria-label="Turn model" id="yaw" type="range" min="-180" max="180" value="0"><button id="back">Back</button>
   <select aria-label="Zoom" id="zoom"><option value="1">Full look</option><option value="1.48">Garment</option><option value="3.45">Portrait</option></select></div></section>
   <section class="bench"><div class="eyebrow">The look</div>
   <label>Pattern<select id="garment">${items.map(p=>option(p.id,p.name,pattern.id)).join('')}</select></label>
   <div class="pair"><label>Size<select id="sizing">${garmentFit.sizes.map(s=>option(s,s,selection.size||garmentFit.baseSize)).join('')}</select></label><label>Grain<select id="grain"><option value="0">Straight</option><option value="45">Bias · 45°</option><option value="90">Crossgrain</option></select></label></div><div class="pair"><label>Model<select id="person">${modelOptions(id)}</select></label><label>Pose<select id="stance">${Object.entries(fabricFit.poses).map(([k,v])=>option(k,v.name)).join('')}</select></label></div>
   <small id="basis" hidden>Jessica uses studio sample measurements. Edit them in Model Library for fit.</small><details id="portrait"><summary>Face, hair & skin · MakeHuman</summary>
   <label>Hair<select id="hair"><option value="close">Close crop</option><option value="ponytail">Ponytail</option><option value="waves">Long waves · espresso & honey</option></select></label>
   <div class="pair"><label>Face shape<select id="shape">${['oval','round','square','diamond','natural'].map(v=>option(v,v)).join('')}</select></label><label>Skin tone<input type="color" id="tone"></label></div>
   ${[['age','Maturity'],['jaw','Chin width'],['mouth','Mouth width'],['nose','Nose width']].map(([k,l])=>`<label>${l}<input type="range" id="${k}" min="${k==='age'?0:-100}" max="100"></label>`).join('')}
   <button id="save-look">Save appearance</button>
   <button class="secondary" id="signature-look" type="button">Try Jessica’s look</button>
   <label>Load appearance from this device<input type="file" accept=".json" id="import-look"></label></details>
   <div class="bench-title eyebrow">Material study</div>
   <div class="pair fabric-pair"><label>Fabric<select id="cloth">${fabricOptions(initial)}</select></label><label>Color<input type="color" id="dye" value="${color(pattern.color)}"></label></div>
   <div class="values"></div>
   <details><summary>Adjust fabric properties</summary>
   ${[['gsm','Weight · g/m²',45,900],['cross','Crosswise stretch · %',0,100],['length','Lengthwise stretch · %',0,100],['bend','Bending stiffness · %',0,100]].map(([k,l,min,max])=>`<label>${l}<input type="number" id="m-${k}" min="${min}" max="${max}" step="0.1"></label>`).join('')}
   </details>
   <div class="pair"><button id="test-pull">Pull test</button><button id="gust" class="secondary">Single gust</button></div>
   <div class="wind"><div><strong>Wind</strong><button id="fan" aria-pressed="false">Start wind</button></div>
   <label>Strength <output id="power-out">40%</output><input id="power" type="range" value="40" min="0" max="100"></label>
   <label>Direction<select id="direction"><option value="0">Left to right →</option><option value="180">Right to left ←</option><option value="90">From behind</option><option value="-90">From front</option></select></label>
   <label class="heat"><input type="checkbox" id="turbulent" checked> Vary gusts</label></div>
   <label class="heat"><input type="checkbox" id="heat"> Show local strain</label>
   <p class="lab-note">Drag a seam or hem. The pull test repeats a fixed sideways tug. Strain shows estimated local extension from the starting shape. Check fit on a physical sample.</p>
   </section></div>`;
   const $=s=>view.querySelector('#'+s),canvas=view.querySelector('canvas'),ctx=canvas.getContext('2d');
   const backdrop=document.createElement('canvas');
   let fan=false,phase=0;
   let material,scene,sim,grab,drag,mode='pull',raf,frames=0,test,wind=0,peak=0,queued,alive=true;
   const person=()=>getModel($('person').value),garment=()=>getPattern($('garment').value)||pattern;
   const faceKeys=['age','jaw','nose','mouth'];
   function loadFace(){
     const b=person(),f=appearance(b)||{};
     $('hair').value=f.hair||'close';
     $('basis').hidden=b.id!=='jessica-studio'||b.sample!==true;
     $('tone').value=f.tone||b.skin||'#c98e70';$('shape').value=f.shape||'oval';
     for(const k of faceKeys)$(k).value=f[k]||0;
   }
   function face(){return {hair:$('hair').value,tone:$('tone').value,shape:$('shape').value,...Object.fromEntries(faceKeys.map(k=>[k,+$(k).value]))}}
   function loadFabric(){
     material=fitFabricValues($('cloth').value);
     for(const k of ['cross','length','bend','gsm'])$('m-'+k).value=Math.round(material[k]*(k==='gsm'?1:100)*10)/10;
     values();
   }
   function values(){
     const m=material;
     view.querySelector('.values').innerHTML=[['g/m²',m.gsm],['Cross',stretchPercent(m.cross)+'%'],['Length',stretchPercent(m.length)+'%'],['Bend',Math.round(m.bend*100)+'%']].map(([l,v])=>`<div><b>${v}</b>${l}</div>`).join('');
   }
   function stop(){cancelAnimationFrame(raf);grab=drag=test=null;wind=frames=peak=0}
   function draw(){
     if(!alive)return;
     stop();
     const p=garment(),f=face(),body={...person(),skin:f.tone,portrait:f};
     const ratio=Math.min(devicePixelRatio||1,1.7);
     canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);
     if(!canvas.width||!canvas.height)return;
     const z=+$('zoom').value;
     scene=sim=null;
     drawModel(canvas,{...p,color:$('dye').value},+$('yaw').value*Math.PI/180,garmentPreviewChanges(p,$('sizing').value),body,false,
       {fabricName:$('cloth').value,material,pose:fabricFit.poses[$('stance').value],show:false,pitch:z>3?-.17:.105,garmentBody:garmentReference(p),
        garmentGrade:garmentFit.grade(p.design?.model||basePattern(p).id,$('sizing').value,hasSleeves(p)),tryOn:true,
        studioZoom:z,redraw:schedule,capture:s=>{
          scene=s;backdrop.width=s.width;backdrop.height=s.height;backdrop.getContext('2d').drawImage(canvas,0,0);
        }});
     $('report').textContent=z>3?'Portrait · adjust face & skin':mode==='pull'?'Pull a fold, then release':'Drag to rotate';
     if(scene&&$('heat').checked)paint();
     if(scene&&fan)run();
   }
   function schedule(){cancelAnimationFrame(queued);queued=requestAnimationFrame(draw)}
   function ensure(){return sim||=drape.build(scene,{...material,type:basePattern(garment()).id,grain:+$('grain').value})}
   function paint(){
     const strain=ensure().project($('heat').checked);
     peak=Math.max(strain,peak);
     ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(backdrop,0,0);
     if(!fittingRender.paint(ctx,scene)){
       for(const f of [...scene.faces].sort((a,b)=>a.depth-b.depth)){
         ctx.beginPath();f.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=f.paint;ctx.fill();
       }
     }
     $('report').textContent='Strain (99th percentile) '+(100*strain).toFixed(1)+'%  ·  Peak '+(peak*100).toFixed(1)+'%';
   }
   function tick(){
     if(!alive||!scene)return;
     for(let i=0;i<2;i++){
       if(test){test.time++;grab.dx=.205*Math.min(1,test.time/16);if(test.time>=42){test=grab=null}}
       const angle=+$('direction').value*Math.PI/180;
       phase+=.098;
       const power=+$('power').value/100;
       const pulse=$('turbulent').checked?.78+.26*Math.sin(phase*.64)+.16*Math.sin(phase*1.7):1;
       const force=(fan?pulse:0)+(wind>0?1.6*Math.sin(Math.PI*wind--/35):0);
       ensure().step(grab,force?{force:force*.004*power,x:Math.cos(angle),z:Math.sin(angle),phase}:null);
     }
     paint();
     if(fan||grab||wind||frames-->0)raf=requestAnimationFrame(tick);
   }
   function run(){cancelAnimationFrame(raf);frames=58;raf=requestAnimationFrame(tick)}
   function choose(value){
     mode=value;
     for(const k of ['pull','turn'])$(k).setAttribute('aria-pressed',String(k===mode));
     canvas.style.cursor=value==='pull'?'crosshair':'grab';
     $('report').textContent=value==='pull'?'Pull a fold, then release':'Drag to rotate';
   }
   $('pull').onclick=()=>choose('pull');$('turn').onclick=()=>choose('turn');
   canvas.onpointerdown=e=>{
     if(!scene||!e.isPrimary||e.button!==0)return;
     if(mode==='pull'){
       test=null;grab=ensure().grip(e.offsetX*canvas.width/canvas.clientWidth,e.offsetY*canvas.height/canvas.clientHeight);
       if(!grab){$('report').textContent='Grab the fabric below its fixed top edge';return}
       peak=0;run();
     }
     drag={x:e.clientX,y:e.clientY,id:e.pointerId,start:+$('yaw').value};
     canvas.setPointerCapture(e.pointerId);
   };
   canvas.onpointermove=e=>{
     if(!drag||drag.id!==e.pointerId)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(mode==='turn'){
       $('yaw').value=((drag.start+dx*.65+540)%360)-180;
       const keep=drag;draw();drag=keep;
     }else if(grab){
       const k=canvas.width/canvas.clientWidth/scene.scale;
       grab.dx=fabricFit.clamp(dx*k,-.45,.45);grab.dy=fabricFit.clamp(dy*k,-.45,.45);
     }
   };
   canvas.onlostpointercapture=()=>{if(drag){drag=grab=null;frames=52}};
   $('test-pull').onclick=()=>{
     if(+$('zoom').value>3)$('zoom').value='1';
     draw();const s=ensure(),target=s.bottom-(s.bottom-s.top)*.09;
     const point=s.nodes.filter(n=>!n.pin).sort((a,b)=>Math.abs(a.y-target)-Math.abs(b.y-target)+.33*(b.x-a.x)+.25*(b.z-a.z))[0];
     if(!point){$('report').textContent='No movable fabric on this piece';return}
     const k=scene.scale/(1-point.z/3.7);
     grab=s.grip(scene.cx+k*point.x,scene.cy+k*point.y);
     if(grab){test={time:0};run()}
   };
   function setFan(value){
     fan=value;$('fan').textContent=fan?'Stop wind':'Start wind';$('fan').setAttribute('aria-pressed',String(fan));
   }
   $('fan').onclick=()=>{setFan(!fan);if(fan&&+$('zoom').value>3){$('zoom').value='1';draw()}run()};
   $('power').oninput=()=>{$('power-out').textContent=$('power').value+'%'};
   $('gust').onclick=()=>{if(+$('zoom').value>3){$('zoom').value='1';draw()}wind=35;run()};
   $('heat').onchange=()=>{$('strain-key').hidden=!$('heat').checked;paint()};
   $('reset').onclick=()=>{setFan(false);loadFabric();$('grain').value='0';$('yaw').value='0';$('zoom').value='1';$('heat').checked=false;$('strain-key').hidden=true;choose('pull');draw()};
   $('front').onclick=()=>{$('yaw').value=0;draw()};
   $('back').onclick=()=>{$('yaw').value=180;draw()};
   canvas.onkeydown=e=>{
     if(e.key===' '){e.preventDefault();$('test-pull').click()}
     if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();$('yaw').value=+$('yaw').value+(e.key==='ArrowLeft'?-10:10);draw()}
   };
   $('person').onchange=()=>{loadFace();draw()};
   $('cloth').onchange=()=>{loadFabric();draw()};
   $('garment').onchange=()=>{$('dye').value=color(garment().color);draw()};
   for(const k of ['gsm','bend','cross','length'])$('m-'+k).onchange=e=>{
     const el=e.target;el.value=fabricFit.clamp(+el.value,+el.min,+el.max);material[k]=+el.value/(k==='gsm'?1:100);values();draw()
   };
   for(const k of ['stance','sizing','grain','yaw','dye','zoom','tone','hair','shape',...faceKeys])$(k).oninput=schedule;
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
   $('fit-next').onclick=()=>{preferredFabric=$('cloth').value;startFit(garment().id,person().id)};
   loadFace();loadFabric();choose('pull');
   const resize=new ResizeObserver(schedule);resize.observe(canvas);draw();
   fitCleanup=()=>{alive=false;stop();cancelAnimationFrame(queued);resize.disconnect()};
 }
 return {open,studio,sculpt,tint,appearance};
})();
