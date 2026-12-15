(() => {
  const page=document.querySelector('.x-import-v2');
  const $=selector=>page.querySelector(selector), all=selector=>[...page.querySelectorAll(selector)];
  const model=$('.x-hero-model'),figure=$('.x-hero-figure'),canvas=$('.x-hero-particles');
  const ctx=canvas.getContext('2d'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const animated='.x-hero-model,.x-hero-aura,.x-hero-orbit,.x-hero-projector,.x-hero-kicker,.x-title-mask>*,.x-hero-description,.x-hero-metrics,.x-hero-bottom,.x-figure-caption,.x-import-console';
  const colors=['#AEEDD5','#67D6C8','#929BED','#CA9BEA','#D0F1E5'];
  const scanStart=1.8,scanDuration=2.65,totalDuration=4.6;
  const glowSeedStart=.08,glowSeedDuration=.75;
  const glowStart=scanStart-.35,glowDuration=totalDuration-glowStart;
  const glowNames=new Set(['x-projector-breathe','x-orbit-bloom','x-orbit-breathe']);
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const random=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  let timeline,initialPending=true,points=[],bounds={width:0,height:0},imageBox,glowAnimations=[];
  function prepareGlow(){
    // Seek the existing CSS loops during the scan; retain those same animations at handoff.
    glowAnimations=figure.getAnimations({subtree:true}).filter(animation=>glowNames.has(animation.animationName)).map(animation=>{
      animation.pause();animation.currentTime=0;
      return {animation,peakTime:Number(animation.effect.getTiming().duration)/2};
    });
  }
  function drawGlow(progress){
    glowAnimations.forEach(({animation,peakTime})=>{animation.currentTime=progress*peakTime;});
  }
  function releaseGlow(){
    glowAnimations.forEach(({animation})=>{if(reducedMotion.matches)animation.cancel();else animation.play();});
    glowAnimations=[];
  }
  function prepareParticles(){
    points=[];
    if(!ctx||!model.naturalWidth)return false;
    const figureRect=figure.getBoundingClientRect(),modelRect=model.getBoundingClientRect();
    const width=figureRect.width,height=figureRect.height;
    const ratio=Math.min(modelRect.width/model.naturalWidth,modelRect.height/model.naturalHeight);
    imageBox={x:modelRect.left-figureRect.left+(modelRect.width-model.naturalWidth*ratio)/2,y:modelRect.top-figureRect.top+(modelRect.height-model.naturalHeight*ratio)/2,width:model.naturalWidth*ratio,height:model.naturalHeight*ratio,modelOffsetY:modelRect.top-figureRect.top};
    bounds={width,height};
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    const sampler=document.createElement('canvas');
    sampler.width=innerWidth<600?120:190;
    sampler.height=Math.round(sampler.width*model.naturalHeight/model.naturalWidth);
    const sampleCtx=sampler.getContext('2d',{willReadFrequently:true});
    if(!sampleCtx)return false;
    sampleCtx.drawImage(model,0,0,sampler.width,sampler.height);
    const pixels=sampleCtx.getImageData(0,0,sampler.width,sampler.height).data;
    for(let y=0;y<sampler.height;y+=2)for(let x=0;x<sampler.width;x+=2){
      const i=(y*sampler.width+x)*4;if(pixels[i+3]<120)continue;
      const seed=y*sampler.width+x,r=random(seed),r2=random(seed+13),brightness=(pixels[i]+pixels[i+1]+pixels[i+2])/765;
      points.push({x:imageBox.x+x/sampler.width*imageBox.width,y:imageBox.y+y/sampler.height*imageBox.height,
        dx:(r>.5?1:-1)*(28+r2*Math.min(width*.36,170)),dy:(random(seed+31)-.5)*Math.min(height*.35,220),delay:random(seed+47)*.55,
        color:x<sampler.width*.5?(r>.7?4:r>.35?0:1):(r>.55?2:r>.18?3:4),size:1.35+brightness*1.3,alpha:.66+brightness*.34,outline:r>.975,phase:r*Math.PI*2});
    }
    return points.length>0;
  }
  function draw(time){
    if(!ctx)return;ctx.clearRect(0,0,bounds.width,bounds.height);
    if(!points.length)return;
    const scan=smooth((time-scanStart)/scanDuration)*1.22-.11;
    const frontY=imageBox.y+imageBox.height*(1-scan),feather=imageBox.height*.06;
    // The image mask and each particle share this boundary, so the transfer is local and continuous.
    figure.style.setProperty('--scan-y',(frontY-imageBox.modelOffsetY)+'px');
    figure.style.setProperty('--scan-feather',feather+'px');
    const fade=1-smooth((time-2.15)/.6);
    const reveal=smooth(time/.45),settled=smooth((time-.35)/1.7),anchors=[[.5,.08],[.52,.285],[.46,.44],[.55,.49]];
    ctx.lineWidth=.65;ctx.strokeStyle='#9ee2ce';ctx.globalAlpha=reveal*fade*.14;
    anchors.forEach((a,ai)=>{
      const ax=imageBox.x+a[0]*imageBox.width,ay=imageBox.y+a[1]*imageBox.height;
      for(let n=0;n<5;n++){
        const p=points[(ai*359+n*127)%points.length],px=p.x+p.dx*(1-settled),py=p.y+p.dy*(1-settled);
        if(Math.abs(py-ay)>imageBox.height*.35)continue;
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(px,py);ctx.stroke();
      }
    });
    // Transparent image samples form the silhouette; there is no rectangular cover.
    for(const p of points){
      const arrived=smooth((time-p.delay)/1.65),drift=1-arrived;
      const x=p.x+p.dx*drift+Math.sin(time*3+p.phase)*drift*5,y=p.y+p.dy*drift+Math.cos(time*2+p.phase)*drift*5;
      const material=smooth((p.y-frontY+feather)/(feather*2));
      const remaining=1-material,band=Math.exp(-(((p.y-frontY)/(feather*.44))**2));
      const size=p.size*(1-material*.34);
      ctx.globalAlpha=reveal*remaining*p.alpha*(.82+.18*Math.sin(time*5+p.phase)**2);
      ctx.fillStyle=band>.5?'#D7F5E9':colors[p.color];ctx.fillRect(x,y,size,size);
      if(p.outline){ctx.strokeStyle=colors[p.color];ctx.globalAlpha=reveal*remaining*.48;ctx.strokeRect(x-2.2,y-2.2,5.2,5.2);}
    }
    if(time>.5)anchors.forEach((a,i)=>{
      const phase=smooth((time-.5-i*.18)/.3)*(1-smooth((time-2.3-i*.1)/.4));if(phase<=0)return;
      const x=imageBox.x+a[0]*imageBox.width,y=imageBox.y+a[1]*imageBox.height,side=11+(1-settled)*6,arm=4;
      ctx.globalAlpha=phase*fade*.72;ctx.strokeStyle=i%2?'#c1b7e8':'#b8f2da';ctx.lineWidth=.8;
      for(const sx of [-1,1])for(const sy of [-1,1]){ctx.beginPath();ctx.moveTo(x+sx*(side-arm),y+sy*side);ctx.lineTo(x+sx*side,y+sy*side);ctx.lineTo(x+sx*side,y+sy*(side-arm));ctx.stroke();}
      ctx.fillStyle='#d6eee4';ctx.fillRect(x-1,y-1,2,2);
      if(i===1&&bounds.width>350){ctx.font='8px monospace';ctx.fillStyle='#a0bfb3';ctx.globalAlpha=phase*fade*.7;ctx.fillText('SYSTEM MAPPING',x+19,y-14);}
    });
    ctx.globalAlpha=1;
  }
  function clean(){
    page.dataset.opening='complete';page.dataset.openingPhase='complete';
    delete page.dataset.cloudReady;
    figure.style.removeProperty('--scan-y');figure.style.removeProperty('--scan-feather');
    if(globalThis.gsap)globalThis.gsap.set(all(animated),{clearProps:'transform,opacity,visibility,filter'});
    if(ctx)ctx.clearRect(0,0,bounds.width,bounds.height);
    releaseGlow();
  }
  function finish(){initialPending=false;if(timeline){const current=timeline;timeline=null;current.progress(1).kill();}clean();}
  function play(){
    finish();if(page.hidden||!globalThis.gsap||reducedMotion.matches)return;
    let cloudReady=false;try{cloudReady=prepareParticles();}catch(error){points=[];}
    const gs=globalThis.gsap,clock={time:0},glow={progress:0},modelOpacity=parseFloat(getComputedStyle(model).opacity)||1;
    page.dataset.opening='playing';page.dataset.openingPhase='particles';
    page.dataset.cloudReady=String(cloudReady);
    prepareGlow();
    if(cloudReady){gs.set(model,{autoAlpha:modelOpacity});draw(0);}
    timeline=gs.timeline({defaults:{ease:'power3.out'},onComplete:()=>{timeline=null;clean();}});
    timeline
      .fromTo($('.x-hero-aura'),{autoAlpha:0,scale:.88},{autoAlpha:.9,scale:1,duration:1.5},0)
      // A faint floor light accompanies the first gathering particles, then builds with the scan.
      .fromTo($('.x-hero-orbit'),{autoAlpha:0,scale:.94},{autoAlpha:.42,scale:.96,duration:glowSeedDuration,ease:'sine.out'},glowSeedStart)
      .fromTo($('.x-hero-projector'),{autoAlpha:0,scaleY:.7},{autoAlpha:.3,scaleY:.78,duration:glowSeedDuration,ease:'sine.out'},glowSeedStart)
      .to($('.x-hero-orbit'),{autoAlpha:1,scale:1,duration:glowDuration,ease:'sine.inOut'},glowStart)
      .to($('.x-hero-projector'),{autoAlpha:1,scaleY:1,duration:glowDuration,ease:'sine.inOut'},glowStart)
      // At the scan's end each loop is exactly at its peak, with zero velocity.
      // Resuming from this phase naturally exhales into the unchanged 6.4s cycle.
      .to(glow,{progress:1,duration:totalDuration-glowSeedStart,ease:'none',onUpdate:()=>drawGlow(glow.progress)},glowSeedStart)
      .fromTo($('.x-hero-kicker'),{autoAlpha:0,y:10},{autoAlpha:1,y:0,duration:.65},.18)
      .fromTo(all('.x-title-mask>*'),{yPercent:110},{yPercent:0,stagger:.12,duration:1},.28)
      .fromTo(all('.x-hero-description,.x-hero-metrics,.x-hero-bottom'),{autoAlpha:0,y:14},{autoAlpha:1,y:0,duration:.85,stagger:.1},.65)
      .fromTo($('.x-figure-caption'),{autoAlpha:0},{autoAlpha:1,duration:.8},1.4)
      // One parent surface carries its background, border, archive rows and CTA together.
      .fromTo($('.x-import-console'),{autoAlpha:0,y:46,scale:.975},{autoAlpha:1,y:0,scale:1,duration:1.15,ease:'power3.out'},.38);
    if(cloudReady)timeline.to(clock,{time:totalDuration,duration:totalDuration,ease:'none',onUpdate:()=>draw(clock.time)},0)
      .set(page,{attr:{'data-opening-phase':'scanning'}},2.2)
      .set(page,{attr:{'data-opening-phase':'scan-midpoint'}},3.05);
    else timeline.fromTo(model,{autoAlpha:0},{autoAlpha:modelOpacity,duration:1.2,ease:'power2.inOut'},.2);
  }
  globalThis.xiaozaiOpening={play,finish};
  reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches)finish();});
  if(model.complete&&model.naturalWidth)requestAnimationFrame(play);
  else{model.addEventListener('load',()=>{if(initialPending)play();},{once:true});model.addEventListener('error',finish,{once:true});}
})();
