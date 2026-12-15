/* Mozilla PDF.js: render local bytes, never upload a document. */
(()=>{
 let modulePromise;
 function open(file,host){
   let cancelled=false,documentTask,documentPdf,renderTask,pageNumber=1,busy=false;
   host.innerHTML='<p class="x-pdf-status" role="status">正在打开 PDF…</p><div class="x-pdf-navigation" hidden><button class="x-ghost" data-pdf-prev aria-label="PDF 上一页">←</button><span data-pdf-page></span><button class="x-ghost" data-pdf-next aria-label="PDF 下一页">→</button></div><canvas class="x-pdf-canvas" role="img" aria-label="PDF 原件页面"></canvas>';
   const status=host.querySelector('.x-pdf-status'),canvas=host.querySelector('canvas'),nav=host.querySelector('.x-pdf-navigation'),prev=host.querySelector('[data-pdf-prev]'),next=host.querySelector('[data-pdf-next]'),label=host.querySelector('[data-pdf-page]');
   async function showPage(n){
     if(cancelled||busy)return;busy=true;prev.disabled=next.disabled=true;
     try{const page=await documentPdf.getPage(n);if(cancelled)return;const raw=page.getViewport({scale:1}),scale=Math.min(devicePixelRatio||1,2)*Math.max(240,host.clientWidth)/raw.width,view=page.getViewport({scale});
       canvas.width=Math.floor(view.width);canvas.height=Math.floor(view.height);renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport:view});await renderTask.promise;if(cancelled)return;
       pageNumber=n;label.textContent=`第 ${n} / ${documentPdf.numPages} 页`;canvas.setAttribute('aria-label',`${file.name}，第 ${n} 页`);status.hidden=true;nav.hidden=false;
     }catch(error){if(!cancelled){status.hidden=false;status.textContent='该页暂时无法显示，可下载原件查看。'}}
     finally{busy=false;if(!cancelled){prev.disabled=pageNumber<=1;next.disabled=pageNumber>=documentPdf.numPages}}
   }
   prev.addEventListener('click',()=>showPage(pageNumber-1));next.addEventListener('click',()=>showPage(pageNumber+1));
   (async()=>{try{modulePromise ||= import('./assets/pdfjs/pdf.mjs');const lib=await modulePromise;if(cancelled)return;lib.GlobalWorkerOptions.workerSrc='assets/pdfjs/pdf.worker.mjs';const data=new Uint8Array(await file.arrayBuffer());if(cancelled)return;
     documentTask=lib.getDocument({data,isEvalSupported:false,useSystemFonts:true});documentPdf=await documentTask.promise;if(cancelled){documentPdf.destroy();return}await showPage(1);
   }catch(error){if(!cancelled){status.textContent=error.name==='PasswordException'?'此 PDF 已加密，请先解锁后导入，或下载原件查看。':'PDF 无法打开，请检查文件，或下载原件查看。';canvas.hidden=true}}})();
   return ()=>{cancelled=true;renderTask?.cancel();documentTask?.destroy()};
 }
 globalThis.ZaiPdf={open};
})();
