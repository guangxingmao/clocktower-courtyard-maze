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
 const base=new T.Mesh(new T.CylinderGeometry(.64,.67,.034,80),new T.MeshStandardMaterial({color:0x263635,roughness:.92,transparent:true,opacity:.43,depthWrite:false}));
 base.position.y=-.018;scene.add(base);
 const rim=new T.Mesh(new T.RingGeometry(.59,.596,80),new T.MeshBasicMaterial({color:0xbaa782,transparent:true,opacity:.55,depthWrite:false}));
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
 function mount(next){
  if(!renderer){renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));}
  model?.removeFromParent();model=next;pivot.add(model);angle=-.18;
 }
 return {show(next){mount(next);draw();},async prepare(next){
  mount(next);await renderer.compileAsync(scene,camera);draw();
 }};
}

const rolePickerMenu=(()=>{
 const get=id=>document.getElementById(id);
 const dialog=get('rolePicker'),back=get('resume'),start=get('startGame');
 const model=get('roleModel'),portraits=[],radios=[];
 const previous=get('previousRole'),next=get('nextRole');
 let turntable,returnTo='ready';
 // Compare the cast by rank within each ability. Less recovery time is better.
 const stats=[['run','常跑'],['sprint','冲刺'],['endurance','耐力'],['recovery','体力恢复']];
 function abilityBlocks(role){
  return stats.map(([key,label],i)=>{
   const score=r=>key==='recovery'?-r[key]:r[key];
   const values=[...new Set(Object.values(courtyardRoles).map(score))].sort((a,b)=>a-b);
   const rank=values.indexOf(score(role)),lit=values.length===1?4:3+Math.round(2*rank/(values.length-1));
   const blocks=Array.from({length:5},(_,n)=>n<lit?'<i class="lit"></i>':'<i></i>').join('');
   return `<li role="img" aria-label="${label}，${role.traits[i]}"><svg aria-hidden="true"><use href="#stat-${key}"/></svg><span class="statBlocks" aria-hidden="true">${blocks}</span></li>`;
  }).join('');
 }
 function inspect(id){
  const role=courtyardRoles[id];dialog.dataset.role=id;
  get('pickedName').textContent=role.name;
  get('traits').innerHTML=abilityBlocks(role);
  get('pickedSkill').textContent=role.skill;get('pickedDescription').textContent=role.description;
  get('skillCooldown').textContent=role.cooldownFrom+'冷却 '+role.cooldown+' 秒';
  turntable.show(clockmakerMotion.preview(id));
 }
 for(const [id,role] of Object.entries(courtyardRoles)){
  const card=document.createElement('label');
  card.innerHTML=`<input type="radio" name="role" value="${id}" aria-label="${role.name}"><img src="assets/portrait-${id}.webp" alt="">`;
  card.onchange=()=>inspect(id);get('roleCards').append(card);
  portraits.push({image:card.querySelector('img'),name:role.name+'头像'});radios.push(card.querySelector('input'));
 }
 function stepRole(direction){
  const current=radios.findIndex(radio=>radio.checked);
  radios[(current+direction+radios.length)%radios.length].click();
 }
 previous.onclick=()=>stepRole(-1);next.onclick=()=>stepRole(1);
 dialog.addEventListener('keydown',e=>{
  if(['Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))dialog.classList.add('keyboardFocus');
 },true);
 dialog.addEventListener('pointerdown',()=>dialog.classList.remove('keyboardFocus'),true);
 function open(id,origin){
  dialog.classList.remove('keyboardFocus');
  returnTo=origin;dialog.querySelector('[value="'+id+'"]').checked=true;
  get('startLabel').textContent=origin==='play'?'重新开局':origin==='ended'?'再玩一局':'进入庭院';
  back.hidden=origin!=='play';
  dialog.returnValue='';dialog.showModal();inspect(id);dialog.querySelector('input:checked').focus({preventScroll:true});
 }
 back.onclick=()=>dialog.close('cancel');
 dialog.addEventListener('cancel',e=>{if(returnTo==='ready')e.preventDefault();});
 async function preparePortrait({image,name}){
  for(let attempt=0;;attempt++){
   try{await image.decode();return;}
   catch{
    const url=new URL(image.src);
    if(attempt>0||url.protocol!=='file:'&&!navigator.onLine)await courtyardPreload.waitForRetry(name,'头像读取失败');
    if(url.protocol!=='file:')url.searchParams.set('retry',Date.now());
    image.src=url.href;
   }
  }
 }
 return {open,async prepare(){
  const artwork=[...dialog.querySelectorAll('.gatePlate,.keepsakePrint img')];
  await Promise.all([...portraits.map(preparePortrait),...artwork.map(image=>image.decode().catch(()=>{image.hidden=true;}))]);
  turntable=createRoleDisplay(model);
  const ids=Object.keys(courtyardRoles);
  for(const [i,id] of ids.entries()){
   await turntable.prepare(clockmakerMotion.preview(id));courtyardPreload.update('preview',(i+1)/ids.length);
  }
 },ready(initialRole){
  dialog.classList.remove('warming');start.disabled=false;open(initialRole,'ready');
 }};
})();
