// Compare the same opaque garment with and without the base layer draw.
// Only inspect pixel counts in memory. No camera or user data is needed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  if(!process.env.APP_URL)await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>{
    // Avoid multisample pixels which blend the neckline and exposed straps.
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,options){
      return get.call(this,kind,kind==='webgl'?{...options,antialias:false}:options);
    };
    const gl=WebGLRenderingContext.prototype,draw=gl.drawElements,mask=gl.depthMask;
    gl.depthMask=function(value){this.writing=value;return mask.call(this,value)};
    gl.drawElements=function(...args){
      if(this.writing===false){window.layers++;if(window.ignorePanels)return}
      return draw.apply(this,args);
    };
    window.layers=0;
  });
  await page.goto((process.env.APP_URL||pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href)+'#overview');
  const checks=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=380;canvas.height=510;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const data=()=>c.getImageData(0,0,canvas.width,canvas.height).data;
    const m={...getModel('jessica-studio'),posture:{forward:3,lateral:1,shoulder:1,pelvis:.5}},out=[];
    for(const kind of ['dress','top','skirt','trousers']){
      const p={...getPattern(kind),color:'#0066ee'};
      for(const a of [0,1.57,Math.PI]){
        for(const pose of ['stand','sit']){
          let scene;
          const render=()=>drawModel(canvas,p,a,garmentPreviewChanges(p),m,false,{pose:fabricFit.poses[pose],...patternPreviewFabric(p),material:fitFabricValues('Cotton poplin'),show:false,contact:{softness:65,reduction:8,grain:45},sliding:{friction:'auto',reinforce:false},capture:s=>scene=s});
          function check(draw){
            window.ignorePanels=true;draw();const before=data();
            window.ignorePanels=false;draw();const after=data();
            let cloth=0,changed=0,exposed=0;
            for(let i=0;i<after.length;i+=4){
              const diff=Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2]);
              if(before[i+2]-before[i]>70&&before[i+2]-before[i+1]>30){cloth++;if(diff>45)changed++}
              if(diff>80)exposed++;
            }
            out.push({kind,a,pose,cloth,changed,exposed});
          }
          check(render);
          if(pose==='stand'){
            const sim=drape.build(scene,{...fitFabricValues('Cotton poplin'),type:kind,grain:45});
            for(let i=0;i<20;i++)sim.step(null,{force:.003,x:1,z:0,phase:i*.098});
            sim.project(false);
            if(!sim.slide?.reading||!scene.skinPoints.every(p=>p.every(Number.isFinite)))throw Error('Missing support or invalid skin');
            check(()=>{c.clearRect(0,0,canvas.width,canvas.height);fittingRender.paint(c,scene)});
          }
        }
      }
    }
    return {out,passes:window.layers};
  });
  assert(checks.passes>0);assert(checks.out.some(r=>r.exposed>200));
  const failed=checks.out.filter(r=>r.cloth<100||r.changed>0);
  console.log('Views',checks.out.length,'changed opaque pixels',checks.out.reduce((n,r)=>n+r.changed,0));
  assert.deepEqual(failed,[]);
 }finally{await browser.close()}
})();
