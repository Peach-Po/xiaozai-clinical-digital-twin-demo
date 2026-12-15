(() => {
  const root=document.getElementById('xiaozai-stage');
  const page=root.querySelector('.x-build-v2');
  const human=page.querySelector('.x-build-human'),model=page.querySelector('.x-build-model');
  const stage=page.querySelector('.x-build-stage'),right=page.querySelector('.x-build-right');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=n=>Math.max(0,Math.min(1,n));
  let box,frame=0,running=false,progress=0,targetProgress=0,lastFrame=0;
  let entrance=null,handoff=null,cleanupHandoff=null,transitionVersion=0;

  function prepare(){
    const width=human.clientWidth,height=human.clientHeight;
    if(!width||!height||!model.naturalWidth)return;
    const ratio=Math.min(width/model.naturalWidth,height/model.naturalHeight);
    box={height,y:(height-model.naturalHeight*ratio)/2,imageHeight:model.naturalHeight*ratio};
  }
  function draw(){
    if(!box)return;
    const scanY=box.y+box.imageHeight*progress;
    human.style.setProperty('--build-scan-y',scanY+'px');
    model.style.clipPath=reduced.matches?'none':`inset(0 0 ${100-clamp(scanY/box.height)*100}% 0)`;
  }
  function tick(now){
    if(!running||page.hidden)return;
    const delta=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;
    progress+=(targetProgress-progress)*(1-Math.exp(-delta*12));
    if(targetProgress===1&&progress>.999)progress=1;
    draw();frame=requestAnimationFrame(tick);
  }
  function stop(){
    running=false;cancelAnimationFrame(frame);frame=0;
    entrance?.kill();entrance=null;
    globalThis.gsap?.set([stage,right],{clearProps:'opacity,visibility,transform'});
  }
  function cancelTransition(){
    transitionVersion++;handoff?.kill();handoff=null;
    cleanupHandoff?.();cleanupHandoff=null;
    delete page.dataset.handoff;
  }
  function start(value=0){
    cancelTransition();stop();
    progress=targetProgress=clamp(value/100);lastFrame=performance.now();
    prepare();draw();
    if(!reduced.matches){
      running=true;frame=requestAnimationFrame(tick);
      if(globalThis.gsap)entrance=gsap.timeline()
        .fromTo(stage,{opacity:0,scale:.975},{opacity:1,scale:1,duration:.9,ease:'sine.out'},0)
        .fromTo(right,{opacity:0,y:18},{opacity:1,y:0,duration:.75,ease:'power2.out'},.18);
    }
  }
  function update(value){
    targetProgress=clamp(value/100);
    if(reduced.matches){progress=targetProgress;draw();}
  }
  function imageRect(image){
    const r=image.getBoundingClientRect();
    const scale=Math.min(r.width/(image.naturalWidth||1),r.height/(image.naturalHeight||1));
    const width=(image.naturalWidth||r.width)*scale,height=(image.naturalHeight||r.height)*scale;
    return {x:r.x+(r.width-width)/2,y:r.y+(r.height-height)/2,width,height};
  }
  function transitionToResults(activate){
    cancelTransition();stop();
    if(reduced.matches||!globalThis.gsap){progress=targetProgress=1;draw();activate();globalThis.ZaiMoney?.play();globalThis.ZaiCharts?.play();root.scrollIntoView({block:'start',behavior:'instant'});return;}
    const version=transitionVersion,gs=globalThis.gsap,driver={value:progress};
    const buildAccents=Array.from(page.querySelectorAll('.x-orbit,.x-particle,.x-floating-data,.x-build-caption,.x-grid-plane,.x-scan'));
    page.dataset.handoff='true';
    let bridge=null,target=null,previousVisibility='',previousOpacity='',results=null,revealNodes=[];
    let previousInert=false,previousBusy=null;
    cleanupHandoff=()=>{
      bridge?.remove();
      if(target){target.style.visibility=previousVisibility;target.style.opacity=previousOpacity;}
      gs.set([stage,right],{clearProps:'opacity,visibility,transform'});
      gs.set(buildAccents,{clearProps:'opacity,visibility'});
      if(revealNodes.length)gs.set(revealNodes,{clearProps:'opacity,visibility,transform'});
      if(results){
        gs.set(results,{clearProps:'opacity,visibility,transform'});
        results.inert=previousInert;
        if(previousBusy===null)results.removeAttribute('aria-busy');else results.setAttribute('aria-busy',previousBusy);
        delete results.dataset.revealPhase;
      }
      delete page.dataset.handoff;
    };
    handoff=gs.timeline({onComplete:()=>{
      if(version!==transitionVersion)return;
      const from=imageRect(model);
      results=root.querySelector('[data-page="results"]');
      previousInert=results.inert;previousBusy=results.getAttribute('aria-busy');
      results.inert=true;results.setAttribute('aria-busy','true');gs.set(results,{opacity:0});
      if(innerWidth<=720||!from.width||!from.height){
        activate();root.scrollIntoView({block:'start',behavior:'instant'});
        handoff=gs.timeline({onComplete:()=>{
          if(version!==transitionVersion)return;
          cleanupHandoff?.();cleanupHandoff=null;handoff=null;
          const title=root.querySelector('#x-report-title');title.setAttribute('tabindex','-1');title.focus({preventScroll:true});
        }}).call(()=>{globalThis.ZaiMoney?.play();globalThis.ZaiCharts?.play();},null,.04).to(results,{opacity:1,duration:.65,ease:'sine.out'},0);
        return;
      }
      bridge=document.createElement('img');bridge.className='x-twin-transition-image';bridge.src=model.currentSrc||model.src;bridge.alt='';bridge.setAttribute('aria-hidden','true');
      Object.assign(bridge.style,{left:'0',top:'0',width:from.width+'px',height:from.height+'px',filter:'saturate(.75)',opacity:.88});
      document.body.append(bridge);gs.set(bridge,{x:from.x,y:from.y});
      // Hide content before activating its layout. The model travels alone;
      // the report hierarchy is revealed only after the target is stationary.
      const conclusionNodes=Array.from(results.querySelectorAll('.x-report-head,.x-conclusions'));
      const evidenceNodes=Array.from(results.querySelectorAll('.x-panel-head,.x-system,.x-organ,.x-model-tools,.x-system-all,.x-clinical-timeline'));
      const detailNodes=Array.from(results.querySelectorAll('.x-risk-details,.x-ai-note'));
      const chartNodes=Array.from(results.querySelectorAll('.x-charts,.x-year-toolbar'));
      revealNodes=[...conclusionNodes,...evidenceNodes,...detailNodes,...chartNodes];
      gs.set(revealNodes,{autoAlpha:0});
      results.dataset.revealPhase='travelling';
      activate();root.scrollIntoView({block:'start',behavior:'instant'});
      target=root.querySelector('#x-twin-img');previousVisibility=target.style.visibility;previousOpacity=target.style.opacity;target.style.visibility='hidden';
      const to=imageRect(target),targetStyle=getComputedStyle(target),targetOpacity=Number(targetStyle.opacity);
      handoff=gs.timeline({onComplete:()=>{
        if(version!==transitionVersion)return;
        cleanupHandoff?.();cleanupHandoff=null;handoff=null;
        const title=root.querySelector('#x-report-title');title.setAttribute('tabindex','-1');title.focus({preventScroll:true});
      }})
        .addLabel('travel',0)
        .to(bridge,{x:to.x,y:to.y,scaleX:to.width/from.width,scaleY:to.height/from.height,filter:targetStyle.filter,opacity:targetOpacity,duration:.62,ease:'power2.inOut'},'travel')
        .addLabel('settled')
        .set(results,{opacity:1},'settled')
        .set(target,{visibility:previousVisibility||'visible',opacity:0},'settled')
        .call(()=>{results.dataset.revealPhase='settled';},null,'settled')
        .to(target,{opacity:targetOpacity,duration:.08,ease:'sine.inOut'},'settled')
        .to(bridge,{opacity:0,duration:.08,ease:'sine.inOut'},'settled')
        .addLabel('conclusions','settled+=.02')
        .call(()=>{results.dataset.revealPhase='conclusions';globalThis.ZaiMoney?.play();},null,'conclusions')
        .to(conclusionNodes,{autoAlpha:1,duration:.22,ease:'sine.out'},'conclusions')
        .to(evidenceNodes,{autoAlpha:1,duration:.22,ease:'sine.out'},'conclusions')
        .addLabel('details','conclusions')
        .call(()=>{results.dataset.revealPhase='details';},null,'details')
        .to(detailNodes,{autoAlpha:1,duration:.22,ease:'sine.out'},'details')
        .call(()=>globalThis.ZaiCharts?.play(),null,'details+=.04')
        .to(chartNodes,{autoAlpha:1,duration:.22,ease:'sine.out'},'details+=.04');
    }});
    handoff.to(driver,{value:1,duration:.22,ease:'sine.inOut',onUpdate:()=>{progress=targetProgress=driver.value;draw();}},0)
      .to(right,{opacity:0,y:-6,duration:.18,ease:'sine.in'},.02)
      .to(buildAccents,{autoAlpha:0,duration:.18,ease:'sine.in'},.04);
  }
  model.addEventListener('load',()=>{if(running){prepare();draw();}});
  const sizeObserver=new ResizeObserver(()=>{if(running){prepare();draw();}});sizeObserver.observe(human);
  reduced.addEventListener('change',()=>{
    if(reduced.matches){stop();draw();}
    else if(!page.hidden&&!handoff)start(targetProgress*100);
  });
  globalThis.xiaozaiBuild={start,update,stop,cancelTransition,transitionToResults};
})();
