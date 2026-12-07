// The clockmaker's coffers share their baked metalwork and woodwork across rounds.
function createCourtyardChests(){
 const T=THREE, instances=[], cube=new T.BoxGeometry(), bead=new T.SphereGeometry(1,8,6);
 const chestScale=.78,fadeStart=1,fadeEnd=2.4;
 const hiddenFromCell=new Map(),lastLamps=[];
 let lastView=null;
 const hoop=new T.TorusGeometry(1,.15,6,28), peg=new T.CylinderGeometry(1,1,1,16);
 function canvasMap(size,paint){
  const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
 }
 let seed=45532;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const walnut=canvasMap(256,(c,n)=>{
  c.fillStyle='#806044';c.fillRect(0,0,n,n);
  for(let i=0;i<550;i++){
   const y=rand()*n,a=rand()*6,w=.5+rand()*2;
   c.strokeStyle=i%3?'rgba(48,26,14,.23)':'rgba(216,170,112,.25)';c.lineWidth=.35+rand()*.9;c.beginPath();
   for(let x=0;x<=n;x+=4){const h=y+w*Math.sin(x*2*Math.PI/n+a)+.8*Math.sin(x*4*Math.PI/n+a);if(!x)c.moveTo(x,h);else c.lineTo(x,h);}
   c.stroke();
  }
  for(let j=0;j<4;j++){c.fillStyle='#332e25';c.fillRect(0,j*64,n,1.6);c.fillStyle='#a18358';c.fillRect(0,j*64+2,n,1);}
 });
 const enamel=canvasMap(256,(c,n)=>{
  c.fillStyle='#52736b';c.fillRect(0,0,n,n);
  for(let j=0;j<420;j++){
   const x=rand()*n,y=rand()*n,r=2+rand()*14,g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,j%3?'#253f3b4f':'#97ac8c50');g.addColorStop(1,'#50726600');
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let j=0;j<680;j++){c.fillStyle=j%3?'#b4a67b67':'#2b403967';c.fillRect(rand()*n,rand()*n,.4+rand()*3,.6);}
 });
 for(const map of [walnut,enamel])map.wrapS=map.wrapT=T.RepeatWrapping;
 const wood=new T.MeshStandardMaterial({map:walnut,roughness:.78});
 const green=new T.MeshStandardMaterial({map:enamel,roughness:.59,metalness:.22});
 const brass=new T.MeshStandardMaterial({color:0xbc9962,metalness:.42,roughness:.5});
 const iron=new T.MeshStandardMaterial({color:0x473f34,metalness:.38,roughness:.72});
 const lining=new T.MeshStandardMaterial({color:0x273c36,roughness:.95});
 const dial=material(dialColor);
 const clockFinish=dial.onBeforeCompile;
 // A recessed keyway and chased brass lip read even on the unlit side of the coffer.
 const keyFace=canvasMap(128,c=>{
  c.translate(64,64);
  const patina=c.createLinearGradient(-42,-52,48,55);
  patina.addColorStop(0,'#e2c58e');patina.addColorStop(.44,'#897445');patina.addColorStop(1,'#65553c');
  c.fillStyle=patina;c.fillRect(-64,-64,128,128);
  for(const [radius,ink] of [[58,'#594831'],[54,'#d5b781'],[45,'#544a34']]){
   c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<24;i++){
   c.save();c.rotate(i*Math.PI/12);c.fillStyle=i%3?'#b69d6d':'#584d35';c.fillRect(-1,-52,2,i%3?3:6);c.restore();
  }
  c.beginPath();c.arc(0,-9,12,Math.PI*.35,Math.PI*2.65,true);
  c.lineTo(-8,23);c.lineTo(8,23);c.closePath();
  c.fillStyle='#231f18';c.fill();c.strokeStyle='#e0bf84';c.lineWidth=2;c.stroke();
 });
 const lock=new T.MeshStandardMaterial({map:keyFace,emissiveMap:keyFace,emissive:0x695433,emissiveIntensity:.34,roughness:.56,metalness:.29});
 // Batch by material separately for the body and hinged lid so extra rivets cost no draws.
 function assembly(){
  const bins=new Map(),pose=new T.Object3D();
  function part(g,m,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
   let b=bins.get(m);if(!b){b={p:[],n:[],uv:[],index:[]};bins.set(m,b);}
   const normal=new T.Matrix3().getNormalMatrix(pose.matrix),v=new T.Vector3(),attr=g.attributes;
   const first=b.p.length/3;
   for(let i=0;i<(g.index?.count??attr.position.count);i++)b.index.push(first+(g.index?g.index.getX(i):i));
   for(let j=0;j<attr.position.count;j++){
    v.fromBufferAttribute(attr.position,j).applyMatrix4(pose.matrix);b.p.push(v.x,v.y,v.z);
    v.fromBufferAttribute(attr.normal,j).applyNormalMatrix(normal);b.n.push(v.x,v.y,v.z);b.uv.push(attr.uv.getX(j),attr.uv.getY(j));
   }
  }
  function bake(){
   const root=new T.Group();
   for(const [m,b] of bins){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setIndex(b.index);const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
   }
   return root;
  }
  return {part,bake};
 }
 // Shallow barrel vault. Its cross section also serves as the fitted profile of each strap.
 const profile=new T.Shape();profile.moveTo(-.45,0);profile.lineTo(.45,0);profile.lineTo(.45,.065);
 profile.bezierCurveTo(.39,.31,-.39,.31,-.45,.065);profile.closePath();
 const vault=new T.ExtrudeGeometry(profile,{depth:1,curveSegments:16,bevelEnabled:false});
 vault.rotateY(Math.PI/2);vault.translate(-.5,0,0);
 const body=assembly(),lid=assembly(),clasp=assembly(),b=body.part,l=lid.part;
 b(cube,iron,0,.14,0,1.48,.10,.91);
 for(const x of [-.59,.59])for(const z of [-.32,.32])b(cube,iron,x,.085,z,.19,.10,.18);
 for(const sign of [-1,1]){
  const z=sign*.416;
  b(cube,wood,0,.44,z,1.44,.50,.072);
  b(cube,brass,0,.235,z*1.075,1.43,.022,.025);
  b(cube,green,0,.696,z,1.48,.075,.09);
  b(cube,brass,0,.726,z,1.49,.015,.092);
  for(const x of [-.60,.60]){
   b(cube,iron,x,.439,z*1.073,.095,.48,.033);
   for(const y of [.28,.59])b(bead,brass,x,y,z*1.12,.023,.023,.012);
  }
  // The ring handles hang on the end plates.
  b(cube,wood,sign*.687,.44,0,.072,.50,.80);
  b(cube,green,sign*.695,.697,0,.085,.075,.85);
  b(cube,iron,sign*.738,.49,0,.040,.18,.25);
  b(hoop,brass,sign*.77,.455,0,.096,.082,.085,0,Math.PI/2);
 }
 b(cube,lining,0,.235,0,1.35,.07,.79);
 b(cube,wood,.315,.325,0,.032,.16,.77);
 b(cube,wood,.49,.325,-.075,.32,.16,.032);
 b(cube,brass,0,.465,.472,.21,.24,.038,0,0,Math.PI/4);
 b(peg,iron,0,.465,.502,.115,.022,.115,Math.PI/2);
 b(geo.dial,lock,0,.465,.516,.226,.226,1);
 for(const sign of [-1,1]){
  // Folded corner shoes wrap both faces of the lower case.
  for(const end of [-1,1]){
   b(cube,brass,sign*.652,.27,end*.458,.15,.045,.024);
   b(cube,brass,sign*.718,.29,end*.393,.025,.085,.14);
  }
 }
 l(vault,green,0,.025,.445,1.48,1,1);
 l(cube,wood,0,.016,.445,1.49,.046,.91);
 l(cube,lining,0,-.009,.445,1.35,.018,.77);
 // Pinstriping and a brass maker's mark line the underside of the open lid.
 for(const side of [-1,1]){
  l(cube,brass,0,-.021,.445+side*.342,1.23,.008,.012);
  l(cube,brass,side*.612,-.021,.445,.012,.008,.69);
  l(cube,brass,side*.557,-.022,.445+.28,.011,.008,.14,0,-side*.76);
  l(cube,brass,side*.557,-.022,.445-.28,.011,.008,.14,0,side*.76);
 }
 l(hoop,brass,0,-.024,.445,.092,.092,.032,Math.PI/2);
 l(cube,brass,0,-.026,.445,.077,.009,.077,0,Math.PI/4);
 for(const x of [-.65,-.43,.43,.65]){
  l(vault,x===-.43||x===.43?iron:brass,x,.032,.445,.065,1.12,1.025);
  l(vault,brass,x,.037,.445,.014,1.14,1.04);
 }
 for(const x of [-.43,.43]){
  b(peg,brass,x,.737,-.455,.056,.24,.056,0,0,Math.PI/2);
  l(cube,iron,x,.02,.902,.09,.09,.038);
 }
 clasp.part(cube,brass,0,-.072,0,.11,.16,.03);
 clasp.part(bead,iron,0,-.115,.019,.028,.027,.014);
 // Observatory dial set into the crown, visible from either side of a narrow corridor.
 l(peg,brass,0,.278,.445,.165,.029,.165);
 l(geo.dial,dial,0,.296,.445,.303,.303,1,-Math.PI/2);
 const bodyModel=body.bake(),lidModel=lid.bake(),claspModel=clasp.bake();
 for(const g of [cube,bead,hoop,peg,vault])g.dispose();
 const rewards={
  '冰封':{color:'#b7e4ff',symbol:'frost'},
  '穿墙':{color:'#d8b9fc',symbol:'rift'},
  '引路':{color:'#abecc2',symbol:'star'}
 };
 function rewardIcon({color,symbol}){
  return canvasMap(192,c=>{
   c.translate(96,96);c.lineCap='round';c.lineJoin='round';
   const field=c.createRadialGradient(-14,-18,3,0,0,76);field.addColorStop(0,'#394a45');field.addColorStop(1,'#101c20');
   c.fillStyle=field;c.beginPath();c.arc(0,0,75,0,2*Math.PI);c.fill();
   for(const [r,w,ink] of [[75,5,'#dfbd81'],[68,2,'#826941']]){
    c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
   }
   c.strokeStyle='#e3c998';c.lineWidth=2;
   for(let i=0;i<32;i++){c.save();c.rotate(i*Math.PI/16);c.beginPath();c.moveTo(0,-65);c.lineTo(0,i%4?-62:-58);c.stroke();c.restore();}
   c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4;c.shadowColor=color;c.shadowBlur=5;
   function line(x,y,u,v){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();}
   if(symbol==='frost')for(let i=0;i<6;i++){
    c.rotate(Math.PI/3);line(0,0,0,-39);line(-10,-21,0,-30);line(10,-21,0,-30);
   }else if(symbol==='rift'){
    c.beginPath();c.moveTo(0,-43);c.lineTo(29,0);c.lineTo(0,43);c.lineTo(-29,0);c.closePath();c.stroke();
    c.beginPath();c.moveTo(6,-30);c.lineTo(-9,3);c.lineTo(3,0);c.lineTo(-5,30);c.lineTo(12,-6);c.lineTo(1,-3);c.closePath();c.fill();
   }else{
    c.beginPath();for(let i=0;i<8;i++){const r=i%2?10:i%4?28:45,a=i*Math.PI/4;const x=r*Math.sin(a),y=-r*Math.cos(a);if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.closePath();c.fill();
   }
  });
 }
 for(const reward of Object.values(rewards))reward.map=rewardIcon(reward);
 async function prepareIcons(atlas){
  // Keep the painted emblems available if the optional illustrated sheet is missing.
  const decoded=await atlas.decode().then(()=>true,()=>false);
  const ids=['冰封','穿墙','引路'];
  for(const [i,id] of ids.entries()){
   const map=rewards[id].map,canvas=map.image;
   if(decoded){
    const ctx=canvas.getContext('2d'),width=atlas.naturalWidth/ids.length;
    ctx.setTransform(1,0,0,1,0,0);ctx.shadowBlur=0;ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(atlas,i*width,0,width,atlas.naturalHeight,0,0,canvas.width,canvas.height);
    map.needsUpdate=true;
   }
   renderer.initTexture(map);
  }
 }
 const dustGeo=new T.BufferGeometry(),dust=[];
 for(let i=0;i<24;i++)dust.push((rand()-.5)*.9,rand()*.7,(rand()-.5)*.55);
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(dust,3));
 function make(){
  const root=bodyModel.clone(),hinge=lidModel.clone();root.add(hinge);hinge.position.set(0,.74,-.445);
  root.scale.setScalar(chestScale);
  const latch=claspModel.clone();latch.position.set(0,.028,.912);hinge.add(latch);
  const coverage={value:1},materials=new Map();
  const depth=courtyardCoverageMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),coverage);
  root.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const source=mesh.material;
   if(!materials.has(source)){
    const copy=source.clone();
    if(source===dial)copy.onBeforeCompile=clockFinish;
    materials.set(source,courtyardCoverageMaterial(copy,coverage));
   }
   mesh.material=materials.get(source);mesh.customDepthMaterial=depth;
  });
  const shadow=contactShadow(root,1.86,1.28);shadow.material=shadow.material.clone();
  const fx=new T.Group();root.add(fx);
  const spill=new T.Mesh(shadowPlane,new T.MeshBasicMaterial({map:softMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  spill.rotation.x=-Math.PI/2;spill.position.y=.64;spill.scale.set(1.34,.79,1);fx.add(spill);
  const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffdda3,map:softMap,size:.052,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));fx.add(dust);
  const token=new T.Sprite(new T.SpriteMaterial({map:rewards['引路'].map,transparent:true,depthWrite:false}));fx.add(token);
  return {root,hinge,latch,fx,spill,dust,token,coverage,shadow,depth,lock:materials.get(lock),dial:materials.get(dial)};
 }
 function setReachable(chest,ready){
  chest.reachGoal=Number(ready);
 }
 function lightClasp(chest,amount){
  chest.reachLight=amount;
  chest.lock.emissiveIntensity=.34+1.11*amount;
  chest.dial.emissiveIntensity=1+.65*amount;
 }
 function place(i,index){
  if(index===0){hiddenFromCell.clear();lastView=null;lastLamps.length=0;}
  const chest=instances[index]??(instances[index]=make()),p=point(i);
  const fixture=walls.find(w=>Math.abs(w.x-p.x)+Math.abs(w.z-p.z)===2);
  let nx=0,nz=1;
  if(fixture){nx=(p.x-fixture.x)/2;nz=(p.z-fixture.z)/2;}
  else{const next=point(plan.graph[i][0]);nx=(next.x-p.x)/4;nz=(next.z-p.z)/4;}
  const setback=fixture ? .72 : 0;
  // Scale about the paving surface so the feet and shadow stay above the stone.
  chest.root.position.set(p.x-setback*nx,.036*(1-chestScale),p.z-setback*nz);
  chest.root.visible=true;chest.coverage.value=1;chest.shadow.material.opacity=shadowMaterial.opacity;
  chest.root.rotation.y=Math.atan2(nx,nz);world.add(chest.root);
  chest.i=i;chest.open=false;chest.age=0;chest.fx.visible=false;chest.hinge.rotation.x=0;chest.latch.rotation.x=0;
  setReachable(chest,false);lightClasp(chest,0);
  return chest;
 }
 // All camera and closed-chest heights lie below the top of a solid wall.
 // At its centre plane, bound the whole fan of rays from a cell to the coffer.
 function coversView(source,across,target,lateral,plane,middle,halfWall){
  const eyeRadius=cell/2,cofferRadius=1,span=Math.abs(target-source);
  const along=(plane-source)*Math.sign(target-source);
  if(along<=eyeRadius||span-along<=cofferRadius)return false;
  const a=(along-eyeRadius)/(span-eyeRadius+cofferRadius);
  const b=(along+eyeRadius)/(span+eyeRadius-cofferRadius);
  const offset=lateral-across;
  const ra=eyeRadius+(cofferRadius-eyeRadius)*a,rb=eyeRadius+(cofferRadius-eyeRadius)*b;
  return Math.max(Math.abs(across+offset*a-middle)+ra,Math.abs(across+offset*b-middle)+rb)<halfWall-.02;
 }
 function updateVisibility(cameraPosition,lights){
  const outside=Math.abs(cameraPosition.x)>halfX||Math.abs(cameraPosition.z)>halfZ||cameraPosition.y>3.35;
  const id=outside?-1:cellAt(cameraPosition.x,cameraPosition.z);
  // The occlusion bound covers the entire camera cell. Shadow reach changes only
  // when an active lamp changes fixture. An opening coffer manages its own fade.
  let changed=id!==lastView||lights.length!==lastLamps.length;
  for(let i=0;i<lights.length;i++){
   const site=lights[i].intensity>0?lights[i].userData.site:null;
   if(lastLamps[i]!==site){lastLamps[i]=site;changed=true;}
  }
  if(!changed)return;
  lastLamps.length=lights.length;lastView=id;
  let blocked=hiddenFromCell.get(id);
  if(!outside&&!blocked){
   const eye=point(id);blocked=boxes.map(chest=>{
    const p=chest.root.position;
    return walls.some(w=>w.w>w.d
     ?coversView(eye.z,eye.x,p.z,p.x,w.z,w.x,w.w/2)
     :coversView(eye.x,eye.z,p.x,p.z,w.x,w.z,w.d/2));
   });
   hiddenFromCell.set(id,blocked);
  }
  for(let i=0;i<boxes.length;i++){
   const chest=boxes[i];if(chest.open)continue;
   const p=chest.root.position;
   // A coffer behind the camera's wall may still cast into a nearby sconce.
   chest.root.visible=outside||!blocked[i]||lights.some(light=>
    light.intensity>0&&Math.hypot(p.x-light.position.x,p.z-light.position.z)<light.shadow.camera.far+1.2);
  }
 }
 function unlock(chest,buff){
  setReachable(chest,false);
  const reward=rewards[buff];chest.open=true;chest.age=0;chest.root.visible=true;chest.fx.visible=true;
  chest.token.material.map=reward.map;chest.spill.material.color.set(reward.color);
  animate(chest,0);
 }
 function animate(c,dt){
  if(c.reachLight!==c.reachGoal){
   const next=T.MathUtils.damp(c.reachLight,c.reachGoal,c.reachGoal?16:12,dt);
   lightClasp(c,reducedMotion.matches||Math.abs(next-c.reachGoal)<.006?c.reachGoal:next);
  }
  if(!c.open||!c.root.visible)return;
  c.age+=dt;
  const t=c.age,quiet=reducedMotion.matches,smooth=T.MathUtils.smoothstep;
  c.coverage.value=1-smooth(t,fadeStart,fadeEnd);
  c.shadow.material.opacity=shadowMaterial.opacity*c.coverage.value;
  if(t>=fadeEnd){c.root.visible=false;c.fx.visible=false;return;}
  if(!c.fx.visible)return;
  const swing=smooth(t,.08,.66),settle=Math.sin(Math.PI*smooth(t,.53,.82));
  c.latch.rotation.x=-.95*smooth(t,0,.13)*(1-.58*smooth(t,.28,.64));
  c.hinge.rotation.x=-1.81*swing-(quiet?0:.07*settle);
  const rise=smooth(t,.26,.94),fade=1-smooth(t,1.36,1.76);
  c.token.position.set(0,quiet?1.19:.72+.69*rise+.08*smooth(t,1.35,1.76),.075);
  const size=quiet?.58:.30+.32*rise;c.token.scale.setScalar(size);c.token.material.opacity=smooth(t,.26,.60)*fade;
  c.spill.material.opacity=.77*smooth(t,.06,.39)*(1-smooth(t,.68,1.54));
  c.dust.visible=!quiet;c.dust.position.y=.68+.62*rise;c.dust.scale.setScalar(.38+.86*rise);
  c.dust.material.opacity=.9*smooth(t,.23,.49)*(1-smooth(t,.62,1.39));
  if(t>=1.76)c.fx.visible=false;
 }
 return {place,unlock,animate,setReachable,updateVisibility,prepareIcons,iconFor(buff){return rewards[buff].map.image;}};
}
