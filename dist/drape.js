'use strict';
// Position based cloth in camera-space model units. Derive constraints from
// the actual assembled garment, before reprojecting it for the depth pass.
const drape = (() => {
 const cm=2.368/168, focal=3.7;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
 function collider({skinPoints:p,skinTopology:t}) {
   if(!p||!t)return ()=>null;
   // Rasterize both surfaces of the posed body independently of display resolution.
   const N=256, near=new Float32Array(N*N).fill(-Infinity),far=new Float32Array(N*N).fill(Infinity);
   const pos=p.map(([x,y,z])=>[128+x*88,128+y*88,z]);
   function tri(a,b,c){
     const u=b[0]-a[0],v=b[1]-a[1],s=c[0]-a[0],r=c[1]-a[1],det=u*r-v*s;
     if(Math.abs(det)<1e-7)return;
     const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),right=Math.min(N-1,Math.max(a[0],b[0],c[0]));
     const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),bottom=Math.min(N-1,Math.max(a[1],b[1],c[1]));
     for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
       const i=((x-a[0])*r-(y-a[1])*s)/det,j=((y-a[1])*u-(x-a[0])*v)/det;
       if(i<0||j<0||i+j>1)continue;
       const z=a[2]+i*(b[2]-a[2])+j*(c[2]-a[2]), k=y*N+x;
       near[k]=Math.max(near[k],z);far[k]=Math.min(far[k],z);
     }
   }
   for(let k=0;k<t.length;k+=4){
     const a=pos[t[k]],b=pos[t[k+1]],c=pos[t[k+2]],d=pos[t[k+3]];
     tri(a,b,c);tri(a,c,d);
   }
   return (x,y)=>{
     const a=Math.round(128+x*88),b=Math.round(128+y*88),k=b*N+a;
     return a>=0&&a<N&&b>=0&&b<N&&near[k]>far[k]?[near[k],far[k]]:null;
   };
 }
 function build(scene,m){
   const {faces,cx,cy,scale}=scene,nodes=[],links=[],buckets=new Map(),binding=new Map(),seen=new Set(),surface=collider(scene);
   const slide=scene.support&&scene.guardShell?garmentSupport.slider(scene.support):null;
   let top=Infinity,bottom=-Infinity;
   function bind(p){
     if(binding.has(p))return binding.get(p).n;
     const z=p[2],x=(p[0]-cx)*(1-z/focal)/scale,y=(p[1]-cy)*(1-z/focal)/scale;
     const key=[x,y,z].map(v=>Math.round(v/.009)).join(',');
     let n=buckets.get(key);
     if(!n){
       const skin=surface(x,y);
       n={id:nodes.length,x,y,z,X:x,Y:y,Z:z,px:x,py:y,pz:z,edges:[],strain:0,
          side:skin?(z>=skin[0]-.012?1:z<=skin[1]+.012?-1:0):Math.sign(z)};
       top=Math.min(top,y);bottom=Math.max(bottom,y);nodes.push(n);buckets.set(key,n);
     }
     if(scene.shellAngles?.has(p)){
       n.theta=scene.shellAngles.get(p);
       n.preload=scene.contactFit?.strainAt(y*Math.cos(scene.tilt)+z*Math.sin(scene.tilt))||0;
     }
     binding.set(p,{n,x:x-n.X,y:y-n.Y,z:z-n.Z});return n;
   }
   function link(a,b,kind){
     if(a===b)return;
     const key=Math.min(a.id,b.id)*1000000+Math.max(a.id,b.id);
     if(seen.has(key))return;
     seen.add(key);
     const rest=distance(a,b),vertical=((a.y-b.y)/rest)**2;
     if(rest<.001)return;
     const grain=(m.grain||0)*Math.PI/180;
     const along=vertical*Math.cos(grain)**2+(1-vertical)*Math.sin(grain)**2;
     const give=m.cross*(1-along)+m.length*along+.16*Math.sin(2*grain)**2;
     const k=kind===2?.012+.27*m.bend*m.bend:kind===1?.065+.23*m.bend:.94/(1+give*6);
     links.push({a,b,rest,k,kind,give});
     if(!kind){a.edges.push(b);b.edges.push(a)}
   }
   const panels=faces.filter(f=>!f.skin&&f.points.length>=3).map(f=>{
     const ns=f.points.map(bind);
     ns.forEach((n,i)=>link(n,ns[(i+1)%ns.length],0));
     return {f,ns,paint:f.paint};
   });
   for(const {ns} of panels)if(ns.length===4){link(ns[0],ns[2],1);link(ns[1],ns[3],1)}
   // Opposite neighbours span the bend across each shared row or column.
   for(const n of nodes){
     n.pin=n.y<=top+.035;
     const drop=limit((n.y-top)/(bottom-top||1),0,1);
     n.freedom=m.type==='top'?.12+.17*drop:m.type==='trousers'?.12+.44*drop:
       m.type==='dress'?.11+.89*limit((n.y+.04)*3,0,1):.15+.85*limit(drop*2,0,1);
     for(const a of n.edges)for(const b of n.edges)if(a.id<b.id&&distance(a,b)>.94*(distance(a,n)+distance(b,n)))link(a,b,2);
   }
   const supported=nodes.filter(n=>n.theta!==undefined);
   if(slide&&supported.length){
     const edge=supported.reduce((y,n)=>Math.min(y,n.Y),Infinity);
     for(const n of supported)n.pin=n.Y<=edge+.035;
   }
   const details=[];
   for(const mark of scene.markings||[]){
     for(const p of mark.circle?[mark.circle]:(mark.points||[])){
       if(binding.has(p)||!nodes.length)continue;
       const z=mark.circle?mark.depth:p[2];
       if(!Number.isFinite(z))continue;
       const x=(p[0]-cx)*(1-z/focal)/scale,y=(p[1]-cy)*(1-z/focal)/scale;
       let best=.06,anchor;
       for(const n of nodes){const d=distance(n,{x,y,z});if(d<best){best=d;anchor=n}}
       if(anchor)details.push({p,anchor,x,y,z,mark});
     }
   }
   function step(grab,wind=null){
     slide?.step(grab,wind);
     const mass=limit(m.gsm/155,.38,4),drag=.92-.055*m.bend-.022/mass;
     for(const n of nodes){
       n.strain=n.preload||0;
       const [sx,sy]=slide&&n.theta!==undefined?slide.at(n):[0,0];
       if(n.pin){
         if(slide&&n.theta!==undefined){
           const x=n.X+sx,y=n.Y+sy,z=n.Z;
           const q=scene.guardShell(x,y,z,n.theta);
           [n.x,n.y,n.z]=q||[x,y,z];
         }
         continue;
       }
       const {x,y,z}=n,hold=.008+.023*m.bend+.065*(1-n.freedom);
       let pressure=0;
       if(wind){
         const wave=Math.sin(wind.phase-y*7+x*5+z*4);
         pressure=n.freedom*wind.force*(.74+.26*wave)*(1-.42*m.bend)*limit((y-top)*2,.05,1)/mass;
         n.z+=pressure*(wind.z+.32*wave);
         n.y-=pressure*(.12+.19*wave);
       }
       n.x+=drag*(x-n.px)+(n.X+sx-x)*hold+pressure*(wind?.x||0);
       n.y+=drag*(y-n.py)+(n.Y+sy-y)*hold+.00048;
       n.z+=drag*(z-n.pz)+(n.Z-z)*hold;
       n.px=x;n.py=y;n.pz=z;
     }
     for(let i=0;i<5;i++){
       if(grab)for(const {n,w} of grab.patch){
         const k=w*.12*(.38+.62*n.freedom)/Math.sqrt(mass);
         n.x+=(n.X+grab.dx-n.x)*k;n.y+=(n.Y+grab.dy-n.y)*k;
         n.z+=(n.Z+Math.hypot(grab.dx,grab.dy)*.32-n.z)*k;
       }
       for(const e of links){
         const {a,b,rest,k}=e,x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=Math.sqrt(x*x+y*y+z*z)||1e-7;
         const change=(d-rest)/d*k/(a.pin||b.pin?1:2);
         if(!a.pin){a.x+=x*change;a.y+=y*change;a.z+=z*change}
         if(!b.pin){b.x-=x*change;b.y-=y*change;b.z-=z*change}
       }
       for(const n of nodes){
         if(n.pin)continue;
         if(scene.guardShell && n.theta!==undefined){
           if(i===2||i===4){
             const q=scene.guardShell(n.x,n.y,n.z,n.theta);
             if(q){
               // Correct the previous position too, avoiding a rebound caused
               // purely by the collision correction.
               n.px+=q[0]-n.x;n.py+=q[1]-n.y;n.pz+=q[2]-n.z;
               n.x=q[0];n.y=q[1];n.z=q[2];
               if(slide){
                 const damping=1-.32*scene.support.friction;
                 n.px=n.x+(n.px-n.x)*damping;
                 n.py=n.y+(n.py-n.y)*damping;
                 n.pz=n.z+(n.pz-n.z)*damping;
               }
             }
           }
           continue;
         }
         if(i>=3||!n.side)continue;
         const skin=surface(n.x,n.y);
         if(!skin)continue;
         const edge=skin[n.side>0?0:1]+.005*n.side;
         const depth=(edge-n.z)*n.side;
         // Limit per-pass correction near silhouette discontinuities. Never snap
         // across the entire limb when a panel crosses an occluding arm.
         if(depth>0&&depth<.055){
           n.z+=n.side*Math.min(.0017,depth);
           n.pz=n.z+(n.pz-n.z)*.42;
         }
       }
     }
     scene.contactFit?.update(scene);
     if(slide)slide.reading=slide.measure(supported);
   }
   function project(heat){
     const strains=[];
     for(const {a,b,kind,rest} of links)if(!kind&&rest>.012){
       const transverse=1-((a.Y-b.Y)/rest)**2;
       const preload=((a.preload||0)+(b.preload||0))*.5*transverse;
       const strain=Math.max(0,distance(a,b)/rest*(1+preload)-1);
       a.strain=Math.max(a.strain,strain);b.strain=Math.max(b.strain,strain);
     }
     for(const [p,{n,x,y,z}] of binding){
       p[2]=n.z+z;const k=scale/(1-p[2]/focal);p[0]=cx+(n.x+x)*k;p[1]=cy+(n.y+y)*k;
     }
     for(const {p,anchor:n,x,y,z,mark} of details){
       const depth=z+n.z-n.Z,k=scale/(1-depth/focal);
       p[0]=cx+(x+n.x-n.X)*k;p[1]=cy+(y+n.y-n.Y)*k;
       if(mark.circle)mark.depth=depth;else p[2]=depth;
     }
     for(const {f,ns,paint} of panels){
       const strain=ns.reduce((s,n)=>s+n.strain,0)/ns.length;
       strains.push(strain);
       const u=limit(strain/.25,0,1);
       f.paint=heat?'rgb('+[43+207*u,147-81*u,144-90*u].map(Math.round).join(',')+')':paint;
     }
     // Use a robust high percentile so isolated trim and tiny facets
     // cannot dominate the displayed cloth strain.
     strains.sort((a,b)=>a-b);
     return strains[Math.floor(strains.length*.99)]||0;
   }
   function grip(x,y){
     let chosen,best=Infinity;
     for(const n of nodes){
       if(n.pin)continue;
       const k=scale/(1-n.z/focal),d=Math.hypot(cx+n.x*k-x,cy+n.y*k-y);
       const score=d-n.z*scale*.23;
       if(d<scale*.14&&score<best){chosen=n;best=score}
     }
     if(!chosen)return;
     const patch=nodes.filter(n=>!n.pin&&distance(n,chosen)<.095).map(n=>({n,w:Math.exp(-380*distance(n,chosen)**2)}));
     return {patch,dx:0,dy:0,chosen};
   }
   // Carry displacement and velocity through a camera change. The camera-space
   // weld can change node counts, so match rest positions instead of indices.
   function inherit(previous,from,to){
     if(from.support?.hold===to.support?.hold&&from.angle===to.angle)slide?.inherit(previous.slide);
     const c=Math.cos(to.angle-from.angle),s=Math.sin(to.angle-from.angle);
     const a=Math.cos(from.tilt),b=Math.sin(from.tilt),u=Math.cos(to.tilt),v=Math.sin(to.tilt);
     function rotate(x,y,z){
       const h=y*a+z*b,d=z*a-y*b,k=x*s+d*c;
       return [x*c-d*s,h*u-k*v,h*v+k*u];
     }
     const index=new Map(),key=(x,y,z)=>Math.round(x*50)*1e6+Math.round(y*50)*1000+Math.round(z*50);
     for(const n of previous.nodes){
       const point=rotate(n.X,n.Y,n.Z),id=key(...point);
       if(!index.has(id))index.set(id,[]);
       index.get(id).push({n,point});
     }
     for(const t of nodes){
       if(t.pin)continue;
       let best=.00045,src;
       for(const {n,point:[x,y,z]} of index.get(key(t.X,t.Y,t.Z))||[]){
         const d=(x-t.X)**2+(y-t.Y)**2+(z-t.Z)**2;
         if(d<best){best=d;src=n}
       }
       if(!src)continue;
       const [x,y,z]=rotate(src.x-src.X,src.y-src.Y,src.z-src.Z);
       const [dx,dy,dz]=rotate(src.px-src.X,src.py-src.Y,src.pz-src.Z);
       Object.assign(t,{x:t.X+x,y:t.Y+y,z:t.Z+z,px:t.X+dx,py:t.Y+dy,pz:t.Z+dz});
     }
   }
   return {nodes,links,step,project,grip,inherit,top,bottom,slide};
 }
 return {build,cm};
})();
