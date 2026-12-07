// Weights divide the opening bar between transfer, decoding and GPU work.
// Each contribution advances only when the corresponding work reports progress.
const courtyardPreload=(()=>{
 const progress=document.getElementById('loadProgress'),number=document.getElementById('loadPercent');
 const label=document.getElementById('loadLabel'),retry=document.getElementById('loadRetry');
 const stages={
  scripts:[14,'读取游戏文件'],models:[54,'载入角色、守卫与道具'],surfaces:[4,'准备庭院材质'],
  audio:[4,'准备脚步与心跳音效'],scene:[6,'点亮迷宫'],effects:[6,'准备技能与道具特效'],
  actors:[5,'准备角色动作'],preview:[5,'准备选人画面'],frame:[2,'绘制庭院首帧']
 };
 const values=new Map(),models=new Map(),reconnecting=new Set();let stopped=false;
 const pendingRetries=new Map(),waiting=new Set();let waitTimer=0,waitingFor='',lastData=0;
 function transferActivity(name){
  waiting.delete(name);waiting.add(name);lastData=performance.now();
  if(waitingFor){waitingFor='';update('models',values.get('models')||0);}
  if(!waitTimer)waitTimer=setInterval(()=>{
   if(document.hidden||waitingFor||performance.now()-lastData<5500)return;
   waitingFor=waiting.values().next().value;update('models',values.get('models')||0);
  },1000);
 }
 function assetLabel(name){return modelFiles[name]?.label||name.split('/').at(-1);}
 function update(key,fraction=1){
  if(stopped)return;
  values.set(key,Math.max(values.get(key)||0,Math.min(1,Math.max(0,fraction))));
  let total=0,next='';
  for(const [name,[weight,title]] of Object.entries(stages)){
   const value=values.get(name)||0;total+=weight*value;if(value<1&&!next)next=title;
  }
  const percent=Math.min(99,Math.floor(total));
  if(progress.value!==percent){progress.value=percent;number.textContent=percent+'%';}
  if(reconnecting.size)next='正在重连 · '+assetLabel(reconnecting.values().next().value);
  else if(waitingFor&&next===stages.models[1])next='等候模型数据 · '+assetLabel(waitingFor);
  if(pendingRetries.size){
   const [item,record]=pendingRetries.entries().next().value;
   next=assetLabel(item)+' · '+record.message+(pendingRetries.size>1?'（另有 '+(pendingRetries.size-1)+' 项）':'');
   if(location.protocol!=='file:'&&!navigator.onLine)next='网络已断开，恢复后继续';
  }
  if(next&&label.textContent!==next)label.textContent=next;
 }
 function fail(message){
  if(stopped)return;stopped=true;clearInterval(waitTimer);label.textContent=message;retry.hidden=false;
  retry.textContent='重新加载';retry.onclick=()=>location.reload();
 }
 function waitForRetry(item,message){
  if(stopped)return Promise.reject(Error(message));
  return new Promise(resume=>{
   pendingRetries.set(item,{message,resume});reconnecting.delete(item);
   retry.hidden=false;retry.textContent='继续加载';
   retry.onclick=resumeDownloads;
   update('models',values.get('models')||0);
  });
 }
 function resumeDownloads(){
  if(stopped||!pendingRetries.size)return;
  const records=Array.from(pendingRetries.values());pendingRetries.clear();retry.hidden=true;
  update('models',values.get('models')||0);
  for(const record of records)record.resume();
 }
 window.addEventListener('online',resumeDownloads);
 function onError(e){
  if(e instanceof ErrorEvent)fail('游戏脚本执行失败'+(e.filename?' · '+e.filename.split('/').at(-1).split('?')[0]:''));
  else if(e.target instanceof HTMLScriptElement&&!e.target.dataset.courtRequest)fail('游戏文件读取失败');
 }
 window.addEventListener('error',onError,true);
 update('scripts',0);
 const modelFiles={
  apprentice:{label:'学徒',bytes:470696,sha256:'4956efe410fb838104f76a81126f8f1ddd11b7eb7b03205e77ce2b1beadcfcf0'},
  doll:{label:'布洋娃娃',bytes:283320,sha256:'e1db0653b38d2ab675a9d29c15d9319945baf554fdf0b40e650849f8d354d5b4'},
  gatekeeper:{label:'守卫',bytes:477444,sha256:'6bb1ea3de76b2cb8d8756dd3ded03d0e3134398d75e433bc307e96d15fe44d6e'},
  keeper:{label:'巡夜人',bytes:454660,sha256:'36e181f3b86f49b5a05b60a23ffaf3e047e04b21c240bd4f04d4dcceae05d25c'},
  lantern:{label:'旧铜灯笼',bytes:221368,sha256:'bc60aa2fdd0b0f14075e7f0fd6a547f72e126d4297d860f94f83d256107c4c53'},
  maker:{label:'钟表师',bytes:361208,sha256:'ba7d208cbe76d366a21d90ced5c449acccd9efe8a707cfa466bb026cdfb510cf'},
  watch:{label:'回程怀表',bytes:124220,sha256:'f7a7dc5901a096ab31eaae17a6875e598f5a93554fc3ca586f34f0c876cc932c'},
 };
 function modelURL(id,backup=false){
  const mirror=backup&&document.querySelector('meta[name="courtyard-model-mirror"]')?.content;
  return new URL('assets/cast-b24972a7d0ba/'+id+'.glb',mirror||document.baseURI);
 }
 // Preload links fetch in parallel. Execute in dependency order, and only
 // advance after success: a missing engine script must not break later scripts.
 async function loadScripts(links){
  let done=0;
  const scriptURLs=new Set(Array.from(links,link=>link.href)),fetched=new Set();
  const report=()=>update('scripts',(.65*fetched.size+.35*done)/links.length);
  function mark(url){
   if(!scriptURLs.has(url)||fetched.has(url))return;
   fetched.add(url);report();
  }
  const onLoad=e=>mark(e.currentTarget.href);
  // On-demand audio fallbacks have a URL but no preload link in the document.
  for(const link of links)link.addEventListener?.('load',onLoad,{once:true});
  for(const entry of performance.getEntriesByType('resource')){
   if(entry.responseEnd&&!(entry.responseStatus>=400))mark(entry.name);
  }
  for(const link of links){
   const name=new URL(link.href).pathname.split('/').at(-1);
   let attempt=0;
   while(!stopped){
    const url=new URL(link.href);
    if(attempt&&url.protocol!=='file:')url.searchParams.set('retry',Date.now());
    const ok=await new Promise(resolve=>{
     const tag=document.createElement('script');tag.src=url.href;tag.dataset.courtRequest='script';
     tag.onload=()=>resolve(true);tag.onerror=()=>{tag.remove();resolve(false);};
     document.head.append(tag);
    });
    if(ok)break;
    if(++attempt>1)await waitForRetry(name,'游戏文件读取失败');
   }
   if(stopped)return;
   mark(link.href);done++;report();
  }
  for(const link of links)link.removeEventListener?.('load',onLoad);
 }
 return {update,fail,modelURL,modelFiles,waitForRetry,loadScripts,transferActivity,transferEnded(name){
  waiting.delete(name);lastData=performance.now();waitingFor='';
  if(!waiting.size){clearInterval(waitTimer);waitTimer=0;}
  update('models',values.get('models')||0);
 },retryModel(name){
  reconnecting.add(name);update('models',values.get('models')||0);
 },model(name,fraction){
  reconnecting.delete(name);models.set(name,Math.max(models.get(name)||0,Math.min(1,fraction)));
  let sum=0;for(const value of models.values())sum+=value;update('models',sum/7);
 },complete(){
  if(stopped)return false;
  stopped=true;clearInterval(waitTimer);progress.value=100;number.textContent='100%';label.textContent='庭院已就绪';
  window.removeEventListener('error',onError,true);window.removeEventListener('online',resumeDownloads);return true;
 }};
})();

const courtyardModelDelivery=(()=>{
 const pendingModelTransfers=[];
 let availableModelTransfers=4;
 const primaryMisses=new Set();
 let verifiedMirror=false;
 async function fetchCourtyardModel(id,retry){
  if(availableModelTransfers>0)availableModelTransfers--;
  else await new Promise(resolve=>pendingModelTransfers.push(resolve));
  try{
   const primary=courtyardPreload.modelURL(id),mirror=courtyardPreload.modelURL(id,true);
   const mirrored=mirror.href!==primary.href;
   // Only switch queued files after two separate primary failures and a full,
   // validated model from the mirror. In-flight transfers keep their source.
   const mirrorFirst=mirrored&&verifiedMirror&&primaryMisses.size>=2;
   const first=mirrorFirst?mirror:primary,second=mirrorFirst?primary:mirror;
   try{
    return await readCourtyardModel(first,id,retry,second);
   }catch{
    if(mirrorFirst){primaryMisses.clear();verifiedMirror=false;}
    else if(mirrored)primaryMisses.add(id);
    courtyardPreload.retryModel(id);
   }
   const bytes=await readCourtyardModel(second,id,true,null);
   if(mirrored&&!mirrorFirst)verifiedMirror=true;
   return bytes;
  }finally{
   const next=pendingModelTransfers.shift();
   if(next)next();else availableModelTransfers++;
  }
 }
 async function readCourtyardModel(url,id,retry,standby){
  const file=courtyardPreload.modelFiles[id],controller=new AbortController();
  let timer,probeTimer,received=false;
  const probe=new AbortController();
  if(standby&&standby.origin!==url.origin){
   // A header-only probe leaves the primary transfer running. Switch only if
   // the mirror replies and the primary still has not delivered a single chunk.
   const wait=Math.min(8000,Math.max(4600,(navigator.connection?.rtt||0)*6));
   probeTimer=setTimeout(async()=>{
    if(received||document.hidden||navigator.onLine===false)return;
    try{
     const response=await fetch(standby,{method:'HEAD',signal:probe.signal,cache:'no-store',priority:'low'});
     if(response.ok&&!received&&!probe.signal.aborted)controller.abort();
    }catch{}
   },wait);
  }
  function receivedBytes(){if(!received){received=true;clearTimeout(probeTimer);probe.abort();}}
  function watch(){
   clearTimeout(timer);
   timer=setTimeout(()=>{if(document.hidden)watch();else controller.abort();},retry?20000:14000);
  }
  try{
   courtyardPreload.transferActivity(id);watch();
   let response;
   // All seven models block entry. On a slow link, low-priority requests can
   // sit behind the scripts until the inactivity timer mistakes the queue for a stall.
   try{response=await fetch(url,{signal:controller.signal,cache:retry?'reload':'default'});}
   catch(error){throw Error(controller.signal.aborted?'连接超时':'网络连接失败',{cause:error});}
   if(!response.ok)throw Error('下载失败（HTTP '+response.status+'）');
   watch();
   let bytes;
   if(response.body?.getReader){
    const reader=response.body.getReader();
    bytes=new Uint8Array(file.bytes);let length=0,headerChecked=false;
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     if(!value.length)continue;
     receivedBytes();
     if(length+value.length>file.bytes)throw Error('模型文件不完整');
     bytes.set(value,length);length+=value.length;
     if(!headerChecked&&length>=12){
      const header=new DataView(bytes.buffer,0,12);
      if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw Error('收到的文件不是模型');
      if(header.getUint32(8,true)!==file.bytes)throw Error('模型文件不完整');
      headerChecked=true;
     }
     watch();courtyardPreload.transferActivity(id);
     courtyardPreload.model(id,.88*length/file.bytes);
    }
    if(length!==file.bytes)throw Error('模型文件不完整');
   }else{receivedBytes();bytes=new Uint8Array(await response.arrayBuffer());}
   clearTimeout(timer);
   const view=new DataView(bytes.buffer);
   if(bytes.length!==file.bytes||bytes.length<12||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.length)throw Error('模型文件不完整');
   if(globalThis.crypto?.subtle){
    const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const hex=Array.from(sum,b=>b.toString(16).padStart(2,'0')).join('');
    if(hex!==file.sha256)throw Error('模型校验失败');
   }
   courtyardPreload.model(id,.88);return bytes.buffer;
  }catch(error){
   if(controller.signal.aborted)throw Error('连接超时',{cause:error});
   if(error instanceof TypeError)throw Error('下载中断',{cause:error});
   throw error;
  }finally{
   clearTimeout(timer);clearTimeout(probeTimer);probe.abort();controller.abort();courtyardPreload.transferEnded(id);
  }
 }

 // Let asset transfer and validation overlap engine setup. Store the settled
 // result until the loader is ready, including failures during bootstrap.
 const openingTransfers=new Map();
 if(location.protocol==='http:'||location.protocol==='https:'){
  for(const id of ['gatekeeper','keeper','lantern','maker','watch','apprentice','doll']){
   openingTransfers.set(id,fetchCourtyardModel(id,false).then(bytes=>({bytes}),error=>({error})));
  }
 }
 async function take(id,retry){
  const opening=openingTransfers.get(id);
  if(!opening)return fetchCourtyardModel(id,retry);
  openingTransfers.delete(id);
  const result=await opening;
  if(result.error)throw result.error;
  return result.bytes;
 }
 return {take};
})();
