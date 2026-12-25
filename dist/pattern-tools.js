'use strict';
const patternTools=(()=>{
 // Expand on-fold paper pieces, preserving grain. Build a conservative vertical
 // envelope for each half-centimetre strip, including vertices inside the strip.
 function flat(q,mirror){
   let points=q.cut;
   if(q.mode==='fold'){
     const a=points[q.fold],idx=(q.fold+1)%points.length;
     if(Math.abs(a[0]-points[idx][0])>1e-5)throw Error(q.id+' needs a straight fold.');
     const side=[...points.slice(idx),...points.slice(0,idx)];
     if(side.some(([x])=>x<a[0]-.001)&&side.some(([x])=>x>a[0]+.001))throw Error(q.id+' crosses its own fold.');
     points=side.concat(side.slice(1,-1).reverse().map(([x,y])=>[2*a[0]-x,y]));
   }
   const b=drafting.box(points);
   return points.map(([x,y])=>[mirror?b.w-(x-b.x):x-b.x,y-b.y]);
 }
 function envelope(ps){
   const {w,h}=drafting.box(ps),n=Math.ceil(w*2-1e-8);
   const top=Array(n).fill(Infinity),bottom=Array(n).fill(-Infinity);
   ps.forEach(([x,y],i)=>{
     const [X,Y]=ps[(i+1)%ps.length],lo=Math.min(x,X),hi=Math.max(x,X);
     for(let j=Math.max(0,Math.ceil(lo*2)-1);j<Math.min(n,Math.floor(hi*2)+1);j++){
       const at=u=>y+(Y-y)*(u-x)/(X-x);
       const a=x===X?y:at(Math.max(lo,j/2)),b=x===X?Y:at(Math.min(hi,(j+1)/2));
       top[j]=Math.min(a,b,top[j]);bottom[j]=Math.max(a,b,bottom[j]);
     }
   });
   if(!n||!bottom.every(Number.isFinite))throw Error('Check the traced contour.');
   return {ps,top,bottom,w,h,n};
 }
 function nest(pieces,width,repeatX=0,repeatY=0){
   if(!Number.isFinite(width)||width<=0||width>500)throw Error('Review the roll width.');
   const bins=Math.floor(width*2+1e-8),sky=Array(bins).fill(0),placed=[];
   const parts=[];
   if(pieces.reduce((n,q)=>n+q.count,0)>600)throw Error('Use a smaller batch of up to 600 parts per roll.');
   for(const q of pieces){
     if(q.mode==='pair'&&q.count%2)throw Error('Missing mirrored copy of '+q.id);
     const sets=[envelope(flat(q,false))];if(q.mode==='pair')sets.push(envelope(flat(q,true)));
     for(let i=0;i<q.count;i++)parts.push({...sets[i%sets.length],name:q.id+(q.mode==='pair'?(i%2?' R':' L'):''),copy:i});
   }
   let length=0,area=0;
   const stepX=repeatX>0?Math.max(1,Math.round(repeatX*2)):1;
   if(repeatX>0&&Math.abs(stepX/2-repeatX)>.0001)throw Error('Use a cross repeat in 0.5 cm steps for this preview.');
   for(const item of parts.sort((a,b)=>b.h-a.h||b.w-a.w)){
     const {top,bottom,n,h}=item;
     if(n>bins)throw Error(item.name+' needs '+(n/2)+' cm on a single layer. Review the roll width.');
     let best=Infinity,start=0;
     for(let x=0;x<=bins-n;x+=stepX){
       let y=0;
       for(let j=0;j<n;j++){
         if(sky[x+j])y=Math.max(y,sky[x+j]+.25-top[j]);
         if(y>=best)break;
       }
       if(repeatY>0)y=Math.ceil(y/repeatY-1e-9)*repeatY;
       if(y<best){best=y;start=x}
       if(best===0)break;
     }
     for(let j=0;j<n;j++)sky[start+j]=best+bottom[j];
     placed.push({id:item.name,x:start/2,y:best,w:item.w,h,points:item.ps.map(([a,b])=>[a+start/2,b+best])});
     length=Math.max(length,best+h);area+=Math.abs(drafting.area(item.ps));
   }
   return {placed,length,width,area};
 }
 function marker(o,d,x){
   if(!d)return '';
   const plan=o.plan||{},result=[];
   for(const mat of new Set(d.pieces.map(q=>q.material))){
     const qs=d.pieces.filter(q=>q.material===mat);
     const main=mat==='main',width=main?(plan.usableWidth||140)*(1-(plan.shrinkWidth||0)/100):plan.materialWidths?.[mat]||(mat==='interfacing'?90:plan.usableWidth||140);
     try{
       const repeat=main&&(+x.repeatX>0||+x.repeatY>0),base=nest(qs,width),layout=repeat?nest(qs,width,+x.repeatX,+x.repeatY):base;
       const f=n=>+n.toFixed(2);
       result.push('<details><summary>'+escape(mat)+' · '+f(width)+' × '+f(layout.length)+' cm · '+Math.round(100*layout.area/(layout.length*width))+'% used</summary>'+
         (repeat?'<p>Top left of each bounding box on repeat · '+f(layout.length-base.length)+' cm length change. Match motifs along actual seam lines manually.</p>':'')+
         '<svg role="img" aria-label="Cutting layout" style="max-height:520px;width:100%;background:white" viewBox="0 0 '+width+' '+layout.length+'">'+layout.placed.map((a,i)=>'<polygon stroke="#213b45" fill="'+['#e9cdc1','#b9d7ce','#d2d4eb'][i%3]+'" stroke-width=".15" points="'+a.points.map(pt=>pt.join(',')).join(' ')+'"/><text font-size="'+Math.min(3,a.w*.2)+'" text-anchor="middle" x="'+(a.x+a.w/2)+'" y="'+(a.y+a.h/2)+'">'+escape(a.id)+'</text>').join('')+'</svg>'+
         '<p>'+layout.placed.map(a=>escape(a.id)+' ('+f(a.x)+', '+f(a.y)+')').join(' · ')+'</p></details>');
     }catch(e){result.push('<p class="error50">'+escape(e.message)+'</p>')}
   }
   return '<h3>Compare outline layouts</h3><p>Original draft · one layer, unfolded, on grain. Coordinates from left selvage and cut end in cm. Net lengths exclude reserve and length shrinkage. Confirm the paper layout before using any savings.</p>'+result.join('');
 }
 // Intersect the edited seam line at successive levels and close the dart
 // intake. Each resulting ring has the measured front + back circumference.
 function rings(d){
   const F=d.pieces.find(q=>q.id==='F'),B=d.pieces.find(q=>q.id==='B');
   if(!F||!B||!['skirt','aline'].includes(d.p.style))return [];
   const section=(q,y)=>{
     const xx=[];
     q.ps.forEach(([x,a],i)=>{
       const [u,b]=q.ps[(i+1)%q.ps.length];
       if(Math.min(a,b)<=y&&Math.max(a,b)>y)xx.push(x+(u-x)*(y-a)/(b-a));
     });
     const dart=q.marks.find(m=>m.label?.startsWith('Dart'));
     return Math.max(...xx)-Math.min(...xx)-(dart?d.p.dart*Math.max(0,1-y/dart.points[1][1]):0);
   };
   const samples=[...new Set([d.p.depth,...Array.from({length:33},(_,i)=>i*d.p.length/32)])].sort((a,b)=>a-b);
   return samples.map(y=>{
     const at=Math.min(y,d.p.length-.0001),f=section(F,at),b=section(B,at);
     if(!Number.isFinite(f+b)||Math.min(f,b)<=0)throw Error('This edit needs a flat check.');
     return {y,r:(f+b)/Math.PI,f,b};
   });
 }
 function view3d(d){
   const r=cutRoom.dialog('assembly50','Joined seam preview'),levels=rings(d);
   r.innerHTML='<header><h2>Joined skirt seams</h2>'+cutRoom.btn('close','Close')+'</header><div class="trace-in"><canvas width="900" height="650" style="display:block;width:100%;max-height:55vh;object-fit:contain"></canvas><label>Rotate<input type="range" min="-180" max="180" value="30"></label><p>Rose front · teal back · dashed center back. Circular sections follow stitch-line widths with dart intake closed. This view checks seam placement and circumference. It omits body contact and fabric drape.</p></div>';
   const ctx=r.querySelector('canvas').getContext('2d'),entry=r.querySelector('input');
   function paint(){
     const theta=entry.value*Math.PI/180,scale=Math.min(510/d.p.length,300/Math.max(...levels.map(l=>l.r)));
     ctx.clearRect(0,0,900,650);
     const point=(l,t)=>{const a=theta+t,z=l.r*Math.cos(a);return [450+scale*l.r*Math.sin(a),320+(l.y-d.p.length/2)*scale+z*scale*.27,z]};
     const path=(ps,fill,color,line=1)=>{
       ctx.beginPath();ps.forEach(([x,y])=>ctx.lineTo(x,y));if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
       ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke();
     };
     const cells=[];
     for(let i=1;i<levels.length;i++)for(let j=0;j<96;j++){
       const a=levels[i-1],b=levels[i],t=j*Math.PI/48,u=t+Math.PI/48,side=Math.cos(t)>Math.cos(a.f/a.r);
       const ps=[point(a,t),point(a,u),point(b,u),point(b,t)];
       const z=ps.reduce((n,q)=>n+q[2],0)/4;
       cells.push({ps,z,fill:'hsl('+(side?342:170)+' 36% '+(68+z/a.r*10)+'%)'});
     }
     for(const c of cells.sort((a,b)=>a.z-b.z))path(c.ps,c.fill,c.fill,1.7);
     for(const side of [-1,1,0]){
       ctx.setLineDash(side?[]:[6,4]);
       const ps=levels.map(l=>point(l,side?side*l.f/l.r:Math.PI)).filter(q=>q[2]>0);path(ps,null,'#263442',3);
     }
     ctx.setLineDash([]);ctx.font='bold 19px system-ui';ctx.fillStyle='#263442';
     for(const l of [levels[0],levels.find(l=>l.y===d.p.depth),levels.at(-1)])ctx.fillText((l.y===0?'Waist ':l.y===d.p.depth?'Hip ':'Hem ')+(2*(l.f+l.b)).toFixed(1)+' cm',16,55+l.y/d.p.length*530);
   }
   entry.oninput=paint;r.querySelector('button').onclick=()=>r.close();paint();r.showModal();
 }
 return {nest,marker,rings,view3d};
})();
