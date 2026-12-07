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
 function assetLabel(name){return name==='gatekeeper'?'守卫':name.split('/').at(-1);}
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
 const modelHashes={
  apprentice:'4956efe410fb838104f76a81126f8f1ddd11b7eb7b03205e77ce2b1beadcfcf0',
  doll:'e1db0653b38d2ab675a9d29c15d9319945baf554fdf0b40e650849f8d354d5b4',
  gatekeeper:'6bb1ea3de76b2cb8d8756dd3ded03d0e3134398d75e433bc307e96d15fe44d6e',
  keeper:'36e181f3b86f49b5a05b60a23ffaf3e047e04b21c240bd4f04d4dcceae05d25c',
  lantern:'bc60aa2fdd0b0f14075e7f0fd6a547f72e126d4297d860f94f83d256107c4c53',
  maker:'ba7d208cbe76d366a21d90ced5c449acccd9efe8a707cfa466bb026cdfb510cf',
  watch:'f7a7dc5901a096ab31eaae17a6875e598f5a93554fc3ca586f34f0c876cc932c',
 };
 function modelURL(id,backup=false){
  const mirror=backup&&document.querySelector('meta[name="courtyard-model-mirror"]')?.content;
  return new URL('assets/cast-b24972a7d0ba/'+id+'.glb',mirror||document.baseURI);
 }
 // Start the first two binary requests while the engine scripts are arriving.
 // Matching the eventual CORS mode lets fetch reuse the browser's preload entry.
 if(location.protocol==='https:'||location.protocol==='http:'){
  for(const id of ['gatekeeper','keeper']){
   const hint=document.createElement('link');hint.rel='preload';hint.as='fetch';
   hint.crossOrigin='anonymous';hint.fetchPriority='low';hint.href=modelURL(id);document.head.append(hint);
  }
 }
 // Preload links fetch in parallel. Execute in dependency order, and only
 // advance after success: a missing engine script must not break later scripts.
 async function loadScripts(links){
  let done=0;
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
   update('scripts',++done/links.length);
  }
 }
 return {update,fail,modelURL,modelHashes,waitForRetry,loadScripts,transferActivity,transferEnded(name){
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
