'use strict';
// All geometry is in centimetres. Y points down. The cut contour is a
// variable-width offset of the stitching contour, never the screen image.
const drafting=(()=>{
 const round=x=>+x.toFixed(4),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const sum=ps=>ps.slice(1).reduce((l,p,i)=>l+dist(p,ps[i]),0);
 const area=ps=>ps.reduce((s,[x,y],i)=>{const [a,b]=ps[(i+1)%ps.length];return s+x*b-y*a},0)/2;
 const box=ps=>{
   const X=ps.map(p=>p[0]),Y=ps.map(p=>p[1]),x=Math.min(...X),y=Math.min(...Y);
   return {x,y,w:Math.max(...X)-x,h:Math.max(...Y)-y};
 };
 const rect=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
 const arc=(cx,cy,rx,ry,a,b,n=16)=>Array.from({length:n+1},(_,i)=>{
   const t=a+(b-a)*i/n;return [cx+rx*Math.cos(t),cy+ry*Math.sin(t)];
 });
 const bez=(p,q,r,n=8)=>Array.from({length:n},(_,j)=>{
   const t=(j+1)/n;return p.map((x,i)=>x*(1-t)**2+2*q[i]*t*(1-t)+r[i]*t*t);
 });
 function offset(ps,widths){
   const s=area(ps)>0?1:-1,lines=ps.map(([x,y],i)=>{
     const [a,b]=ps[(i+1)%ps.length],len=Math.hypot(a-x,b-y);
     const nx=s*(b-y)/len,ny=s*(x-a)/len;
     return [nx,ny,nx*x+ny*y+widths[i]];
   });
   return ps.map(([x,y],i)=>{
     const j=(i+ps.length-1)%ps.length,[a,b,c]=lines[j],[d,e,f]=lines[i],det=a*e-b*d;
     if(Math.abs(det)<1e-7)return [x+d*widths[i],y+e*widths[i]];
     return [(c*e-b*f)/det,(a*f-c*d)/det];
   });
 }
 function crossing(p){
   const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   for(let i=0;i<p.length;i++)for(let j=i+2;j<p.length;j++){
     if(i===0&&j===p.length-1)continue;
     const a=p[i],b=p[(i+1)%p.length],c=p[j],d=p[(j+1)%p.length];
     if(cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8)return true;
   }
   return false;
 }
 const styles={
  skirt:'Straight skirt',aline:'A-line skirt',circle:'Circle skirt',top:'Sleeveless shell',dress:'Shift dress',trousers:'Pull-on pants',shorts:'Pull-on shorts',
  shirt:'Box shirt',hoodie:'Hooded pullover',jacket:'Open jacket',coat:'Long coat',vest:'Open waistcoat',robe:'Wrap robe',jumpsuit:'Jumpsuit',leggings:'Leggings',raglan:'Sweatshirt',slip:'Slip dress',
  brief:'Stretch briefs',swim:'One-piece swim shell',leotard:'Leotard shell',crop:'Stretch crop top',mitten:'Mittens',fingerless:'Fingerless gloves',glove:'Fingered gloves',sock:'Sewn stretch socks',stocking:'Knee socks',gaiter:'Leg warmers',slipper:'Soft booties',
  beanie:'Beanie',bucket:'Bucket hat',tote:'Box tote',pouch:'Zip pouch',belt:'Tie belt',apron:'Apron',cushion:'Envelope cushion',curtain:'Curtain',quilt:'Patchwork quilt',cape:'Cape',veil:'Veil'
 };
 const lower=['skirt','aline','circle','trousers','shorts','leggings'];
 const hand=['mitten','glove','fingerless'],feet=['sock','stocking','gaiter','slipper'];
 const upper=['top','dress','shirt','vest','hoodie','jacket','coat','robe','jumpsuit','raglan','slip'];
 const defaults={style:'skirt',height:168,waist:74,hip:98,bust:92,shoulder:39,depth:20,length:60,waistEase:2,hipEase:4,bustEase:6,
   seam:1.5,hem:3,waistSeam:1,zipSeam:2,band:3,overlap:3,zip:20,splitDart:false,dart:2,dartLength:11,dartPosition:48,flare:9,
   neck:8,plunge:9,scye:21,slope:3,waistDrop:41,sleeve:24,arm:30,wrist:16,inseam:75,rise:28,knee:37,ankle:23,
   lengthL:0,lengthR:0,shoulderL:0,shoulderR:0,negative:0,hand:19,palm:10,thumb:6,thumbGirth:7,fingers:[6.5,7.5,7,5.5],
   cuff:6,foot:24,ball:22,instep:23,heel:31,calf:36,head:56,wide:36,tall:38,gusset:8,strap:60,strapWidth:3,
   underbust:78,torso:150,legDrop:10,bridge:7,seat:31,frontRise:28,backRise:33,qty:1,pocketWidth:12,pocketHeight:11,pockets:0,lining:false,changes:{},allow:{},revision:1};
 function draft(raw={}){
  const p={...defaults,...raw},style=p.style,pieces=[],errors=[],warnings=[],checks=[],targets={},pi=Math.PI;
  const fit=1-p.negative/100,waist=(p.waist+p.waistEase)*fit,hip=(p.hip+p.hipEase)*fit,chest=(p.bust+p.bustEase)*fit;
  const sa=p.seam,L=p.length,hm=p.hem,qs=p.qty;
  if(!Number.isInteger(qs)||qs<=0||!Number.isInteger(p.pockets)||p.pockets<0)errors.push('Use whole numbers for quantities.');
  if(!Number.isFinite(waist+hip+chest)||Math.min(waist,hip,chest)<10)errors.push('Check body and grade measurements.');
  function check(name,a,b,ease=0){
    const delta=a-b-ease;checks.push({name,a,b,ease,delta});
    if(!Number.isFinite(delta)||Math.abs(delta)>.25)errors.push(name+' · check seam difference '+round(delta)+' cm.');
  }
  function piece(id,name,points,count=1,mode='single',options={}){
    const {edges={},material='main',marks=[],fold,notes=''}=options;
    const ps=points.map(([x,y],i)=>{const [dx,dy]=p.changes?.[id]?.[i]||[0,0];return [x+dx,y+dy]});
    const widths=ps.map((_,i)=>i===fold?0:Number(p.allow?.[id]?.[i]??edges[i]??sa));
    const invalid=ps.some((a,i)=>!a.every(Number.isFinite)||dist(a,ps[(i+1)%ps.length])<.005)||widths.some(w=>!(w>=0&&w<=12));
    const cut=invalid?ps:offset(ps,widths),bounds=box(cut);
    const fail=invalid||ps.some((point,i)=>ps.slice(i+1).some(other=>dist(point,other)<.001))||cut.some(a=>!a.every(Number.isFinite))||crossing(ps)||crossing(cut)||Math.abs(area(ps))<.2||
      Math.abs(area(cut))+.001<Math.abs(area(ps))||bounds.w>400||bounds.h>500||
      cut.some((a,i)=>dist(a,ps[i])>Math.max(1,...widths)*5);
    if(fail)errors.push(id+' · invalid outline or offset. Check points, seam widths and corners.');
    if(mode==='pair'&&count%2)errors.push(id+' needs both sides of the pair.');
    const item={id,name,ps,cut:fail?ps:cut,widths,material,marks,fold,mode,count:count*qs,notes,bounds:fail?box(ps):bounds};
    if(fold!=null){
      const a=ps[fold],b=ps[(fold+1)%ps.length];
      if(Math.abs(a[0]-b[0])>.001)errors.push(id+' · restore a straight grain-aligned fold.');
    }
    pieces.push(item);return item;
  }
  const strip=(id,name,w,l,n=1,opt={})=>piece(id,name,rect(w,l),n,'single',opt);
  const line=(a,b,label='')=>({points:[a,b],label});
  function band(run,elastic=false){
    const end=elastic?0:p.overlap,len=run+end,b=p.band;
    const B=strip('W','Waistband',b*2,len,1,{marks:[line([b,0],[b,len],'Fold'),...([.25,.5,.75,1].filter(t=>t<1||end).map(t=>line([0,run*t],[b*2,run*t],t===1?'Overlap':'')))]});
    if(!elastic)strip('I','Band interfacing',b,len,1,{material:'interfacing',edges:{0:0,1:0,2:0,3:0}});
    check('Waist to band',run,dist(B.ps[1],B.ps[2])-end);targets.waist=run;
  }
  function skirt(){
    const H=hip/4,waistQ=waist/4,D=p.depth,flare=style==='aline'?p.flare:0;
    const dart=p.dart,top=waistQ+dart;
    if(D>=L-2||p.dartLength>=D||top<=dart+4||top>H+3)errors.push('Review hip depth, dart length and waist shaping.');
    if(p.zip>=L-2)errors.push('The zipper must end above the hem.');
    const front=[[0,0],[top,0],...bez([top,0],[H,D*.28],[H,D]),[H+flare,L],[0,L]];
    const last=front.length-1;
    const half=(back)=>{
      const id=back?'B':'F',center=top*p.dartPosition/100,dl=p.dartLength*(back?1:.83),m=[];
      if(center-dart/2<1||center+dart/2>top-1)errors.push('Move the dart inside the panel.');
      if(dart){
        const centers=p.splitDart?[center-top*.115,center+top*.115]:[center],take=dart/centers.length;
        if(centers[0]-take/2<1||centers.at(-1)+take/2>top-1||centers.length===2&&take+.8>centers[1]-centers[0])errors.push('Review spacing between darts and seam edges.');
        for(const x of centers)m.push({points:[[x-take/2,0],[x,dl],[x+take/2,0]],label:'Dart '+round(take)});
      }
      if(back)m.push(line([0,p.zip],[2,p.zip],'Zip stop'));
      m.push(line([0,D],[H,D],'Hip'),line([H-1,D],[H+.3,D]));
      const q=piece(id,back?'Back':'Front',front,back?2:1,back?'pair':'fold',
        {edges:{0:p.waistSeam,[last-1]:hm,[last]:p.zipSeam},fold:back?undefined:last,marks:m});
      if(p.lining){
        const lining=q.ps.map(([x,y],i)=>[x,i>=last-1?y-2:y]);
        piece(id+'L',q.name+' lining',lining,back?2:1,q.mode,{material:'lining',edges:{0:p.waistSeam,[last-1]:1.5,[last]:p.zipSeam},fold:q.fold,marks:m});
      }
      return q;
    };
    const f=half(false),b=half(true);
    check('Side seams',sum(f.ps.slice(1,-1)),sum(b.ps.slice(1,-1)));
    const sewn=2*(dist(f.ps[0],f.ps[1])+dist(b.ps[0],b.ps[1])-2*dart);
    check('Closed darts to target',sewn,waist);
    band(sewn);targets.hip=hip;
    if(style==='skirt'&&L>60)warnings.push('Test walking stride. Add a walking slit on the toile if needed.');
  }
  function circleSkirt(cape){
    const opening=cape?p.head+4:waist,r=opening/(2*pi),outer=r+L;
    const shape=[...arc(0,0,outer,outer,0,pi/2,32),...arc(0,0,r,r,pi/2,0,32)];
    const edges=Object.fromEntries(shape.map((_,i)=>[i,i<32?hm:i>32&&i<65?p.waistSeam:sa]));
    piece('Q',cape?'Cape quarter':'Skirt quarter',shape,4,'pair',{edges});
    if(!cape)band(opening);
    warnings.push('Hang the bias sections before marking the final hem. Use a narrow finish on the curve.');
  }
  function bodice(){
    const open=['vest','jacket','coat','robe','shirt'].includes(style);
    const loose=['coat','robe','jacket','hoodie','raglan'].includes(style);
    const dress=style==='dress'||style==='slip',W=chest/4+(loose?1.5:0),end=style==='jumpsuit'?p.waistDrop:L;
    const A=p.scye,N=p.neck,R=p.shoulder/2,S=p.slope;
    const half=back=>{
      const drop=back?2.5:p.plunge;
      const cf=!back&&open,ext=cf?(p.overlap):0;
      const neck=[[0,drop],...bez([0,drop],[N,drop],[N,0])];
      const armhole=[[R,S],...bez([R,S],[R-2,A],[W,A])];
      const hemWidth=style==='jumpsuit'?Math.max(waist,hip+2)/4:dress?hip/4+p.flare:Math.max(hip/4,W);
      const pts=[...neck,...armhole,...(dress?[[Math.max(waist/4,W*.88),p.waistDrop],[hip/4,p.waistDrop+p.depth]]:[]),[hemWidth,end],[0,end]];
      const last=pts.length-1;
      const item=piece(back?'B':'F',back?'Back':'Front',pts,cf?2:1,cf?'pair':'fold',
        {fold:cf?undefined:last,edges:{[last]:sa+ext,[last-1]:style==='jumpsuit'?sa:hm},marks:[line([W-1,A],[W,A],'Underarm'),...(cf?[line([0,drop],[0,end],'CF')]:[])]});
      return {item,arm:sum(item.ps.slice(9,18)),neck:sum(item.ps.slice(0,9))};
    };
    const f=half(false),b=half(true);
    const edge=(x,i)=>dist(x.item.ps[i],x.item.ps[i+1]);
    check('Shoulder',edge(f,8),edge(b,8));check('Side seams',sum(f.item.ps.slice(17,-1)),sum(b.item.ps.slice(17,-1)));
    targets.bust=W*4;
    if(p.sleeve>0&&!['top','slip','vest'].includes(style)){
      const half=(p.arm+6)/2,run=f.arm+b.arm;
      let lo=.5,hi=35;
      const cap=h=>arc(half,h,half,h,pi,2*pi,24);
      for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(sum(cap(mid))<run+1)lo=mid;else hi=mid}
      const l=p.sleeve,w=l>38?(p.wrist+6)/2:half;
      if(l<hi+2)errors.push('Increase sleeve length or reduce cap height.');
      const sl=piece('S','Sleeve',[...cap(hi),[half+w,l],[half-w,l]],2,'pair',{edges:{25:hm},marks:[line([half,0],[half,1.2],'Cap')]});
      check('Cap to armhole',sum(sl.ps.slice(0,25)),run,1);
    }
    const neckline=2*(f.neck+b.neck);
    if(style==='hoodie')piece('HD','Hood',[[0,0],[neckline/2,0],[neckline/2,32],...bez([neckline/2,32],[0,42],[0,27])],2,'pair');
    else strip('N','Neck binding',3,neckline+2,1,{notes:'Check neckline stretch'});
    if(style==='robe')strip('RP','Wrap extensions',9,end-p.plunge,2);
    if(open)strip('PL','Front facing strip',5,end-p.plunge,2);
    if(style==='robe')strip('T','Sash',9,p.waist+80);
    warnings.push('Basic shell. Check bust shaping, head entry, neckline finish and hem on a toile. Style details need a separate draft.');
  }
  function trousers(){
    const knit=style==='leggings',R=p.rise,I=style==='shorts'?Math.min(p.inseam,24):p.inseam,
      waistCut=knit?waist:Math.max(waist,hip+2),k=knit?p.knee*fit/4:(p.knee+12)/4,
      bottom=style==='shorts'?k+3:knit?p.ankle*fit/4:k;
    const half=back=>{
      const W=hip/4, crotch=W+(back?hip*.10:hip*.05);
      // Walk the rise-to-knee run against the front before adding allowance.
      const dx=W*.55+k;
      const square=(I/2)**2+(W+hip*.05-dx)**2-(crotch-dx)**2;
      if(square<=0)errors.push('Increase inseam for the selected crotch extension.');
      const join=R+I/2-Math.sqrt(Math.max(0,square));
      const points=[[0,0],[waistCut/4,0],[W,R*.65],...bez([W,R*.65],[W,join],[crotch,join]),[W*.55+k,R+I*.5],[W*.55+bottom,R+I],[W*.55-bottom,R+I],[W*.55-k,R+I*.5],[0,R]];
      return piece(back?'TB':'TF',back?'Back leg':'Front leg',points,2,'pair',{edges:{0:p.waistSeam,12:hm},marks:[line([0,R],[W,R],'Rise')]});
    };
    const f=half(false),b=half(true);if(style!=='jumpsuit')band(waistCut,true);
    check('Leg outseams',sum(f.ps.slice(13)),sum(b.ps.slice(13)));
    check('Inseams',sum(f.ps.slice(10,13)),sum(b.ps.slice(10,13)),0);
    targets.hip=hip;
    warnings.push('Fit the crotch curve, seat and elastic length on a test pair. Check heel passage before cutting.');
  }

  function hands(){
    const c=p.cuff;
    for(const [side,add] of [['L',p.lengthL],['R',p.lengthR]]){
      const sideData=p.sides?.[side]||{};
      const W=(sideData.hand||p.hand)*fit/2,T=(sideData.thumbGirth||p.thumbGirth)*fit/2,l=sideData.palm||p.palm,base=l+c;
      const finger=p.fingers.map((x,i)=>sideData['f'+i]||x+add),fingered=style==='glove';
      let top;
      if(fingered){
        const breadth=W/4;
        top=[[0,0],[W,0]];
        // Separate finger panels avoid overlapping seam allowances in the webs.
        finger.forEach((len,i)=>{
          const r=breadth/2;
          const tube=[...arc(r,r,r,r,pi,2*pi,12),[breadth,len],[0,len]];
          piece(side+'F'+(i+1),['Index','Middle','Ring','Little'][i]+' finger '+side,tube,2,'pair');
          if(i<3)strip(side+'G'+(i+1),'Web gusset '+(i+1),breadth*.55,len+finger[i+1],1,{marks:[line([0,len],[breadth*.55,len],'Web')]});
        });
      }else if(style==='mitten')top=arc(W/2,-Math.max(...finger)+W*.5,W/2,W*.5,pi,2*pi);
      else top=[[0,0],[W,0]];
      const m=[line([0,l],[W,l],'Wrist')],slot=l*.43;
      if(fingered)for(let n=1;n<=3;n++)m.push(line([n*W/4,0],[n*W/4,1],''));
      const shell=[...top,[W,base],[0,base]];
      piece(side+'H',side+' hand',shell,2,'pair',{edges:{[shell.length-2]:1},marks:[...m,line([W,slot],[W,slot+T],'Thumb gap')],notes:'Mirror for palm and back'});
      if(style!=='fingerless'){
        const thumb=[...arc(T/2,-p.thumb+T/2,T/2,T/2,pi,2*pi),[T,0],[0,0]];
        piece(side+'T',side+' thumb',thumb,2,'pair');
      }
    }
    warnings.push('Test hand block. Mark the thumb opening on the inside edge. Baste the webs before trimming. Use a small tested seam allowance.');
  }
  function footwear(){
    const C=p.cuff,ank=p.ankle*fit,top=p.calf*fit;
    if(style==='gaiter'){piece('G','Gaiter',[[0,0],[top,0],[(top+ank)/2,L],[(top-ank)/2,L]],2,'single',{edges:{0:2,2:2}});return}
    for(const [s,a] of [['L',p.lengthL],['R',p.lengthR]]){
      const one=p.sides?.[s]||{},length=(one.foot||p.foot+a)*fit;
      const ank=(one.ankle||p.ankle)*fit,ball=(one.ball||p.ball)*fit/2,instep=(one.instep||p.instep)*fit/2,top=(one.calf||p.calf)*fit;
      const mid=instep/2,z=length-ank/4;
      const toe=arc(mid,ball/2,ball/2,ball/2,pi,2*pi);
      const body=[...toe,[instep,length*.58],[mid+ank/4,z]];
      const root=[[mid-ank/4,z],[0,length*.58]];
      const heel=arc(mid,z,ank/4,ank/4,0,pi);
      const sole=piece(s+'S',s+' sole',[...body.slice(0,-1),...heel,...root.slice(1)],1,'single',{marks:[line([0,length*.58],[instep,length*.58],'Ball')]});
      const vamp=piece(s+'U',s+' upper',[...body,...root],1);
      const opening=dist(vamp.ps[18],vamp.ps[19])+sum(sole.ps.slice(18,35));
      const long=style==='stocking';
      const cuffTop=long?top:ank,dx=(cuffTop-opening)/2;
      const cuff=piece(s+'C',s+' cuff',[[0,0],[cuffTop,0],[dx+opening,C],[dx,C]],1,'single',{edges:{0:1.5}});
      check(s+' cuff to opening',dist(cuff.ps[2],cuff.ps[3]),opening);
      check(s+' cuff sides',dist(cuff.ps[1],cuff.ps[2]),dist(cuff.ps[0],cuff.ps[3]));
      check(s+' upper to sole',sum(sole.ps.slice(0,19)),sum(vamp.ps.slice(0,19)));
      if(opening*(1+(p.stretch||0)/100)<(one.heel||p.heel))warnings.push(s+' · test opening stretch over the heel.');
    }
    warnings.push('Soft two-panel foot block with joined cuff. Test heel entry, toe room and seam comfort in the actual fabric.');
  }
  function stretchShell(){
    const brief=style==='brief',crop=style==='crop',under=p.underbust*fit/4;
    const w=waist/4,h=hip/4,g=p.bridge/2;
    if(!brief&&p.scye>=p.waistDrop-2)errors.push('Check armhole depth and waist length.');
    if(!crop&&(p.legDrop>=Math.min(p.frontRise,p.backRise)-3||g<1||g>=w))errors.push('Check leg depth, rise and gusset width.');
    const total=p.frontRise+p.backRise+2*p.waistDrop;
    const drop=(p.torso-p.frontRise-p.backRise)/2;
    if(!brief&&!crop&&(drop<=p.scye+2||drop<22))errors.push('Check torso loop, rises and armhole depth.');
    const half=back=>{
      const A=p.scye,N=p.neck,R=p.shoulder/2-2,S=p.slope,neck=back?p.plunge*.8:p.plunge,W=chest/4;
      const y=brief?0:crop?p.waistDrop:drop;
      const start=brief?[[0,0],[w,0]]:[[0,neck],...bez([0,neck],[N,neck],[N,0]),[R,S],...bez([R,S],[R-3,A],[W,A]),[crop?under:w,y]];
      const side=start.length-1;
      const bottom=back?p.backRise:p.frontRise;
      const leg=[h,y+p.legDrop];
      const pts=crop?[...start,[0,y]]:[...start,leg,...bez(leg,back?[h*.85,y+bottom-1]:[g+1,y+p.legDrop+1],[g,y+bottom]),[0,y+bottom]];
      const marks=brief?[]:[line([0,y],[crop?under:w,y],crop?'Band':'Waist')];
      const q=piece(back?'B':'F',back?'Back':'Front',pts,1,'fold',{fold:pts.length-1,marks});
      if(style==='swim'||p.lining)piece(back?'BL':'FL',q.name+' lining',pts,1,'fold',{fold:pts.length-1,marks,material:'lining'});
      return {q,side,run:crop?0:sum(pts.slice(side+1,-1))};
    };
    const f=half(false),b=half(true);
    const edge=(o,i)=>dist(o.q.ps[i],o.q.ps[i+1]);
    if(!brief){
      check('Shoulder joins',edge(f,8),edge(b,8));targets.bust=chest;
      check('Side body',edge(f,17),edge(b,17));
    }
    if(crop){
      strip('RB','Folded lower band',p.underbust*fit,p.band*2);targets.underbust=under*4;
      check('Underbust edge',2*(edge(f,18)+edge(b,18)),under*4);
    }else{
      check('Lower sides',edge(f,f.side),edge(b,b.side));
      check('Crotch',edge(f,f.q.ps.length-3),edge(b,b.q.ps.length-3));
      targets.waist=waist;targets.hip=hip;targets.leg=f.run+b.run;
      if(!brief)targets.torso=total+2*(drop-p.waistDrop);
      if(brief)strip('GW','Gusset shield',p.bridge,13,1,{material:'lining'});
    }
    warnings.push('Four-way stretch trial. Check torso loop, coverage, wet opacity, entry and elastic recovery. Fit all openings before binding. No cup support is assumed.');
  }
  function accessory(){
    const W=p.wide,H=p.tall,D=p.gusset;
    if((style==='quilt'||style==='tote'||style==='pouch')&&D<=0){errors.push('Set a positive gusset or patch size.');return}
    if(style==='apron'){
      piece('A','Apron on fold',[[0,0],[W*.24,0],...bez([W*.24,0],[W*.24,H*.27],[W/2,H*.27]),[W/2,H],[0,H]],1,'fold',{fold:11});
      strip('N','Neck strap',p.strapWidth*2,p.strap);strip('T','Waist ties',p.strapWidth*2,p.strap,2);
    }else if(style==='belt')strip('BL','Belt',p.strapWidth*2,p.waist+2*p.strap);
    else if(style==='tote'||style==='pouch'){
      strip('A','Side',W,H,2);strip('G','Base and sides',D,W+2*H,1,{marks:[line([0,H],[D,H]),line([0,H+W],[D,H+W])]});
      if(style==='tote')strip('T','Handles',p.strapWidth*2,p.strap,2);
      if(p.lining){strip('AL','Side lining',W,H,2,{material:'lining'});strip('GL','Gusset lining',D,W+2*H,1,{material:'lining'})}
    }else if(style==='cushion'){
      strip('A','Front',W,H);strip('B','Envelope back',W,H*.63,2,{edges:{2:hm}});
    }else if(style==='quilt'){
      strip('Q','Patchwork square',D,D,Math.ceil(W/D)*Math.ceil(H/D));
      strip('B','Backing',Math.ceil(W/D)*D+8,Math.ceil(H/D)*D+8,1,{material:'lining'});
    }else if(style==='bucket'){
      const r=(p.head+1)/(2*pi);
      piece('C','Crown',arc(r,r,r,r,0,pi*2*47/48,47));
      strip('H','Hat band',p.head+1,9);
      const R=r+p.gusset;
      piece('R','Half brim',[...arc(0,0,R,R,0,pi,36),...arc(0,0,r,r,pi,0,36)],4,'pair');
    }else if(style==='beanie'){
      const half=p.head*fit/4;
      piece('C','Crown segment',[[0,L],[0,L*.45],...bez([0,L*.45],[0,L*.05],[half/2,0]),...bez([half/2,0],[half,L*.05],[half,L*.45]),[half,L]],4,'single');
      strip('R','Folded band',p.head*fit,p.cuff*2);
    }else strip('P',style==='veil'?'Veil':'Curtain',W,H,1,{edges:{0:p.cuff,2:hm}});
  }
  if(['skirt','aline'].includes(style))skirt();
  else if(style==='circle'||style==='cape')circleSkirt(style==='cape');
  else if(upper.includes(style)){bodice();if(style==='jumpsuit')trousers()}
  else if(['shorts','trousers','leggings'].includes(style))trousers();
  else if(hand.includes(style))hands();
  else if(feet.includes(style))footwear();
  else if(['brief','swim','leotard','crop'].includes(style))stretchShell();
  else accessory();
  if(p.pockets)strip('P1','Patch pocket',p.pocketWidth,p.pocketHeight,p.pockets,{edges:{0:3,1:1,2:1,3:1},
    marks:[line([-1,-2],[p.pocketWidth+1,-2],'Turn 1 cm'),line([0,0],[p.pocketWidth,0],'Top')]});
  for(const add of p.extra||[])piece(add.id,add.name,add.points,add.quantity,add.mode||'single',{material:add.material||'main',marks:add.marks||[]});
  if(Object.keys(p.changes).length)warnings.push('Edited points. Check internal marks, paired seams and grain before cutting.');
  if(p.negative>0)warnings.push('Negative ease applied. Confirm recovery, opening size and seam stretch on a swatch.');
  if(!pieces.length||pieces.some(x=>!Number.isInteger(x.count)||x.count<1||x.count>400))errors.push('Check quantities. Limit each part to 400 copies.');
  return {p,pieces,errors,warnings,checks,targets};
 }
 function rows(d){
  return d.pieces.map(q=>({name:q.id+' · '+q.name,material:q.material,quantity:q.count,mode:q.mode,width:+(Math.ceil(q.bounds.w*100)/100).toFixed(2),length:+(Math.ceil(q.bounds.h*100)/100).toFixed(2)}));
 }
 return {draft,rows,defaults,styles,hand,feet,upper,lower,dist,box,sum,area,offset,crossing,round,rect};
})();
