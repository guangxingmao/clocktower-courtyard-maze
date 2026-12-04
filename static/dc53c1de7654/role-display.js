// A phone held sideways also works with the system's portrait lock enabled.
const rotatedTouchLayout=matchMedia('(pointer:coarse) and (orientation:portrait)');
function landscapeDelta(x,y){
 return rotatedTouchLayout.matches?{x:y,y:-x}:{x,y};
}
// Render the inspection model only when its pose, viewing angle or viewport changes.
function createRoleDisplay(canvas){
 const T=THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 const pivot=new T.Group();scene.add(pivot,new T.HemisphereLight(0xfff0d7,0x99adb1,1.6));
 for(const [x,y,z,color,power] of [[-2,3,3,0xffdfad,2],[2,2,-2,0x9ce3e2,2.5]]){
  const lamp=new T.DirectionalLight(color,power);lamp.position.set(x,y,z);scene.add(lamp);
 }
 // The three GLBs share the gameplay ground plane (y = 0) and metre scale.
 // Use a single dais and camera for the whole cast, including on the first draw.
 const base=new T.Mesh(new T.CylinderGeometry(.64,.67,.034,80),new T.MeshStandardMaterial({color:0x273536,roughness:.84}));
 base.position.y=-.018;scene.add(base);
 const rim=new T.Mesh(new T.RingGeometry(.59,.596,80),new T.MeshBasicMaterial({color:0x948163}));
 rim.rotation.x=-Math.PI/2;rim.position.y=-.0005;scene.add(rim);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=96;
 const brush=shadowCanvas.getContext('2d'),shade=brush.createRadialGradient(48,48,3,48,48,47);
 shade.addColorStop(0,'rgba(0,0,0,.6)');shade.addColorStop(.55,'rgba(0,0,0,.38)');shade.addColorStop(1,'rgba(0,0,0,0)');
 brush.fillStyle=shade;brush.fillRect(0,0,96,96);
 const shadow=new T.Mesh(new T.PlaneGeometry(.90,.51),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=0;scene.add(shadow);
 camera.position.set(0,1.34,4);camera.lookAt(0,.94,0);
 let renderer,model,angle=0,drag=null,width=0,height=0,drawRequest=0;
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!model||!w||!h)return;
  if(w!==width||h!==height){
   width=w;height=h;renderer.setSize(w,h,false);
   const half=Math.max(1.12,.63*h/w);
   camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;
   camera.updateProjectionMatrix();
  }
  pivot.rotation.y=angle;renderer.render(scene,camera);
 }
 function requestDraw(){
  if(!drawRequest)drawRequest=requestAnimationFrame(()=>{drawRequest=0;draw();});
 }
 canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;canvas.focus();canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};};
 canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;angle+=landscapeDelta(e.clientX-drag.x,e.clientY-drag.y).x*Math.PI*2/Math.max(180,width);drag.x=e.clientX;drag.y=e.clientY;requestDraw();};
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null;};
 canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=(e.key==='ArrowRight'?1:-1)*Math.PI/12;requestDraw();};
 new ResizeObserver(draw).observe(canvas);
 canvas.addEventListener('webglcontextrestored',requestDraw);
 return {show(next){
  if(!renderer){renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));}
  model?.removeFromParent();model=next;pivot.add(model);angle=-.18;
  draw();
 }};
}

// Character cards can be inspected while the 3D engine and the maze are loading.
const rolePickerMenu=(()=>{
 const get=id=>document.getElementById(id);
 const dialog=get('rolePicker'),start=get('startGame'),back=get('resume'),status=get('prepareStatus');
 const model=get('roleModel'),portrait=get('rolePortrait'),figures=new Map();
 let turntable,phase='loading',requested=false,returnTo='ready',loadedGroups=0;
 const selection=()=>dialog.querySelector('input:checked').value;
 function showFigure(id){
  const figure=figures.get(id);
  portrait.hidden=Boolean(figure);model.setAttribute('aria-hidden',String(!figure));model.tabIndex=figure?0:-1;
  get('modelHint').textContent=figure?(matchMedia('(pointer:coarse)').matches?'滑动旋转':'拖动旋转 · 方向键微调'):'正在准备全身模型';
  if(!figure){portrait.src='assets/portrait-'+id+'.webp';return;}
  turntable??=createRoleDisplay(model);turntable.show(figure);
 }
 function inspect(id){
  const role=courtyardRoles[id];
  get('pickedName').textContent=role.name;
  get('traits').innerHTML=role.traits.map((trait,i)=>`<div><dt>${['常跑','冲刺','耐力','体力恢复'][i]}</dt><dd>${trait}</dd></div>`).join('');
  get('pickedIcon').setAttribute('href','#icon-'+id);
  get('pickedSkill').textContent=role.skill;get('pickedDescription').textContent=roleDescription(id);
  get('skillCooldown').textContent=(id==='maker'?'回表后冷却 ':'冷却 ')+role.cooldown+' 秒';
  showFigure(id);
 }
 function cancelRequest(){
  requested=false;start.disabled=false;start.textContent='准备后进入';back.hidden=true;start.focus();
 }
 function fail(message){
  phase='failed';requested=false;back.hidden=true;status.textContent=message;
  start.disabled=false;start.type='button';start.textContent='重新加载';start.onclick=()=>location.reload();
 }
 function scriptError(event){
  if(phase==='loading'&&event.target instanceof HTMLScriptElement)fail('游戏文件加载失败');
 }
 window.addEventListener('error',scriptError,true);
 for(const [id,role] of Object.entries(courtyardRoles)){
  const card=document.createElement('label');
  card.innerHTML=`<input type="radio" name="role" value="${id}"><img src="assets/portrait-${id}.webp" alt=""><b>${role.name}</b>`;
  card.onchange=()=>{if(requested){cancelRequest();card.querySelector('input').focus();}inspect(id);};
  get('roleCards').append(card);
 }
 function open(id,origin){
  returnTo=origin;
  dialog.querySelector('[value="'+id+'"]').checked=true;
  back.textContent=origin==='ended'?'返回结算':'继续当前局';back.hidden=origin==='ready';
  dialog.returnValue='';dialog.showModal();inspect(id);dialog.querySelector('input:checked').focus();
 }
 dialog.addEventListener('cancel',e=>{
  if(returnTo==='ready'){e.preventDefault();if(requested)cancelRequest();}
 });
 dialog.querySelector('form').addEventListener('submit',e=>{
  if(phase==='ready')return;
  e.preventDefault();
  if(phase==='failed')return;
  if(e.submitter===back){cancelRequest();return;}
  if(e.submitter!==start||requested)return;
  requested=true;start.disabled=true;start.textContent='等待开局';
  back.hidden=false;back.textContent='取消进入';back.focus();
 });
 start.textContent='准备后进入';status.textContent='正在加载模型';open('maker','ready');
 return {open,modelReady(id,figure){
  if(phase!=='loading')return;
  if(figure){figures.set(id,figure);if(id===selection())showFigure(id);}
  status.textContent='模型已就绪 '+(++loadedGroups)+' / 4';
 },lighting(){if(phase==='loading')status.textContent='正在点亮庭院';},
 ready(){
  if(phase==='failed')return;
  window.removeEventListener('error',scriptError,true);
  phase='ready';status.textContent='';start.disabled=false;start.textContent='进入庭院';back.hidden=true;
  if(requested){requested=false;dialog.close('start');}
 },fail};
})();
