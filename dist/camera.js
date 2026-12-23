'use strict';

const modelCamera = (() => {
  function measureFrame(data,width,height) {
    const shape = garmentPhoto.foreground(data,width,height);
    if (!shape.largest) throw Error('Couldn’t find one clear outline. Try even lighting, a plain contrasting background, and fitted clothing.');
    const rowWidths = shape.right.map((right,y)=>Math.max(0,right-shape.left[y]+1));
    const top = rowWidths.findIndex(Boolean);
    const bottom = rowWidths.findLastIndex(Boolean);
    const span = bottom-top;
    if (top<2 || bottom>=height-2 || Math.min(...shape.left)<2 || Math.max(...shape.right)>=width-2 || span<height*.45) {
      throw Error('Keep your entire outline, from head to feet, inside the camera frame.');
    }
    const landmarks = [.112,.145,.182,.218,.267,.345,.415,.485,.53];
    return landmarks.map(point=>{
      const center = Math.round(top+span*point);
      const rows = rowWidths.slice(center-2,center+3).sort((a,b)=>a-b);
      return Number((rows[2]/span).toFixed(4));
    });
  }

  async function readFrame(video,view,center,details=false) {
    const {videoWidth,videoHeight}=video;
    if (!videoWidth || !videoHeight) throw Error('Wait for the camera preview before taking a capture.');
    const canvas = document.createElement('canvas');
    const sourceWidth=Math.min(videoWidth,Math.round(videoHeight*.96));
    const left=Math.round(Math.max(0,Math.min(videoWidth-sourceWidth,center*videoWidth-sourceWidth/2)));
    const scale = Math.min(1,480/videoHeight);
    canvas.width=Math.max(1,Math.round(sourceWidth*scale));
    canvas.height=Math.max(1,Math.round(videoHeight*scale));
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(video,left,0,sourceWidth,videoHeight,0,0,canvas.width,canvas.height);
    const {width,height}=canvas;
    let mask;
    if (typeof modelPerson!=='undefined') {
      try { mask=await modelPerson.segment(canvas); }
      catch (error) { console.warn('On-device person detection was unavailable.',error); }
    }
    if (mask) {
      const centerX=(center*videoWidth-left)*width/sourceWidth;
      const measured=modelOutline.measure(mask,width,height,{centerX,view,details});
      return details?{...measured,person:true}:{values:measured,person:true};
    }
    if(details)throw Error('360° needs on-device person detection. Open the live app online once to load it, or use Quick scan.');
    try {
      return {values:measureFrame(context.getImageData(0,0,width,height).data,width,height),person:false};
    } catch {
      throw Error('Person detection couldn’t load. Try another capture, or use a plain background for the backup outline tool.');
    }
  }

  // Combine repeated observations in fractions of standing height. Never
  // infer circumference or replace a tape measurement from these widths.
  function stable(samples){
    if(samples.length<2)throw Error('Hold still for a clear scan. Try again.');
    const person=samples[0].person;
    if(samples.some(s=>s.person!==person))throw Error('Detection changed during capture. Retake this view.');
    const values=samples[0].values.map((_,i)=>{
      const band=samples.map(s=>s.values[i]).sort((a,b)=>a-b);
      if(band.some(x=>!Number.isFinite(x)||x<=0||x>.65))throw Error('Incomplete outline. Check the background and framing.');
      if(i>=3&&band.at(-1)-band[0]>.04)throw Error('The outline moved. Hold still with your arms clear of your waist.');
      return band[Math.floor(band.length/2)];
    });
    return {values,person};
  }
  function pairIssue(capture){
    if(!capture.front||!capture.side)return '';
    if(capture.front.every((v,i)=>Math.abs(v-capture.side[i])<.005))
      return 'These views look identical. Turn a quarter turn and retake the side.';
    if(capture.personViews.front!==capture.personViews.side)
      return 'Use the same detection method for both views. Retake the backup capture.';
    return '';
  }
  function setup(root,initialCapture,update) {
    const video=root.querySelector('video');
    const frame=root.querySelector('[data-camera-frame]');
    const guide=root.querySelector('[data-camera-guide]');
    const status=root.querySelector('[role=status]');
    const start=root.querySelector('[data-camera-start]');
    const front=root.querySelector('[data-camera-front]');
    const side=root.querySelector('[data-camera-side]');
    const stop=root.querySelector('[data-camera-stop]');
    const clear=root.querySelector('[data-camera-clear]');
    const delay=root.querySelector('[data-countdown]');
    const summary=root.querySelector('[data-scan-summary]');
    const form=root.closest('form');
    const mode=root.querySelector('[data-scan-mode]');
    const turn=root.querySelector('[data-camera-turn]');
    const undo=root.querySelector('[data-camera-undo]');
    const progress=root.querySelector('[data-camera-progress]');
    const help=root.querySelector('[data-scan-help]');
    const height=()=>studioUnits.lengthValue(form.elements.height);
    let views=[],audio;
    const full=()=>mode.value==='360';
    const prompt=()=>bodyScan.labels[views.length];
    if(initialCapture?.front&&!initialCapture.mode)mode.value='quick';
    let stream;
    let request=0;
    let starting=false;
    let processing=false;
    let center=.5;
    let capture={...initialCapture};
    const ready=()=>Boolean(stream && video.readyState>=2 && video.videoWidth && video.videoHeight);
    const isCurrent=attempt=>attempt===request&&root.isConnected;
    function videoBounds() {
      const rect=video.getBoundingClientRect();
      const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight);
      const width=video.videoWidth*scale,height=video.videoHeight*scale;
      return {rect,width,height,x:(rect.width-width)/2,y:(rect.height-height)/2};
    }
    function drawGuide() {
      guide.hidden=!ready();
      if (guide.hidden) return;
      const {width,height,x,y}=videoBounds();
      if (!width || !height) return;
      const half=Math.min(width*.24,height*.29);
      const left=Math.max(1,Math.min(width-half*2-1,center*width-half));
      guide.style.left=`${x+left}px`;
      guide.style.top=`${y+height*.025}px`;
      guide.style.width=`${half*2}px`;
      guide.style.height=`${height*.95}px`;
    }
    function render() {
      frame.hidden=!stream;
      front.disabled=side.disabled=!ready()||processing;
      start.disabled=Boolean(stream)||starting;
      stop.disabled=!stream&&!starting;
      clear.disabled=processing||(!capture.front&&!capture.side&&!views.length);
      mode.disabled=delay.disabled=processing||!!views.length;
      front.hidden=side.hidden=full();
      turn.hidden=progress.hidden=!full();
      undo.hidden=!views.length;
      undo.disabled=processing;
      turn.disabled=!ready()||processing;
      turn.textContent=views.length?'Capture '+prompt():(+delay.value?'Start guided turn':'Capture front · 0°');
      progress.value=views.length||(capture.mode==='360'?8:0);
      help.textContent=full()?'Enter height above. Face the camera, then turn 45° to your right after each tone. Stay on the same spot for eight views. The timer advances automatically. Choose Off for one view at a time.':'Capture front and side views. The tape measurements above set the size.';
      front.textContent=capture.front?'Retake front':'Capture front';
      side.textContent=capture.side?'Retake side':'Capture side';
      const count=Number(!!capture.front)+Number(!!capture.side);
      summary.textContent=count+' / 2 views'+(count===2?' · '+(capture.personViews?.front&&capture.personViews?.side?'Person detection':'Backup outline')+' · '+(form.elements.height.value?'Height entered':'Using estimated height'):'');
      if(capture.mode==='360'){
        const drift=Math.round(capture.calibration.variation*100);
        summary.textContent='8 / 8 views · Height calibrated · '+drift+'% scale variation';
      }
      if(full()&&(views.length||!count))summary.textContent=views.length+' / 8 · '+prompt();
      root.dataset.pending=String(processing||count===1||views.length>0);
      drawGuide();
    }
    mode.onchange=delay.onchange=render;
    form.elements.height.addEventListener('input',render);
    function updateOutline() {
      update(capture.front&&capture.side?capture:null);
    }
    function release() {
      request++;
      const current=stream;
      stream=undefined;
      starting=processing=false;
      audio?.close().catch(()=>{});audio=undefined;
      views=[];
      current?.getTracks().forEach(track=>track.stop());
      video.srcObject=null;
      render();
    }
    function onPreview() {
      if (ready() && status.textContent==='Starting camera preview…') {
        status.textContent='Fit your head and feet in the frame. Tap yourself to move the guide.';
      }
      render();
    }
    video.addEventListener('loadeddata',onPreview);
    video.addEventListener('resize',onPreview);
    video.addEventListener('click',event=>{
      if (!ready() || processing) return;
      const {rect,width,height,x}=videoBounds();
      const fraction=(event.clientX-rect.left-x)/width;
      if (fraction>=0 && fraction<=1) {
        const margin=Math.min(.24,height*.29/width);
        center=Math.max(margin,Math.min(1-margin,fraction));
        drawGuide();
      }
    });
    const size=typeof ResizeObserver==='function'?new ResizeObserver(drawGuide):null;
    size?.observe(video);
    start.onclick=async()=>{
      if (stream || starting) return;
      if(full()&&!(height()>=110&&height()<=225)){
        status.textContent='Enter your barefoot height above to calibrate the camera.';
        form.elements.height.focus();return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        status.textContent='Camera access needs an HTTPS page and camera permission. You can still enter your measurements.';
        return;
      }
      const attempt=++request;
      starting=true;
      status.textContent='Waiting for camera access…';
      render();
      try {
        const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1440},height:{ideal:1080}},audio:false});
        if (!isCurrent(attempt)) {
          next.getTracks().forEach(track=>track.stop());
          return;
        }
        stream=next;
        starting=false;
        status.textContent='Starting camera preview…';
        video.srcObject=next;
        for (const track of next.getVideoTracks?.()||[]) track.addEventListener('ended',()=>{
          if (!isCurrent(attempt)) return;
          release();
          status.textContent='The camera disconnected. Turn it on again to keep capturing.';
        },{once:true});
        onPreview();
        if (typeof modelPerson!=='undefined') modelPerson.prepare?.().catch(()=>{});
      } catch (error) {
        if (!isCurrent(attempt)) return;
        release();
        status.textContent=error.name==='NotAllowedError'?'Camera access was declined. Allow camera access to capture an outline.':
          'The camera couldn’t start. Turn it on again or enter your measurements.';
      }
    };
    function tone(frequency){
      if(!audio)return;
      const oscillator=audio.createOscillator(),gain=audio.createGain();
      oscillator.frequency.value=frequency;
      oscillator.connect(gain).connect(audio.destination);
      gain.gain.value=.13;
      gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.32);
      oscillator.start();oscillator.stop(audio.currentTime+.34);
    }
    async function take(key){
      if(!ready()||processing)return;
      const attempt=request,multi=key==='turn';
      if(multi&&+delay.value&&window.AudioContext&&!audio){
        try{audio=new AudioContext();audio.resume().catch(()=>{});}catch{}
      }
      processing=true;
      render();
      try{
        do{
          const label=multi?prompt():key;
          const orientation=multi?(views.length%4===2?'side':'front'):key;
          if(multi&&!(height()>=110&&height()<=225))throw Error('Enter your barefoot height above to calibrate the camera.');
          for(let i=Number(delay.value);i>0;i--){
            status.textContent=label+' · hold still in '+i+' s';
            await new Promise(resolve=>setTimeout(resolve,1000));
            if(!isCurrent(attempt))return;
          }
          status.textContent=label+' · hold still while we check three frames…';
          const samples=[];
          for(let i=0;i<3;i++){
            if(i)await new Promise(resolve=>setTimeout(resolve,115));
            if(!isCurrent(attempt))return;
            samples.push(await readFrame(video,orientation,center,multi));
          }
          if(!isCurrent(attempt))return;
          const {values,person}=stable(samples);
          if(multi){
            const candidate=[...views,bodyScan.observe(samples,views)];
            if(candidate.length<8){
              views=candidate;
              tone(720);render();
              status.textContent='Turn 45° to your right · '+prompt();
              continue;
            }
            capture=bodyScan.reconstruct(candidate);
            views=[];
            status.textContent='Turn complete. Check the estimated measurements and posture below before saving.';
            tone(1100);
          }else{
            const previous=capture.mode==='360'?{}:capture;
            const candidate={...previous,[key]:values,personViews:{...previous.personViews,[key]:person}};
            const issue=pairIssue(candidate);
            if(issue)throw Error(issue);
            capture=candidate;
            status.textContent=capture.front&&capture.side?'Both views captured. The shape will be saved with your measurements.':
              key==='front'?'Front captured. Turn sideways and capture the side.':'Side captured. Face the camera and capture the front.';
            if(!person)status.textContent+=' Using a background outline. Check the preview carefully.';
          }
          updateOutline();
          if(capture.front&&capture.side)release();
          return;
        }while(+delay.value&&isCurrent(attempt));
      }catch(error){
        if(isCurrent(attempt)){
          tone(195);
          status.textContent=error.message+(multi?' Paused at '+prompt()+'.':capture[key]?' The previous view was kept.':'');
        }
      }finally{
        if(isCurrent(attempt)){processing=false;render();}
      }
    }
    front.onclick=()=>take('front');
    side.onclick=()=>take('side');
    turn.onclick=()=>take('turn');
    undo.onclick=()=>{if(processing)return;views.pop();render();status.textContent='Return to '+prompt()+'.';};
    stop.onclick=()=>{
      release();
      status.textContent='Camera off. Completed scans stay in this form.';
    };
    root.addEventListener('toggle',()=>{
      if (!root.open&&(stream||starting)) stop.onclick();
    });
    clear.onclick=()=>{
      if (processing) return;
      views=[];capture={};
      status.textContent='Camera outline cleared.';
      render();
      updateOutline();
    };
    render();
    updateOutline();
    return ()=>{size?.disconnect();release();};
  }

  function rings(base,capture) {
    const frontReference=[.07,.08,.101,.132,.124,.101,.122,.14,.119];
    const sideReference=[.086,.092,.087,.096,.105,.081,.101,.106,.085];
    const scale=(actual,expected)=>Math.max(.72,Math.min(1.32,actual/expected));
    const levels=[-.90,-.79,-.75,-.63,-.45,-.25,-.04,.16,.30];
    const sections=levels.map((y,i)=>[y,scale(capture.front[i],frontReference[i]),scale(capture.side[i],sideReference[i])]);
    return base.map(([y,w,d])=>{
      const hi=y>=levels.at(-1)?levels.length-1:Math.max(1,sections.findIndex(row=>row[0]>=y));
      const [a,b]=sections.slice(hi-1,hi+1);
      const t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));
      return [y,w*(a[1]+(b[1]-a[1])*t),d*(a[2]+(b[2]-a[2])*t)];
    });
  }
  return {measureFrame,setup,rings,stable,pairIssue};
})();
