'use strict';
const patternPlot=(()=>{
 const pageSizes={Letter:[21.59,27.94],A4:[21,29.7],A0:[84.1,118.9]};
 const cm=72/2.54;
 const fmt=x=>String(+x.toFixed(5));
 const clean=s=>String(s).replaceAll('×','x').replaceAll('·','-').replace(/[^\x20-\x7e]/g,'?');
 const safe=s=>clean(s).replace(/[\\()]/g,'\\$&');
 const colors={cut:'#182b3a',seam:'#aa2949',mark:'#006357',grain:'#394a76',guide:'#777777'};
 const rgb=k=>colors[k].slice(1).match(/../g).map(x=>fmt(parseInt(x,16)/255)).join(' ');
 const key={cut:1,seam:2,mark:3,grain:4,guide:5};
 const closed=p=>[...p,p[0]];
 function drawing(piece,rev=1){
   const q=piece,b=q.bounds,a=[],mid=b.w/2;
   const text=(x,y,s,h=.36,k='cut')=>a.push({x,y,s:clean(s),h,k});
   const line=(k,points)=>a.push({k,points});
   const local=([x,y])=>[x-b.x,y-b.y];
   line('cut',closed(q.cut.map(local)));
   line('seam',closed(q.ps.map(local)));
   if(q.fold!==undefined){
     const [x,y]=local(q.ps[q.fold]),[X,Y]=local(q.ps[(q.fold+1)%q.ps.length]);
     line('mark',[[x,y],[X,Y]]);text(x+.2,Math.max(y,Y)*.72,'FOLD',.36,'mark');
   }
   for(const m of q.marks){
     const points=m.points.map(local);
     line('mark',points);
     if(m.label)text(points[0][0]+.16,points[0][1]-.12,m.label,.29,'mark');
   }
   if(b.h>6&&b.w>2.4){
     const x=mid,y=b.h*.28,z=b.h*.67;
     line('grain',[[x,y],[x,z]]);
     line('grain',[[x-.2,y+.5],[x,y],[x+.2,y+.5]]);
     line('grain',[[x-.2,z-.5],[x,z],[x+.2,z-.5]]);
   }
   const label=q.id+'  '+q.name+'  x'+q.count;
   const extra=q.material+'  '+(q.mode==='pair'?'MIRROR':q.mode==='fold'?'ON FOLD':'SINGLE')+'  R'+rev;
   if(b.w>8&&b.h>5){
     const h=Math.min(.42,(b.w-.8)/Math.max(label.length,extra.length)/.6);
     text(.38,b.h*.76,label,h);text(.38,b.h*.76+h*1.45,extra,h*.86);
   }else text(.18,Math.max(.35,b.h*.55),q.id,.32);
   return a;
 }
 const move=(items,x,y)=>items.map(m=>m.points?{...m,points:m.points.map(([X,Y])=>[x+X,y+Y])}:{...m,x:x+m.x,y:y+m.y});
 function layout(d,width=80){
   const a=[],cells=[];let x=1,y=1,row=0,w=0;
   for(const q of d.pieces){
     const b=q.bounds;
     const cell=Math.max(b.w,6);
     if(x>1&&x+cell+1>width){x=1;y+=row+2;row=0}
     const header=q.id+'  '+q.name+'  x'+q.count+' '+q.mode+' / '+q.material;
     a.push({x,y:y+.4,k:'cut',h:Math.min(.34,cell/header.length/0.63),s:clean(header)},...move(drawing(q,d.p.revision),x,y+1));
     cells.push({id:q.id,x,y,w:b.w,h:b.h+1});
     w=Math.max(w,x+cell+1);x+=cell+1;row=Math.max(row,b.h+1);
   }
   return {a,cells,w,h:y+row+1};
 }
 function svg(a,w,h,scale=1){
   const encode=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+fmt(w*scale)+'cm" height="'+fmt(h*scale)+'cm" viewBox="0 0 '+w+' '+h+'">'+a.map(m=>m.points?
    '<polyline fill="none" stroke="'+colors[m.k]+'" stroke-width="'+(m.k==='cut'?.045:.03)+'" '+(m.k==='seam'?'stroke-dasharray=".25 .15"':'')+' points="'+m.points.map(p=>p.map(fmt).join(',')).join(' ')+'"/>':
    '<text font-family="Arial,sans-serif" fill="'+colors[m.k]+'" x="'+m.x+'" y="'+m.y+'" font-size="'+m.h+'">'+encode(m.s)+'</text>').join('')+'</svg>';
 }
 function dxf({a,h}){
   const out=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES'];
   for(const m of a){
     const layer=m.k.toUpperCase(),ink=key[m.k]===1?7:key[m.k];
     if(m.points)for(let i=1;i<m.points.length;i++){
       const [x,y]=m.points[i-1],[u,v]=m.points[i];
       out.push(0,'LINE',8,layer,62,ink,10,fmt(x*10),20,fmt((h-y)*10),11,fmt(u*10),21,fmt((h-v)*10));
     }else out.push(0,'TEXT',8,layer,10,fmt(10*m.x),20,fmt(10*(h-m.y)),40,fmt(10*m.h),1,clean(m.s));
   }
   return out.concat([0,'ENDSEC',0,'EOF','']).join('\r\n');
 }
 // Native vector PDF, coordinates in physical points, with no DOM scaling.
 function file(pages){
   const objects=['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>','',
     '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
   const refs=[];
   for(const {w,h,body} of pages){
     refs.push((objects.length+1)+' 0 R');
     objects.push('<< /Type /Page /Parent 2 0 R /Resources << /Font << /F 3 0 R >> >> /MediaBox [0 0 '+fmt(w*cm)+' '+fmt(h*cm)+'] /Contents '+(objects.length+2)+' 0 R >>',
       '<< /Length '+body.length+' >>\nstream\n'+body+'endstream');
   }
   objects[1]='<< /Type /Pages /Count '+pages.length+' /Kids ['+refs.join(' ')+'] >>';
   let pdf='%PDF-1.4\n',offsets='';
   objects.forEach((o,i)=>{offsets+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
   const n=objects.length;
   return pdf+'xref\n0 '+(n+1)+'\n0000000000 65535 f \n'+offsets+'trailer\n<< /Size '+(n+1)+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n';
 }
 function page(w,h){
   const p={w,h,body:''},pt=(x,y)=>fmt(x*cm)+' '+fmt((h-y)*cm);
   p.paint=items=>{
     for(const m of items){
       if(m.points){
         p.body+=rgb(m.k)+' RG '+(m.k==='cut'?'0.95':'.65')+' w '+(m.k==='seam'?'[6 4]':'[]')+' 0 d '+
          m.points.map(([x,y],i)=>pt(x,y)+(i?' l':' m')).join(' ')+' S\n';
       }else p.body+='BT '+rgb(m.k)+' rg /F '+fmt(cm*m.h)+' Tf '+pt(m.x,m.y)+' Td ('+safe(m.s)+') Tj ET\n';
     }
   };
   p.text=(x,y,s,height=.4)=>p.paint([{x,y,s,h:height,k:'cut'}]);
   p.line=points=>p.paint([{points,k:'guide'}]);
   p.clip=(x,y,W,H)=>{p.body+='q '+pt(x,y+H)+' '+fmt(W*cm)+' '+fmt(H*cm)+' re W n\n'};
   return p;
 }
 function calibration(size){
   const [w,h]=pageSizes[size]||pageSizes.A4,P=page(w,h);
   P.text(1.8,2.2,'Jessica / Scale check',.72);
   P.text(1.8,3.3,'Print at 100% or Actual Size. Turn off Fit and borderless enlargement.');
   P.text(1.8,4.1,'Measure the square in BOTH directions. Stop if either side differs from 10 cm.');
   P.line([[3,6],[13,6],[13,16],[3,16],[3,6]]);
   P.text(7.4,11,'10 cm',.48);
   for(let i=0;i<=100;i++){
     const t=i%10===0?.4:.15;
     P.line([[3+i/10,16],[3+i/10,16+t]]);P.line([[13,6+i/10],[13+t,6+i/10]]);
   }
   P.text(3,18,'4 inches');P.line([[3,18.7],[3,19.1],[13.16,19.1],[13.16,18.7]]);
   P.text(1.8,21,'Black = cut     Dashed = sew     Green = marks     Blue = grain');
   P.text(1.8,22,'Check piece counts and orientation. Verify the fit on a test garment.');
   return file([P]);
 }
 function pdf(d,size='Letter'){
   if(d.errors.length)throw Error(d.errors.join(' '));
   const large=size==='A0',P=pageSizes[size]||pageSizes.Letter,[w,h]=P;
   const tw=w-2.6,th=h-3.8,stepX=tw-1,stepY=th-1;
   const sheetCount=l=>Math.ceil((l.w-1)/stepX)*Math.ceil((l.h-1)/stepY);
   const candidates=[d,{...d,pieces:[...d.pieces].sort((a,b)=>b.bounds.h-a.bounds.h)}].flatMap(source=>
     Array.from({length:large?3:7},(_,i)=>layout(source,(i+1)*stepX+.99)));
   const l=candidates.sort((a,b)=>sheetCount(a)-sheetCount(b)||a.w*a.h-b.w*b.h)[0];
   const cols=Math.max(1,Math.ceil((l.w-1)/stepX)),rows=Math.max(1,Math.ceil((l.h-1)/stepY));
   if(cols*rows>240)throw Error('More than 240 sheets. Select an individual piece or A0.');
   const pages=[],id=(i,j)=>(i<26?String.fromCharCode(65+i):'C'+(i+1)+'-')+(j+1);
   const title=clean(drafting.styles[d.p.style]||'Draft')+'  /  R'+d.p.revision+'  /  '+(d.p.size||'Custom');
   const map=page(w,h);
   map.text(1.5,2,'Assembly map / '+title,.54);
   map.text(1.5,3,cols+' across x '+rows+' down. Print at 100%. Align matching crosses with 1 cm overlap.');
   map.text(1.5,3.8,'Black cut edge   /   dashed seam   /   green marks   /   blue grain');
   const scale=Math.min((w-4)/(cols*stepX),(h-8)/(rows*stepY));
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const x=2+i*stepX*scale,y=5+j*stepY*scale;
     map.line(closed(drafting.rect(stepX*scale,stepY*scale).map(([u,v])=>[x+u,y+v])));
     map.text(x+.08,y+.34,id(i,j),Math.min(.27,stepX*scale*.36));
   }
   map.paint(l.a.filter(a=>a.points&&a.k==='cut').map(m=>({...m,k:'mark',points:m.points.map(([x,y])=>[2+x*scale,5+y*scale])})));
   map.text(1.5,h-1.7,'Assembly map only. Print and measure the calibration sheet before cutting.');
   pages.push(map);
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const p=page(w,h),ox=i*stepX,oy=j*stepY,ax=1.3,ay=1.9;
     p.text(1.3,1.32,id(i,j)+'   /   '+title+'    '+size+'   100%   '+(j*cols+i+1)+' of '+(cols*rows),.37);
     const cells=l.cells.filter(c=>c.x+c.w>=ox&&c.x<=ox+tw&&c.y+c.h>=oy&&c.y<=oy+th);
     p.text(1.3,h-1.1,'Parts '+(cells.map(c=>c.id).join(' ')||'none')+'   /   Match crosses. Overlap 10 mm.',.32);
     p.clip(ax,ay,tw,th);
     const subset=l.a.filter(m=>{
       if(!m.points)return m.x+m.s.length*m.h>=ox&&m.x<=ox+tw&&m.y>=oy&&m.y-m.h<=oy+th;
       const b=drafting.box(m.points);return b.x+b.w>=ox&&b.x<=ox+tw&&b.y+b.h>=oy&&b.y<=oy+th;
     });
     p.paint(move(subset,ax-ox,ay-oy));p.body+='Q\n';
     p.line(closed(drafting.rect(tw,th).map(([x,y])=>[ax+x,ay+y])));
     for(const x of [ax+.5,ax+tw-.5])for(const y of [ay+.5,ay+th-.5]){
       p.line([[x-.35,y],[x+.35,y]]);p.line([[x,y-.35],[x,y+.35]]);
     }
     pages.push(p);
   }
   return file(pages);
 }
 return {layout,drawing,svg,dxf,pdf,calibration,pageSizes,cm};
})();
