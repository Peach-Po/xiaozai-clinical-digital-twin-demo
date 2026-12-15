/* Animate the cost display only. Data and accessible text always stay exact. */
(()=>{
  const value=document.getElementById('x-money-value');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const digits=document.createElement('span');digits.className='x-money-digits';digits.setAttribute('aria-hidden','true');
  value.replaceChildren(digits);value.setAttribute('role','text');
  let tween=null,target='',current=[],finishValues=[],pending=false;
  const numbers=text=>/^\d+(?:\.\d+)?(?:–\d+(?:\.\d+)?)?$/.test(text)?text.split('–').map(Number):null;
  function paint(values){current=values.slice();digits.textContent=values.map(v=>v.toFixed(2)).join('–')}
  function cancel(){tween?.kill();tween=null;pending=false;if(target){current=finishValues.slice();digits.textContent=target;delete value.dataset.counting}}
  function run(duration){
    pending=false;
    if(reduced.matches||!globalThis.gsap||!finishValues.length){cancel();return}
    const from=current.slice(),progress={value:0};value.dataset.counting='true';
    tween=gsap.to(progress,{value:1,duration,ease:'power2.out',onUpdate:()=>paint(finishValues.map((v,i)=>from[i]+(v-from[i])*progress.value)),onComplete:()=>{tween=null;current=finishValues.slice();digits.textContent=target;delete value.dataset.counting}});
  }
  function set(text,{enter=false,hold=false,instant=false}={}){
    if(text===target&&!enter)return;
    const previous=current.slice();tween?.kill();tween=null;pending=false;delete value.dataset.counting;
    target=text;finishValues=numbers(text)||[];
    value.dataset.target=text;value.setAttribute('aria-label',text);
    if(!finishValues.length||instant||reduced.matches||!globalThis.gsap){cancel();return}
    if(enter){paint(finishValues.map(()=>0));pending=hold;if(!hold)run(1.3)}
    else if(previous.length===finishValues.length){paint(previous);run(.38)}
    else cancel();
  }
  function play(){if(pending)run(1.3)}
  reduced.addEventListener('change',()=>{if(reduced.matches)cancel()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
  globalThis.ZaiMoney={set,play,cancel};
})();
