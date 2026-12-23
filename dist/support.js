'use strict';
// Reduced-order sliding support. Two coupled attachment regions transmit
// shear to the shell. Values are preview heuristics, not tested coefficients.
const garmentSupport=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function setup(type,style,weave,pose,options,material,zones=[]){
    const waist=type==='trousers'||type==='skirt';
    const strapless=!waist&&style==='Strapless';
    const region=waist?'Waistband':strapless?'Upper edge':'Shoulders';
    const friction=options.friction==='auto'?({satin:.19,plain:.43,twill:.55,knit:.61,mesh:.47}[weave]??.45):Number(options.friction);
    const support=waist?.38:strapless?.22:({'Integrated shoulders':.83,'Wide straps':.7,'Halter strap':.64,'One-shoulder':.46}[style]??.53);
    const tension=zones[waist?1:0]?.load||0;
    const hold=options.reinforce?.96:clamp(support+.12*Math.min(1,tension),0,.94);
    const mobility=(1-hold)*(1-.7*friction);
    const mass=clamp(material.gsm/175,.45,2.4);
    function rise(y,theta){
      const side=Math.cos(theta),front=Math.sin(theta);
      const seated=(pose.sit||0)*(.55+.45*front)*clamp(1-Math.abs(y-.1)/.65,0,1);
      const lifting=waist?0:((pose.arm||0)*.8+(pose.reach||0)*.42)*clamp(1-Math.abs(y+.43)/.82,0,1);
      const walk=(pose.stride||0)*side*clamp(1-Math.abs(y-.15)/.55,0,1);
      return -(.22+.78*mobility)*(.055*seated+.047*lifting+.028*walk);
    }
    const position=waist?-.25:strapless?-.56:-.71;
    const migration=Math.max(...Array.from({length:8},(_,i)=>Math.abs(rise(position,i*Math.PI/4))));
    return {friction,mobility,mass,region,rise,hold,waist,strapless,migration};
  }
  function slider(config){
    const {friction,mobility,mass,hold}=config;
    const sides=[-1,1].map(side=>({side,x:0,y:0,vx:0,vy:0}));
    let peak=0;
    function step(grab,wind){
      for(const s of sides){
        const weight=grab?clamp(.58+s.side*(grab.chosen.X||0)*1.65,.12,1):0;
        const pressure=wind?wind.force*(.78+.22*Math.sin(wind.phase+s.side)):0;
        const horizontal=pressure*(wind?.x||0);
        const pullX=(grab?.dx||0)*weight,pullY=(grab?.dy||0)*weight;
        const loadX=horizontal*1.4+pullX*.054;
        const loadY=.0019*mass-.77*Math.abs(pressure)/mass+pullY*.052;
        const grip=.0012*friction*(1+hold);
        const magnitude=Math.hypot(loadX,loadY);
        const gain=mobility*Math.max(0,1-grip/Math.max(.00001,magnitude));
        const k=.036+.11*hold;
        for(const [axis,load] of [['x',loadX],['y',loadY]]){
          const v='v'+axis;
          s[v]=(.84-.24*friction)*s[v]+gain*load-k*s[axis];
          const limit=axis==='x'?.043:.062;
          s[axis]=clamp(s[axis]+s[v],-limit,limit);
          if(Math.abs(s[axis])===limit)s[v]=0;
        }
      }
    }
    function at(n){
      const t=clamp(.5+n.X*1.85,0,1);
      const x=(1-t)*sides[0].x+t*sides[1].x,y=(1-t)*sides[0].y+t*sides[1].y;
      return [x,y];
    }
    function measure(nodes){
      let movement=0;
      for(const n of nodes)if(n.pin&&n.theta!==undefined)
        movement=Math.max(movement,Math.hypot(n.x-n.X,n.y-n.Y,n.z-n.Z));
      peak=Math.max(peak,movement);
      return {movement,peak};
    }
    function inherit(old){
      if(old)old.sides.forEach((s,i)=>Object.assign(sides[i],s));
    }
    return {step,at,measure,inherit,sides};
  }
  // Produce ordinary checkable work-order steps and matching illustrations.
  function add(kit,type,style,enabled){
    if(!enabled||!kit?.steps?.length||kit.steps.some(t=>t.startsWith('Support fitting ·')))return kit;
    const waist=['trousers','skirt'].includes(type),upper=style==='Strapless'||type==='corset';
    const shoulder=style==='Integrated shoulders'||!style;
    const [id,name,material,position,finish]=waist?
      ['band','waistband stay','Petersham ribbon and hook and bar, or casing elastic for a pull-on waist, plus basting thread',
       'For a pull-on waist, baste elastic in the casing and check it passes over the hips. For a fitted waist with a closure, fit a ribbon inside the waistband at the intended wearing line. Mark the comfortable closed length while seated, add the closure overlap and end turns, then baste to the inside seam allowances. Keep the zipper clear.',
       'For elastic, join the ends securely and close the casing. For a ribbon stay, finish the ends, sew on the hook and bar and tack the stay at the seams. Leave the opening clear.']:
      upper?['strapless','upper-edge reinforcement','Lining, compatible stay tape or swim elastic and basting thread',
       'Mark the upper edge at the center and side seams. Baste stay tape along the facing seam line on a stable bodice. For a stretch edge use compatible elastic, matching the quarter marks. Test the tension on a scrap first.',
       'Sew the approved support inside the facing, preserving stretch where needed. Understitch or secure the facing, then close the lining. Recheck that the edge lies flat.']:
      shoulder?['shoulder','shoulder stabilization','Shoulder stay tape, matching thread and basting thread',
       'Measure the pattern shoulder seam from neckline to armhole on the stitch line. Baste a matching length of stay tape to the back seam allowance, keeping it flat. Use stretch-compatible tape for knits.',
       'Sew the shoulder seams through the tape, finish the allowances and press on a scrap-tested setting. Check that the neckline still passes over the head or opens fully.']:
      ['strap','strap reinforcement','Lightweight interfacing, scrap fabric and basting thread',
       'Mark the strap attachment points on the inside. Back each point with a small patch of compatible interfacing. Baste the straps in place with extra length for adjustment.',
       'Secure each strap through the reinforced area with a second line of stitching. Trim only after the fitting, enclose the ends and finish the facing.'];
    const steps=kit.steps.slice(),visuals=kit.visuals?.slice()||steps.map(sewingVisuals.identify);
    const start=visuals.findIndex((v,i)=>i>0&&[id,'facing','finish','hem'].includes(v));
    const index=start<0?Math.max(0,steps.length-1):start;
    steps.splice(index,0,'Support fitting · '+name+'. '+position,
      'Basted fit check. Fasten the sample, mark the edge position, then sit, walk and reach. Compare the marks, check comfort and adjust the support until the edge stays in place without digging in or pulling the fabric.',
      finish);
    visuals.splice(index,0,id,'measure',id);
    return {...kit,tools:[kit.tools,material].filter(Boolean).join(' · '),steps,visuals};
  }
  return {setup,slider,add};
})();
