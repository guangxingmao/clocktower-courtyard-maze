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
 canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;canvas.focus();canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX};};
 canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;angle+=(e.clientX-drag.x)*Math.PI*2/Math.max(180,width);drag.x=e.clientX;requestDraw();};
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null;};
 canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=(e.key==='ArrowRight'?1:-1)*Math.PI/12;requestDraw();};
 new ResizeObserver(draw).observe(canvas);
 return {show(next){
  if(!renderer){renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));}
  model?.removeFromParent();model=next;pivot.add(model);angle=-.18;
  draw();
 }};
}
