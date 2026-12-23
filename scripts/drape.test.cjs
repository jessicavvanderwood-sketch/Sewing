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
test('body contact stays outside the wearer during a pull and opposing gusts',()=>{
  const {fromAvatar}=vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/cloth-contact.js','utf8')+';clothContact');
  const body=[-.2,.6].flatMap(y=>[[-.22,y,-.13],[.22,y,-.13],[.22,y,.13],[-.22,y,.13]]);
  const rest=body.map(p=>[...p,0]);
  const guard=fromAvatar(body,rest,[0,1,5,4,1,2,6,5,2,3,7,6,3,0,4,7]);
  const shellAngles=new Map();
  const rows=Array.from({length:9},(_,j)=>Array.from({length:12},(_,i)=>{
    const theta=2*Math.PI*i/12;
    const [x,y,z]=guard([.11*Math.cos(theta),.05*j,.09*Math.sin(theta)],theta);
    const p=[100*x/(1-z/3.7),100*y/(1-z/3.7),z];
    shellAngles.set(p,theta);
    return p;
  }));
  const faces=rows.slice(1).flatMap((row,j)=>row.map((p,i)=>{
    const k=(i+1)%row.length;
    return {points:[p,row[k],rows[j][k],rows[j][i]],paint:'#999999'};
  }));
  const sim=build({cx:0,cy:0,scale:100,faces,shellAngles,guardShell(x,y,z,t){return guard([x,y,z],t)}},
    {type:'dress',gsm:90,cross:.3,length:.2,bend:.2});
  const grab=sim.grip(0,20);
  assert.ok(grab);grab.dx=.15;
  for(let i=0;i<50;i++){
    sim.step(i<20?grab:null,{force:.003,phase:i*.1,x:0,z:-1});
    for(const n of sim.nodes){
      assert.ok(Number.isFinite(n.theta));
      assert.ok(Math.abs(n.x)>=.22||Math.abs(n.z)>=.13);
    }
  }
});
test('camera changes retain cloth displacement and velocity',()=>{
 const old=sample(),next=sample(),v=old.nodes.at(-1);
 v.x+=.045;v.px+=.043;
 next.inherit(old,{angle:0,tilt:0},{angle:0,tilt:0});
 assert.equal(next.nodes.at(-1).x,v.x);
 assert.equal(next.nodes.at(-1).px,v.px);
});
