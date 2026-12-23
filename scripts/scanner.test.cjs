const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const from=(file,id)=>vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/'+file+'.js','utf8')+';'+id);
const camera=from('camera','modelCamera'),outline=from('model-outline','modelOutline');
const sample=width=>({person:true,values:Array(9).fill(width)});
test('three observations use the median and reject a moving subject',()=>{
 assert.equal(camera.stable([sample(.18),sample(.17),sample(.19)]).values[3],.18);
 assert.throws(()=>camera.stable([sample(.12),sample(.23),sample(.2)]),/moved/);
});
test('identical front and side scans and mixed capture methods request retakes',()=>{
 const views={front:sample(.2).values,side:sample(.2).values,personViews:{front:true,side:true}};
 assert.match(camera.pairIssue(views),/identical/);
 views.side=sample(.14).values;assert.equal(camera.pairIssue(views),'');
 views.personViews.side=false;assert.match(camera.pairIssue(views),/method/);
});
test('unsupported, empty and cropped masks cannot produce scan data',()=>{
 for(const mask of [new Uint8Array(25),new Uint8Array(5000),new Uint8Array(5000).fill(1)])
   assert.throws(()=>outline.measure(mask,50,100));
});
test('backup scaling clamps at the last measured band',()=>{
 const bands=camera.rings([[.30,1,1],[.9,1,1]],{front:sample(.14).values,side:sample(.12).values});
 assert.deepEqual(bands[0].slice(1),bands[1].slice(1));
});
