
  (()=>{
    const root=document.getElementById('xiaozai-stage');
    const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
    const front='assets/twin-front.webp',back='assets/twin-back.webp';
    $$('[data-x-model="front"]').forEach(im=>im.src=front);
    const diseases=[
      {name:'糖尿病相关微血管并发症进展',short:'微血管并发症',value:'77.4',end:77.4,cost:'4.16–6.5',after:'8.02',color:'#8bd6e9',system:'metabolic'},
      {name:'心衰住院',short:'心衰住院',value:'51–64',end:57.5,cost:'2.97–6.7',after:'8.85',color:'#a6e4d5',system:'circulatory'},
      {name:'复发性缺血事件',short:'缺血事件',value:'36–51',end:43.5,cost:'1.11–3.04',after:'5.23',color:'#e8b97c',system:'circulatory'},
      {name:'心律失常或猝死',short:'心律失常',value:'9.8–19',end:14.4,cost:'0.47–1.51',after:null,color:'#dc8d9b',system:'circulatory'}
    ];
    const systems={respiratory:{name:'呼吸系统',count:3,items:['降钙素原 PCT','胸部 CT','其他原始记录']},digestive:{name:'消化系统',count:4,items:['丙氨酸氨基转移酶 ALT','其他消化系统原始记录']},urinary:{name:'泌尿与生殖',count:2,items:['尿糖','估算肾小球滤过率']},circulatory:{name:'循环系统',count:13,items:['左室射血分数','血压','急诊 PCI 病程记录','其他循环系统原始记录']},blood:{name:'血液与免疫',count:6,items:['糖化血红蛋白 HbA1c','白细胞','其他血液与免疫原始记录']},metabolic:{name:'内分泌与代谢',count:5,items:['糖化血红蛋白 HbA1c','血糖','其他代谢系统原始记录']},nervous:{name:'神经系统',count:null,items:[]},motor:{name:'运动系统',count:null,items:[]}};
    const initialState=()=>({page:'import',year:10,focus:-1,mode:'combined',cost:'expected',zoom:1,back:false,playing:false,system:null,systemList:false,panX:0,panY:0});
    let state=initialState();
    let files=[],buildTimer=null,playTimer=null,toastTimer=null,lastFocused=null,drawerBack=null,previewReturn=null;
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function toast(msg){clearTimeout(toastTimer);$('#x-toast').textContent=msg;$('#x-toast').hidden=false;toastTimer=setTimeout(()=>$('#x-toast').hidden=true,3300)}

    const initialWorkflow=()=>({status:'draft',revision:0,analyzedRevision:-1,progress:0,snapshot:null});
    let workflow=initialWorkflow();
    let source='sample',localDraft=null,storageUnavailable=false;
    let restoring=false,filesDirty=false,saveTimer=null,previewUrl=null,pdfCleanup=null,previewSerial=0;
    const isSample=()=>source==='sample';
    const canShowResult=()=>!!workflow.snapshot||(isSample()&&files.length>0);
    function persist(){if(restoring||isSample())return;clearTimeout(saveTimer);saveTimer=setTimeout(saveWorkspace,220)}
    function saveWorkspace(){
      if(restoring||isSample())return;
      const data={schema:1,state:{...state,playing:false},workflow:{...workflow},caseName:$('#x-case-name').value,caseDate:$('#x-case-date').value};
      localDraft={...data,files:[...files]};
      if(storageUnavailable)return;
      const dirty=filesDirty;filesDirty=false;
      globalThis.ZaiCaseStore.save(data,dirty?localDraft.files:undefined).then(()=>{
        if(!isSample())$('#x-save-status').textContent='已保存在此浏览器';
      }).catch(()=>{
        filesDirty=dirty||filesDirty;
        if(!isSample())$('#x-save-status').textContent='浏览器未能保存，当前页面仍可继续操作';
      });
    }
    function refreshWorkflow(){
      const hasResult=!!workflow.snapshot;
      $$('.x-step').forEach(b=>{
        const unavailable=b.dataset.go==='build'?!files.length:b.dataset.go==='results'?!canShowResult():false;
        b.setAttribute('aria-disabled',String(unavailable||restoring));
        b.title=unavailable?(b.dataset.go==='build'?'先导入患者档案':'完成构建后查看结果'):'';
      });
      $$('[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===source)));
      $('#x-use-sample').hidden=isSample()&&files.length>0;
      $('#x-use-sample').textContent=isSample()?'重新载入示例病例':'体验示例病例';
      $('#x-import-hint').textContent=isSample()&&files.length?'已载入示例病例，可直接生成数字孪生。':'从一份临床原件，开启十年健康推演。';
      $('#x-source-note').textContent=isSample()?'虚构示例病例 · 仅供演示':'档案仅保存在此浏览器 · 结果为演示数据';
      $('#x-start').disabled=restoring||!files.length;
      $('#x-start span').textContent=workflow.status==='paused'?'继续构建数字孪生':workflow.status==='stale'?'重新生成数字孪生':'生成数字孪生';
      $('#x-return-result').hidden=!hasResult;
      $('#x-stale-notice').hidden=!(hasResult&&workflow.revision!==workflow.analyzedRevision);
      $('#x-report-files').textContent=(workflow.snapshot?.files.length||files.length)+' 份导入档案';
    }
    function inputsChanged(fileChange=false){
      workflow.revision++;workflow.progress=0;workflow.status=workflow.snapshot?'stale':'draft';
      if(fileChange&&!isSample())filesDirty=true;
      refreshWorkflow();persist();
    }
    function validCase(){
      if(!files.length){toast('请先选择患者档案，或体验示例病例');return false}
      if(!$('#x-case-name').value.trim()||!$('#x-case-date').value){showPage('import');$('#x-case-settings').open=true;toast('请填写病例名称与评估基准日');$('#x-case-name').focus();return false}return true;
    }
    function beginAnalysis(){if(restoring||!validCase())return;if(state.page==='build')return;if(workflow.status!=='paused')workflow.progress=0;workflow.status='running';showPage('build',true)}
    function recordResult(){
      workflow.status='complete';workflow.progress=100;workflow.analyzedRevision=workflow.revision;
      workflow.snapshot={name:$('#x-case-name').value.trim(),date:$('#x-case-date').value,files:files.map(f=>f.name),completedAt:new Date().toISOString()};
    }
    function completeBuild(){
      recordResult();
      refreshWorkflow();showPage('results');
    }
    function navigate(page){
      if(restoring)return;if(page==='build'){beginAnalysis();return}
      if(page==='results'&&!canShowResult()){toast('请先导入档案并完成数字孪生构建');return}
      if(page==='results'&&isSample()&&files.length&&state.page!=='results'){
        if(validCase())completeBuild();
        return;
      }
      if(state.page===page){closeDrawer();return}showPage(page);
    }
    function workspaceDrawer(){
      const note=isSample()?'当前为虚构示例，切换到自行导入可使用本地档案。':'档案与当前进度保存在此浏览器，可随时返回继续。';
      drawer(`<div class="x-eyebrow">ANALYSIS WORKSPACE</div><h2 id="x-drawer-title">分析工作台</h2><p>${esc($('#x-case-name').value)} · ${files.length} 份资料</p><p>${note}</p><div class="x-workspace-actions"><button class="x-primary" data-go="import">资料导入与病例信息 →</button><button class="x-primary" data-go="results" ${canShowResult()?'':'disabled'}>查看推演结果 →</button><button class="x-primary" id="x-drawer-archives">档案管理 →</button><button class="x-primary" id="x-export" ${workflow.snapshot?'':'disabled'}>报告导出 →</button><button class="x-ghost" id="x-new-case">新建分析</button></div>`);
    }
    function newCasePrompt(){drawer(`<div class="x-eyebrow">NEW ANALYSIS</div><h2 id="x-drawer-title">开始新的分析</h2><p>将替换“自行导入”中的档案与结果。本地原文件不会被删除，需要的结果可先导出报告。</p><div class="x-workspace-actions"><button class="x-primary" id="x-confirm-new">新建空白分析</button><button class="x-ghost" id="x-cancel-new">返回当前分析</button></div>`)}
    function resetCase(){
      filesDirty=true;
      loadWorkspace('local',null);
      toast('新的分析已就绪');
    }
    function sampleCase(){
      const documents=[
        ['出院小结.txt','2024-03-25  急诊入院，接受急诊 PCI。\n2024-03-26  复查血脂与糖化血红蛋白。'],
        ['检验报告.txt','检验项目包括血脂、糖化血红蛋白、血糖、白细胞和肾功能。\n本示例未提供原始检验数值与参考区间。']
      ];
      return {
        caseName:'大会示例病例 · 完全虚构',caseDate:'2026-11-17',
        files:documents.map(([name,body])=>{
          const content=['ZAI · 虚构示例病例',name.slice(0,-4),body,'仅供交互演示，风险与费用为预设示例。'].join('\n\n');
          return {name,type:'示例档案',demo:true,file:new File([content],name,{type:'text/plain',lastModified:0})};
        })
      };
    }
    // The built-in case is ephemeral. Only the local workspace may read or write patient files.
    function loadWorkspace(next,data,page='import',initial=false){
      source=next;
      state={...initialState(),...data?.state,page:'import',playing:false};
      workflow={...initialWorkflow(),...data?.workflow};
      if(workflow.status==='running')workflow.status='paused';
      files=(data?.files||[]).filter(item=>item.file instanceof Blob);
      $('#x-case-name').value=data?.caseName||'新的健康风险分析';
      $('#x-case-date').value=data?.caseDate||new Date().toLocaleDateString('sv-SE');
      $('#x-case-settings').open=false;
      $('#x-file-error').hidden=true;
      $('#x-file-list').scrollTop=0;
      $('#x-save-status').textContent=!isSample()&&storageUnavailable?'无法读取本地存储，本次修改仅在当前页面有效':'';
      syncCaseDate();renderFiles();
      if(page==='results'&&isSample())recordResult();
      if((page==='results'&&!workflow.snapshot)||(page==='build'&&!files.length))page='import';
      if(page==='build'){
        if(workflow.status!=='paused')workflow.progress=0;
        workflow.status='running';
      }
      if(initial)activatePage(page,false,true);
      else showPage(page);
    }
    async function switchSource(next,page='import',initial=false){
      if(restoring)return;
      clearTimeout(saveTimer);clearTimeout(toastTimer);$('#x-toast').hidden=true;
      if(!isSample())saveWorkspace();
      if(next==='sample'){loadWorkspace('sample',sampleCase(),page,initial);return}
      if(!localDraft){
        restoring=true;
        clearInterval(buildTimer);clearTimeout(buildTimer);stopPlayback();
        globalThis.xiaozaiBuild?.cancelTransition();
        const main=$('main');main.inert=true;
        try{
          const saved=await globalThis.ZaiCaseStore.load();
          localDraft=saved?.schema===1?saved:{};
          // Older builds saved their built-in fixture in the local workspace.
          const fixture=localDraft.files?.[0];
          if(localDraft.files?.length===1&&fixture?.name==='ZAI-虚构示例病例.txt'&&
             fixture.file?.lastModified===0&&localDraft.caseName==='大会示例病例 · 完全虚构'){
            localDraft={};filesDirty=true;
          }
        }catch{
          localDraft={};storageUnavailable=true;
        }finally{restoring=false;main.inert=false}
      }
      loadWorkspace('local',localDraft,page,initial);
    }
    function syncCaseDate(){const summary=$('#x-case-summary');summary.firstChild.textContent=$('#x-case-date').value.replaceAll('-','.')+' '}
    function syncRoute(page){
      const hash='#'+page;
      if(history.state?.zaiSource===source&&location.hash===hash)return;
      // Leaving the temporary loading screen must not restart it on Back.
      const method=history.state?.zaiSource&&location.hash!=='#build'?'pushState':'replaceState';
      history[method]({zaiSource:source},'',hash);
    }

    function stopPlayback(){clearInterval(playTimer);state.playing=false;$('#x-play-label').textContent='动态推演 1–10 年'}
    const buildStepLabels=['读取病例','阅读病例资料','保存病例证据','启用场景工具','保存健康档案'];
    function activatePage(page,animate=false,quiet=false,deferMoney=false){
      state.page=page;if(page!=='results')globalThis.ZaiAnatomy?.hide();if(page==='build'||page==='results')globalThis.ZaiAnatomy?.preload().catch(()=>{});
      $$('[data-page]').forEach(p=>{p.hidden=p.dataset.page!==page;p.classList.toggle('x-enter',p.dataset.page===page&&page==='results'&&!quiet)});
      $$('[data-go]').forEach(b=>{if(b.classList.contains('x-step')){if(b.dataset.go===page)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')}});
      if(page==='build'){
        state.system=null;state.systemList=false;state.panX=state.panY=0;state.zoom=1;state.back=false;state.focus=-1;state.year=10;state.cost='expected';
        $('#x-reading-detail').textContent=files.length?`逐份读取 · ${files.length} 份临床资料`:'逐份读取临床原件 · 演示';
        state.mode='combined';globalThis.xiaozaiBuild?.start(workflow.progress);
        startBuild();
      }
      if(page==='results'){renderResults({enter:true,hold:deferMoney});renderAnatomy();requestAnimationFrame(drawCharts)}else{globalThis.ZaiMoney?.cancel();globalThis.ZaiCharts?.cancel();}
      if(!quiet)root.scrollIntoView({block:'start',behavior:'instant'});
      refreshWorkflow();syncRoute(page);persist();
    }
    function showPage(page,animate=false){
      if(state.page==='build'&&page!=='build'&&workflow.status==='running')workflow.status='paused';
      globalThis.xiaozaiOpening?.finish();
      clearInterval(buildTimer);clearTimeout(buildTimer);buildTimer=null;
      stopPlayback();closeDrawer();
      globalThis.xiaozaiBuild?.cancelTransition();
      if(state.page==='build'&&page==='results'&&globalThis.xiaozaiBuild){
        updateProgress(100);
        globalThis.xiaozaiBuild.transitionToResults(()=>activatePage('results',false,true,true));
        return;
      }
      globalThis.xiaozaiBuild?.stop();activatePage(page,animate);
    }
    function updateProgress(value){
      const percent=Math.floor(value),step=value<12?0:value<38?1:value<62?2:value<84?3:4;
      $('#x-progress').textContent=percent;
      $('.x-track').setAttribute('aria-valuenow',percent);
      $('.x-track-fill').style.transform=`scaleX(${value/100})`;
      const message=value>=100?'数字孪生已就绪，正在呈现推演结果':`正在${buildStepLabels[step]}`;
      if($('#x-build-status').textContent!==message)$('#x-build-status').textContent=message;
      $$('.x-build-step').forEach((el,i)=>{
        const complete=i<step||value>=100,active=i===step&&value<100;
        el.classList.toggle('is-complete',complete);el.classList.toggle('is-active',active);
        if(active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
        el.querySelector('.x-build-step-marker').textContent=complete?'✓':String(i+1).padStart(2,'0');
      });
      globalThis.xiaozaiBuild?.update(value);
    }
    function startBuild(){
      const start=performance.now()-workflow.progress*180;updateProgress(workflow.progress);
      buildTimer=setInterval(()=>{
        const value=Math.min(100,(performance.now()-start)/180);workflow.progress=value;updateProgress(value);
        if(value>=100){clearInterval(buildTimer);buildTimer=setTimeout(completeBuild,180)}
      },100);
    }
    function fileSize(bytes){return bytes<1024?`${bytes} B`:bytes<1024*1024?`${(bytes/1024).toFixed(1)} KB`:`${(bytes/1024/1024).toFixed(1)} MB`}
    function updateFilesHint(){const list=$('#x-file-list');$('#x-file-list-hint').textContent=list.scrollHeight>list.clientHeight+1?'滚动查看全部资料':'支持多份导入'}
    function renderFiles(){
      const count=files.length;
      const list=$('#x-file-list'),scrollTop=list.scrollTop;
      $$('.x-console-files').forEach(el=>el.hidden=count===0);
      $$('[data-file-count]').forEach(el=>el.textContent=`${count} 份资料已就绪`);
      $('#x-archive-count').textContent=count;
      $('#x-start').disabled=count===0;
      const status=$('.x-console-status');
      status.dataset.ready=String(count>0);
      status.innerHTML=`<span class="x-dot"></span>${count?'已就绪':'待导入'}`;
      list.innerHTML=files.map((f,index)=>{
        return `<div class="x-file"><span class="x-file-symbol"><i data-lucide="file-text" aria-hidden="true"></i></span><div class="file-copy"><span class="x-file-name" title="${esc(f.name)}">${esc(f.name)}</span><small>${esc(f.type)} · ${fileSize(f.file.size)}</small></div><button class="x-file-preview" data-preview="${index}" aria-label="预览 ${esc(f.name)}" title="预览"><i data-lucide="arrow-up-right" aria-hidden="true"></i></button><button class="x-file-preview x-file-remove" data-remove="${index}" aria-label="移除 ${esc(f.name)}" title="移除"><i data-lucide="x" aria-hidden="true"></i></button></div>`;
      }).join('');
      list.scrollTop=scrollTop;
      requestAnimationFrame(updateFilesHint);
      refreshWorkflow();if(globalThis.lucide)lucide.createIcons({attrs:{width:18,height:18}});
    }
    async function addFiles(list){
      const incoming=Array.from(list);
      const supported=f=>/\.(pdf|png|jpe?g|txt)$/i.test(f.name);
      if(isSample()&&incoming.some(f=>supported(f)&&f.size<=20*1024*1024)){
        await switchSource('local');
        if(isSample())return;
      }
      const errors=[],before=files.length;
      incoming.forEach(f=>{
        if(!supported(f))errors.push(`${f.name}：暂不支持该格式`);
        else if(f.size>20*1024*1024)errors.push(`${f.name}：超过 20 MB`);
        else if(files.some(item=>item.name===f.name&&item.file.size===f.size&&item.file.lastModified===f.lastModified))errors.push(`${f.name}：已添加，请勿重复导入`);
        else files.push({name:f.name,type:/\.(png|jpe?g)$/i.test(f.name)?'图像资料':/\.pdf$/i.test(f.name)?'PDF 文档':'文本资料',file:f,demo:false});
      });
      $('#x-file-error').hidden=!errors.length;
      $('#x-file-error').textContent=errors.join('；');if(errors.length&&!$('#x-overlay').hidden)toast(errors.join('；'));
      if(files.length!==before)inputsChanged(true);renderFiles();
    }
    function clearPreview(){pdfCleanup?.();pdfCleanup=null;previewSerial++;if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}}
    function drawer(html){clearPreview();drawerBack=null;previewReturn=null;if($('#x-overlay').hidden)lastFocused=document.activeElement;$('#x-drawer-content').innerHTML=html;$('#x-overlay').hidden=false;$('#x-close').focus()}
    function closeDrawer(){clearPreview();if(!$('#x-overlay').hidden){$('#x-overlay').hidden=true;lastFocused?.focus?.()}}
    function dismissDrawer(){if(drawerBack){const backAction=drawerBack;drawerBack=null;backAction()}else closeDrawer()}
    const systemView={
      nervous:{description:'脑 · 神经 · 感官',x:.5,y:.08,scale:3.3},
      circulatory:{description:'心脏 · 血管',x:.51,y:.27,scale:2.8},
      respiratory:{description:'肺 · 气道',x:.46,y:.25,scale:2.5},
      blood:{description:'血液 · 免疫',x:.48,y:.37,scale:2.4},
      digestive:{description:'肝 · 胃 · 肠',x:.49,y:.38,scale:2.6},
      metabolic:{description:'内分泌 · 代谢',x:.51,y:.39,scale:2.7},
      urinary:{description:'肾 · 泌尿与生殖',x:.53,y:.43,scale:2.7},
      motor:{description:'骨骼 · 肌肉 · 关节',x:.5,y:.65,scale:1.9}
    };
    const systemOrder=['nervous','circulatory','respiratory','blood','digestive','metabolic','urinary','motor'];
    function knownItems(key){return systems[key].items.filter(t=>!t.startsWith('其他'))}
    function renderAnatomy(){
      const detail=!!state.system||state.systemList,panel=$('.x-body-panel');
      panel.classList.toggle('is-system-focused',detail);
      $('#x-restore-body').hidden=!detail;$('#x-system-nav').hidden=!detail;$('#x-system-detail').hidden=!detail;
      $('#x-system-nav').innerHTML=`<button data-body-all aria-pressed="${state.systemList}">查看全部</button>`+systemOrder.map(k=>`<button data-system="${k}" aria-pressed="${state.system===k}">${systems[k].name}</button>`).join('');
      if(state.system){
        const key=state.system,sys=systems[key],items=knownItems(key);
        $('#x-system-detail').innerHTML=`<header><button class="x-textbutton" data-body-reset>← 返回全身视图</button><h3>${sys.name}</h3><p>${systemView[key].description}</p><span class="x-record-count">${sys.count===null?'记录状态待核验':sys.count+' 项关联记录'}</span></header><div class="x-system-records">${items.length?items.map((t,i)=>`<article class="x-system-record"><div><h4>${t}</h4><span>待核验</span></div><strong>原件数值未提供</strong><p>核对原始值、参考区间与病程关联。</p><button data-evidence="${key}:${i}">原件与判读 <span aria-hidden="true">↗</span></button></article>`).join(''):'<div class="x-system-empty"><strong>尚无可展示的指标</strong><p>原图未提供该系统的记录，不等同于无异常。</p><button class="x-textbutton" id="x-drawer-archives">查看患者档案 →</button></div>'}${sys.count>items.length?`<p class="x-record-note">当前展示 ${items.length} 个指标入口，其余记录需关联原件后查看。</p>`:''}</div>`;
      }else if(state.systemList){
        $('#x-system-detail').innerHTML=`<header><button class="x-textbutton" data-body-reset>← 返回全身视图</button><h3>八大系统</h3><p>选择系统，查看关联指标</p></header><div class="x-all-system-list">${systemOrder.map(k=>`<button data-system="${k}"><strong>${systems[k].name}</strong><span>${systems[k].count===null?'待核验':systems[k].count+' 项记录'} →</span></button>`).join('')}</div>`;
      }
      $$('.x-system').forEach(b=>b.hidden=detail);
      $$('.x-organ').forEach(b=>{b.hidden=state.back||(detail&&b.dataset.system!==state.system);b.classList.toggle('active',b.dataset.system===state.system)});
      $$('.x-risk-target').forEach(b=>{const active=b.dataset.system===state.system;b.setAttribute('aria-pressed',String(active));b.textContent=active?'已锁靶器官':'靶器官 ↗'});
      $('#x-center-model').textContent=state.system?'聚焦所选系统':'居中';
      model();
    }
    function showSystem(key){if(!systems[key])return;closeDrawer();state.system=key;state.systemList=false;state.zoom=1;state.panX=state.panY=0;state.back=false;renderAnatomy();persist();$('#x-system-detail').focus({preventScroll:true})}
    function restoreBody(){state.system=null;state.systemList=false;state.zoom=1;state.panX=state.panY=0;state.back=false;renderAnatomy();persist();$('#x-twin-viewport').focus({preventScroll:true})}
    function showAllSystems(){closeDrawer();state.system=null;state.systemList=true;state.zoom=1;state.panX=state.panY=0;renderAnatomy();persist();$('#x-system-detail').focus({preventScroll:true})}
    function evidenceDetail(key,index){
      const name=knownItems(key)[index];if(!name)return;
      drawer(`<div class="x-eyebrow">CLINICAL BIOMARKER / 指标判读</div><h2 id="x-drawer-title">${name}</h2><p>${systems[key].name} · 临床证据回溯</p><dl class="x-evidence-fields"><div><dt>原始数值</dt><dd>未提供</dd></div><div><dt>参考区间</dt><dd>未提供</dd></div><div><dt>记录日期</dt><dd>未提供</dd></div></dl><div class="x-evidence-source">当前演示只保留指标名称与系统关联，尚无原文及数值，不能作出正常或异常判读。</div><button class="x-primary" data-evidence-source="${key}:${index}">核验病历原件 →</button>`);
    }
    function evidenceSource(key,index){
      const name=knownItems(key)[index];if(!name)return;
      drawer(`<button class="x-textbutton" data-evidence="${key}:${index}">← 返回指标判读</button><div class="x-eyebrow">SOURCE EVIDENCE / 资料依据</div><h2 id="x-drawer-title">${name} · 原件核验</h2><p>尚未关联原件页码与引用位置。</p>${files.length?`<p>可查看已导入资料，以下文件尚未自动绑定到此指标：</p>${files.map((f,i)=>`<div class="x-evidence-row"><strong>${esc(f.name)}</strong><button class="x-textbutton" data-preview="${i}">查看原件 ↗</button></div>`).join('')}`:'<div class="x-evidence-source">尚未导入患者档案。导入后可在此查看原件。</div>'}<button class="x-primary" id="x-drawer-archives">患者档案管理 →</button>`);
      drawerBack=()=>evidenceDetail(key,index);previewReturn=()=>evidenceSource(key,index);
    }
    function archiveDrawer(){drawer(`<div class="x-eyebrow">PATIENT ARCHIVES</div><h2 id="x-drawer-title">患者档案管理</h2><p>${esc($('#x-case-name').value||'新的健康风险分析')} · ${files.length} 份资料</p>${files.length?files.map((f,i)=>`<div class="x-evidence-row"><div><strong>${esc(f.name)}</strong><p style="font-size:12px;margin:4px 0 0">${fileSize(f.file.size)} · ${f.demo?'虚构示例':'本地保存'}</p></div><button class="x-textbutton" data-preview="${i}">预览 ↗</button><button class="x-textbutton" data-remove="${i}">移除</button></div>`).join(''):'<div class="x-evidence-source">暂无患者档案。导入 PDF、图片或文本开始。</div>'}<button class="x-primary" id="x-add-more">继续导入资料 ＋</button><p>移除会更新当前工作区，不会删除本地原文件。</p>`)}
    async function previewFile(index,returnTo=null){
      const f=files[index];if(!f)return;drawer(`<div class="x-eyebrow">SOURCE DOCUMENT</div><h2 id="x-drawer-title">${esc(f.name)}</h2><p>${fileSize(f.file.size)} · 本地原件预览</p><div id="x-source-preview"></div><div class="x-preview-actions" id="x-preview-actions"></div><button class="x-primary" id="${returnTo?'x-preview-back':'x-drawer-archives'}">${returnTo?'返回原件核验':'返回档案管理'}</button>`);drawerBack=returnTo;const serial=previewSerial;
      try{
        previewUrl=URL.createObjectURL(f.file);const link=document.createElement('a');link.href=previewUrl;link.download=f.name;link.textContent='下载原件';$('#x-preview-actions').append(link);
        if(/\.(png|jpe?g)$/i.test(f.name)){const im=document.createElement('img');im.src=previewUrl;im.alt=f.name;im.style.cssText='width:100%;border-radius:6px';$('#x-source-preview').append(im)}
        else if(/\.txt$/i.test(f.name)){const text=await f.file.text();if(serial!==previewSerial)return;const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;color:#c6d9ce';pre.textContent=text;$('#x-source-preview').append(pre)}
        else{pdfCleanup=globalThis.ZaiPdf.open(f.file,$('#x-source-preview'))}
      }catch{if(serial===previewSerial)$('#x-source-preview').textContent='原件暂时无法预览，请重新导入。'}
    }
    function reportDrawer(){const snap=workflow.snapshot;drawer(`<div class="x-eyebrow">REPORT EXPORT</div><h2 id="x-drawer-title">导出十年推演报告</h2><p>报告包含患者档案、八大系统证据入口、病程演进、四项风险、费用口径与十年轨迹。</p><div class="x-report-preview"><h3>临床数字孪生 · 十年健康推演</h3><p>${esc(snap.name)} / ${esc(snap.date)}</p><p>10 年风险加权期望费用（去重）</p><strong>8.71–17.75 万元</strong><p>P95：36.53 万元</p>${diseases.map(d=>`<p>${d.name}　${d.value}%</p>`).join('')}</div><button class="x-primary" id="x-download-report">下载演示报告（HTML） ↓</button><p>下载后可通过浏览器打印保存为 PDF。报告保留演示数据标识。</p>`)}
    function downloadReport(){const snap=workflow.snapshot;const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><title>ZAI十年推演演示报告</title><style>body{max-width:860px;margin:60px auto;font:16px/1.8 sans-serif;color:#173431}h1{font-size:30px}table{border-collapse:collapse;width:100%}td,th{padding:14px;border-bottom:1px solid #ccc;text-align:left}</style><h1>临床数字孪生 · 十年健康推演</h1><p>${esc(snap.name)} · ${esc(snap.date)}</p><p>设计演示报告。数值源自用户提供截图，未运行医疗分析模型。</p><h2>10 年风险加权期望费用：8.71–17.75 万元</h2><p>发生任一事件 95%；P95 36.53 万元；预计直接医疗费，2026 年价格。</p><table><tr><th>风险终点</th><th>10 年累计概率</th><th>期望费用（万元）</th></tr>${diseases.map(d=>`<tr><td>${d.name}</td><td>${d.value}%</td><td>${d.cost}</td></tr>`).join('')}</table><h2>导入档案</h2><ul>${snap.files.map(n=>'<li>'+esc(n)+'</li>').join('')}</ul><h2>十年轨迹（演示插值）</h2><table><tr><th>年份</th><th>期望费用（万元）</th>${diseases.map(d=>'<th>'+d.short+'</th>').join('')}</tr>${Array.from({length:10},(_,i)=>'<tr><td>第 '+(i+1)+' 年</td><td>'+rangeText(costAt(i+1))+'</td>'+diseases.map(d=>'<td>'+riskValue(d,i+1)+'%</td>').join('')+'</tr>').join('')}</table><h2>临床系统</h2>${Object.values(systems).map(s=>`<p>${s.name}：${s.count===null?'原图未显示记录状态':s.count+' 项关联记录'}</p>`).join('')}<h2>病程演进</h2><p>2024-03-25：急诊入院并急诊 PCI；入院当日化验。<br>2024-03-26：血脂与糖化血红蛋白。</p><p>原件、参考区间、逐年数据及模型依据需接入正式服务。本演示不补造缺失数据。</p></html>`;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='ZAI-十年健康推演-演示报告.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);toast('已生成带演示说明的报告')}
    function yearFactor(y){return Math.pow(y/10,.78)}
    function riskValue(d,y){if(y===10)return d.value;if(d.value.includes('–'))return d.value.split('–').map(v=>(Number(v)*yearFactor(y)).toFixed(1)).join('–');return(d.end*yearFactor(y)).toFixed(1)}
    function costAt(y){if(y===10)return[8.71,17.75];if(y===5)return[3.69,8.75];if(y===1)return[.46,1.31];if(y<5){const t=(y-1)/4;return[.46+(3.69-.46)*t,1.31+(8.75-1.31)*t]}const t=(y-5)/5;return[3.69+(8.71-3.69)*t,8.75+(17.75-8.75)*t]}
    function diseaseCostAt(d,y){return d.cost.split('–').map(v=>Number(v)*y/10)}
    function afterCostAt(d,y){return d.after===null?null:Number(d.after)*y/10}
    function rangeText(values){return values.map(v=>Number(v).toFixed(2)).join('–')}
    function renderResults(moneyOptions={}){
      if(moneyOptions.enter)globalThis.ZaiCharts?.begin({hold:moneyOptions.hold});else globalThis.ZaiCharts?.cancel();
      const y=state.year,selected=state.focus>=0,d=selected?diseases[state.focus]:null;
      const highest=diseases.reduce((best,item,i)=>item.end>diseases[best].end?i:best,0),lead=d||diseases[highest];
      $('#x-result-case').textContent=workflow.snapshot?.name||$('#x-case-name').value||'新的健康风险分析';
      $('#x-date-label').textContent='评估起点 '+(workflow.snapshot?.date||$('#x-case-date').value);
      $('#x-key-risk-label').textContent=selected?'当前聚焦：'+d.name+' · 再次点击取消':'累计发生概率 · M3 循证队列参考';
      $('#x-key-risk-window').textContent=`未来 ${y} 年`;
      $('#x-key-risk-evidence').dataset.system=lead.system;
      $('#x-key-risk-evidence').textContent=(selected?'当前风险证据':'最高风险证据')+' ↗';
      $('#x-risk-grid').innerHTML=diseases.map((item,i)=>{
        const value=riskValue(item,y),cost=rangeText(diseaseCostAt(item,y)),after=afterCostAt(item,y),locked=state.system===item.system;
        return `<article class="x-risk-item ${selected&&state.focus!==i?'is-muted':''}" style="--risk-color:${item.color}"><button class="x-risk-card ${state.focus===i?'selected':''}" data-risk="${i}" aria-pressed="${state.focus===i}" title="${state.focus===i?'再次点击取消选中，恢复全病种同看':'点击聚焦该病种'}"><span class="x-risk-name"><i aria-hidden="true"></i>${item.name}</span><span class="x-risk-number x-mono">${value}<small>%</small></span></button><div class="x-risk-cost"><button data-cost="expected" aria-label="${item.name}：切换期望费用" title="切换图表为风险加权期望费用">期望费用 <strong>${cost}</strong> 万</button><button class="x-risk-after" data-cost="p95" aria-label="${item.name}：切换发生后费用" ${after===null?'disabled':''}>${after===null?'发生后费用 · 未提供':'发生后 '+after.toFixed(2)+' 万'}</button></div><button class="x-risk-target" data-system="${item.system}" aria-pressed="${locked}" aria-label="查看${item.name}的靶器官证据">${locked?'已锁靶器官':'靶器官 ↗'}</button></article>`;
      }).join('');
      $('#x-chart-legend').innerHTML=diseases.map((item,i)=>`<button data-risk="${i}" aria-pressed="${state.focus===i}" title="${state.focus===i?'再次点击恢复全景':'聚焦风险与费用'}" style="--risk-color:${item.color};opacity:${!selected||state.focus===i?1:.5}"><i></i>${item.short}<span>${rangeText(diseaseCostAt(item,y))}万</span>${state.focus===i?'<b aria-hidden="true">×</b>':''}</button>`).join('');
      $('#x-year-labels').innerHTML=Array.from({length:10},(_,i)=>`<button class="${y===i+1?'active':''}" data-year="${i+1}" aria-pressed="${y===i+1}">第${i+1}年</button>`).join('');
      $('#x-year').value=y;$('#x-current-year').textContent=y;$('#x-summary-year').textContent=`未来 ${y} 年`;
      $('.x-money-summary').classList.toggle('is-risk-focused',selected);
      $('.x-money-caption span:last-child').hidden=selected;
      const expected=selected?diseaseCostAt(d,y):costAt(y),after=selected?afterCostAt(d,y):null;
      $('#x-summary-type').textContent=selected?d.short+' · '+(state.cost==='expected'?'风险加权期望费用':'一旦发生平均累计费'):(state.cost==='expected'?'风险加权期望医疗费':'高费用参考（P95）');
      const moneyText=state.cost==='expected'?rangeText(expected):selected?(after===null?'—':after.toFixed(2)):(y===10?'36.53':'—');
      globalThis.ZaiMoney.set(moneyText,{...moneyOptions,instant:state.page!=='results'});
      if(selected){
        $('#x-tail-note').innerHTML=state.cost==='expected'?`<span>一旦发生 · 平均累计费</span><strong>${after===null?'—':after.toFixed(2)} <small>万元</small></strong><small>${after===null?'原图未提供发生后费用':`未来 ${y} 年 · 单病种口径`}</small>`:`<span>对照 · 风险加权期望费用</span><strong>${rangeText(expected)} <small>万元</small></strong><small>计入发病概率的期望支出</small>`;
        $('#x-event-prob').innerHTML=`<span>${d.short}发生概率</span><b>${riskValue(d,y)}<small>%</small></b><small>未来 ${y} 年累计概率</small>`;
      }else{
        $('#x-tail-note').innerHTML=state.cost==='p95'?`<span>对照 · 风险加权期望费用</span><strong>${rangeText(expected)} <small>万元</small></strong><small>${y===10?'P95 用于观察高费用尾部':'该年度 P95 未提供，不作推算'}</small>`:`<span>${y===10?'高费用情形 · P95':'十年高费用参考 · P95'}</span><strong>36.53 <small>万元</small></strong><small>约 5% 的人医疗费用超过此值</small>`;
        $('#x-event-prob').innerHTML=y===10?'<span>发生任一事件</span><b>95<small>%</small></b><small>未来 10 年累计概率</small>':'<span>发生任一事件</span><b>—</b><small>该年度合并概率未提供</small>';
      }
      $('#x-focus-label').textContent=selected?d.short+' · 再次点击恢复全景':'4 项风险终点 · 全景联动';
      $$('[data-mode]').forEach(b=>{const active=b.dataset.mode===state.mode;b.setAttribute('aria-selected',active);b.tabIndex=active?0:-1;b.setAttribute('aria-controls','x-result-plots')});
      $$('[data-cost]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cost===state.cost));
      $('[data-cost="p95"]').title=selected?'一旦发病后的平均累计医疗费用':'全景为合计 P95，单病种为一旦发病后的平均累计费用';
      $('[data-page="results"]').dataset.view=state.mode;
      $('.x-risk-plot').hidden=state.mode==='finance';$('.x-cost-plot').hidden=state.mode==='risk';
      $('#x-risk-chart').toggleAttribute('hidden',state.mode==='finance');$('#x-cost-chart').toggleAttribute('hidden',state.mode==='risk');
      $('#x-cost-chart-head').hidden=state.mode==='risk';$('#x-financial-detail').hidden=state.mode!=='finance';
      $('#x-chart-heading').textContent=state.mode==='finance'?'医疗财务储备敞口':state.mode==='risk'?'十年风险轨迹':'十年风险与费用轨迹';
      $('#x-cost-plot-title').textContent=selected?d.short+' · '+(state.cost==='expected'?'期望费用':'发生后平均费用'):state.cost==='expected'?'风险加权期望医疗费':'合计费用 P95';
      $('#x-cost-plot-basis').textContent=selected?'万元 · 单病种':state.cost==='expected'?'万元 · 重叠终点只计一次':'万元 · 仅第 10 年有原始数值';
      requestAnimationFrame(drawCharts);
    }
    function selectYear(year){stopPlayback();state.year=Math.max(1,Math.min(10,Number(year)));renderResults();persist()}
    function drawCharts(){
      if(state.page!=='results')return;
      const svg=$('#x-risk-chart'),bars=$('#x-cost-chart');
      const w=Math.max(270,svg.clientWidth||bars.clientWidth),h=Math.max(140,svg.clientHeight||210);
      const font=innerWidth>=2100?17:innerWidth>=1600?15:innerWidth>=700?14:12,compact=w<480;
      const left=font*2.8,right=compact?14:font*13.2,top=18,bottom=compact?100:30;
      const plotW=w-left-right,plotH=h-top-bottom,px=i=>left+(i/9)*plotW,py=v=>top+(1-v/85)*plotH;
      const yearX=px(state.year-1),labelX=w-right+12,labelHeight=font*2;
      const labelY=diseases.map(d=>py(d.end));
      for(let i=1;i<labelY.length;i++)labelY[i]=Math.max(labelY[i],labelY[i-1]+labelHeight);
      labelY[labelY.length-1]=Math.min(labelY.at(-1),h-bottom-5);
      for(let i=labelY.length-2;i>=0;i--)labelY[i]=Math.min(labelY[i],labelY[i+1]-labelHeight);
      let body='<title>十年累计发病概率；点击图中年份联动费用与风险。中间年度为演示插值。</title>';
      body+=`<defs><clipPath id="x-risk-growth-clip" clipPathUnits="userSpaceOnUse"><rect data-risk-reveal x="${left-6}" y="${top-6}" width="${plotW+12}" height="${plotH+12}"/></clipPath></defs>`;
      body+=[0,40,80].map(v=>`<line x1="${left}" y1="${py(v)}" x2="${w-right+2}" y2="${py(v)}" stroke="#2d454b" stroke-width=".7"/><text x="0" y="${py(v)+3}" fill="#89a7ac" font-size="${font}">${v}%</text>`).join('');
      body+=`<rect x="${yearX-9}" y="${top-8}" width="18" height="${plotH+13}" fill="#a6e4d50b"/><line x1="${yearX}" y1="${top-5}" x2="${yearX}" y2="${py(0)}" stroke="#8caead" stroke-dasharray="3 4" opacity=".35"/>`;
      diseases.forEach((d,i)=>{
        const opacity=state.focus===-1||state.focus===i?1:.16;
        const pts=Array.from({length:10},(_,j)=>[px(j),py(d.end*yearFactor(j+1))]);
        const path=pts.map((p,j)=>`${j?'L':'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
        body+=`<g opacity="${opacity}"><g clip-path="url(#x-risk-growth-clip)"><path d="${path}" fill="none" stroke="${d.color}" stroke-width="${state.focus===i?3.5:2.6}" stroke-linejoin="round"/>`;
        body+=pts.map((p,j)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${j+1===state.year?4.5:2.2}" fill="${j+1===state.year?d.color:'#102125'}" stroke="${d.color}" stroke-width="1.5"/>`).join('');
        body+='</g><g data-risk-label>';
        if(compact){const lx=left+(i%2)*(w-left)/2,ly=h-48+Math.floor(i/2)*23;body+=`<text x="${lx}" y="${ly}" fill="${d.color}" font-size="${font-1}">${d.short} ${d.value}%</text>`}
        else body+=`<path d="M${px(9)},${py(d.end)} L${labelX},${labelY[i]}" stroke="${d.color}" stroke-width=".8" opacity=".6"/><rect x="${labelX}" y="${labelY[i]-font*.9}" width="${right-12}" height="${font*1.8}" rx="3" fill="#172d34"/><text x="${labelX+7}" y="${labelY[i]+font*.35}" font-size="${font}" fill="${d.color}">${d.short}</text><text x="${w-5}" y="${labelY[i]+font*.35}" text-anchor="end" font-size="${font}" font-weight="600" fill="#e1eceb">${d.value}%</text>`;
        body+='</g></g>';
      });
      body+=Array.from({length:10},(_,j)=>`<text x="${px(j)}" y="${h-bottom+23}" text-anchor="middle" fill="${state.year===j+1?'#bee9db':'#77939a'}" font-size="${font-1}">Y${j+1}</text><g data-chart-year="${j+1}" role="button" tabindex="0" aria-label="风险图：查看第 ${j+1} 年"><title>第 ${j+1} 年：${diseases.map(d=>d.short+' '+riskValue(d,j+1)+'%').join('；')}</title><rect x="${px(j)-plotW/18}" y="${top}" width="${plotW/9}" height="${plotH+28}" fill="transparent"/></g>`).join('');
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML=body;
      const selected=state.focus>=0,d=selected?diseases[state.focus]:null,after=state.cost==='p95';
      const bw=Math.max(270,bars.clientWidth||w),bh=Math.max(120,bars.clientHeight||160),bLeft=font*3,bRight=26,bTop=30,bBottom=30,bhPlot=bh-bTop-bBottom;
      const endValue=selected?(after?(Number(d.after)||0):diseaseCostAt(d,10)[1]):after?36.53:20;
      const bMax=Math.max(5,Math.ceil(endValue/5)*5),bx=j=>bLeft+j*(bw-bLeft-bRight)/9,by=v=>bTop+(1-v/bMax)*bhPlot;
      const barWidth=Math.min(28,(bw-bLeft-bRight)/15),proportions=[.34,.39,.19,.08];
      let barBody=`<title>${selected?d.name:'全部病种'} · ${after?'一旦发生':'风险加权期望费用'}。逐年插值仅作交互演示。</title>`;
      barBody+=[0,bMax/2,bMax].map(v=>`<line x1="${bLeft}" y1="${by(v)}" x2="${bw}" y2="${by(v)}" stroke="#2d454b" stroke-width=".7"/><text x="0" y="${by(v)+3}" fill="#89a7ac" font-size="${font}">${v}万</text>`).join('');
      for(let j=0;j<10;j++){
        const y=j+1,range=selected?diseaseCostAt(d,y):costAt(y);
        const amount=after?(selected?afterCostAt(d,y):(y===10?36.53:null)):(range[0]+range[1])/2;
        const label=amount===null?'未提供':after?amount.toFixed(2)+'万':rangeText(range)+'万';
        if(amount!==null){
          barBody+=`<g data-cost-bar="${j}" data-baseline="${by(0)}">`;
          if(selected||after){barBody+=`<rect x="${bx(j)-barWidth/2}" y="${by(amount)}" width="${barWidth}" height="${Math.max(.7,amount/bMax*bhPlot)}" rx="2" fill="${selected?d.color:'#b9dfc4'}" opacity="${y===state.year?1:.55}"/>`}
          else{let stack=0;diseases.forEach((item,k)=>{const part=amount*proportions[k];barBody+=`<rect x="${bx(j)-barWidth/2}" y="${by(stack+part)}" width="${barWidth}" height="${Math.max(.7,part/bMax*bhPlot-1)}" rx="1" fill="${item.color}" opacity="${y===state.year?1:.55}"/>`;stack+=part})}
          barBody+='</g>';
          if([0,4,9].includes(j))barBody+=`<text data-cost-label="${j}" x="${bx(j)}" y="${by(amount)-9}" text-anchor="${j===9?'end':j===0?'start':'middle'}" fill="${j===9?'#cee5de':'#9ab5b9'}" font-size="${font-1}">${label}</text>`;
        }
        barBody+=`<text x="${bx(j)}" y="${bh-2}" text-anchor="middle" fill="${y===state.year?'#d4efdf':'#89a4a9'}" font-size="${font-1}">Y${y}</text><g data-chart-year="${y}" role="button" tabindex="0" aria-label="费用图：查看第 ${y} 年"><title>第 ${y} 年 · ${label}</title><rect x="${bx(j)-(bw-bLeft-bRight)/18}" y="${bTop}" width="${(bw-bLeft-bRight)/9}" height="${bhPlot+28}" fill="transparent"/></g>`;
      }
      if(selected&&after&&d.after===null)barBody+=`<text x="${(bw+bLeft)/2}" y="${bh/2}" text-anchor="middle" fill="#a6beb4" font-size="${font}">该病种发生后费用未提供</text>`;
      bars.setAttribute('viewBox',`0 0 ${bw} ${bh}`);bars.setAttribute('aria-label',`${selected?d.name:'全部病种'} · ${after?'一旦发生费用':'风险加权期望费用'}逐年示意图`);bars.innerHTML=barBody;
      globalThis.ZaiCharts?.bind(svg,bars);
    }
    function model(){
      if(state.system){globalThis.ZaiAnatomy?.show(state.system,state.back,state.zoom);$('#x-back-model').textContent=state.back?'查看正面':'查看背面';$('#x-twin-viewport').setAttribute('aria-label','靶器官三维示意，拖动旋转，方向键旋转，加减键缩放');return}
      globalThis.ZaiAnatomy?.hide();$('#x-twin-viewport').setAttribute('aria-label','人体示意，拖动平移，方向键移动，加减键缩放');
      const im=$('#x-twin-img'),viewport=$('#x-twin-viewport'),scene=$('.x-twin-scene');
      const src=state.back?back:front;if(im.getAttribute('src')!==src)im.src=src;
      im.alt=(state.system?systems[state.system].name+' · ':'')+(state.back?'医学示意，背面视图':'医学示意，正面视图');
      $('#x-back-model').textContent=state.back?'查看正面':'查看背面';
      const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;
      const ratio=(im.naturalWidth||480)/(im.naturalHeight||1080),rw=Math.min(w,h*ratio),rh=rw/ratio,ox=(w-rw)/2,oy=(h-rh)/2;
      const target=state.system?systemView[state.system]:null,scale=(target?target.scale:1)*state.zoom;
      const tx=target?w/2-scale*(ox+rw*target.x)+state.panX:(w-w*scale)/2+state.panX;
      const ty=target?h*.46-scale*(oy+rh*target.y)+state.panY:(h-h*scale)/2+state.panY;
      scene.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
      $$('.x-organ').forEach(b=>{const v=systemView[b.dataset.system];b.style.left=(ox+rw*v.x)+'px';b.style.top=(oy+rh*v.y)+'px';b.style.transform=`translate(-50%,-50%) scale(${1/scale})`;b.hidden=state.back||((state.system||state.systemList)&&b.dataset.system!==state.system)});
    }
    root.addEventListener('click',e=>{const year=e.target.closest('[data-chart-year]');if(year){selectYear(year.dataset.chartYear);return}const b=e.target.closest('button');if(!b||restoring)return;
      if(b.dataset.source){
        if(b.dataset.source!==source||isSample()&&!files.length)switchSource(b.dataset.source);
        return;
      }
      if(b.hasAttribute('data-body-reset')){restoreBody();return}if(b.hasAttribute('data-body-all')){showAllSystems();return}if(b.dataset.evidence){evidenceDetail(...b.dataset.evidence.split(':'));return}if(b.dataset.evidenceSource){evidenceSource(...b.dataset.evidenceSource.split(':'));return}if(b.dataset.go){navigate(b.dataset.go);return}if(b.dataset.system){showSystem(b.dataset.system);return}if(b.dataset.preview!==undefined){previewFile(+b.dataset.preview,previewReturn);return}if(b.dataset.remove!==undefined){const index=+b.dataset.remove,inDrawer=!$('#x-overlay').hidden;files.splice(index,1);inputsChanged(true);renderFiles();if(inDrawer)archiveDrawer();else ($('#x-file-list [data-remove="'+Math.min(index,files.length-1)+'"]')||$('#x-drop')).focus();return}if(b.dataset.risk!==undefined){const i=+b.dataset.risk;state.focus=state.focus===i?-1:i;renderResults();persist();return}if(b.dataset.mode){state.mode=b.dataset.mode;renderResults();persist();return}if(b.dataset.cost){state.cost=b.dataset.cost;renderResults();persist();return}if(b.dataset.year){stopPlayback();state.year=+b.dataset.year;renderResults();persist();return}if(b.dataset.event!==undefined){const i=+b.dataset.event;const events=['急诊入院并急诊 PCI','入院当日化验','血脂与糖化血红蛋白'];drawer(`<div class="x-eyebrow">CLINICAL TIMELINE</div><h2 id="x-drawer-title">${events[i]}</h2><p>${i===2?'2024-03-26':'2024-03-25'}</p><div class="x-evidence-source">保留该病程节点与原始证据、关联器官、风险终点的联动入口。详细病历未随截图提供。</div><button class="x-primary" id="x-drawer-archives">查看关联档案 →</button>`);return}switch(b.id){case'x-replay-opening':globalThis.xiaozaiOpening?.play();break;case'x-menu':workspaceDrawer();break;case'x-use-sample':switchSource('sample');break;case'x-cancel-new':workspaceDrawer();break;case'x-new-case':newCasePrompt();break;case'x-confirm-new':resetCase();break;case'x-return-result':navigate('results');break;case'x-regenerate':beginAnalysis();break;case'x-fullscreen':if(!document.fullscreenElement){document.documentElement.requestFullscreen?.().catch(()=>toast('请使用浏览器菜单进入全屏'));}else{document.exitFullscreen?.();}break;case'x-start':beginAnalysis();break;case'x-drop':case'x-add-more':$('#x-files').click();break;case'x-stop':showPage('import');toast('分析已停止，导入资料已保留');break;case'x-skip':completeBuild();break;case'x-preview-back':case'x-close':dismissDrawer();break;case'x-archives':case'x-drawer-archives':archiveDrawer();break;case'x-export':if(workflow.snapshot)reportDrawer();break;case'x-download-report':downloadReport();break;case'x-restore-body':restoreBody();break;case'x-reset-model':globalThis.ZaiAnatomy?.reset();state.zoom=1;state.panX=0;state.panY=0;state.back=false;model();break;case'x-back-model':state.back=!state.back;model();break;case'x-center-model':globalThis.ZaiAnatomy?.reset();state.zoom=1;state.panX=0;state.panY=0;model();break;case'x-zoom-in':if(state.system){globalThis.ZaiAnatomy?.zoomBy(1.15);break}state.zoom=Math.min(1.65,state.zoom+.15);model();break;case'x-zoom-out':if(state.system){globalThis.ZaiAnatomy?.zoomBy(1/1.15);break}state.zoom=Math.max(.7,state.zoom-.15);model();break;case'x-all-systems':showAllSystems();break;case'x-play':if(state.playing){stopPlayback();break}state.playing=true;state.year=1;$('#x-play-label').textContent='暂停推演';renderResults();playTimer=setInterval(()=>{if(state.year>=10){stopPlayback();persist();return}state.year++;renderResults()},1000);break}});
    $('#x-files').addEventListener('change',async e=>{
      const incoming=Array.from(e.target.files);e.target.value='';
      await addFiles(incoming);
      if(!$('#x-overlay').hidden)archiveDrawer();
    });
    let dragDepth=0;
    const dropZone=$('#x-drop'),isFileDrag=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
    dropZone.addEventListener('dragenter',e=>{if(!isFileDrag(e))return;e.preventDefault();dragDepth++;dropZone.classList.add('dragging')});
    dropZone.addEventListener('dragover',e=>{if(!isFileDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy'});
    dropZone.addEventListener('dragleave',()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)dropZone.classList.remove('dragging')});
    dropZone.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;dropZone.classList.remove('dragging');addFiles(e.dataTransfer.files)});
    // Keep an accidental drop outside the upload target from navigating away from the demo.
    ['dragover','drop'].forEach(type=>document.addEventListener(type,e=>{if(isFileDrag(e))e.preventDefault()}));
    $('#x-overlay').addEventListener('click',e=>{if(e.target===$('#x-overlay'))dismissDrawer()});
    root.addEventListener('keydown',e=>{const hit=e.target.closest('[data-chart-year]');if(hit&&(e.key==='Enter'||e.key===' ')){e.preventDefault();selectYear(hit.dataset.chartYear);return}if(e.key==='Escape'){if(!$('#x-overlay').hidden)dismissDrawer();else if(state.system||state.systemList)restoreBody();}if(e.key==='Tab'&&!$('#x-overlay').hidden){const focusable=Array.from($('.x-drawer').querySelectorAll('button,input,a')).filter(el=>!el.disabled);const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
    $('#x-year').addEventListener('input',e=>{stopPlayback();state.year=+e.target.value;renderResults()});$('#x-year').addEventListener('change',persist);
    const observer=new ResizeObserver(()=>{if(state.page==='results')requestAnimationFrame(()=>{drawCharts();model()})});observer.observe(root);observer.observe($('#x-twin-viewport'));
    const fileListObserver=new ResizeObserver(updateFilesHint);fileListObserver.observe($('#x-file-list'));
    $('#x-case-date').addEventListener('input',()=>{syncCaseDate();inputsChanged()});$('#x-case-name').addEventListener('input',persist);
    const viewport=$('#x-twin-viewport');let drag=null;
    viewport.addEventListener('pointerdown',e=>{if(state.system||e.pointerType!=='mouse'||e.button!==0||e.target.closest('button'))return;viewport.focus({preventScroll:true});drag={x:e.clientX,y:e.clientY,panX:state.panX,panY:state.panY};viewport.setPointerCapture(e.pointerId);viewport.classList.add('is-dragging')});
    viewport.addEventListener('pointermove',e=>{if(!drag)return;state.panX=drag.panX+e.clientX-drag.x;state.panY=drag.panY+e.clientY-drag.y;model()});
    function endDrag(){drag=null;viewport.classList.remove('is-dragging')}
    viewport.addEventListener('pointerup',endDrag);viewport.addEventListener('pointercancel',endDrag);
    viewport.addEventListener('wheel',e=>{if(state.system||document.activeElement!==viewport)return;e.preventDefault();state.zoom=Math.max(.7,Math.min(1.65,state.zoom-e.deltaY*.001));model()},{passive:false});
    viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;if(state.system){if(globalThis.ZaiAnatomy?.key(e.key))e.preventDefault();return}const moves={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};if(moves[e.key]){e.preventDefault();state.panX+=moves[e.key][0];state.panY+=moves[e.key][1];model()}else if(['+','=','-'].includes(e.key)){e.preventDefault();state.zoom=Math.max(.7,Math.min(1.65,state.zoom+(e.key==='-'?-.15:.15)));model()}else if(e.key==='Home'){e.preventDefault();state.panX=state.panY=0;state.zoom=1;model()}});
    $('#x-twin-img').addEventListener('load',model);

    root.addEventListener('keydown',e=>{const tab=e.target.closest('[data-mode]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const all=$$('[data-mode]'),i=all.indexOf(tab),next=e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;all[next].click();all[next].focus()});
    function requestedPage(){
      return ['build','results'].includes(location.hash.slice(1))?location.hash.slice(1):'import';
    }
    window.addEventListener('popstate',()=>{
      const next=history.state?.zaiSource||'sample',page=requestedPage();
      if(next!==source){switchSource(next,page);return}
      if((page==='results'&&!canShowResult())||(page==='build'&&!files.length)){
        history.replaceState({zaiSource:source},'','#import');navigate('import');return;
      }
      navigate(page);
    });
    window.addEventListener('pagehide',()=>{clearTimeout(saveTimer);saveWorkspace()});
    // A fresh link opens the sample. A reload can resume a manually selected local workspace.
    function startWorkspace(){switchSource(history.state?.zaiSource==='local'?'local':'sample',requestedPage(),true)}
    if(document.readyState==='loading'||location.hash==='#build')document.addEventListener('DOMContentLoaded',startWorkspace,{once:true});
    else startWorkspace();

    document.addEventListener('fullscreenchange',()=>{$('#x-fullscreen').setAttribute('aria-label',document.fullscreenElement?'退出全屏演示':'进入全屏演示');$('#x-fullscreen span').textContent=document.fullscreenElement?'退出全屏':'全屏';});
    root.xiaozaiDemo={showPage,updateProgress,getState:()=>({...state}),setYear:y=>{state.year=y;renderResults()},stop:()=>{clearInterval(buildTimer);stopPlayback()}};
  })();

