'use strict';
// Height-calibrated silhouette reconstruction. All image coordinates are
// discarded after each view. Ratios are fractions of crown-to-sole height.
const bodyScan=(()=>{
  const labels=['Front','45° · front diagonal','90° · profile','135° · back diagonal',
    '180° · back','225° · back diagonal','270° · other profile','315° · front diagonal'];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const median=xs=>{
    const v=xs.slice().sort((a,b)=>a-b),n=v.length;
    return (v[n>>1]+v[(n-1)>>1])/2;
  };
  const round=x=>Math.round(x*2)/2;
  const band=(a,lo,hi)=>median(a.slice(lo-16,hi-15));
  const postures=[
    ['forward','Shoulders forward',7],['lateral','Shift toward your left',5],
    ['shoulder','Left shoulder lower',4],['pelvis','Left hip lower',3]
  ];
  function observe(samples,views){
    if(samples.length!==3||samples.some(s=>!s.person||!Number.isFinite(s.span)||s.span<80||
      ![s.values,s.offsets,s.widths].every((a,i)=>a?.length===[9,9,38][i]&&a.every(Number.isFinite))))
      throw Error('360° needs a clear person outline. Use the live app with person detection or try Quick scan.');
    const combine=key=>samples[0][key].map((_,i)=>median(samples.map(v=>v[key][i])));
    const span=median(samples.map(s=>s.span));
    if(samples.some(s=>Math.abs(s.span/span-1)>.022))
      throw Error('Hold still with both feet on the floor during capture.');
    if(views.length&&Math.abs(span/median(views.map(v=>v.span))-1)>.075)
      throw Error('Camera scale changed. Stand on your starting spot and keep the same zoom.');
    const view={span,widths:combine('widths'),values:combine('values'),offsets:combine('offsets'),
      slope:median(samples.map(s=>s.slope))};
    if(views.length&&median(view.widths.map((w,i)=>Math.abs(w-views.at(-1).widths[i])))<.003)
      throw Error('This looks like the previous angle. Turn 45° and repeat.');
    if(views.length>=4){
      const other=views[views.length-4];
      if(median(view.widths.map((w,i)=>Math.abs(w-other.widths[i])))>.056)
        throw Error('This view differs too much from the opposite angle. Check your turn and arm position.');
    }
    return view;
  }

  function reconstruct(views) {
    if(views.length!==8)throw Error('Complete all eight views.');
    const paired=(key,axis)=>views[axis][key].map((v,i)=>(v+views[axis+4][key][i])/2);
    const [front,diagonal,side,other]=[0,1,2,3].map(i=>paired('widths',i));
    if(band(front,17,22)<band(side,17,22)*1.11)
      throw Error('The front and profile angles are unclear. Restart facing the camera.');
    // Use the narrow waist between ribs and pelvis. Arms can join the
    // silhouette at chest height. Limit that span using the underarm row.
    const find=(a,l,h,sign)=>Array.from({length:h-l+1},(_,i)=>l+i)
      .sort((i,j)=>sign*(band(a,i-1,i+1)-band(a,j-1,j+1)))[0];
    const waist=find(front,34,41,1),hip=find(front,46,50,-1),chest=find(side,23,28,-1);
    const shoulders=band(front,17,19);
    const underarm=band(front,30,32);
    const outer=band(front,24,27);
    const merged=outer>underarm*1.19||outer>shoulders*.94;
    const bust=merged?Math.min(outer-.064,underarm+.047,shoulders*.92):outer;
    const section=(width,depth,index)=>{
      // A convex section's perimeter is pi times its mean projected width.
      // Bound diagonal contributions when the arms obscure the trunk.
      const expected=Math.hypot(width,depth)/Math.SQRT2;
      const oblique=[diagonal,other].map(a=>clamp(band(a,index-1,index+1),.93*expected,1.07*expected));
      return Math.PI*(width+depth+oblique[0]+oblique[1])/4;
    };
    const chestDepth=band(side,chest-1,chest+1);
    const waistDepth=band(side,waist-1,waist+1);
    const hipDepth=band(side,44,49);
    const waistWidth=band(front,waist-1,waist+1);
    const hipWidth=band(front,hip-1,hip+1);
    const ratios={bust:section(bust,chestDepth,chest),waist:section(waistWidth,waistDepth,waist),
      hip:section(hipWidth,hipDepth,hip),shoulder:shoulders*.925};
    const across=paired('values',0),depth=paired('values',2);
    across[4]=bust;depth[4]=chestDepth;
    across[7]=hipWidth;depth[7]=hipDepth;
    // Difference of opposed centers cancels horizontal camera framing.
    // Display positive rotation moves the model's nose toward screen left.
    const shift=i=>(views[i].offsets[2]-views[i+4].offsets[2])/2;
    const lean={lateral:shift(0),forward:-shift(2),shoulder:(views[0].slope-views[4].slope)/2};
    const spans=views.map(v=>v.span);
    const variation=(Math.max(...spans)-Math.min(...spans))/median(spans);
    return {mode:'360',front:across,side:depth,personViews:{front:true,side:true},ratios,lean,
      calibration:{spans,variation},review:merged||variation>.05,
      // Four opposing projections also preserve oblique shape differences.
      skew:paired('values',1).map((v,i)=>clamp((paired('values',3)[i]-v)/Math.max(.06,v),-.08,.08))};
  }
  function estimate(scan,height){
    if(!Number.isFinite(height)||height<110||height>225)throw Error('Enter your barefoot height above before scanning.');
    const measurements=Object.fromEntries(Object.entries(scan.ratios).map(([k,v])=>[k,round(v*height)]));
    const posture=Object.fromEntries(postures.map(([key,,limit])=>[key,round(clamp((scan.lean[key]||0)*height,-limit,limit))]));
    return {measurements,posture};
  }
  function sculpt(vertices,body,height,unit,floor){
    const p=body.posture||{},skew=body.scan?.skew;
    if(!body.posture&&!skew)return;
    const [forward,lateral,drop,hip]=postures.map(([key,,limit])=>clamp(Number(p[key])||0,-limit,limit)*unit);
    const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
    const levels=[.112,.145,.182,.218,.267,.345,.415,.485,.53];
    for(const v of vertices){
      const [x,y,z,arm=0]=v;
      const h=1-(floor-y)/(height*unit);
      const lift=smooth((.49-h)/.31);
      const carry=lift+(1-lift)*arm;
      const shoulder=smooth((h-.11)/.065)*smooth((.37-h)/.16);
      const pelvis=smooth((h-.34)/.14)*smooth((.69-h)/.19)*(1-arm);
      v[0]+=lateral*carry;
      v[2]+=forward*carry;
      v[1]+=.5*clamp(x/(unit*(body.shoulder||39)/2),-1,1)*
        (drop*(shoulder+(1-shoulder)*arm)+hip*pelvis);
      if(skew?.length===9&&h>.16&&h<.55){
        const i=Math.max(1,levels.findIndex(t=>t>=Math.min(.53,h)));
        const t=clamp((h-levels[i-1])/(levels[i]-levels[i-1]),0,1);
        const shear=(1-t)*skew[i-1]+t*skew[i];
        if(Number.isFinite(shear))v[2]+=x*clamp(shear,-.08,.08)*.48*(1-arm)*smooth((h-.16)/.08)*smooth((.55-h)/.07);
      }
    }
  }
  return {labels,postures,observe,reconstruct,estimate,sculpt};
})();
