// Generic parametric head for the built-in MakeHuman topology. No personal
// presets are embedded. All adjustments are computed locally in bind space.
'use strict';
function shapeHead(vertices,base,settings,scale){
  const {shape,age=0,jaw=0,nose=0,mouth=0}=settings;
  const oval=shape==='oval',round=shape==='round',square=shape==='square',diamond=shape==='diamond';
  for(let i=0;i<vertices.length;i++){
    const [x,y,z]=[base[3*i],base[3*i+1],base[3*i+2]];
    if(y<5.8)continue;
    const a=Math.abs(x),v=vertices[i];
    const curve=(center,width)=>Math.exp(-(((y-center)/width)**2));
    const front=Math.min(1,Math.max(0,(z-.55)*2));
    const cheek=curve(6.55,.36),chin=curve(6.18,.25),noseArea=curve(6.51,.15)*Math.exp(-((x/.14)**2));
    const lipArea=curve(6.18,.088)*Math.exp(-((x/.24)**4));
    const profile=(round?.12*cheek+.075*chin:square?.22*chin+.045*cheek:diamond?.095*cheek-.12*chin:oval?-.058*chin:0);
    v[0]+=scale*x*(profile+front*(jaw*.00155*chin+mouth*.0026*lipArea+nose*.0035*noseArea));
    v[1]+=scale*(front*age*.00055*cheek+(round?-.06:oval?.03:0)*chin);
    v[2]-=scale*front*age*.00045*cheek;
  }
}
