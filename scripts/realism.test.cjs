const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const load=(file,id)=>vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/'+file+'.js','utf8')+';'+id);
const scan=load('body-scan','bodyScan'),comp=load('compression','compression'),support=load('support','garmentSupport');
const material={gsm:150,bend:.3,power:1.25,cross:.03,length:.015};
const wearer={waist:74,bust:92,hip:98};
const settings={wearer,reference:wearer,changes:{},material,softness:50,reduction:12,type:'dress'};
function sample(i,span){
 const t=Math.PI*i/4;
 const width=Math.hypot(.21*Math.cos(t),.13*Math.sin(t));
 return {span,values:Array(9).fill(width),widths:Array(38).fill(width),person:true,
   offsets:Array(9).fill(.012*Math.cos(t)-.018*Math.sin(t)),slope:.006*Math.cos(t)};
}
test('eight calibrated angles scale consistently, and opposite centers recover direction',()=>{
 const views=[];
 for(let i=0;i<8;i++)views.push(scan.observe(Array(3).fill(sample(i,375+i)),views));
 const model=scan.reconstruct(views),a=scan.estimate(model,168),b=scan.estimate(model,184);
 assert.equal(a.posture.forward,3);assert.equal(a.posture.lateral,2);assert.equal(a.posture.shoulder,1);
 for(const key of ['waist','bust','hip','shoulder'])assert(Math.abs(b.measurements[key]-184*a.measurements[key]/168)<.6);
 assert.throws(()=>scan.estimate(model,null),/height/);
 assert.throws(()=>scan.observe(Array(3).fill(sample(1,450)),[views[0]]),/scale/);
 assert.throws(()=>scan.observe(Array(3).fill(sample(0,375)),[views[0]]),/previous/);
 assert.throws(()=>scan.reconstruct(views.slice(1)),/eight/);
});
test('posture follows upper body, leaves feet planted and permits asymmetric shoulder and hip positions',()=>{
 const points=[[0,1.128,0],[-.26,-.81,0],[.26,-.81,0],[-.18,-.01,0],[.18,-.01,0]];
 scan.sculpt(points,{posture:{forward:4,lateral:-1,shoulder:3,pelvis:-2}},168,2.368/168,1.128);
 assert.deepEqual(points[0],[0,1.128,0]);
 assert(points[1][1]<points[2][1]&&points[3][1]>points[4][1]);
 assert(points[1][2]>.05);
});
test('band compression responds to fit, pose, grain, material and softness',()=>{
 const waist=changes=>comp.solve({...settings,...changes})[1];
 assert.equal(waist({reduction:0}).indent,0);
 assert.equal(waist({softness:0}).indent,0);
 const a=waist({});
 assert(a.indent>0&&a.strain>0);
 assert(waist({softness:80}).indent>a.indent);
 assert(waist({material:{...material,cross:.35}}).indent<a.indent);
 assert(waist({pose:{sit:1}}).strain>a.strain);
 assert(waist({grain:45}).load<a.load);
 assert(waist({changes:{waist:5}}).strain<a.strain);
 assert.equal(comp.solve({...settings,type:'skirt'})[0].strain,0);
});
test('local contact deforms a compliant surface and springs back without changing its source mesh',()=>{
 const c=comp.create({...settings,reduction:0},p=>p,[0,0,0],p=>p);
 const base=[[.2,-.25,0],[-.2,-.25,0],[.3,-.25,0]];
 const scene={skinPoints:c.fit(base,base.map((p,i)=>[...p,i===2?1:0]))};
 for(let i=0;i<16;i++){c.sample(-.25,0,.012);c.update(scene)}
 assert(scene.skinPoints[0][0]<.2&&scene.skinPoints[0][0]>.19);
 assert.equal(scene.skinPoints[2][0],.3);
 for(let i=0;i<150;i++)c.update(scene);
 assert.deepEqual(scene.skinPoints,base);assert.equal(base[0][0],.2);
});
test('support permits slip, friction and stays reduce motion and release settles it',()=>{
 function run(friction,reinforce=false){
   const config=support.setup('skirt','', 'plain',{sit:1},{friction,reinforce},material);
   const model=support.slider(config);
   assert(config.rise(.1,Math.PI/2)<0);
   const node={X:.14};
   for(let i=0;i<38;i++)model.step({dx:.1,dy:.05,chosen:node},{force:.004,x:1,phase:i/10});
   const shift=model.at(node)[0];
   for(let i=0;i<120;i++)model.step();
   assert(Math.abs(model.at(node)[0])<.0005);
   return shift;
 }
 assert(run(.15)>run(.8));assert(run(.15)>run(.15,true));
});
test('the chosen support adds its materials and three illustrated steps exactly once',()=>{
 for(const [type,style,id] of [['dress','Wide straps','strap'],['top','Integrated shoulders','shoulder'],['top','Strapless','strapless'],['skirt','','band'],['trousers','','band']]){
   const kit={steps:['Cut','Sew','Finish'],visuals:['cut','seam','finish'],tools:'Chalk'};
   assert.equal(support.add(kit,type,style,false),kit);
   const added=support.add(kit,type,style,true);
   assert.equal(added.steps.length,6);assert.equal(added.visuals[2],id);
   assert.equal(added.visuals.length,added.steps.length);assert(added.tools.length>10);
   assert.equal(added,support.add(added,type,style,true));
 }
});
