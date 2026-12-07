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
 function update(key,fraction=1){
  if(stopped)return;
  values.set(key,Math.max(values.get(key)||0,Math.min(1,Math.max(0,fraction))));
  let total=0,next='';
  for(const [name,[weight,title]] of Object.entries(stages)){
   const value=values.get(name)||0;total+=weight*value;if(value<1&&!next)next=title;
  }
  const percent=Math.min(99,Math.floor(total));
  if(progress.value!==percent){progress.value=percent;number.textContent=percent+'%';}
  if(reconnecting.size)next='正在重新连接，继续载入模型';
  if(next&&label.textContent!==next)label.textContent=next;
 }
 function fail(message){
  if(stopped)return;stopped=true;label.textContent=message;retry.hidden=false;
 }
 function onError(e){
  if(e.target instanceof HTMLScriptElement)fail('游戏文件加载失败');
  else if(e instanceof ErrorEvent)fail('庭院启动失败');
 }
 window.addEventListener('error',onError,true);
 update('scripts',0);
 return {update,fail,watchScripts(scripts){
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
 },retryModel(name){
  reconnecting.add(name);update('models',values.get('models')||0);
 },model(name,fraction){
  reconnecting.delete(name);models.set(name,Math.max(models.get(name)||0,Math.min(1,fraction)));
  let sum=0;for(const value of models.values())sum+=value;update('models',sum/7);
 },complete(){
  if(stopped)return false;
  stopped=true;progress.value=100;number.textContent='100%';label.textContent='庭院已就绪';
  window.removeEventListener('error',onError,true);transfers?.disconnect();return true;
 }};
})();
