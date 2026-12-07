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
  apprentice:'586e92ba399add9cf76ba2bd5a830464052cb5dbe6d7a581ae3d223a60392c7f',
  doll:'cb82d28bb9ea59d78003bc3e91006a06751d6ad0ae7046e5c953a6045bbbe80c',
  gatekeeper:'67d166fec226f9adf25c66582434aaebd1adef2b85fe31d7dd8e4fbee7398c8a',
  keeper:'dc22048659269cae10c21e373586b92e8efdf37f4d3257158d0cd24ff80ccff7',
  lantern:'ea1fd1076c191fbb56cbad9f4f55eff3af6bbfe38a493329836210722d3e3d98',
  maker:'fe2d212394ab97f5a1644b665b494eea1f80f380980975212c9b6d7e8f56e8df',
  watch:'9e0749d3158435d3440a8367816a20d51031a6b8538231025a9e89bd94d2da7c',
 };
 function modelURL(id,backup=false){
  const mirror=backup&&document.querySelector('meta[name="courtyard-model-mirror"]')?.content;
  return new URL('assets/cast-942bb295281d/'+id+'.glb',mirror||document.baseURI);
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
