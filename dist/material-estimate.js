'use strict';

const materialEstimate = (() => {
  const defaultWidth=140;
  const defaultWidths={interfacing:90};
  const commonMaterials={main:'Main fabric',contrast:'Contrast fabric',lining:'Lining',pocketing:'Pocketing',interfacing:'Interfacing',other:'Other fabric'};
  const positive=value=>Number.isFinite(value)&&value>0;

  function byMaterial(pieces,materialId) {
    const groups=new Map();
    for (const piece of pieces) {
      const id=materialId(piece);
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(piece);
    }
    return groups;
  }

  function nameOptions(pattern,mainFabric) {
    return {...commonMaterials,...materialPatterns.names(pattern,mainFabric)};
  }

  function notions(design,plan) {
    const rows=[];
    const zipper=plan.zipperOpening??studioDesign.seams(design).panelZipper;
    if (positive(zipper)) rows.push({name:'Zipper',quantity:`1 for a ${zipper} cm finished opening`});
    if (!design) return rows;
    const closure=garmentFasteners.saved(design);
    if (closure?.kind==='buttons' && positive(closure.count)) rows.push({name:'Buttons',quantity:String(closure.count)});
    if (closure?.kind==='drawstring' && positive(closure.length)) rows.push({name:'Drawcord',quantity:`${closure.length} cm finished length`});
    const loops=Object.values(studioDesign.keyholes(design)).filter(hole=>hole.bridge==='Button and loop').length;
    const sleeveLoops=studioDesign.slits(design).filter(slit=>slit.finish==='Button-and-loop vent').length;
    const sharedBack=design.closure==='Back button and loop' && studioDesign.keyholes(design).back?.bridge==='Button and loop';
    if (loops+sleeveLoops) rows.push({name:'Opening buttons and loops',quantity:`${loops+sleeveLoops}${sharedBack?' including the shared back closure':''}`});
    return rows;
  }

  function build({pattern,model,body,changes={},allowances,plan={},kind,material,size,allowGuide=false}) {
    const tailoring=kind==='Tailoring';
    const publisher=pattern.external;
    const names=nameOptions(pattern,material);
    const materialId=piece=>Object.hasOwn(names,piece.material)?piece.material:'main';
    const entered=byMaterial(plan.pieces||[],materialId);
    const clamp=(n,max)=>Math.max(0,Math.min(max,Number(n)||0));
    const reserve=clamp(plan.reserve??10,100),waste=clamp(plan.square,100);
    const shrinkX=clamp(plan.shrinkWidth,50),shrinkY=clamp(plan.shrinkLength,50);
    const boltWidth=materialId=>{
      const recorded=materialId==='main'?plan.usableWidth:plan.materialWidths?.[materialId];
      if (positive(recorded)) return recorded;
      return defaultWidths[materialId]??(positive(plan.usableWidth)?plan.usableWidth:defaultWidth);
    };
    const widths=Object.fromEntries(Object.keys(names).map(id=>[id,boltWidth(id)*(1-(id==='main'?shrinkX:0)/100)]));
    const approximate=pattern.nativeCut?pattern.cutRows||[]:tailoring||publisher?[]:materialPatterns.pieces({pattern,model,body,changes,allowances,plan,material,usableWidth:widths});
    const estimated=byMaterial(approximate,materialId);
    const guide=allowGuide&&positive(pattern.materialGuideCm)&&!shrinkX&&!shrinkY&&!waste&&reserve===10;
    const total=(layout,id)=>Math.ceil(((layout.length+waste)*(1+reserve/100)/(1-(id==='main'?shrinkY:0)/100)-1e-7)/10)*10;
    const groups=[];
    const notes=[];
    const sources=new Set();
    let usesDefaultWidth=false;
    for (const id of Object.keys(names)) {
      const name=names[id];
      if (id==='main'&&guide&&!entered.has(id)) {
        groups.push({id,name,widthCm:null,lengthCm:pattern.materialGuideCm,source:'guide',details:'The original guide gives this amount without a size or fabric width.'});
        continue;
      }
      const recorded=entered.get(id);
      const pieces=recorded??estimated.get(id);
      if (!pieces?.length) continue;
      const widthCm=widths[id];
      const basis=recorded?'pieces':'estimate';
      sources.add(basis);
      usesDefaultWidth ||= !positive(id==='main'?plan.usableWidth:plan.materialWidths?.[id]);
      const all=estimated.get(id)||[];
      const estimateLayout=all.length?materialLayout.estimate({...plan,usableWidth:widthCm,pieces:all,layout:pattern.nativeCut?plan.layout:'single'}):null;
      const baseline=id==='main'&&guide?pattern.materialGuideCm:estimateLayout?.ready?total(estimateLayout,id):null;
      const layout=recorded?materialLayout.estimate({...plan,usableWidth:widthCm,pieces,layout:plan.layout}):estimateLayout;
      const missing=all.map(p=>p.quantity+' × '+p.name);
      const exact=!pattern.nativeCut||all.every(p=>recorded?.some(q=>q.name===p.name&&q.quantity>=p.quantity&&q.mode===p.mode&&q.width>=p.width-.01&&q.length>=p.length-.01));
      const generated=pattern.nativeCut&&plan.generatedCut&&recorded&&all.length===recorded.length&&all.every((p,i)=>['name','mode','quantity','width','length'].every(k=>p[k]===recorded[i][k]));
      const confirmed=!!recorded&&(plan.listConfirmed===true||generated)&&layout.ready&&!layout.notes.length&&exact&&!pieces.some(q=>q.mode==='pair'&&q.quantity%2);
      const subtotal=recorded&&layout.ready?total(layout,id):null;
      const errors=layout.missing.map(({piece})=>'Complete dimensions, quantity and placement for '+(piece.name||'unnamed piece')+'.')
        .concat(layout.overflow.map(({piece,requiredWidth,availableWidth})=>piece.name+' needs '+Number(requiredWidth.toFixed(1))+' cm across '+Number(availableWidth.toFixed(1))+' cm of usable width.'));
      if(!exact&&recorded)errors.push('The cutting list no longer covers all drafted pieces. Restore sizes and copy counts or make a new revision.');
      if(layout.notes.length||pieces.some(q=>q.mode==='pair'&&q.quantity%2))errors.push('Check odd quantities for mirrored pairs.');
      const partial=recorded&&!confirmed;
      const details=errors.join(' ')||(partial?'Reconcile all parts in the cutting list before buying fabric.':
        generated?'Generated from this draft. Check the full-size sample before buying.':recorded?'Confirmed cutting list. Compare against the whole garment before buying.':
        size?'Based on the saved fit graded to '+size+'.':'Based on the selected model and garment settings.');
      groups.push({id,name,widthCm,baseline,subtotal,expected:missing,partial:!!partial,
        lengthCm:confirmed?subtotal:!recorded&&layout.ready?baseline:null,
        source:partial?'partial':!layout.ready?'unresolved':basis,details,
        generated:!!generated,layout:confirmed?layout:undefined});
    }
    if(sources.size)notes.push('Reserve '+reserve+'% plus '+waste+' cm to square each cut. Main fabric shrinkage '+shrinkY+'% along and '+shrinkX+'% across. Quantities round up to 10 cm. Add extra for matching repeats.');
    if (usesDefaultWidth) notes.push('Enter the usable width between the selvages for each material. The estimate shows the assumed width where a width is missing.');
    if (sources.has('estimate')) notes.push('Garment-based estimates use approximate grain-aligned rectangles. Check the amount with your full-size paper pieces before buying or cutting.');
    if (sources.has('pieces')) notes.push('Enter the outside cutting dimensions, including any allowances. The estimate keeps the grain direction of each piece.');
    if (tailoring) notes.push('Use the existing garment for this alteration. Enter any new or replacement pieces to estimate only the fabric you need to add.');
    if (publisher) notes.push('Use the publisher’s fabric requirements for your size and width, or enter the complete cutting list from your printed draft.');
    if (!groups.length&&!publisher&&!tailoring) notes.push('Enter a cutting list to estimate fabric for this garment.');
    const activeDesign=pattern.design?{...pattern.design,...changes,sleeve:changes.sleeveStyle??pattern.design.sleeve}:null;
    return {groups,notes,notions:tailoring?[]:notions(activeDesign,plan),publisher:publisher?{name:publisher.publisher,url:publisher.url}:undefined};
  }

  return {build,nameOptions};
})();
