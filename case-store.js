/* Local-only persistence. No patient files are sent to a server.
   Version 2 performs the requested one-time cleanup of the old workspace. */
(()=>{
  let connection;
  function db(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      const r=indexedDB.open('zai-clinical-workspace',2);
      r.onupgradeneeded=event=>{
        if(!r.result.objectStoreNames.contains('workspace'))r.result.createObjectStore('workspace');
        else if(event.oldVersion<2)r.transaction.objectStore('workspace').clear();
      };
      r.onblocked=()=>{const error=new Error('Close older product tabs and reload to finish clearing history');error.code='WORKSPACE_BUSY';reject(error)};
      r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
      r.onerror=()=>{connection=null;reject(r.error)};
    });
    return connection;
  }
  async function load(){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('workspace'),store=t.objectStore('workspace');let meta,files;const m=store.get('meta'),f=store.get('files');m.onsuccess=()=>meta=m.result;f.onsuccess=()=>files=f.result;t.oncomplete=()=>resolve(meta?{...meta,files:files||[]}:null);t.onerror=()=>reject(t.error)})}
  async function save(meta,files){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('workspace','readwrite'),s=t.objectStore('workspace');s.put(meta,'meta');if(files)s.put(files,'files');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
  globalThis.ZaiCaseStore={load,save};
})();
