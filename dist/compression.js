'use strict';
// Approximate elastic contact in three garment bands. Lengths use model
// units, strain is dimensionless. No physiological pressure is inferred.
const compression=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const bands=[['bust',-.49,.232],['waist',-.25,.245],['hip',.12,.34]];
  const coverage=(y,c,r)=>{const t=clamp(1-Math.abs(y-c)/r,0,1);return t*t*(3-2*t)};
  const count=8;
  function solve({type,wearer,reference,changes,material,pose={},ease,grain=0,reduction=0,softness=50}){
    const angle=grain*Math.PI/180;
    const give=Math.max(.01,material.cross*Math.cos(angle)**2+material.length*Math.sin(angle)**2+.16*Math.sin(2*angle)**2);
    const compliant=clamp(softness/100,0,1);
    const extra=clamp(reduction/100,0,.2);
    const bodice=type==='dress'||type==='top';
    const step=Math.abs(pose.stride||0);
    const motion=[.042*(pose.reach||0)+.022*(pose.arm||0),.045*(pose.sit||0)+.014*step,.067*(pose.sit||0)+.034*step];
    return bands.map(([key,y,r],i)=>{
      const covered=i===0?bodice:i===2?type!=='top':true;
      const target=wearer[key]*(1+motion[i]);
      const room=i===1&&!bodice?2.7:(ease??5);
      const cut=Math.max(1,(reference[key]+room+(changes[key]||0))*(1-extra));
      const demand=covered?clamp(1-cut/target,0,.6):0;
      // Solve extension of the fabric and indentation of a compliant
      // surface in series, iterating the nonlinear fabric response.
      const max=compliant*[.065,.09,.055][i];
      const loadAt=s=>Math.pow(Math.max(0,(1-s)/(1-demand)-1)/give,material.power||1);
      let lo=0,hi=Math.min(demand,max);
      for(let n=0;n<14;n++){
        const s=(lo+hi)/2;
        if(s<max*(1-Math.exp(-loadAt(s))))lo=s;else hi=s;
      }
      const indent=(lo+hi)/2;
      const strain=(1-indent)/(1-demand)-1;
      return {key,y,r,covered,indent,strain,load:loadAt(indent),extra:covered?extra:0};
    });
  }
  function create(options,torso,offset,rotate){
    const zones=solve(options);
    const spring=clamp(options.softness/100,0,1);
    const cells=zones.map(()=>Array.from({length:count},()=>({x:0,v:0,force:0})));
    const centers=zones.map(zone=>{
      const p=torso([0,zone.y,0]);
      return p[1]-offset[1];
    });
    const sector=theta=>(theta/(2*Math.PI)+2)*count%count;
    function sample(y,theta,force=0){
      const u=sector(theta),a=Math.floor(u),b=(a+1)%count,t=u-a;
      let shift=0;
      for(let i=0;i<zones.length;i++){
        if(!zones[i].covered)continue;
        const w=coverage(y,centers[i],zones[i].r);
        if(!w)continue;
        const row=cells[i];
        row[a].force=Math.max(row[a].force,w*(1-t)*force);
        row[b].force=Math.max(row[b].force,w*t*force);
        shift+=w*((1-t)*row[a].x+t*row[b].x);
      }
      return shift;
    }
    function tick(){
      let active=false;
      for(const row of cells){
        for(let i=0;i<count;i++){
          const c=row[i],neighbors=row[(i+count-1)%count].x+row[(i+1)%count].x;
          const target=Math.min(.006,c.force*.78)*spring;
          c.v=.73*c.v+.18*(target-c.x)+.065*(neighbors-2*c.x);
          c.force=0;
        }
        for(const c of row){
          c.x=clamp(c.x+c.v,0,.006);
          if(c.x<.000005&&Math.abs(c.v)<.000005)c.x=c.v=0;
          if(c.x)active=true;
        }
      }
      return active;
    }
    const sites=[];
    function fit(points,rest){
      const compressed=points.slice();
      for(let j=0;j<rest.length;j++){
        const [x,y,z,arm]=rest[j];
        if(arm>.75||y<-.74||y>.48)continue;
        const w=1-clamp(arm/.75,0,1);
        const amount=zones.reduce((s,b)=>s+b.indent*coverage(y,b.y,b.r),0)*w;
        const p=points[j];
        const radius=Math.hypot(x,z);
        if(radius<.035)continue;
        if(amount)compressed[j]=[p[0]-x*amount,p[1],p[2]-z*amount];
        if(spring){
          const theta=Math.atan2(z,x);
          sites.push({j,y:p[1],theta,dir:rotate([x*w/radius,0,z*w/radius])});
        }
      }
      return compressed;
    }
    let base;
    function update(scene){
      base||=scene.skinPoints;
      if(!tick()){scene.skinPoints=base;return;}
      const points=base.slice();
      for(const {j,y,theta,dir} of sites){
        const delta=sample(y,theta);
        if(delta>.000005)points[j]=base[j].map((v,k)=>v-dir[k]*delta);
      }
      scene.skinPoints=points;
    }
    function shell([y,w,d,...rest]){
      const factor=1-zones.reduce((s,b)=>s+b.extra*coverage(y,b.y,b.r),0);
      return [y,w*factor,d*factor,...rest];
    }
    function strainAt(vertical){
      return zones.reduce((s,b,i)=>s+b.strain*coverage(vertical-offset[1],centers[i],b.r),0);
    }
    return {zones,fit,shell,sample,tick,update,strainAt};
  }
  return {solve,create};
})();
