const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {drafting,cutRoom,patternPlot,patternTools,materialLayout,materialEstimate}=eval(['drafting','plot','pattern-tools','cutting','material-layout','material-estimate'].map(n=>fs.readFileSync(path.join(__dirname,'../dist/'+n+'.js'),'utf8')).join('\n')+'\n;({drafting,cutRoom,patternPlot,patternTools,materialLayout,materialEstimate})');
const init=(style='skirt',overrides={})=>({...drafting.defaults,...cutRoom.mode(style),stretch:25,...overrides});
const close=(a,b,epsilon=1e-5)=>assert(Math.abs(a-b)<epsilon,a+' differs from '+b);
test('Every default draft has valid outlines, cut list, measured output and finite coordinates',()=>{
 for(const key of Object.keys(drafting.styles)){
   const d=cutRoom.build(init(key));
   assert.deepEqual(d.errors,[],key);
   assert(d.pieces.length>0);assert.equal(new Set(d.pieces.map(q=>q.id)).size,d.pieces.length);
   assert.equal(drafting.rows(d).length,d.pieces.length);
   for(const q of d.pieces){
     assert(drafting.area(q.ps)>0,key+' orientation '+q.name);
     assert(q.cut.every(pt=>pt.every(Number.isFinite)));
     if(q.mode==='pair')assert.equal(q.count%2,0);
     if(q.mode==='fold')assert.equal(q.widths[q.fold],0);
   }
   const l=patternPlot.layout(d);
   assert(!/NaN|Infinity/.test(patternPlot.svg(l.a,l.w,l.h)));
   assert(!/NaN|Infinity/.test(patternPlot.dxf(l)));
 }
});
test('Closing darts and grading changes the sewn waist, band and joined-ring circumference once',()=>{
 const a=cutRoom.build(init()),b=cutRoom.build(init('skirt',{grade:.5,gWaist:4,gHip:4,gLength:2,lining:true}));
 assert.equal(b.targets.waist-a.targets.waist,2);
 assert.equal(b.pieces.find(q=>q.id==='W').bounds.h-a.pieces.find(q=>q.id==='W').bounds.h,2);
 assert.equal(b.pieces.length,6);
 const top=patternTools.rings(b)[0];close(2*Math.PI*top.r,78);
 const hip=patternTools.rings(b).find(r=>r.y===20);close(2*Math.PI*hip.r,104);
});
test('Offset widths and folds, invalid edits, pairs and intersections',()=>{
 const d=cutRoom.build(init('skirt',{allow:{F:{0:1.2}}}));close(d.pieces[0].cut[0][1],-1.2);close(d.pieces[0].cut[0][0],0);
 assert(cutRoom.build(init('skirt',{changes:{B:{1:[2,0]}}})).errors.some(x=>x.includes('Closed darts')));
 assert(cutRoom.build(init('skirt',{changes:{F:{0:[2,0]}}})).errors.some(x=>x.includes('fold')));
 assert(drafting.crossing([[0,0],[10,10],[10,0],[0,10]]));
 assert(cutRoom.build(init('skirt',{allow:{B:{4:-1}}})).errors.length);
});
test('Outline marker spans a full fold, mirrors pairs, preserves repeat and rejects undersized rolls',()=>{
 for(const key of Object.keys(drafting.styles)){
   const d=cutRoom.build(init(key)),l=patternTools.nest(d.pieces,150,2,3);
   assert.equal(l.placed.length,d.pieces.reduce((a,q)=>a+q.count,0));
   for(const q of l.placed){
     close(q.x/2,Math.round(q.x/2));close(q.y/3,Math.round(q.y/3));
     assert(q.points.every(([x,y])=>x>=-1e-6&&y>=-1e-6&&x<150.00001&&y<l.length+.00001));
   }
   assert(l.area<=150*l.length+.001);
 }
 const f=drafting.draft().pieces[0];assert.throws(()=>patternTools.nest([f],40));
 close(patternTools.nest([f],140).placed[0].w,2*f.bounds.w);
});
test('Pattern SVG and DXF preserve metric dimensions',()=>{
 const l=patternPlot.layout(drafting.draft());
 const svg=patternPlot.svg(l.a,l.w,l.h),dxf=patternPlot.dxf(l);
 assert(svg.includes('width="'+Number(l.w.toFixed(5))+'cm"'));assert(svg.includes('Dart'));
 assert(dxf.includes('$INSUNITS\r\n70\r\n4'));assert(dxf.includes('MARK'));
 const pt=l.a.find(i=>i.k==='mark').points[0];
 const first=dxf.split('8\r\nMARK\r\n')[1].split('\r\n');
 close(+first[first.indexOf('10')+1]/10,pt[0]);close(l.h-(+first[first.indexOf('20')+1])/10,pt[1]);
});
test('All PDF xref addresses and physical calibration square dimensions are valid',()=>{
 for(const size of Object.keys(patternPlot.pageSizes)){
   const s=patternPlot.calibration(size),full=patternPlot.pdf(drafting.draft(),size);
   for(const pdf of [s,full]){
     assert.equal(pdf.length,Buffer.byteLength(pdf));assert(pdf.includes('/PrintScaling /None'));
     const xref=+pdf.match(/startxref\n(\d+)/)[1];assert.equal(pdf.slice(xref,xref+4),'xref');
     [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].forEach((m,i)=>assert(pdf.slice(+m[1]).startsWith((i+1)+' 0 obj')));
     const box=pdf.match(/MediaBox \[0 0 ([.0-9]+) ([.0-9]+)\]/);
     const [w,h]=patternPlot.pageSizes[size];close(+box[1]/patternPlot.cm,w);close(+box[2]/patternPlot.cm,h);
   }
   const square=s.match(/([\d.]+) ([\d.]+) m ([\d.]+) ([\d.]+) l ([\d.]+) ([\d.]+) l/);
   close((square[3]-square[1])/patternPlot.cm,10);close((square[4]-square[6])/patternPlot.cm,10);
   assert(full.includes('Assembly map'));assert(full.includes('Overlap 10 mm'));
 }
});
test('Material layout respects fold and mixed batches',()=>{
 const pieces=[{name:'Front',mode:'fold',quantity:1,width:23,length:60},{name:'Back',mode:'pair',quantity:2,width:25,length:60}];
 assert.equal(materialLayout.estimate({usableWidth:100,layout:'single',pieces}).length,60);
 assert.equal(materialLayout.estimate({usableWidth:100,layout:'pattern',pieces}).length,120);
 assert.equal(materialLayout.estimate({usableWidth:100,layout:'folded',pieces}).length,60);
 assert.equal(materialLayout.estimate({usableWidth:45,layout:'single',pieces}).ready,false);
});
test('Splitting darts preserves finished width and left / right blocks vary independently',()=>{
 const split=cutRoom.build(init('skirt',{splitDart:true}));
 assert.equal(split.pieces[0].marks.filter(m=>m.label.startsWith('Dart')).length,2);
 close(split.targets.waist,76);
 const socks=cutRoom.build(init('sock',{sides:{L:{foot:25},R:{foot:26}}}));
 assert.deepEqual(socks.errors,[]);close(socks.pieces[3].bounds.h-socks.pieces[0].bounds.h,.92);
 const glove=cutRoom.build(init('glove',{sides:{L:{f2:8},R:{f2:7}}}));
 close(glove.pieces.find(q=>q.id==='LF3').bounds.h-glove.pieces.find(q=>q.id==='RF3').bounds.h,1);
});
