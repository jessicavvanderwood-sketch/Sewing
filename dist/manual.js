'use strict';
const visualOrders=(()=>{
const defs="<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\"><defs>\n<pattern id=\"wrong\" width=\"8\" height=\"8\" patternUnits=\"userSpaceOnUse\"><rect width=\"8\" height=\"8\" fill=\"#e3f1ed\"/><path d=\"M-2 2L2 -2 M0 8L8 0 M6 10L10 6\" stroke=\"#a1cec7\" stroke-width=\"1.2\"/></pattern>\n<pattern id=\"right\" width=\"8\" height=\"8\" patternUnits=\"userSpaceOnUse\"><rect width=\"8\" height=\"8\" fill=\"#78c3ba\"/><path d=\"M0 2H8M4 0V8\" opacity=\".27\" stroke=\"#e0f3e8\" stroke-width=\".7\"/></pattern>\n<marker id=\"arrow\" markerWidth=\"6\" markerHeight=\"6\" refX=\"4.8\" refY=\"3\" orient=\"auto\"><path d=\"M0 0L6 3L0 6L1.5 3Z\" fill=\"#006658\"/></marker>\n<marker id=\"sew\" markerWidth=\"5\" markerHeight=\"5\" refX=\"4.5\" refY=\"2.5\" orient=\"auto\"><path d=\"M0 0L5 2.5L0 5Z\" fill=\"#b3310b\"/></marker>\n</defs></svg>";
const ink='#1c3041',teal='#006658',hot='#b3310b',pale='#d6e8f0',purple='#814f93',wrong='url(#wrong)',right='url(#right)';
const path=(d,fill='none',stroke=ink,w=2,more='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+more+'/>';
const rect=(x,y,w,h,fill,stroke=ink,sw=2,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" rx="'+r+'"/>';
const label=(x,y,t,size=14,color=ink,alignment='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+alignment+'" fill="'+color+'" font-size="'+size+'">'+t+'</text>';
const circle=(x,y,r,fill='#fff',stroke=ink,w=1.8)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const dash=(d,col=teal,w=1.8,ds='5 5')=>path(d,'none',col,w,'stroke-dasharray="'+ds+'"');
const arrow=d=>path(d,'none',teal,3.2,'marker-end="url(#arrow)"');
const seam=d=>dash(d,hot,2.6,'5 4');
const sew=d=>path(d,'none',hot,2.5,'marker-end="url(#sew)"');
const tick=(x,y)=>circle(x,y,11,teal,teal)+path('M'+(x-5)+' '+y+'l4 4 7 -8','none','white',2.5);
const dim=(a,b,y,t)=>path('M'+a+' '+y+'H'+b+' M'+a+' '+(y-5)+'v10 M'+b+' '+(y-5)+'v10','none',ink,1.3)+label((a+b)/2,y-6,t);
const vdim=(x,a,b,t)=>path('M'+x+' '+a+'V'+b+' M'+(x-5)+' '+a+'h10 M'+(x-5)+' '+b+'h10','none',ink,1.3)+'<g transform="translate('+(x-7)+' '+((a+b)/2)+') rotate(-90)">'+label(0,0,t)+'</g>';
const panel=()=>path('M42 33L112 12Q112 43 155 43V210H17V98Q49 88 42 33Z',pale)+path('M142 45V210','none','#557b94',1.4)+dash('M149 44V210','#557b94',1.3,'4 4');
const prior=d=>dash(d,'#38686d',1.6,'3 4');
const pocket=(x,y,w,h)=>rect(x,y,w,h,right)+prior('M'+x+' '+(y+h*.168)+'h'+w);
const tag=(x,y,t)=>rect(x-20,y-12,40,24,'white',ink,1.4,5)+label(x,y+5,t,14);
const fronts=()=>panel()+'<g transform="translate(320 0) scale(-1 1)">'+panel()+'</g>';
const figs=[];

figs.push(
 rect(91,45,154,165,'#c8e7df')+rect(76,35,154,165,wrong)+dim(76,230,25,'14 cm')+vdim(64,35,200,'15 cm')+
 dash('M76 46H230M76 68H230M87 68V189H219V68')+tag(153,126,'P1')+label(271,58,'× 2',21)+
 path('M198 102V163m-5 -54 5 -7 5 7m-10 47 5 7 5 -7','none',ink,1.4)+label(153,221,'WRONG SIDE UP',12,teal)
);
figs.push(
 rect(12,73,124,124,wrong)+rect(12,73,124,10,right)+dash('M12 102H136')+arrow('M64 34C39 34 39 61 62 75')+
 label(99,51,'1 cm',16)+arrow('M144 132h30')+
 rect(184,93,124,104,wrong)+rect(184,93,124,20,right)+arrow('M230 53C205 53 206 86 230 102')+label(269,70,'2 cm',16)+
 label(74,217,'FIRST TURN',12,teal)+label(246,217,'SECOND TURN',12,teal)
);
figs.push(
 rect(23,57,193,152,wrong)+rect(23,57,193,28,right)+seam('M24 81H215')+
 sew('M53 103H133')+label(97,123,'STITCH',12,hot)+
 circle(188,82,14,'none',ink,1.5)+path('M197 70L229 40 M200 92L228 105','none',ink,1.5)+
 circle(256,73,48,'#fff')+rect(222,54,68,39,right,ink,1.4)+seam('M224 81H289')+
 path('M256 82V146H279','none',ink,1.5)+label(265,166,'2 mm',16)+label(118,34,'POCKET ONLY',13,teal)
);
figs.push(
 rect(65,30,190,174,wrong)+rect(65,30,190,32,right)+prior('M66 58H254')+rect(65,30,16,174,right)+rect(239,30,16,174,right)+
 rect(65,188,190,16,right)+path('M65 204l16 -16 M255 204l-16 -16','none',ink,1.5)+
 arrow('M21 94Q37 70 72 98')+arrow('M300 94Q281 71 249 98')+arrow('M136 224Q115 216 143 197')+
 label(34,124,'1 cm')+label(285,124,'1 cm')+label(183,222,'1 cm')+dim(82,113+125,118,'12 cm')+label(158,156,'11 cm deep',15)
);
figs.push(
 panel()+dash('M11 12H179M11 116H175','#547284',1.5)+vdim(25,12,116,'20 cm')+
 rect(56,116,62,57,'none',teal,1.6)+dash('M56 116h62v57H56Z',teal,2,'3 4')+
 path('M118 115V93 M149 115V93','none',ink,1)+dim(118,149,97,'6 cm')+path('M150 191H195','none',ink,1.6)+
 label(203,196,'Center front',13,ink,'start')+label(188,17,'Shoulder line',13,ink,'start')+
 pocket(219,87,62,57)+tag(250,63,'P1')+arrow('M209 116 Q164 127 124 140')+tag(85,196,'F1')
);
figs.push(
 fronts()+pocket(56,116,62,57)+pocket(202,116,62,57)+
 dash('M61 119V168H113V119M207 119V168H259V119',purple,3,'1 5')+
 dash('M34 116H286',ink,1.4,'8 5')+arrow('M85 78V109')+arrow('M233 78V109')+
 tag(86,194,'F1')+tag(232,194,'F2')+rect(102,48,116,24,'#fff','none',0,6)+label(160,65,'MATCH TOPS',13,teal)
);
figs.push(
 rect(13,15,294,197,pale,'none')+pocket(60,46,176,151)+seam('M64 49V193H232V49')+
 path('M61 49L74 61M221 61L235 49','none',hot,3.2)+
 sew('M49 88V149')+sew('M108 204H183')+sew('M247 156V94')+
 label(149,34,'LEAVE OPEN',14,teal)+circle(64,50,5,hot,hot)+circle(232,50,5,'white',hot,2.5)+
 label(37,41,'Start',12,hot)+label(268,41,'End',12,hot)+label(149,129,'2 mm',19,hot)+label(149,149,'from edge',13,ink)+
 path('M150 156V191m-4 -6 4 6 4 -6','none',hot,1.6)+tick(274,186)
);
figs.push(
 fronts()+pocket(56,116,62,57)+pocket(202,116,62,57)+
 prior('M59 118V170H115V118M205 118V170H261V118')+
 path('M69 115l-4 -28 32 -5 4 33Z M220 115l4 -32 31 4 -3 28Z','#fff',ink,1.5)+
 arrow('M82 65v33')+arrow('M240 65v33')+
 tick(87,192)+tick(232,192)+dash('M119 116H201',teal,1.5)+rect(133,90,54,21,'#fff','none',0,5)+label(160,105,'LEVEL',12,teal)
);
const steps=[
 ['Cut both pockets','Keep grain parallel to the sides.','Cut two matching rectangles with the length on grain. The dashed lines mark folds.','Both pieces measure 14 × 15 cm, including turns.'],
 ['Turn the top','Press 1 cm, then 2 cm to the back.','Fold the raw top edge to the wrong side by 1 cm. Press. Turn the folded edge another 2 cm and press again.','No raw edge shows inside the top band.'],
 ['Secure the band','Sew 2 mm from the inner fold.','Keep the shirt separate. Stitch through the pocket and its folded band only. Secure the thread ends.','The whole inner fold is caught without puckers.'],
 ['Press three edges','Turn both sides and the bottom in.','Fold each side 1 cm to the wrong side. Press the bottom up 1 cm. Use a 12 × 11 cm card as a pressing template and remove it.','The finished outline is square at the corners.'],
 ['Place the pocket','Mark on the shirt’s right side.','On the flat shirt front, measure from the confirmed shoulder line to the pocket top and from center front to the inner edge. Use your fitting marks.','The pocket sits clear of the button band.'],
 ['Match the pair','Mirror on F2. Baste three sides.','Lay the pocket wrong side against the front’s right side. Match the two fronts at the shoulders and center line. Baste just inside each U, away from the permanent stitches.','Both mouths are level and open.'],
 ['Stitch the U','Pivot twice. Reinforce both ends.','Stitch 2 mm inside the two sides and bottom. Pause at each lower corner with the needle down and pivot the fabric. Secure each opening end with a short reinforcement.','No attachment stitching crosses the mouth.'],
 ['Check both pockets','Remove basting. Check access.','Remove temporary stitches. Slide a small card into each opening. Compare height and inspect the underside before joining the shirt fronts to the rest of the garment.','Both openings work and the fronts lie flat.']
];

 const svg=(title,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 234" role="img" aria-label="'+escape(title)+'">'+body+'</svg>';
 function pocketGuide(i,p){
   const w=Number(p.pocketWidth)||12,h=Number(p.pocketHeight)||11;
   const custom=s=>s.replace('14 × 15',(+w+2)+' × '+(+h+4)).replace('12 × 11',w+' × '+h);
   const drawn=figs[i].replace('14 cm',w+2+' cm').replace('15 cm',h+4+' cm').replace('12 cm',w+' cm').replace('11 cm',h+' cm')
     .replace('20 cm',p.pocketDown?Number(p.pocketDown)+' cm':'mark').replace('6 cm',p.pocketAcross?Number(p.pocketAcross)+' cm':'mark');
   const [title,short,text,check]=steps[i].map(custom);
   return {title,short,text,check,html:svg(title,drawn)};
 }
 function instructions(d){
   const p=d.p,s=p.style,result=[],ids=d.pieces.map(q=>q.id);
   function add(title,text,parts='',id='seam',art='',check=''){
     result.push({title,text,parts:parts.split(' ').filter(k=>ids.includes(k)),id,art,check});
   }
   add('Check scale & fit','Print the calibration sheet at actual size. Measure 10 cm both ways. Compare the sewing lines with a well-fitting sample. Make the first version in test fabric.','','measure','scale','Both sides of the printed square measure 10 cm.');
   add('Test the seam','Sew and press a scrap with the planned number of layers. Stretch and wash it before committing.','','seam','test','No skips, puckering or seam failure.');
   add('Cut on grain','Check right sides, folded edges and mirrored pairs against the parts tray. Cut on the outside solid outline. Allowances are included.',ids.join(' '),'cut','pieces','Check the material and quantity of every part before cutting.');
   add('Transfer marks','Transfer marks to the wrong side. Mark pairs together without cutting through the sewing line.',ids.slice(0,2).join(' '),'cut','marks');
   if(p.support)add('Test support','Measure the fitted edge. Baste a compatible stay or elastic on the wrong side. Test movement and dressing before securing.','F B W','layer','test','Recheck movement and comfort.');
   const basic=['aline','skirt'].includes(s);
   if(basic&&p.dart){
     add('Match dart legs','Fold each panel right sides together through the center of each dart. Match legs and pin across the marks.','F B','darts','fold','Both dart legs begin at the same level.');
     add('Sew to the point','Sew from the waist to the tip. Shorten the last stitches and tie thread tails. Press toward center over a curved surface.','F B','darts','dart','Smooth point without a tuck.');
   }
   if(p.pockets===2&&['shirt','jacket','coat','vest','robe'].includes(s))steps.forEach(([title,,text,check],i)=>add(title,pocketGuide(i,p).text,'P1 F','pocketPatch','patch'+i,pocketGuide(i,p).check));
   else if(p.pockets)add('Prepare patch pockets','Turn top 1 cm then 2 cm. Stitch the band. Press other edges 1 cm in. Pin at fitting marks and sew a U leaving the top open. Reinforce both ends.','P1 F','pocketPatch','marks');
   if(basic||s==='circle'){
     const back=basic?'B':'Q',all=basic?'F B':'Q';
     add('Mark back opening',basic?'Mark '+p.zip+' cm from the waist seam on the center back edges. Finish the raw edges separately.':'Designate a back seam. Mark the zipper length and finish both raw edges.',back,'zipper','zip','Align waist seams and opening stops.');
     add('Set the zipper','With the slider open, sew each tape to its matching back edge with coils on the marked seam line. Close the zip to compare waist levels.',back,'zipper','zip','Zip runs freely and the top edges align.');
     add('Close center back','Match right sides. Start just above the end of the zipper stitching and sew down to the hem. Press open.',back,'seam','center');
     add('Baste the sides','Right sides together, match waist, hip and hem. Baste remaining panel seams along the dashed lines.',all,'seam','join');
     add('Check the fit','Try on with a temporary waist stay. Sit, walk and bend. Mark adjustments on both the sample and the paper pattern.',all,'fit','pieces','No drag lines. Waist stays level. Check stride before trimming.');
     add('Sew the sides','Sew on the fitted lines, finish raw edges and press seams open.',all,'seam','join');
     if(p.lining){
       add('Assemble lining','Sew the lining darts, side seams and back seam below the zipper opening. Finish its hem with a narrow turn.','FL BL','layer','join');
       add('Nest the lining','Wrong sides together, match waist and seam lines. Baste along the waist. Turn back and slipstitch lining to the zip tapes clear of the teeth.','FL BL B','layer','test');
     }
     add('Stabilize the band','Test the fusible on scrap. Apply I to the wrong side of one half of W following the supplier settings. Press a lengthwise center fold.','I W','press','band');
     add('Join the waist','Match W and the skirt right sides together at the seam lines. Leave the marked overlap at the opening. Sew the waist. Grade the allowances. Press toward the band.','W '+all,'band','band','Waist matches the band between the end and overlap mark.');
     add('Finish band ends','Fold right sides together. Stitch short ends and underside of extension. Trim corners, turn and press. Tuck the inner edge under and slipstitch over the join.','W','band','edge');
     add('Fasten the overlap','Sew a hook and bar inside the overlap. Test the closed waist while seated.','W','band','band');
   }else if(drafting.upper.includes(s)){
     add('Join shoulders','Match right sides at shoulders. Baste for balance, stitch, finish and press toward the back.','F B','shoulder');
     if(ids.includes('PL'))add('Finish fronts','Stabilize and sew the front strips to the opening, right sides together. Turn and secure inside.','F PL','layer','edge');
     if(ids.includes('HD'))add('Attach hood','Join the curved hood seam. Finish face edge, then match center back and neckline ends and sew to neckline.','HD B F','neck');
     else add('Finish neck','Check head entry before trimming. Join or finish the binding ends to fit the opening. Wrap the edge and stitch.','N F B','neck');
     if(ids.includes('S'))add('Set both sleeves','Match cap centers and shoulder seams. Distribute the cap ease, baste and check rotation before sewing.','S F B','sleeve');
     else add('Finish armholes','Check depth and movement. Bind the edges with matching bias tape.','F B','armhole');
     add('Close side seams','Baste underarms and sides. Check reach. Sew, finish both edges and press.','F B S','seam','join');
   }
   if(ids.includes('TF')){
     add('Sew inseams','Pair each front and back. Match knee marks and sew from crotch to hem.','TF TB','seam','join');
     add('Sew outseams','Check the rise and knee balance before sewing the outer seams. Finish and press.','TF TB','seam','join');
     add('Join the rise','Turn one leg right side out, insert into the other leg and match inseams. Baste the crotch curve and test sitting before reinforcing.','TF TB','rise');
     if(s==='jumpsuit')add('Join at waist','Check torso length and entry in a basted sample before attaching the waist. Plan an opening if needed.','TF TB F B','band','band');
     else add('Insert elastic','Test a waist loop over the hips. Join W ends, fold lengthwise, attach around the waist leaving a gap, thread elastic, join and close the gap.','W TF TB','band','band');
   }
   if(drafting.hand.includes(s)){
     if(s==='glove')add('Baste fingers','Dry fit each finger pair and pin webs between adjacent panels. Mark web depth, ease, and required gusset trims on a sample before sewing.','LF1 LF2 LG1','seam','pieces');
     add('Shape the hands','Pair palm and back, right sides together. Match the wrist marks and leave the thumb gap clear. Check each hand independently.','LH RH','seam','join');
     add('Fit the thumbs',s==='fingerless'?'Finish the opening with a stretch edge.':'Join the thumb halves. Baste the thumb base into the marked opening and test opposition before stitching.','LH LT RH RT','seam','pieces');
     add('Test the grip','Make a fist and spread the fingers. Trim only after checking web depth and thumb rotation. Finish the wrist.','LH RH','fit','pieces');
   }
   if(drafting.feet.includes(s)){
     if(s!=='gaiter')add('Join sole and upper','Match ball lines. Baste around each toe and down the sides. Leave the ankle opening free. Check seam comfort on both feet.','LS LU RS RU','seam','join');
     add('Close cuffs','Sew each cuff into a tube. Mark quarters and match the opening. Test heel passage before closing. Finish the top with a stretch stitch.','LC RC G','seam','edge');
     add('Check the stride','Walk, flex, rise onto toes and check heel slip. Refit if the cuff binds or seams rub.','LS RS G','fit','pieces');
   }
   const stretchShell=['brief','crop','swim','leotard'].includes(s);
   if(stretchShell){
     if(s!=='brief')add('Join shoulders','Baste shoulder seams on the shell and any lining separately. Check strap position and neckline recovery.','F B FL BL','shoulder');
     if(s!=='crop')add('Close crotch','Mark the center of both edges. Join front and back, enclosing the seam with the lining or a fitted shield. Test the shield shape before trimming.','F B GW','seam','pieces');
     add('Baste sides','Baste and test entry, coverage, movement and seam extension. Adjust both layers. Stitch with a tested stretch seam.','F B','seam','join');
     if(ids.includes('FL'))add('Join lining','Nest wrong sides together and baste around openings without stretching.','FL BL','layer','test');
     if(s==='crop')add('Fit lower band','Sew RB into a loop and fold lengthwise. Match quarters at the underbust seam and attach using a tested stretch stitch.','RB F B','band','pieces');
     add('Finish openings','Fit each elastic or binding loop on a sample. Mark quarters. Distribute the elastic, sew, turn and secure without stretching the garment.','F B','seam','edge');
     if(s==='swim')add('Wet test','Test the completed sample wet for transparency, color transfer and elastic recovery before final approval.','F B','fit','check');
   }
   if(!stretchShell&&!basic&&!drafting.lower.includes(s)&&!drafting.upper.includes(s)&&!drafting.feet.includes(s)&&!drafting.hand.includes(s)){
     const method={beanie:'Join crown segments in pairs. Join halves at the apex and match quarter marks on the folded band.',bucket:'Join band ends and match quarters to crown. Join brim halves in rings. Finish outer edge and set brim to band.',tote:'Clip gusset allowances at base corners. Join to both sides. Secure paired handles clear of side seams.',pouch:'Install zipper between top edges. Open halfway. Sew gusset to both side panels.',cushion:'Hem back overlaps. Overlap backs on front with right sides together and stitch perimeter.',quilt:'Join squares in rows. Alternate pressing directions. Match intersections. Add batting and backing, baste and quilt before binding.',apron:'Prepare neck strap and ties. Reinforce attachment points and turn the perimeter.',belt:'Fold lengthwise, sew and turn through a gap. Slipstitch opening and press.',cape:'Join quarters, finish center opening and bind neckline. Test closure before finishing.'};
     add('Assemble the sample',method[s]||'Finish side edges before turning the top and bottom allowances.',ids.slice(0,4).join(' '),'seam','pieces');
     if(p.lining)add('Insert lining','Assemble the lining, leaving a turning gap. Join around opening, turn through gap and close by hand.','AL GL','layer','test');
   }
   if(drafting.upper.includes(s)||drafting.lower.includes(s)||['cape','veil','curtain'].includes(s))add('Level & finish','Rest bias areas before leveling. Check finished length before trimming. Use the plotted turn-up or bind the curve and press.',ids.slice(0,2).join(' '),'finish','edge');
   add('Inspect & record','Check dimensions, stress points, comfort and care after washing. Record any corrections on the build card.','','fit','check');
   return result;
 }


 function artwork(c,d){
   const p=d.p,k=c.art;
   if(k?.startsWith('patch'))return pocketGuide(+k.slice(-1),p).html;
   const base=rect(40,54,240,130,wrong),shade=rect(55,64,218,118,right);
   const pair=(x,y)=>'<g transform="translate('+x+' '+y+')">'+path('M0 0H69Q84 22 84 58L92 152H0Z',wrong)+'</g>';
   const actions={
    scale:rect(90,51,140,140,wrong)+dim(90,230,37,'10 cm')+vdim(71,51,191,'10 cm')+label(160,128,'100%',23)+tick(247,186),
    test:base+shade+seam('M79 67V179')+arrow('M31 122H8M286 122H310')+label(170,125,'TEST',17)+label(161,213,'PULL  /  WASH  /  PRESS',13),
    fold:base+dash('M160 44V188')+path('M123 54L160 172 197 54','none',hot)+arrow('M99 35Q161 7 210 36')+dim(123,197,49,(p.splitDart?p.dart/2:p.dart)+' cm')+label(160,210,'RIGHT SIDES TOGETHER',13),
    dart:path('M53 40H236L268 190H88Z',wrong)+seam('M185 40L257 170')+sew('M174 63L221 150')+circle(185,40,5,hot,hot)+circle(257,170,5)+label(147,25,'WAIST',13)+label(254,213,'TIE OFF',12),
    zip:rect(35,25,105,187,wrong)+rect(180,25,105,187,wrong)+rect(126,26,27,137,right)+rect(167,26,27,137,right)+dash('M152 28V162M168 28V162',ink,5,'2 2')+seam('M144 27V159M176 27V159')+vdim(68,25,162,p.zip+' cm')+arrow('M94 115H130M226 115H191')+tag(83,191,c.parts[0]),
    center:rect(45,24,230,187,wrong)+path('M157 26V109M163 26V109','none',ink,3)+seam('M160 103V210')+sew('M183 118V190')+circle(160,104,5,hot,hot)+label(95,96,'ZIP STOP',13),
    join:pair(55,38)+'<g transform="translate(265 38) scale(-1 1)">'+pair(0,0)+'</g>'+arrow('M84 15H228')+seam('M115 39Q131 63 131 96L138 189M205 39Q189 63 189 96L182 189')+tag(93,120,c.parts[0]||'A')+tag(227,120,c.parts[1]||'B')+label(160,218,'MATCH SEAM LINES',13),
    band:rect(27,31,266,69,wrong)+rect(34,37,252,27,'#eee3d8',purple)+dash('M28 66H293')+tag(81,51,'I')+tag(241,83,'W')+arrow('M162 81V134')+path('M48 141H261L289 209H30Z',right)+seam('M45 151H265'),
    edge:path('M34 151H269Q289 151 289 130Q289 109 269 109H107Q87 109 87 128H208','none',ink,10)+path('M34 151H269Q289 151 289 130Q289 109 269 109H107Q87 109 87 128H208','none','#78c3ba',7)+seam('M125 66V182')+arrow('M264 70Q186 15 130 68')+label(160,211,'TURN  /  PRESS  /  SEW',13),
    check:shade+path('M87 114L137 153 225 82','none',teal,8)+label(160,212,'CHECK BOTH SIDES',14)
   };
   if(Object.hasOwn(actions,k))return svg(c.title,actions[k]);
   if(k==='marks'||k==='pieces'){
     const l=patternPlot.layout({...d,pieces:d.pieces.filter(q=>c.parts.includes(q.id))},80);
     return patternPlot.svg(l.a,l.w,l.h).replaceAll('stroke-width="0.045"','stroke-width=".38"').replaceAll('stroke-width="0.03"','stroke-width=".25"');
   }
   return '';
 }
 function mount(m,o,pattern){
   const list=m.querySelector('.check-list');if(!list)return;
   const d=o.draft?cutRoom.build(o.draft):null, btn=cutRoom.btn,frames=[];
   const ids=pattern.visuals||sewingVisuals.patterns[pattern.id]||[];
   const rows=o.plan?.pieces||[];
   const tray=rows.map((r,i)=>'<span><b>'+escape(r.name||'P'+(i+1))+'</b> × '+escape(r.quantity)+' · '+escape(r.mode)+'</span>').join('');
   const bar=document.createElement('section');bar.className='manual-tools';
   bar.innerHTML=defs+'<div class="cut-actions">'+btn('focus','Sew one step at a time',true)+btn('print','Print figures')+btn('record','Build card')+'</div>'+(tray?'<div class="parts50">'+tray+'</div>':'');
   list.before(bar);list.classList.add('visual50');
   const title=m.querySelector('.tight:has(+ #order-progress)');if(title)title.textContent='Assembly';
   const jumps=m.querySelector('.jumps');if(!pattern.repair)cutRoom.button(jumps,o,pattern);
   const b=document.createElement('button');b.textContent='Build card';b.className='secondary';b.onclick=()=>buildCard.open(o,pattern);if(!o.draft&&!pattern.repair)jumps.append(b);
   if(o.draft||pattern.repair){
     const edit=m.querySelector('[data-action=edit-order]');edit.remove();
   }
   const startIndex=[];
   for(const [i,li] of [...list.children].entries()){
     const original=pattern.steps[i],card=pattern.cards?.[i],id=ids[i]||sewingVisuals.identify(original),lab=li.querySelector('label'),box=lab.querySelector('input');
     const more=document.createElement('details');more.className='full50';more.innerHTML='<summary>Instructions & tips</summary>';
     const copy=document.createElement('p');copy.textContent=original;more.append(copy);
     const candidates=[...li.querySelectorAll('.wo-storyboard figure')];
     if(!candidates.length||card)candidates.splice(0,candidates.length,...li.querySelectorAll('figure'));
     let deck=[];
     if(card){
       deck=[{title:card.title,text:original,check:card.check,html:artwork(card,d)||candidates[0]?.querySelector('svg')?.outerHTML||sewingVisuals.diagram(id)}];
     }else if(id==='pocketPatch'&&o.plan?.pocket==='patch'&&o.plan.pocketWidth&&o.plan.pocketHeight&&/shirt/i.test(pattern.name)&&(!o.allowances?.seam||o.allowances.seam===1)&&(!o.allowances?.topstitch||o.allowances.topstitch===.2)){
       deck=steps.map((_,n)=>pocketGuide(n,o.plan));
     }else{
       for(const fig of candidates){
         const art=fig.querySelector('svg');if(!art)continue;
         const caption=fig.querySelector('strong')?.textContent||art.getAttribute('aria-label')||'Detail';
         const text=fig.querySelector('figcaption span')?.textContent||original;
         if(!deck.some(f=>f.html===art.outerHTML))deck.push({title:caption,text,html:art.outerHTML});
       }
     }
     if(!deck.length)deck.push({title:original.split(/[.!?]/)[0],text:original,html:sewingVisuals.diagram(id)||svg('Review step',label(160,119,'CHECK NOTES',16))});
     for(const el of [...li.children])if(el!==lab&&(!card||el.matches('a')))more.append(el);
     const caption=card?.title||(deck.length===8&&id==='pocketPatch'?'Patch pockets':deck[0].title);
     lab.innerHTML='';lab.append(box);const strong=document.createElement('strong');strong.textContent=String(i+1).padStart(2,'0')+'   '+caption;lab.append(strong);
     const grid=document.createElement('div');grid.className='figure50';startIndex.push(frames.length);
     for(const [j,f] of deck.entries()){
       const b=document.createElement('button');b.type='button';b.className='frame50';const idx=frames.length;
       f.title=f.title||caption;f.box=box;f.step=i;f.last=j===deck.length-1;
       const action=deck.length>1?(j+1)+' · '+f.title:card?.parts?.join('  +  ')||'';
       b.innerHTML=f.html+(action?'<span>'+escape(action)+'</span>':'');
       b.setAttribute('aria-label','Enlarge '+f.title);b.onclick=()=>focus(idx);grid.append(b);frames.push(f);
     }
     li.replaceChildren(lab,grid);
     if(deck[0].check&&deck.length===1){const p=document.createElement('p');p.className='proof50';p.textContent='✓ '+deck[0].check;li.append(p)}
     li.append(more);
   }
   function focus(index){
     const r=cutRoom.dialog('focus50','Assembly focus');
     function show(){
       const f=frames[index];
       if(o.figure!==index&&state.orders.includes(o)){o.figure=index;save()}
       const warning=/\b(cut|trim|slash|buttonhole)\b/i.test(f.title)?'Verify side, placement and allowance on the sample before cutting.':'';
       const help=/zip|lining/i.test(f.title)?'Release caught layers. Realign the seam before basting again.':/pocket/i.test(f.title)?'Unpick just the affected side. Recheck the opening and both placement marks.':/hem|fold|edge/i.test(f.title)?'Release the fold, press flat on scrap first, then remark the turn.':'Stop, remove the last basting and check the marked edges on a flat surface.';
       r.innerHTML=defs+'<header><div><small>'+escape(o.id)+' &nbsp; / &nbsp; STEP '+(f.step+1)+' &nbsp; / &nbsp; FIGURE '+(index+1)+' OF '+frames.length+'</small><h2>'+escape(f.title)+'</h2></div>'+btn('close','Close')+'</header>'+
         '<div class="zoom50">'+(warning?'<p class="error50">'+warning+'</p>':'')+f.html+'<p>'+escape(f.short||f.text)+'</p>'+(f.check?'<p class="proof50">✓ '+escape(f.check)+'</p>':'')+
         (f.short?'<details><summary>More detail</summary>'+escape(f.text)+'</details>':'')+'<details><summary>Something went wrong</summary>'+help+'</details></div><div class="cut-actions">'+btn('prev','← Back')+
         (f.last?btn('done',f.box.checked?'Step complete ✓':'Complete step ✓',true):'')+btn('next',index===frames.length-1?'Finish':'Next →',!f.last)+'</div>';
       r.querySelector('[data-do=prev]').disabled=index===0;
       r.querySelector('[data-do=next]').focus({preventScroll:true});r.scrollTop=0;
     }
     function move(op){
       if(op==='close'){r.close();return}
       if(op==='prev')index=Math.max(0,index-1);
       else if(op==='done'||op==='next'){
         if(op==='done'&&!frames[index].box.checked)frames[index].box.click();
         if(++index===frames.length){r.close();return}
       }else return;
       show();
     }
     r.onclick=e=>{if(e.target.closest('.zoom50 svg'))r.classList.toggle('magnified');else move(e.target.dataset.do)};r.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?'next':'prev')}};
     show();r.showModal();
   }
   bar.onclick=e=>{
     const op=e.target.dataset.do;
     if(op==='focus')focus(frames[o.figure]&&!frames[o.figure].box.checked?o.figure:startIndex[pattern.steps.findIndex((_,i)=>!o.done.includes(i))]||0);
     if(op==='record')buildCard.open(o,pattern);
     if(op==='print')cutRoom.print(o.id+' · '+o.title,defs+'<p>'+escape(o.size||'As fitted')+' · Assembly only · Do not cut from these figures</p><div>'+tray+'</div><main>'+
       frames.map((f,i)=>'<article><strong>□ '+(f.step+1)+' · '+escape(f.title)+'</strong><div>'+f.html+'</div>'+escape(f.short||f.text)+(f.check?'<p>✓ '+escape(f.check)+'</p>':'')+'</article>').join('')+'</main>',
       'body{font-size:9pt}main{columns:2;column-gap:5mm}article{display:inline-block;width:100%;filter:grayscale(1)}svg{display:block;width:100%;height:54mm}body>svg{height:0}span{margin-right:3mm}');
   };
 }
 return {mount,instructions,pocketGuide};
})();
