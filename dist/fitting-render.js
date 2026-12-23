'use strict';

const fittingRender = (() => {
  const focal = 3.7;
  const stride = 10;
  const noNormal = [0,0,0];
  let draw;

  function createRenderer() {
    const surface = document.createElement('canvas');
    const gl = surface.getContext('webgl', {alpha:true, antialias:true, depth:true});
    if (!gl) return null;

    const program = gl.createProgram();
    function attach(kind, source) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `
      attribute vec3 position;
      attribute vec3 patternPoint;
      varying vec3 cut;
      attribute vec3 normal;
      attribute vec4 material;
      uniform vec4 framing;
      uniform float focal;
      varying vec3 direction;
      varying vec4 color;
      void main() {
        float w = 1.0 - position.z / focal;
        // Near and far eye distances of 0.15 and 12 preserve depth precision.
        float depth = 1.02531646 * w - 0.30379747 / focal;
        gl_Position = vec4(position.x * framing.x + framing.z * w,
                          -position.y * framing.y + framing.w * w, depth, w);
        float magnitude = length(normal);
        direction = magnitude > 0.000000001 ? normal / magnitude : vec3(0.0, 0.0, 1.0);
        color = material;
        cut = patternPoint;
      }
    `);
    attach(gl.FRAGMENT_SHADER, `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform float lighting;
      float fleck(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float grain(vec3 p) {
        vec3 a=floor(p),f=fract(p);
        f=f*f*(3.0-2.0*f);
        vec3 u=vec3(1,0,0),v=vec3(0,1,0),w=vec3(0,0,1);
        return mix(mix(mix(fleck(a),fleck(a+u),f.x),mix(fleck(a+v),fleck(a+u+v),f.x),f.y),
                   mix(mix(fleck(a+w),fleck(a+u+w),f.x),mix(fleck(a+v+w),fleck(a+u+v+w),f.x),f.y),f.z);
      }
      uniform float shading;
      uniform float bra;
      varying vec3 cut;
      // Four-way stretch foundation panels use the body bind space as
      // pattern coordinates. Every pose uses exactly the same panel cut.
      vec3 foundation(vec3 n, float light) {
        float x=abs(cut.x), y=cut.y, z=cut.z;
        float front=smoothstep(-.12,.93,z);
        float band=0.0, seam=0.0, piping=0.0;
        if(y>2.4 && bra>.5){
          // Contoured cups, bridge, wings and straps over both shoulders.
          float apex=1.025+.055*(y-4.0);
          float bridge=smoothstep(.0,1.07,x);
          float plunge=3.66+.77*bridge;
          float top=mix(3.79,plunge,front)-.54*smoothstep(1.09,1.54,x);
          float base=2.88-.045*cos(x*2.7);
          float strap=.095-abs(x-apex);
          float cups=min(min(y-base,top-y),1.59-x);
          float edge=max(cups,min(strap,y-3.56));
          if(edge<0.0)discard;
          piping=1.0-smoothstep(.018,.042,edge);
          band=1.0-smoothstep(.146,.18,y-base);
          float wire=length(vec2((x-.754)*.965,(y-3.74)*.925));
          seam=front*(1.0-smoothstep(.015,.045,abs(wire-.615)))*step(y,3.79);
          seam=max(seam,(1.0-smoothstep(.009,.026,abs(y-base-.16))));
          // Slider hardware and the back clasp.
          if((strap>0.0 && abs(y-4.73)<.045 && z>.3)||
             (z<0.0 && x<.035 && y<3.72))return vec3(.85,.68,.48)*light;
        }else if(y<1.65){
          // Full seat, curved leg openings, doubled waist elastic and gusset.
          float waist=1.02+.16*smoothstep(.1,1.58,x);
          float leg=mix(-1.03+.7*smoothstep(.52,1.83,x),-1.09+1.32*smoothstep(.22,1.78,x),front);
          float edge=min(waist-y,y-leg);
          if(edge<0.0||x>2.08)discard;
          piping=1.0-smoothstep(.028,.055,edge);
          band=1.0-smoothstep(.17,.19,waist-y);
          seam=1.0-smoothstep(.008,.025,abs(waist-y-.18));
          seam=max(seam,front*(1.0-smoothstep(.007,.025,abs(x-.65-.33*y))));
        }else discard;
        vec3 satin=mix(vec3(.205,.155,.197),vec3(.125,.093,.135),band);
        float sheen=pow(max(0.0,dot(n,normalize(vec3(-.35,-.65,1.5)))),17.0);
        return (satin+.05*seam+.13*piping)*light+(.065+.09*band)*sheen;
      }
      varying vec3 direction;
      varying vec4 color;
      void main() {
        if (shading == 0.0) {
          gl_FragColor = color;
          return;
        }
        vec3 n = normalize(direction);
        if (shading == 1.0 && !gl_FrontFacing) n = -n;
        vec3 source=lighting>1.5?vec3(.88,-.32,.36):lighting>.5?vec3(-.2,-.45,1.0):vec3(-.55,-.64,.73);
        vec3 bounce=lighting>1.5?vec3(-.8,-.12,.3):vec3(.8,-.15,.35);
        vec3 tint=lighting>1.5?vec3(1.05,.987,.934):lighting>.5?vec3(.973,1.0,1.04):vec3(1.0);
        float key=max(0.0,dot(n,normalize(source)));
        float fill=max(0.0,dot(n,normalize(bounce)));
        float rim=max(0.0,dot(n,normalize(vec3(.63,-.3,-.7))));
        float edge=pow(max(0.0,1.0-abs(n.z)),3.0);
        float shine=pow(max(dot(n,normalize(source+vec3(0,0,1))),0.0),26.0);
        if(shading==2.0){
          // Sample bind-space coordinates so mottling and fine grain
          // travel with the model through rotation and joint movement.
          float warmth=grain(cut*3.8)-.5;
          float pores=grain(cut*42.0)-.5;
          float freckles=smoothstep(.79,.95,grain(cut*17.0));
          vec3 albedo=color.rgb*(1.0+.044*pores-.105*freckles)+warmth*vec3(.047,.02,.014);
          float wrap=max(0.0,(dot(n,normalize(source))+.28)/1.28);
          vec3 soft=vec3(.135,.104,.09)*rim+vec3(.059,.052,.045)*shine;
          vec3 skin=albedo*(vec3(.475,.425,.401)+.51*wrap+.145*fill)+soft;
          skin+=vec3(.044,.014,.009)*edge*(1.0-key);
          gl_FragColor=vec4(skin*tint,color.a);
          return;
        }
        vec3 cloth=color.rgb*(.75+.32*key+.10*fill)+.085*edge+.045*shine;
        if(shading==3.0){
          gl_FragColor=vec4(foundation(n,.77+.36*key+.14*fill)*tint,1.0);
          return;
        }
        gl_FragColor=vec4(cloth*tint,color.a);
      }
    `);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    const vertices = gl.createBuffer();
    const skinIndices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, skinIndices);
    for (const [name, size, offset] of [['position', 3, 0], ['normal', 3, 3], ['material', 4, 6]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    }
    const cutLocation=gl.getAttribLocation(program,'patternPoint');
    const lightLocation=gl.getUniformLocation(program,'lighting');
    const braLocation=gl.getUniformLocation(program,'bra');
    const patternBuffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,patternBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(humanMeshData.profiles[0]),gl.STATIC_DRAW);
    gl.vertexAttribPointer(cutLocation,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    const foundationIndices=gl.createBuffer();
    let foundationCount=0;
    const framing = gl.getUniformLocation(program, 'framing');
    const shading = gl.getUniformLocation(program, 'shading');
    gl.uniform1f(gl.getUniformLocation(program, 'focal'), focal);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let cachedTopology, indices;
    const buffers = {};
    function buffer(name, length) {
      if (!buffers[name] || buffers[name].length < length) buffers[name] = new Float32Array(length);
      return buffers[name].subarray(0, length);
    }
    function drawArray(data, mode, lighting) {
      if (!data.length) return;
      gl.uniform1f(shading, lighting);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawArrays(mode, 0, data.length / stride);
    }
    let ponyCache;
    function drawPonytail(points){
      if(!points?.[12305])return;
      if(ponyCache?.points===points){drawArray(ponyCache.data,gl.TRIANGLES,0);return}
      // Follow the head through pose and camera changes. The tie and tapered
      // tail sit behind the crown, with no hair over the front of the garment.
      const left=points[5708],right=points[12305],origin=left.map((x,i)=>(x+right[i])/2);
      const side=right.map((x,i)=>(x-left[i])/1.406);
      const up=points[881].map((x,i)=>(x-origin[i])/1.13);
      const front=points[291].map((x,i)=>(x-origin[i]+.14*up[i])/1.11);
      const rings=[[.61,-.48,.31],[.71,-.68,.21],[.74,-.76,.155],[.76,-.86,.16],
        [.77,-.96,.22],[.69,-1.10,.28],[.52,-1.22,.30],[.25,-1.31,.295],
        [-.07,-1.36,.28],[-.42,-1.38,.255],[-.78,-1.36,.22],[-1.05,-1.32,.17],
        [-1.32,-1.30,.095],[-1.48,-1.34,.018]];
      const data=[],segments=36;
      let prev;
      for(let j=0;j<rings.length;j++){
        const [y,z,r]=rings[j],before=rings[Math.max(j-1,0)],after=rings[Math.min(j+1,rings.length-1)];
        const dy=after[0]-before[0],dz=after[1]-before[1],length=Math.hypot(dy,dz);
        const ring=Array.from({length:segments},(_,k)=>{
          const a=k*2*Math.PI/segments,dx=r*Math.cos(a),h=r*Math.sin(a);
          return origin.map((o,i)=>o+side[i]*dx+up[i]*(y-dz*h/length)+front[i]*(z+dy*h/length));
        });
        if(prev)for(let k=0;k<segments;k++){
          const next=(k+1)%segments;
          const shade=.93+.22*Math.sin(k*2.4)+.18*Math.cos(k*.35)+.15*Math.sin(j*.6);
          const pigment=j===3?[.39,.19,.16,1]:[.17*shade,.11*shade,.081*shade,1];
          for(const v of [prev[k],ring[k],ring[next],prev[k],ring[next],prev[next]])data.push(...v,0,0,0,...pigment);
        }
        prev=ring;
      }
      ponyCache={points,data:new Float32Array(data)};
      drawArray(ponyCache.data,gl.TRIANGLES,0);
    }
    let hairCache;
    function drawWaves(points){
      if(!points?.[12305])return;
      if(hairCache?.points===points){drawArray(hairCache.data,gl.TRIANGLES,0);return}
      const l=points[5708],r=points[12305],o=l.map((x,i)=>(x+r[i])/2);
      const horiz=r.map((x,i)=>(x-l[i])/1.406);
      const up=points[881].map((x,i)=>(x-o[i])/1.13);
      const forward=points[291].map((x,i)=>(x-o[i]+.14*up[i])/1.11);
      const result=[];
      function vertex(x,y,z){return o.map((n,i)=>n+x*horiz[i]+y*up[i]+z*forward[i])}
      // Layered locks start along the part and pass over the temples. A longer
      // section falls forward over one shoulder, the other rests behind it.
      for(const side of [-1,1])for(let j=0;j<42;j++){
        const f=j/41,phase=j*2.399,lit=j%9===1||j===2;
        const length=(side<0?3.65:3.15)+.35*Math.sin(phase)+f*.18;
        const width=.088+.045*Math.sin(phase*3);
        const shade=lit?[.43,.31,.225]:[.17,.12,.099];
        let prev;
        for(let k=0;k<=40;k++){
          const t=k/40,arc=Math.min(1,t/.31)*Math.PI/2,fall=Math.max(0,(t-.31)/.69);
          const turn=.68-2.05*f;
          const wave=Math.sin(fall*11+phase*.04+.3*side)*Math.min(1,fall*6);
          const x=side*((.81+.044*Math.cos(phase))*Math.sin(arc)*Math.cos(turn)+.003+.20*fall+wave*.128*Math.min(1,fall*4));
          const y=(1.26-.41*(1-f)**4-.16*f)*Math.cos(arc)-fall*length;
          const z=.81-1.43*f+(.14*Math.sin(arc))+.056*Math.sin(phase*3)+
            (side<0&&f<.39?1.03:-.65)*Math.min(1,fall*2.4)+.125*wave*fall;
          const w=width*(lit?.22:1)*(1-fall**4);
          const a=vertex(x-side*w*(1.05+.2*fall),y-w*.48,z-w*.66+(lit?.043:0));
          const b=vertex(x+side*w*(1.05+.2*fall),y+w*.48,z+w*.66+(lit?.043:0));
          const light=(.83+.22*Math.cos(phase)+.15*wave+.21*Math.sin(arc*2));
          const pigment=[...shade.map(c=>c*light),1];
          if(prev)for(const v of [prev[0],prev[1],a,a,prev[1],b])result.push(...v,0,0,0,...pigment);
          prev=[a,b];
        }
      }
      hairCache={points,data:new Float32Array(result)};
      drawArray(hairCache.data,gl.TRIANGLES,0);
    }
    function drawEyes(points) {
      if(!points?.[13372])return;
      // Construct two curved corneas from the actual posed eyelid landmarks.
      // Each ring shares the orbit orientation, including on a tilted head.
      const data=buffer('eyes',2*6*32*6*stride);
      let offset=0;
      for(const [upper,lower,inner,outer,back] of [[0,6776,60,25,1081],[6784,13372,6844,6809,7773]]){
        const width=points[outer].map((x,i)=>x-points[inner][i]);
        const up=points[upper].map((x,i)=>x-points[lower][i]);
        const forward=points[upper].map((x,i)=>x-points[back][i]);
        const center=up.map((v,i)=>points[lower][i]+.52*v-.045*width[i]);
        function vertex(r,theta){
          const x=r*Math.cos(theta),y=r*Math.sin(theta);
          return center.map((v,i)=>v+width[i]*x*.55+up[i]*y*1.19+forward[i]*(.018-1.54*r*r));
        }
        const radii=[0,.12,.26,.48,.55,.67,1];
        for(let j=0;j<6;j++)for(let q=0;q<32;q++){
          const t=q*Math.PI/16,u=(q+1)*Math.PI/16;
          const a=vertex(radii[j],t),b=vertex(radii[j+1],t),c=vertex(radii[j+1],u),d=vertex(radii[j],u);
          const paint=j<=1?[.06,.045,.04,1]:j===2?[.29,.175,.105,1]:j===3?[.12,.08,.065,1]:[.65,.565,.48,1];
          const pigment=j===1&&q===5?[1,.98,.93,1]:paint;
          for(const point of [a,b,c,a,c,d]){writeVertex(data,offset,point,noNormal,pigment);offset+=stride}
        }
      }
      drawArray(data,gl.TRIANGLES,0);
    }
    let lastSkin;
    function drawSkin(points, topology, skin, bra) {
      if (!points?.length || !topology?.length) return;
      if (cachedTopology !== topology) {
        indices = new Uint16Array(topology.length / 4 * 6);
        for (let i = 0, j = 0; i < topology.length; i += 4, j += 6) {
          const a = topology[i], b = topology[i+1], c = topology[i+2], d = topology[i+3];
          indices.set([a,b,c,a,c,d], j);
        }
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        // Extract two skinned submeshes. Sharing the exact surface vertices
        // avoids a second collision shell or a camera-dependent depth bias.
        const panels=[],p=humanMeshData.profiles[0];
        for(let i=0;i<indices.length;i+=3){
          for(let j=i;j<i+3;j++){
            const k=indices[j]*3,y=p[k+1];
            if((y>=2.58&&y<=5.65&&Math.abs(p[k])<1.8)||(y>=-1.3&&y<=1.45&&Math.abs(p[k])<2.3)){
              panels.push(indices[i],indices[i+1],indices[i+2]);break;
            }
          }
        }
        foundationCount=panels.length;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,foundationIndices);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(panels),gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,skinIndices);
        cachedTopology = topology;
      }

      const data = buffer('skin', points.length * stride);
      // Reuse normals while the surface is at rest.
      if(lastSkin?.points!==points||lastSkin.skin!==skin){
        const color = rgba(skin);
        for (let i = 0; i < points.length; i++) writeVertex(data, i*stride, points[i], noNormal, atelier.tint(i,color));
        for (let i = 0; i < indices.length; i+=3) {
          const a = indices[i], b = indices[i+1], c = indices[i+2];
          const [x,y,z] = normal(points[a],points[b],points[c]);
          for (let j = i; j < i+3; j++) {
            const base = indices[j]*stride+3;
            data[base] += x;
            data[base+1] += y;
            data[base+2] += z;
          }
        }
        lastSkin={points,skin};
      }
      gl.enableVertexAttribArray(cutLocation);
      gl.uniform1f(shading, 2);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(shading,3);
      gl.uniform1f(braLocation,bra?1:0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,foundationIndices);
      gl.depthMask(false);
      gl.drawElements(gl.TRIANGLES,foundationCount,gl.UNSIGNED_SHORT,0);
      gl.depthMask(true);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,skinIndices);
      gl.disableVertexAttribArray(cutLocation);
    }

    return (context, {faces, skinPoints, skinTopology, skinColor, hair, bra=true, lighting=0, width, height, cx, cy, scale, markings=[]}) => {
      if (gl.isContextLost() || !width || !height || !scale) return false;
      if (surface.width!==width) surface.width=width;
      if (surface.height!==height) surface.height=height;
      gl.viewport(0, 0, width, height);
      gl.uniform1f(lightLocation,lighting);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(framing, 2*scale/width, 2*scale/height, 2*cx/width-1, 1-2*cy/height);

      const toView = ([x,y,z], bias=0) => {
        const depth = z + bias;
        const pixel = (1-depth/focal)/scale;
        return [(x-cx)*pixel, (y-cy)*pixel, depth];
      };
      const opaque=[], translucent=[];
      const sampleByPoint=new Map();
      const colors=new Map();
      for (const face of faces) {
        if (face.skin && skinPoints?.length && skinTopology?.length) continue;
        if (face.points.length<3) continue;
        if (!colors.has(face.paint)) colors.set(face.paint, rgba(face.paint));
        const color=colors.get(face.paint);
        const entry={points:face.points, color, depth:face.depth, seam:face.seam};
        if (color[3]<1) {
          translucent.push(entry);
          continue;
        }
        const samples=face.points.map(point=>{
          if (!sampleByPoint.has(point)) sampleByPoint.set(point,{point:toView(point), normal:[0,0,0], sum:[0,0,0], count:0});
          return sampleByPoint.get(point);
        });
        // Shared positions retain the cloth's folds while interpolating swatch
        // lighting and fit-map color across adjacent faces.
        const rimNormal=normal(samples[0].point,samples[1].point,samples[2].point);
        for (const sample of samples) {
          for (let i=0;i<3;i++) {
            sample.normal[i]+=rimNormal[i];
            sample.sum[i]+=color[i];
          }
          sample.count++;
        }
        opaque.push({...entry,samples});
      }
      for (const sample of sampleByPoint.values()) {
        sample.color = [...sample.sum.map(value=>value/sample.count),1];
      }
      function triangles(entries, name, smooth=false) {
        const length=entries.reduce((total,entry)=>total+(entry.points.length-2)*3,0);
        const output=buffer(name,length*stride);
        let at=0;
        for (const entry of entries) {
          for (let i=1; i<entry.points.length-1; i++) {
            for (const index of [0,i,i+1]) {
              const sample=smooth?entry.samples[index]:null;
              const point=sample?sample.point:toView(entry.points[index]);
              let color=entry.color;
              if (sample) {
                // Preserve a strongly contrasting panel, while smoothing
                // small differences caused by adjacent angular samples.
                const contrast=sample.color.reduce((delta,value,k)=>Math.max(delta,Math.abs(value-color[k])),0);
                if (contrast<.20) color=sample.color;
              }
              writeVertex(output,at,point,sample?.normal||noNormal,color);
              at+=stride;
            }
          }
        }
        return output;
      }

      drawSkin(skinPoints, skinTopology, skinColor,bra);
      drawEyes(skinPoints);
      if(hair==='ponytail')drawPonytail(skinPoints);
      else if(hair==='waves')drawWaves(skinPoints);
      drawArray(triangles(opaque,'cloth',true), gl.TRIANGLES, 1);

      const lines=[], circles=[], wideLines=[];
      const seamColor=rgba('#28121f42');
      for (const face of opaque) {
        if (!face.seam) continue;
        const [a,b,c]=face.points;
        lines.push([b,Math.abs(a[1]-b[1])<.5?a:c,seamColor]);
      }
      for (const mark of markings) {
        const color=rgba(mark.style);
        if (mark.circle && Number.isFinite(mark.depth)) {
          const [x,y,radius]=mark.circle;
          for (let i=0;i<12;i++) {
            const a=i*Math.PI/6, b=(i+1)*Math.PI/6;
            circles.push({points:[[x,y,mark.depth],
              [x+radius*Math.cos(a),y+radius*Math.sin(a),mark.depth],
              [x+radius*Math.cos(b),y+radius*Math.sin(b),mark.depth]],color});
          }
        } else if (mark.points?.length>1) {
          const segments=mark.width>0?wideLines:lines;
          for (let i=1;i<mark.points.length;i++) segments.push([mark.points[i-1],mark.points[i],color,mark.width]);
          if (mark.closed) segments.push([mark.points.at(-1),mark.points[0],color,mark.width]);
        }
      }
      if (circles.length) {
        for (const circle of circles) for (const point of circle.points) point[2]+=.0015;
        drawArray(triangles(circles,'buttons'), gl.TRIANGLES, 0);
      }
      gl.depthMask(false);
      const lineData=buffer('lines',lines.length*stride*2);
      for (let i=0;i<lines.length;i++) {
        const [a,b,color]=lines[i];
        writeVertex(lineData,i*stride*2,toView(a,.0015),noNormal,color);
        writeVertex(lineData,(i*2+1)*stride,toView(b,.0015),noNormal,color);
      }
      drawArray(lineData, gl.LINES, 0);
      translucent.sort((a,b)=>a.depth-b.depth);
      drawArray(triangles(translucent,'seat'), gl.TRIANGLES, 0);

      // Use camera-space triangles for component outlines because WebGL
      // commonly limits line primitives to one pixel, even on HiDPI screens.
      const wideData=buffer('wideLines',wideLines.length*stride*6);
      let written=0;
      for (const [a,b,color,width] of wideLines) {
        const dx=b[0]-a[0],dy=b[1]-a[1];
        const size=Math.hypot(dx,dy);
        if (size<.001) continue;
        const x=dx/size,y=dy/size,half=width/2;
        const xSide=-y*half,ySide=x*half,cap=half*.24;
        const corners=[
          [a[0]+xSide-x*cap,a[1]+ySide-y*cap,a[2]], [a[0]-xSide-x*cap,a[1]-ySide-y*cap,a[2]],
          [b[0]+xSide+x*cap,b[1]+ySide+y*cap,b[2]], [b[0]-xSide+x*cap,b[1]-ySide+y*cap,b[2]]
        ];
        for (const index of [0,1,2,2,1,3]) {
          writeVertex(wideData,written,toView(corners[index],.0035),noNormal,color);
          written+=stride;
        }
      }
      drawArray(wideData.subarray(0,written),gl.TRIANGLES,0);
      gl.depthMask(true);
      if (gl.isContextLost()) return false;
      context.drawImage(surface, 0, 0);
      return true;
    };
  }

  function normal(a,b,c) {
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
    return [uz*vy-uy*vz, ux*vz-uz*vx, uy*vx-ux*vy];
  }

  function writeVertex(data, i, point, normal, color) {
    data[i]=point[0]; data[i+1]=point[1]; data[i+2]=point[2];
    data[i+3]=normal[0]; data[i+4]=normal[1]; data[i+5]=normal[2];
    data[i+6]=color[0]; data[i+7]=color[1]; data[i+8]=color[2]; data[i+9]=color[3];
  }

  function rgba(paint) {
    if (Array.isArray(paint) && paint.length>=3) return [paint[0]/255,paint[1]/255,paint[2]/255,paint[3]??1];
    if (typeof paint==='string') {
      const rgb=paint.match(/^rgba?\(([^)]+)\)$/);
      if (rgb) return rgba(rgb[1].split(',').map(Number));
      if (/^#[a-f\d]{6}(?:[a-f\d]{2})?$/i.test(paint)) {
        const bytes=paint.slice(1).match(/../g).map(hex=>parseInt(hex,16));
        return [bytes[0]/255,bytes[1]/255,bytes[2]/255,(bytes[3]??255)/255];
      }
    }
    return [.84,.71,.62,1];
  }

  function paint(context, scene) {
    if (draw===undefined) {
      try { draw=createRenderer(); } catch { draw=null; }
    }
    if (!draw) return false;
    try { return draw(context,scene); } catch { return false; }
  }
  return {paint};
})();
