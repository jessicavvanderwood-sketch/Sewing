const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {build}=vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/drape.js','utf8')+';drape');
function sample(changes={}){
  const rows=Array.from({length:16},(_,j)=>Array.from({length:12},(_,i)=>[i*4,j*4,0]));
  const faces=[];
  rows.slice(1).forEach((row,j)=>row.slice(1).forEach((_,i)=>faces.push({
    points:[rows[j][i],rows[j][i+1],row[i+1],row[i]],paint:'#aaffcc'
  })));
  return build({cx:0,cy:0,scale:100,faces},{type:'skirt',gsm:165,cross:.02,length:.01,bend:.4,...changes});
}
test('seams share nodes, top edge stays anchored, gusts move hem in either direction',()=>{
  for(const x of [-1,1]){
    const s=sample();
    assert.equal(s.nodes.length,12*16);
    for(let i=0;i<90;i++)s.step(null,{force:.002,x,z:0,phase:i*.08});
    const n=s.nodes.at(-1);
    assert.ok((n.x-n.X)*x>.001);
    assert.ok(s.nodes.filter(n=>n.pin).every(n=>n.x===n.X&&n.y===n.Y));
    for(let i=0;i<200;i++)s.step();
    assert.ok(Math.abs(n.x-n.X)<.002);
  }
});
test('elastic cloth stretches more in the same pull, then relaxes',()=>{
 const peaks=[.01,.55].map(cross=>{
   const s=sample({cross}),grab=s.grip(42,56);
   grab.dx=.175;
   for(let i=0;i<32;i++)s.step(grab);
   const peak=s.project(true);
   for(let i=0;i<130;i++)s.step();
   assert.ok(s.project(false)<peak);
   return peak;
 });
 assert.ok(peaks[1]>peaks[0]);
});
test('crossgrain swaps warp and weft response, and bias gives more than straight grain',()=>{
 const spring=grain=>sample({grain,cross:.12,length:.01}).links.find(e=>!e.kind&&e.a.Y===e.b.Y).k;
 assert.ok(spring(90)>spring(0)&&spring(45)<spring(0));
});
