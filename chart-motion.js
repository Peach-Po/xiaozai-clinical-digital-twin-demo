/* Result-entry motion only; chart values, axes and hit areas remain exact.
   Rebinding after a responsive SVG redraw continues the same animation clock. */
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clock={value:1};
  let tween=null,active=false,waiting=false,nodes=null;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{const t=clamp(v);return t*t*(3-2*t)};
  const grow=v=>1-Math.pow(1-clamp(v),3);

  function paint(){
    if(!nodes)return;
    const p=clock.value,done=p>=1;
    const reveal=smooth(p/.88);
    // A transparent SVG clip reveals the actual path and its year markers.
    // Nothing covers the chart, and all four curves share the same time axis.
    if(nodes.clip){
      if(done)nodes.clip.removeAttribute('transform');
      else nodes.clip.setAttribute('transform',`translate(${nodes.left} 0) scale(${reveal} 1) translate(${-nodes.left} 0)`);
    }
    nodes.riskLabels.forEach(el=>{
      if(done)el.removeAttribute('opacity');
      else el.setAttribute('opacity',smooth((p-.76)/.24));
    });
    nodes.bars.forEach(({el,index,baseline})=>{
      if(done)el.removeAttribute('transform');
      else{
        const scale=grow((p-index*.025)/.775);
        // Scale the entire year's stack together, anchored to the zero line.
        el.setAttribute('transform',`translate(0 ${baseline}) scale(1 ${scale}) translate(0 ${-baseline})`);
      }
    });
    nodes.costLabels.forEach(el=>{
      if(done)el.removeAttribute('opacity');
      else el.setAttribute('opacity',smooth((p-Number(el.dataset.costLabel)*.025-.48)/.25));
    });
    for(const svg of nodes.svgs){
      if(done)delete svg.dataset.growing;
      else svg.dataset.growing=waiting?'waiting':'true';
    }
  }
  function cancel(){
    tween?.kill();tween=null;active=false;waiting=false;clock.value=1;paint();
  }
  function begin({hold=false}={}){
    cancel();nodes=null;
    if(reduced.matches||!globalThis.gsap||document.hidden)return;
    active=true;waiting=hold;clock.value=0;
  }
  function play(){
    waiting=false;
    if(!active||!nodes||tween)return;
    if(reduced.matches||document.hidden){cancel();return}
    tween=gsap.to(clock,{value:1,duration:1.45,ease:'none',onUpdate:paint,onComplete:()=>{tween=null;active=false;clock.value=1;paint()}});
  }
  function bind(risk,cost){
    const clip=risk.querySelector('[data-risk-reveal]');
    nodes={svgs:[risk,cost],clip,left:Number(clip?.getAttribute('x')||0),
      riskLabels:[...risk.querySelectorAll('[data-risk-label]')],
      bars:[...cost.querySelectorAll('[data-cost-bar]')].map(el=>({el,index:Number(el.dataset.costBar),baseline:Number(el.dataset.baseline)})),
      costLabels:[...cost.querySelectorAll('[data-cost-label]')]};
    paint();
    if(active&&!waiting)play();
  }
  reduced.addEventListener('change',()=>{if(reduced.matches)cancel()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
  globalThis.ZaiCharts={begin,bind,play,cancel};
})();
