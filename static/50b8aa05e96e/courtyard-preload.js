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
 const values=new Map(),models=new Map(),reconnecting=new Set();let stopped=false,transfers;
 const waiting=new Set();let waitTimer=0,waitingFor='',lastData=0;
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
  if(next&&label.textContent!==next)label.textContent=next;
 }
 function fail(message){
  if(stopped)return;stopped=true;clearInterval(waitTimer);label.textContent=message;retry.hidden=false;
 }
 function onError(e){
  if(e.target instanceof HTMLScriptElement)fail('游戏文件加载失败');
  else if(e instanceof ErrorEvent)fail('庭院启动失败');
 }
 window.addEventListener('error',onError,true);
 update('scripts',0);
 function modelURL(id){return new URL('assets/cast-942bb295281d/'+id+'.glb',document.baseURI);}
 // Start the first two binary requests while the engine scripts are arriving.
 // Matching the eventual CORS mode lets fetch reuse the browser's preload entry.
 if(location.protocol==='https:'||location.protocol==='http:'){
  for(const id of ['gatekeeper','keeper']){
   const hint=document.createElement('link');hint.rel='preload';hint.as='fetch';
   hint.crossOrigin='anonymous';hint.fetchPriority='low';hint.href=modelURL(id);document.head.append(hint);
  }
 }
 return {update,fail,modelURL,watchScripts(scripts){
  const urls=new Set(Array.from(scripts,s=>s.src)),done=new Set();
  function downloaded(url){
   if(!urls.has(url)||done.has(url))return;
   done.add(url);update('scripts',done.size/urls.size);
  }
  for(const script of scripts){
   script.addEventListener('load',()=>downloaded(script.src),{once:true});
   script.addEventListener('error',()=>fail('游戏文件加载失败'),{once:true});
  }
  if(typeof PerformanceObserver!=='undefined'){
   transfers=new PerformanceObserver(list=>{for(const entry of list.getEntries())downloaded(entry.name);});
   transfers.observe({entryTypes:['resource']});
   for(const entry of performance.getEntriesByType('resource'))downloaded(entry.name);
  }
 },transferActivity,transferEnded(name){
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
  window.removeEventListener('error',onError,true);transfers?.disconnect();return true;
 }};
})();
