'use strict';
const T=THREE,$=id=>document.getElementById(id), canvas=$('scene');
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch(e){courtyardPreload.fail('请开启浏览器图形加速后重试');throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(66,1,.045,80);
const courtyardSkyMap=courtyardSurfaces.sky();
scene.fog=new T.Fog(0x152029,.4,8);
scene.add(new T.HemisphereLight(0xb5cbd5,0x6d7670,.23));
const moonlight=new T.DirectionalLight(0xa1b6c8,.14);
moonlight.position.set(-6,11,-4);scene.add(moonlight);
const wallLights=Array.from({length:4},()=>{
 const light=new T.SpotLight(0xffca87,0,4.4,Math.PI*.30,.83,2);
 light.castShadow=true;light.shadow.autoUpdate=false;light.shadow.mapSize.set(256,256);
 light.shadow.camera.near=.12;light.shadow.camera.far=4.8;light.shadow.normalBias=.015;
 scene.add(light,light.target);return light;
});
const courtyardFog=createCourtyardFog(wallLights.length,courtyardSkyMap,.27);
scene.background=scene.fog.color;scene.add(courtyardFog.sky);
const softMap=courtyardSurfaces.softGlow();
const updateLampDust=createLampDust(scene,softMap,wallLights.length);
const guardFootfall=createGuardFootfall();
const sleepingBeacon=createSleepingBeacon();
scene.add(sleepingBeacon);
function resetSleepingBeacon(){
 sleepingBeacon.position.copy(guard.position);
 // The stone seal sits at y=.044, just above the courtyard paving.
 sleepingBeacon.position.y+=.052;
 sleepingBeacon.visible=true;
 sleepingBeacon.material.uniforms.strength.value=1;
 sleepingBeacon.material.uniforms.drift.value=0;
 sleepingBeacon.material.uniforms.secondsLeft.value=5;
}
const haloMaterial=new T.SpriteMaterial({map:softMap,color:0xffa548,opacity:.22,blending:T.AdditiveBlending,depthWrite:false});
const lampHalos=wallLights.map(()=>{
 const halo=new T.Sprite(haloMaterial);halo.scale.set(1.32,1.48,1);scene.add(halo);return halo;
});
const shadowMaterial=new T.MeshBasicMaterial({map:softMap,color:0x081214,transparent:true,opacity:.74,depthWrite:false});
const shadowPlane=new T.PlaneGeometry();
function contactShadow(root,width,depth){
 const shade=new T.Mesh(shadowPlane,shadowMaterial);
 shade.rotation.x=-Math.PI/2;shade.position.y=.047;
 shade.scale.set(width,depth,1);root.add(shade);return shade;
}
let lampSites=[];
const mats=new Map(),geo={box:new T.BoxGeometry(),leaf:new T.IcosahedronGeometry(1,0),cone:new T.ConeGeometry(1,1,8),roof:new T.ConeGeometry(1,1,4),pole:new T.CylinderGeometry(.5,.5,1,12)};
geo.roof.rotateY(Math.PI/4);
geo.courtFloor=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
function material(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.93,flatShading:true}));return mats.get(color);}
const paving=[0xdac8a5,0xd7c5a1,0xd5c3a0];
const flagstone=courtyardSurfaces.masonry(false);
const wetStone=courtyardSurfaces.wetStone();
for(const color of paving){
 const m=material(color);
 Object.assign(m,flagstone,{roughness:.84,roughnessMap:wetStone});
 // The approach and courtyard use the same physical scale for mortar and wet stone.
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   // Wet crowns catch a broken reflection under a lantern; the recessed joints stay matte.
   float crown=smoothstep(.023,.14,dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)));
   float wet=(1.-smoothstep(.21,.64,roughnessFactor))*crown;
   roughnessFactor=mix(max(.60,roughnessFactor),roughnessFactor,crown);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.81,.87,.87),wet);
   roughnessFactor=mix(roughnessFactor,max(.16,roughnessFactor*.78),wet);`);
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
   #ifdef USE_INSTANCING
    vec3 pavingPosition=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;
    vMapUv=pavingPosition.xz*vec2(.34,-.34);
    vNormalMapUv=vMapUv;
    vRoughnessMapUv=pavingPosition.xz*.16;
   #endif`);
 };
}
const masonry=0xcbd0bc,limestone=0x939c90,copper=0x546c68,brassTrim=0xb89b65;
const wallStone=material(masonry);Object.assign(wallStone,courtyardSurfaces.masonry(true));
// Vary the damp line over continuous metres, including across adjacent wall instances.
wallStone.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 stoneWorld;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
  #ifdef USE_INSTANCING
   stoneWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   float along=abs(normal.z)>.5?stoneWorld.x*sign(normal.z):-stoneWorld.z*sign(normal.x);
   vMapUv=(abs(normal.y)>.5?vec2(stoneWorld.x,-stoneWorld.z*sign(normal.y)):vec2(along,stoneWorld.y))*.30;
   vNormalMapUv=vMapUv;
  #else
   stoneWorld=(modelMatrix*vec4(position,1.)).xyz;
  #endif`);
 shader.fragmentShader='varying vec3 stoneWorld;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  float course=.95+.23*sin(stoneWorld.x*1.15+stoneWorld.z*.93)+.11*sin(dot(stoneWorld.xz,vec2(3.7,2.9)));
  float damp=1.-smoothstep(.46,course+.28,stoneWorld.y);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.84,.79),damp);`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor-=.23*damp;`);
};
const cutLimestone=material(limestone);cutLimestone.map=courtyardSurfaces.cutStone();
cutLimestone.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
  #ifdef USE_INSTANCING
   mat4 stonePose=modelMatrix*instanceMatrix;
   vec3 q=(stonePose*vec4(position,1.)).xyz;
   mat3 axes=mat3(stonePose);
   vec3 face=abs(cross(axes[1],axes[2])*normal.x+cross(axes[2],axes[0])*normal.y+cross(axes[0],axes[1])*normal.z);
   vMapUv=(face.y>max(face.x,face.z)?q.xz:(face.x>face.z?q.zy:q.xy))*.82;
  #endif`);
};
material(copper).metalness=.32;material(copper).roughness=.58;
material(brassTrim).metalness=.36;material(brassTrim).roughness=.55;
const dialColor=0xf2dfbd,dialMat=material(dialColor);
const setDialTime=courtyardSurfaces.clockFace(document.getElementById('wardClock'),dialMat);
dialMat.emissive.setHex(0x7a633e);
geo.dial=new T.CircleGeometry(.5,48);
geo.arch=new T.TorusGeometry(1,.038,6,32,Math.PI);
geo.rim=new T.TorusGeometry(.5,.032,8,48);
// The wire loops on lanterns and grilles are at most 18 cm across.
geo.hangerRing=new T.TorusGeometry(.5,.032,6,20);
const clothAir={value:new T.Vector4(0,0,0,0)};
const clothDepth=bindHangingCloth(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));
prepareArchitecture();
const paneLightMap=courtyardSurfaces.fanlightCast(material(0xeaccaa).map);
const paneLight=new T.MeshStandardMaterial({
 map:paneLightMap,emissiveMap:paneLightMap,emissive:0xd8c394,
 roughness:.96,transparent:true,opacity:.55,depthWrite:false
});
geo.spandrel=gateSpandrel();
const lampGlass=0xffc47e;
const glassMaterial=material(lampGlass);
glassMaterial.emissive.setHex(0xffce92);glassMaterial.emissiveIntensity=.9;
glassMaterial.emissiveMap=courtyardSurfaces.lanternPanes();
const flameClock={value:new T.Vector2()};
glassMaterial.onBeforeCompile=shader=>{
 shader.uniforms.flameClock=flameClock;
 shader.vertexShader='varying float wickLight;\nuniform vec2 flameClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  wickLight=1.;
  #ifdef USE_INSTANCING
   vec3 centre=(modelMatrix*instanceMatrix[3]).xyz;
   float phase=dot(centre.xz,vec2(.71,.43));
   wickLight+=flameClock.y*(.039*sin(flameClock.x*2.2+phase)+.019*sin(flameClock.x*4.3+phase*.7));
  #endif`);
 shader.fragmentShader='varying float wickLight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance*=wickLight;`);
};
// A little light escapes sideways through the glass and catches the wall behind it.
const spill=document.createElement('canvas');spill.width=spill.height=64;
const spillCtx=spill.getContext('2d'),falloff=spillCtx.createRadialGradient(32,32,1,32,32,32);
falloff.addColorStop(0,'rgba(255,183,102,.21)');falloff.addColorStop(.5,'rgba(255,173,88,.07)');falloff.addColorStop(1,'rgba(255,173,88,0)');
spillCtx.fillStyle=falloff;spillCtx.fillRect(0,0,64,64);
geo.spill=new T.PlaneGeometry();
const spillMap=new T.CanvasTexture(spill);spillMap.colorSpace=T.SRGBColorSpace;
const spillMaterial=new T.MeshBasicMaterial({map:spillMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
function shape(parent,kind,color,x,y,z,w,h,d){
 const m=new T.Mesh(geo[kind],material(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
}
const ground=shape(scene,'box',0xc5c7c0,0,-2.2,0,380,.3,380);ground.castShadow=false;courtyardFog.bind(ground);
let world,plan,player,guard,boxes,walls,wallBins,batches,decorSeed;
const guide=createCourtyardGuide();
const W=22,H=15,cell=4,N=W*H,halfX=W*cell/2,halfZ=H*cell/2;
const wallThickness=.56;
const indexedWallRadius=.5;
const cameraPadding=.17;
const sightPadding=.08;
const point=i=>({x:(i%W+.5)*cell-halfX,z:(Math.floor(i/W)+.5)*cell-halfZ});
const cellAt=(x,z)=>T.MathUtils.clamp(Math.floor((x+halfX)/cell),0,W-1)+W*T.MathUtils.clamp(Math.floor((z+halfZ)/cell),0,H-1);
const rotunda=Array.from({length:6},(_,i)=>(Math.floor(H/2)-1+Math.floor(i/2))*W+W/2-1+i%2);
function routes(start,graph=plan.graph){
 const prev=new Int16Array(N).fill(-1),dist=new Int16Array(N).fill(-1),q=[start];dist[start]=0;
 for(let k=0;k<q.length;k++){const a=q[k];for(const b of graph[a])if(dist[b]<0){dist[b]=dist[a]+1;prev[b]=a;q.push(b);}}
 return {prev,dist};
}
function route(a,b,graph=plan.graph){const {prev}=routes(a,graph),list=[];for(let c=b;c!==a;c=prev[c])list.unshift(c);return list;}
function placeTreasure(graph,start,exit){
 const chestCount=18;
 const cells=Array.from({length:N},(_,i)=>i).filter(i=>i!==start&&i!==exit&&!rotunda.includes(i));
 const {prev,dist}=routes(start,graph);
 // Three ordinary chests share one randomly chosen, walkable opening route.
 const last=pick(cells.filter(i=>dist[i]>=9&&dist[i]<=11));
 const path=[];
 for(let i=last;i!==start;i=prev[i])path[dist[i]]=i;
 const chests=[pick(path.slice(2,4)),pick(path.slice(5,8)),last];
 const nearestChest=new Int16Array(N).fill(N);
 function includeDistances(i){
  const d=routes(i,graph).dist;
  for(const cell of cells)nearestChest[cell]=Math.min(nearestChest[cell],d[cell]);
 }
 chests.forEach(includeDistances);
 while(chests.length<chestCount){
  // Sample the wider gaps by corridor distance, so other branches get supplies too.
  let widest=0;
  for(const i of cells)widest=Math.max(widest,nearestChest[i]);
  const next=pick(cells.filter(i=>nearestChest[i]>=Math.max(2,widest*.8)));
  chests.push(next);includeDistances(next);
 }
 return chests;
}
function randomPlan(){
 const graph=Array.from({length:N},()=>[]),start=W*(1+Math.floor(Math.random()*(H-2))),end=W*(1+Math.floor(Math.random()*(H-2)))+W-1;
 const adj=i=>[i%W?i-1:-1,i%W<W-1?i+1:-1,i-W,i+W].filter(j=>j>=0&&j<N);
 const stack=[start],seen=new Set(stack),link=(a,b)=>{graph[a].push(b);graph[b].push(a);};
 while(stack.length){const a=stack.at(-1),options=adj(a).filter(b=>!seen.has(b));if(!options.length){stack.pop();continue;}const b=pick(options);seen.add(b);link(a,b);stack.push(b);}
 for(let a=0;a<N;a++)if(graph[a].length===1&&Math.random()<.8){const options=adj(a).filter(b=>!graph[a].includes(b));if(options.length)link(a,pick(options));}
 // Open the six adjoining cells around the central floor seal in the navigation graph too.
 for(const a of rotunda)for(const b of [a+1,a+W])if(rotunda.includes(b)&&!graph[a].includes(b))link(a,b);
 return {start,exit:end,graph,boxes:placeTreasure(graph,start,end),seed:Math.floor(Math.random()*100000)};
}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function noise(){decorSeed=(Math.imul(decorSeed,1664525)+1013904223)>>>0;return decorSeed/4294967296;}
const dummy=new T.Object3D();
function stamp(kind,col,x,y,z,w,h,d,rot=0,roll=0){
 const key=kind+':'+col;if(!batches.has(key))batches.set(key,{kind,col,ms:[]});
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rot,roll,'YXZ');dummy.updateMatrix();batches.get(key).ms.push(dummy.matrix.clone());
}
function flushStamps(parent){
 function emit(kind,col,matrices){
  const decal=kind==='spill';
  const mesh=new T.InstancedMesh(geo[kind],decal?spillMaterial:material(col),matrices.length);
  const bounds=new T.Box3(),local=new T.Box3();
  const geometry=mesh.geometry;
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  matrices.forEach((matrix,i)=>{
   mesh.setMatrixAt(i,matrix);bounds.union(local.copy(geometry.boundingBox).applyMatrix4(matrix));
  });
  // All courtyard sconces shine down from at most 1.95 m. Finials above them
  // can receive light but can never lie between a lamp and a receiver.
  mesh.castShadow=!decal&&kind!=='courtFloor'&&bounds.min.y<=2;mesh.receiveShadow=!decal;
  if(kind==='standard')mesh.customDepthMaterial=clothDepth;
  mesh.boundingBox=bounds;mesh.computeBoundingSphere();parent.add(mesh);
 }
 for(const {kind,col,ms} of batches.values()){
  const geometry=geo[kind],faces=(geometry.index?.count??geometry.attributes.position.count)/3;
  if(ms.length<32||faces*ms.length<12500){emit(kind,col,ms);continue;}
  // Fixed world-space batches allow the camera and each lamp to discard entire
  // stretches of masonry. All geometry is resident before the first frame.
  const patches=new Map();
  for(const matrix of ms){
   const e=matrix.elements,key=Math.floor((e[12]+halfX)/28)+','+Math.floor((e[14]+halfZ)/28);
   if(!patches.has(key))patches.set(key,[]);
   patches.get(key).push(matrix);
  }
  for(const matrices of patches.values())emit(kind,col,matrices);
 }
}
function indexBarrier(layout,x,z,w,d){
 const cameraBox=new T.Box3(
  new T.Vector3(x-w/2-cameraPadding,-1,z-d/2-cameraPadding),
  new T.Vector3(x+w/2+cameraPadding,4,z+d/2+cameraPadding)
 );
 const sightBox=cameraBox.clone().expandByScalar(sightPadding-cameraPadding);
 const bounds={x,z,w,d,cameraBox,sightBox};
 layout.walls.push(bounds);
 // Include the neighbouring cells touched by a camera or character near the wall.
 const first=cellAt(x-w/2-indexedWallRadius,z-d/2-indexedWallRadius);
 const last=cellAt(x+w/2+indexedWallRadius,z+d/2+indexedWallRadius);
 for(let row=Math.floor(first/W);row<=Math.floor(last/W);row++){
  for(let col=first%W;col<=last%W;col++)layout.wallBins[row*W+col].push(bounds);
 }
}
function wall(x,z,horizontal,layout){
 const w=horizontal?4.55:wallThickness,d=horizontal?wallThickness:4.55;
 indexBarrier(layout,x,z,w,d);
 // A narrow raised pier marks the joint between adjoining stretches of wall.
 const px=x+(horizontal?1.92:0),pz=z+(horizontal?0:1.92);
 stamp('wallPier',limestone,px,1.88,pz,.25,2.82,.79,horizontal?0:Math.PI/2);
 stamp('box',limestone,px,3.37,pz,horizontal?.42:.89,.25,horizontal?.89:.42);
 if(noise()<.23){
  const side=horizontal&&Math.abs(z)>=halfZ? -Math.sign(z):!horizontal&&Math.abs(x)>=halfX? -Math.sign(x):noise()<.5?-1:1;
  stampWallIvy(x,z,horizontal?0:side,horizontal?side:0,(noise()-.5)*1.7,1.2+noise()*.65,.72+noise()*.65,Math.floor(noise()*3));
 }
}
// Collinear walls share uninterrupted stone courses. Keep the original per-cell collision and sight bounds.
function stampWallRuns(walls){
 function emit(horizontal,line,run){
  const mid=(run.first+run.last)*.5,span=run.last-run.first;
  const x=horizontal?mid:line,z=horizontal?line:mid,turn=horizontal?0:Math.PI/2;
  const length=span+4.55,w=horizontal?length:wallThickness,d=horizontal?wallThickness:length;
  stamp('wallPlinth',limestone,x,.23,z,length+.11,.46,wallThickness+.11,turn);
  stamp('box',masonry,x,1.93,z,w+.06,3.02,d+.06);
  stamp('box',limestone,x,.48,z,w+.16,.10,d+.16);
  stamp('coping',limestone,x,3.415,z,span+4.74,.20,wallThickness+.23,turn);
  stamp('box',copper,x,3.51,z,horizontal?w+.10:.23,.038,horizontal?.23:d+.10);
 }
 for(const horizontal of [true,false]){
  const lines=new Map();
  for(const segment of walls){
   if((segment.w>segment.d)!==horizontal)continue;
   const line=horizontal?segment.z:segment.x,along=horizontal?segment.x:segment.z;
   const run=lines.get(line);
   if(run&&along===run.last+cell)run.last=along;
   else{
    if(run)emit(horizontal,line,run);
    lines.set(line,{first:along,last:along});
   }
  }
  for(const [line,run] of lines)emit(horizontal,line,run);
 }
}
function stampWallIvy(x,z,nx,nz,offset,width,height,variant){
 stamp('ivy'+variant,0xe3e1cd,x+nx*.326+nz*offset,3.54-height/2,z+nz*.326-nx*offset,width,height,1,Math.atan2(nx,nz));
}
function clockArch(x,z,turn,clock){
 // All supports sit on the outer wall joints. The full walking lane stays open.
 const cx=Math.cos(turn),sz=Math.sin(turn);
 const put=(kind,col,side,y,depth,w,h,d,extra=0)=>
  stamp(kind,col,x+side*cx+depth*sz,y,z-side*sz+depth*cx,w,h,d,turn+extra);
 for(const side of [-1,1]){
  put('box',limestone,side*1.98,1.49,0,.39,2.98,.43);
  put('box',limestone,side*1.98,.27,0,.49,.54,.53);
  put('box',brassTrim,side*1.98,2.90,0,.49,.09,.53);
  put('box',copper,side*1.98,3.02,0,.53,.16,.56);
  put('capital',limestone,side*1.98,2.70,0,.95,.79,.95);
  put('bloom',brassTrim,side*1.98,3.10,0,.69,.8,.69);
  put('scroll',copper,side*1.78,2.82,0,1.06,.95,1,side>0?Math.PI:0);
 }
 put('arch',copper,0,2.99,0,1.99,1.00,2.2);
 put('arch',brassTrim,0,2.99,0,1.98,.72,1.5);
 for(let i=1;i<12;i++){
  const a=i*Math.PI/12,span=Math.sin(a)*.28;
  const side=1.98*Math.cos(a),y=2.99+Math.sin(a)*.72+span/2;
  put('pole',copper,side,y,0,.030,span,.030);
  if(i%2===0)put('hangerRing',brassTrim,side,y,0,span*.64,span*.64,.36);

 }
 if(clock){
  for(const side of [-1,1]){
   put('scroll',brassTrim,side*.38,3.57,0,.90,.69,.88,side>0?0:Math.PI);
   put('bloom',copper,side*.72,3.93,0,.52,.61,.52);
  }
  put('bloom',brassTrim,0,3.99,0,.72,.78,.72);
  put('box',copper,0,3.64,0,.08,.57,.08);
  for(const face of [-1,1]){
   put('dial',dialColor,0,3.47,face*.075,.63,.63,1,face<0?Math.PI:0);
   put('rim',brassTrim,0,3.47,face*.082,.64,.64,.64);
   put('rim',copper,0,3.47,face*.078,.72,.72,.65);
  }
 }
}
function dressPassages(p){
 const next=route(p.start,p.exit,p.graph)[0];
 const start=point(p.start),first=point(next);
 const dx=first.x-start.x,dz=first.z-start.z;
 const long=p.graph[next].some(i=>{const c=point(i);return c.x===first.x+dx&&c.z===first.z+dz;});
 const t=long?1.5:.5;
 clockArch(start.x+dx*t,start.z+dz*t,dx?Math.PI/2:0,true);
 for(let i=0;i<N;i++){
  const neighbors=p.graph[i],c=point(i);
  if(neighbors.length!==2||Math.hypot(c.x-start.x,c.z-start.z)<10||(i*37+p.seed)%11!==0)continue;
  const a=point(neighbors[0]),b=point(neighbors[1]);
  if(a.x===b.x||a.z===b.z)clockArch((c.x+a.x)/2,(c.z+a.z)/2,a.x===b.x?0:Math.PI/2,false);
 }
}
function mountWallLamp(wall,nx,nz,standard,sites){
 // The normal points from the wall into the passage.
 const x=wall.x+nx*.82,z=wall.z+nz*.82;
 const iron=0x41392f,brass=0x8e6d45;
 stamp('spill',0,wall.x+nx*.314,2.17,wall.z+nz*.314,1.9,1.85,1,Math.atan2(nx,nz));
 const face=Math.atan2(nx,nz);
 if(standard){
  const bx=wall.x+nx*.42-nz*1.03,bz=wall.z+nz*.42+nx*1.03;
  stamp('box',brassTrim,bx,2.90,bz,.83,.048,.055,face);
  stamp('standard',standard,bx,2.21,bz,.70,1.36,.85,face);
 }
 stamp('sconcePlate',0xd2c4a2,wall.x+nx*.323,2.53,wall.z+nz*.323,.44,.92,1,face);
 // The curled brace lies in the vertical plane perpendicular to the wall.
 stamp('scroll',brassTrim,wall.x+nx*.37,2.47,wall.z+nz*.37,1.25,.70,1,face-Math.PI/2);
 stamp('box',brass,wall.x+nx*.58,2.78,wall.z+nz*.58,.055,.06,.51,face);
 stamp('hangerRing',brassTrim,x,2.68,z,.12,.16,.24,face-Math.PI/2);
 stamp('lampShade',copper,x,2.40,z,1,1,1);
 stamp('lampLens',lampGlass,x,2.065,z,1,1,1);
 stamp('lampCup',copper,x,2.065,z,1,1,1);
 stamp('lampBead',brassTrim,x,2.34,z,1,1,1);
 for(let i=0;i<8;i++)stamp('lampRib',iron,x,2.065,z,1,1,1,Math.PI/2-i*Math.PI/4);
 if(standard){
  // A cast-iron rosette catches the lamplight at branching passages.
  stamp('junctionGrate',0xb7b0a0,wall.x+nx*1.24,.040,wall.z+nz*1.24,1.32,1,1.32);
 }else{
  const drainX=wall.x+nx*.62,drainZ=wall.z+nz*.62;
  stamp('box',iron,drainX,.038,drainZ,.69,.006,.23,face);
  for(let i=-3;i<=3;i++)stamp('box',copper,drainX+nz*i*.084,.042,drainZ-nx*i*.084,.024,.005,.20,face);
 }
 const side=standard||sites.length%2?1:-1;
 stampWallIvy(wall.x,wall.z,nx,nz,side*.84,1.16,1.28,sites.length%3);
 sites.push({x,z,nx,nz,height:2.21,distance:0});
}
function placeWallLamps(p,layout){
 const {prev,dist}=routes(p.start,p.graph),reserved=new Set();
 // The central seal and the gate's paired lanterns each have their own lighting.
 const cells=Array.from({length:N},(_,i)=>i).filter(i=>i!==p.start&&i!==p.exit&&!rotunda.includes(i)).sort((a,b)=>dist[a]-dist[b]);
 for(const i of cells){
  if(reserved.has(i))continue;
  const c=point(i),from=point(prev[i]);
  const fixtures=layout.walls.filter(w=>Math.abs(w.x-c.x)+Math.abs(w.z-c.z)===2);
  if(!fixtures.length)continue;
  // Prefer a side wall, alternating the choice when both sides are available.
  const sides=fixtures.filter(w=>(w.x-c.x)*(c.x-from.x)+(w.z-c.z)*(c.z-from.z)===0);
  const choices=sides.length?sides:fixtures;
  const w=choices[(layout.lampSites.length+p.seed)%choices.length];
  // Give selected junctions recognisable silhouettes from the neighbouring passages.
  const standard=p.graph[i].length>=3
   ? (c.z<0?0xd2e0d7:0xe8d3bc) : null;
  mountWallLamp(w,(c.x-w.x)/2,(c.z-w.z)/2,standard,layout.lampSites);
  reserved.add(i);
  for(const next of p.graph[i]){
   reserved.add(next);
   for(const near of p.graph[next])reserved.add(near);
  }
 }
}
function updateWallLights(v){
 flameClock.value.set(time,reducedMotion.matches?0:1);
 for(const site of lampSites)site.distance=Math.hypot(site.x-v.x,site.z-v.z);
 lampSites.sort((a,b)=>a.distance-b.distance);
 // Fade to zero before a slot changes fixtures, even in densely folded passages.
 const limit=Math.min(14,lampSites[wallLights.length]?.distance??14);
 for(let i=0;i<wallLights.length;i++){
  const light=wallLights[i],site=lampSites[i];
  lampHalos[i].visible=Boolean(site);
  const level=site?1-T.MathUtils.smoothstep(site.distance,Math.max(0,limit-2),limit):0;
  const phase=site?site.x*.71+site.z*.43:0;
  const flame=reducedMotion.matches?1:1+.039*Math.sin(time*2.2+phase)+.019*Math.sin(time*4.3+phase*.7);
  courtyardFog.setLamp(i,site,level*flame);
  light.intensity=14*level*flame;
  // Walls and fixtures do not move. Redraw only where a moving actor or an
  // opening chest could affect the map, including its last frame on departure.
  const state=light.userData;
  if(level>0){
   const near=(p,r)=>Math.abs(site.x-p.x)<r&&Math.abs(site.z-p.z)<r;
   const echo=roleSkills.echo;
   const moving=near(v,6)||guardAwake&&near(guard.position,7)||echo&&near(echo.position,6)||
    boxes.some(c=>c.open&&c.root.visible&&near(c.root.position,6));
   if(state.site!==site||moving||state.moving)light.shadow.needsUpdate=true;
   state.site=site;state.moving=Boolean(moving);
  }else state.site=null;
  if(!site)continue;
  lampHalos[i].position.set(site.x,site.height,site.z);
  const radius=1.45*Math.sqrt(level*flame);lampHalos[i].scale.set(radius,radius,1);
  light.position.set(site.x,site.height-.26,site.z);
  light.target.position.set(site.x+site.nx*.68,0,site.z+site.nz*.68);
 }
 updateLampDust(lampSites,time,mode==='play'&&!reducedMotion.matches);
}
const courtyardChests=createCourtyardChests();
const soleMap=courtyardSurfaces.bootSole();
const footprints=Array.from({length:8},()=>{
 const ink=new T.MeshStandardMaterial({map:soleMap,color:0x9b8974,transparent:true,depthWrite:false,roughness:.25});
 const foot=new T.Mesh(shadowPlane,ink);foot.rotation.order='YXZ';foot.rotation.x=-Math.PI/2;
 foot.receiveShadow=true;return foot;
});
let footCursor=0;
function makeFootprints(){
 footCursor=0;for(const foot of footprints){foot.visible=false;world.add(foot);}
}
function leavePrint(x,z,dx,dz){
 const foot=footprints[footCursor],angle=Math.atan2(-dx,-dz),side=footCursor%2?.11:-.11;
 foot.position.set(x+Math.cos(angle)*side,.052,z-Math.sin(angle)*side);
 const size=roleId==='apprentice'?.78:1;
 foot.scale.set(Math.sign(side)*.19*size,.32*size,1);foot.rotation.y=angle;
 foot.userData.landed=time;foot.material.roughness=.25;foot.material.opacity=.86;foot.visible=true;
 footCursor=(footCursor+1)%footprints.length;
}
function prepareLayout(p){
 const layout={plan:p,world:new T.Group(),walls:[],wallBins:Array.from({length:N},()=>[]),lampSites:[]};
 batches=new Map();decorSeed=p.seed;
 stamp('box',0x746d59,0,-1.04,0,2*halfX+5,1.88,2*halfZ+5);stamp('box',0xb59d77,0,-.42,0,2*halfX+5.4,.22,2*halfZ+5.4);
 stamp('box',0x9da686,0,-.14,0,2*halfX+5,.28,2*halfZ+5);

 stamp('courtFloor',paving[0],0,.036,0,2*halfX,1,2*halfZ);
 for(let i=0;i<N;i++){
  const {x,z}=point(i),col=i%W,row=Math.floor(i/W),ns=p.graph[i];
  if(col===0)wall(x-2,z,false,layout);
  if((col===W-1||!ns.includes(i+1))&&!(i===p.exit&&col===W-1))wall(x+2,z,false,layout);
  if(row===0&&i!==p.exit)wall(x,z-2,true,layout);
  if(row===H-1||!ns.includes(i+W))wall(x,z+2,true,layout);
 }
 stampWallRuns(layout.walls);
 stamp('seal',0xdfcb94,0,.044,0,3.2,1,3.2);
 rotundaPaving();
 dressPassages(p);placeWallLamps(p,layout);
 const start=point(p.start),end=point(p.exit),east=p.exit%W===W-1;
 const gateX=end.x+(east?2:0),gateZ=end.z+(east?0:-2);
 exitTower(gateX,gateZ,east?Math.PI/2:Math.PI,layout);
 for(let n=0;n<42;n++){
 const top=n%2===0;const x=top?(noise()-.5)*(2*halfX+2):(n%4===1?-1:1)*(halfX+1.4),z=top?(n%4===0?-1:1)*(halfZ+1.45):(noise()-.5)*(2*halfZ+2);
 if(Math.hypot(x-end.x,z-end.z)<5||Math.hypot(x-start.x,z-start.z)<4)continue;
 const h=2+noise()*2.7;stamp('pole',0x7c664a,x,h*.22,z,.28,h*.44,.28);
 stamp('cone',0x416856,x,h*.62,z,.85,h*.87,.85);stamp('cone',0x638267,x,h*.88,z,.64,h*.74,.64);
 }
 flushStamps(layout.world);batches.clear();
 return layout;
}
function mountLayout(layout){
 if(world){world.traverse(m=>{if(m.isInstancedMesh)m.dispose();});scene.remove(world);}
 ({world,plan,walls,wallBins,lampSites}=layout);scene.add(world);
 const start=point(plan.start);
 player=new T.Group();world.add(player);clockmakerMotion.mount(player);contactShadow(player,1.10,.96);player.position.set(start.x,0,start.z);guard=new T.Group();world.add(guard);gatekeeperMotion.mount(guard);contactShadow(guard,1.44,1.12);guard.position.set(0,0,0);
 boxes=plan.boxes.map(courtyardChests.place);makeFootprints();
 guide.mount(world,plan.exit);courtyardFog.bind(world);
}
let mode='play',pitch=0,cameraReach=0,yaw=Math.PI/2,time=0,freeze=0,noticeTime=0,beat=0,inventory=[],nearest=null;
const roundDuration=240,roundClock=$('info');
let shownRoundTime=-1;
function showRoundTime(){
 const seconds=Math.max(0,Math.ceil(roundDuration-time));
 if(seconds===shownRoundTime)return;
 shownRoundTime=seconds;
 setDialTime(roundDuration-seconds,reducedMotion.matches);
 const digits=String(Math.floor(seconds/60))+String(seconds%60).padStart(2,'0');
 for(let i=0;i<roundClock.children.length;i++){
  const place=roundClock.children[i];
  if(place.textContent!==digits[i])place.textContent=digits[i];
 }
 roundClock.classList.toggle('closing',seconds<=30);
 roundClock.classList.toggle('lastTen',seconds<=10);
}
let prepared=false,resultMotionLeft=0,graphicsLost=false;
const escapeStride=.48;
let escapeLeft=0,escapeOutSpeed=0,escapeSideSpeed=0;
const keys=new Set(),slots=[...document.querySelectorAll('.slot')],buffs=['冰封','穿墙','引路'];
const itemKeys=[...$('touchBelt').querySelectorAll('button')];
function note(s,t=2,receivedSlot=-1){
 const pickup=receivedSlot>=0;
 $('wallWarning').textContent='';
 $('notice').textContent=pickup?'':s;
 $('beltReceipt').textContent=pickup?s:'';
 slots.forEach((slot,i)=>{slot.classList.toggle('received',i===receivedSlot);slot.classList.remove('denied');});
 noticeTime=t;
}
const beltFlights=new Map();
function clearBeltFlights(keepDepartures=false){
 for(const [copy,{animation,icon}] of beltFlights){
  if(keepDepartures&&!icon)continue;
  animation.cancel();copy.remove();icon?.classList.remove('inFlight');beltFlights.delete(copy);
 }
}
function beltPose(slot){
 const icon=slot.querySelector('.token');
 return {x:slot.offsetLeft+icon.offsetLeft,y:slot.offsetTop+icon.offsetTop,size:icon.offsetWidth,scale:1,opacity:1};
}
function visibleBeltItems(){
 const items=slots.filter(slot=>slot.dataset.buff).map(slot=>({buff:slot.dataset.buff,...beltPose(slot)}));
 // Read in belt coordinates so a portrait phone's rotated playfield uses the same path.
 for(const [copy,{icon}] of beltFlights){
  if(!icon)continue;
  const item=items[slots.indexOf(icon.parentElement)];
  const style=getComputedStyle(copy),m=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform);
  Object.assign(item,{x:copy.offsetLeft+m.e,y:copy.offsetTop+m.f,scale:m.a,opacity:Number(style.opacity)});
 }
 return items;
}
function animateBeltChange(items,{removed,added}){
 const row=slots[0].parentElement;
 function fly(buff,pose,frames,icon=null){
  const copy=document.createElement('canvas');copy.width=copy.height=96;
  copy.className='beltFlight';copy.setAttribute('aria-hidden','true');
  copy.getContext('2d').drawImage(courtyardChests.iconFor(buff),0,0,96,96);
  Object.assign(copy.style,{left:pose.x+'px',top:pose.y+'px',width:pose.size+'px',height:pose.size+'px'});
  row.append(copy);icon?.classList.add('inFlight');
  const animation=copy.animate(frames,{duration:210,easing:'cubic-bezier(.2,.72,.28,1)'});
  beltFlights.set(copy,{animation,icon});
  animation.onfinish=()=>{if(!beltFlights.delete(copy))return;copy.remove();icon?.classList.remove('inFlight');};
 }
 if(removed>=0){
  const [out]=items.splice(removed,1);
  fly(out.buff,out,[{opacity:out.opacity,transform:'scale('+out.scale+')'},
   {opacity:0,transform:added?'translate(-55%,-22%) rotate(-16deg) scale(.72)':'translateY(-26%) scale(.7)'}]);
 }
 inventory.forEach((buff,i)=>{
  const slot=slots[i],icon=slot.querySelector('.token'),pose=beltPose(slot),from=items[i];
  if(!from){
   fly(buff,pose,[{transform:'translateY(-44%) scale(.78)',opacity:0},{transform:'translateY(4%) scale(1.03)',opacity:1,offset:.8},{transform:'none',opacity:1}],icon);return;
  }
  const dx=from.x-pose.x,dy=from.y-pose.y;
  if(!dx&&!dy&&from.scale===1&&from.opacity===1)return;
  fly(buff,pose,[{transform:'translate('+dx+'px,'+dy+'px) scale('+from.scale+')',opacity:from.opacity},{transform:'none',opacity:1}],icon);
 });
}
function belt(change){
 const before=change&&!reducedMotion.matches?visibleBeltItems():null;
 clearBeltFlights(Boolean(before));
 slots.forEach((slot,i)=>{
  const buff=inventory[i]||'';
  if(slot.dataset.buff===buff)return;
  slot.dataset.buff=buff;
  itemKeys[i].disabled=!buff;
  itemKeys[i].setAttribute('aria-label',buff?'使用第 '+(i+1)+' 格的'+buff:'第 '+(i+1)+' 格为空');
  slot.querySelector('.item').textContent=buff||'空';
  slot.classList.toggle('filled',Boolean(buff));
  const icon=slot.querySelector('.token'),ctx=icon.getContext('2d');
  ctx.clearRect(0,0,icon.width,icon.height);
  if(buff)ctx.drawImage(courtyardChests.iconFor(buff),0,0,icon.width,icon.height);
 });
 updatePhaseReadiness();
 if(before)animateBeltChange(before,change);
}
function openChest(){
 if(mode!=='play'||!nearest)return;
 const buff=pick(buffs),old=inventory.length===3?inventory.shift():null;inventory.push(buff);
 courtyardChests.unlock(nearest,buff);courtAudio.cue('箱');nearest=null;$('target').hidden=true;$('openBox').disabled=true;
 belt({removed:old?0:-1,added:true});
 note('第 '+inventory.length+' 格 · '+buff+(old?'（替换'+old+'）':''),2.4,inventory.length-1);
}
function updateChestTarget(v){
 const here=cellAt(v.x,v.z);
 let target=null,reachSq=2.15**2;
 for(const chest of boxes){
  if(chest.open)continue;
  const p=chest.root.position,distSq=(v.x-p.x)**2+(v.z-p.z)**2;
  if(distSq>=reachSq)continue;
  if(chest.i!==here&&(!plan.graph[here].includes(chest.i)||!canSeeAcrossPassage(v,p)))continue;
  target=chest;reachSq=distSq;
 }
 if(nearest===target)return;
 if(nearest)courtyardChests.setReachable(nearest,false);
 nearest=target;
 if(nearest)courtyardChests.setReachable(nearest,true);
 $('target').hidden=!nearest;$('openBox').disabled=!nearest;
}
function blocking(x,z,r=.30){
 const candidates=r<=indexedWallRadius?wallBins[cellAt(x,z)]:walls;
 for(const wall of candidates){
  if(Math.abs(x-wall.x)<wall.w/2+r&&Math.abs(z-wall.z)<wall.d/2+r)return true;
 }
 return false;
}
const outerWallReason='外墙无法穿过';
function findPhaseLanding(){
 const v=player.position,here=cellAt(v.x,v.z),center=point(here);
 const facingX=-Math.sin(player.rotation.y),facingZ=-Math.cos(player.rotation.y);
 const candidates=[];
 let nearBoundary=false,aimDistance=Infinity,aimAtBoundary=false;
 for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const nextX=center.x+nx*cell,nextZ=center.z+nz*cell;
  const outside=Math.abs(nextX)>halfX||Math.abs(nextZ)>halfZ;
  const next=cellAt(nextX,nextZ);
  if(!outside&&plan.graph[here].includes(next))continue;
  if(outside&&here===plan.exit&&(here%W===W-1?nx===1:nz===-1))continue;
  // The wall is .56 m thick. At contact, use the wall normal even when running parallel to it.
  const faceDistance=cell/2-wallThickness/2-((v.x-center.x)*nx+(v.z-center.z)*nz);
  const facing=facingX*nx+facingZ*nz;
  const close=faceDistance<=.95;
  const ray=facing>0?faceDistance/facing:Infinity;
  const aimed=ray<=2.6&&Math.abs(nx?v.z-center.z+facingZ*ray:v.x-center.x+facingX*ray)<=cell/2;
  if(!close&&!aimed)continue;
  if(aimed&&ray<aimDistance){aimDistance=ray;aimAtBoundary=outside;}
  if(outside){nearBoundary=true;continue;}
  candidates.push({nx,nz,next,close,score:faceDistance-.22*facing});
 }
 // At a corner, an interior wall beside the runner must not steal an outward attempt.
 if(aimAtBoundary)return {reason:outerWallReason};
 candidates.sort((a,b)=>Number(b.close)-Number(a.close)||a.score-b.score);
 for(const {nx,nz,next} of candidates){
  const dest=point(next);
  // Keep the landing on this wall's far side, clear of perpendicular masonry at a corner.
  const inset=cell/2-.76;
  const x=nx?dest.x-nx*inset:T.MathUtils.clamp(v.x,dest.x-inset,dest.x+inset);
  const z=nz?dest.z-nz*inset:T.MathUtils.clamp(v.z,dest.z-inset,dest.z+inset);
  if(blocking(x,z,.35))continue;
  return {x,z,nx,nz};
 }
 return {reason:candidates.length?'墙后没有落脚点':nearBoundary?outerWallReason:'靠近一面内墙'};
}
function updatePhaseReadiness(){
 const hud=$('belt');
 const landing=mode==='play'&&inventory.includes('穿墙')?findPhaseLanding():null;
 $('boundaryHint').hidden=landing?.reason!==outerWallReason;
 const ready=Boolean(landing&&!landing.reason);
 if(hud.classList.contains('phase-ready')===ready)return;
 hud.classList.toggle('phase-ready',ready);
 hud.setAttribute('aria-label',ready?'道具栏，穿墙可用':'道具栏');
}
function phase(i){
 const landing=findPhaseLanding();
 if(landing.reason){denyItem(i,landing.reason);return false;}
 const v=player.position;
 courtyardBuffEffects.crossWall(world,walls,v,landing);
 v.set(landing.x,0,landing.z);updateChestTarget(v);return true;
}
function denyItem(i,reason){
 if(reason===outerWallReason){
  note('',3);$('wallWarning').textContent=reason;
 }else note(reason);
 slots[i]?.classList.add('denied');
}
function use(i){
 if(mode!=='play'||!inventory[i])return;const b=inventory[i];
 if(b==='穿墙'&&!phase(i))return;
 if(b==='冰封'){if(!guardAwake){denyItem(i,'守卫苏醒后可冰封');return;}courtyardBuffEffects.castIce(world,player.position,walls);}
 if(b==='引路')guide.show(player.position);
 courtAudio.cue(b);inventory.splice(i,1);belt({removed:i,added:false});note(b+'已使用');
}

let playerStride=0,guardStride=0;
let nextAcousticCheck=0,openPassage=false;
const warningRange={footsteps:48,heart:18,edge:34};
const grabWindup=1.25;
const guardBodyRadius=.62,grabRadius=.65;
let grabElapsed=0,grabWarned=false;
function canSeeAcrossPassage(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,range=Math.hypot(dx,dz);
 return range<1e-8||firstWallHit(a,dx/range,dz/range,range,'sightBox')>=range;
}
const soundButton=$('sound');
soundButton.onclick=event=>{
 const muted=soundButton.getAttribute('aria-pressed')!=='true';
 courtAudio.setMuted(muted);courtAudio.wake();
 soundButton.setAttribute('aria-pressed',String(muted));
 soundButton.title=muted?'开启声音':'关闭声音';
 if(event.detail>0)canvas.focus();
};
const dangerEdge=$('dangerEdge');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
window.addEventListener('resize',()=>clearBeltFlights());
reducedMotion.addEventListener('change',()=>{
 clearBeltFlights();
 if(shownRoundTime>=0)setDialTime(roundDuration-shownRoundTime,reducedMotion.matches);
 if(reducedMotion.matches&&escapeLeft>0)revealResult();
});
let dangerLevel=0,beatAge=1,exhaustionTint=0,heartActive=false;
let captureFade=null;
function clearDanger(){
 dangerLevel=exhaustionTint=0;
 heartActive=false;beat=0;
 beatAge=1;
 captureFade?.cancel();captureFade=null;
 dangerEdge.style.opacity='0';
}
function updateDanger(distance,dt,exhausted){
 const wasActive=heartActive;
 heartActive=freeze<=0&&distance<(warningRange.heart+(wasActive?4:0));
 const proximity=1-T.MathUtils.smoothstep(distance,3,warningRange.edge);
 const target=freeze<=0&&distance<warningRange.edge ? .12+.88*proximity : 0;
 dangerLevel=T.MathUtils.damp(dangerLevel,target,target>dangerLevel?4:1.8,dt);
 clockmakerMotion.faceDanger(dangerLevel);
 beatAge+=dt;
 if(heartActive){
  const bpm=68+78*dangerLevel+8*Number(grabWarned);
  beat+=dt*bpm/60;
  if(!wasActive||beat>=1){
   beat=wasActive?beat%1:0;
   courtAudio.heartbeat(dangerLevel,.245-.080*dangerLevel);
   beatAge=0;
  }
 }
 // One soft edge pulse per beat, leaving the centre clear for reading the next turn.
 const pulse=reducedMotion.matches ? .64 : .30+.70*(1-Math.exp(-beatAge*42))*Math.exp(-beatAge*5.8);
 exhaustionTint=exhausted?(reducedMotion.matches?.18:.36):Math.max(0,exhaustionTint-dt*.65);
 const opacity=Math.max(dangerLevel*pulse,exhaustionTint);
 dangerEdge.style.opacity=opacity<.002?'0':opacity.toFixed(3);
}
let roleId='keeper';
const roleSkills=createCourtyardSkills();
const staminaBar=$('staminaBar'), staminaLabel=$('staminaLabel');
let stamina=1,releaseToSprint=false;
function showStamina(sprinting=false){
 const percent=Math.round(stamina*100)+'%';
 if($('staminaValue').textContent!==percent){
  $('staminaValue').textContent=percent;
  sprintButton.style.setProperty('--charge',stamina.toFixed(3));
 }
 if(staminaBar.value!==stamina)staminaBar.value=stamina;
 const state=releaseToSprint?'exhausted':sprinting?'sprinting':stamina<1?'recovering':'ready';
 const hud=$('stamina');
 if(hud.dataset.state!==state){
  hud.dataset.state=state;
  $('touchSprintLabel').textContent=state==='exhausted'?'松开':'冲刺';
 }
 const label=releaseToSprint?'松开冲刺':sprinting?'冲刺中':stamina<1?'体力恢复':'体力';
 if(staminaLabel.textContent!==label)staminaLabel.textContent=label;
 hud.classList.toggle('low',stamina<=.25||releaseToSprint);
}
const keySources=new Map();
const moveStick=$('moveStick'),sprintButton=$('touchSprint');
let sprintPointer=null;
const stick={id:null,x:0,forward:0,cx:0,cy:0,radius:1};
function resetStick(){
 const id=stick.id;stick.id=null;stick.x=stick.forward=0;
 moveStick.classList.remove('engaged');moveStick.style.removeProperty('--stick-x');moveStick.style.removeProperty('--stick-y');
 if(id!==null&&moveStick.hasPointerCapture(id))moveStick.releasePointerCapture(id);
}
function moveThumb(e){
 if(stick.id!==e.pointerId)return;
 const delta=landscapeDelta(e.clientX-stick.cx,e.clientY-stick.cy),distance=Math.hypot(delta.x,delta.y);
 const fraction=Math.min(1,distance/stick.radius),scale=distance?fraction*stick.radius/distance:0;
 moveStick.style.setProperty('--stick-x',delta.x*scale+'px');moveStick.style.setProperty('--stick-y',delta.y*scale+'px');
 // A radial deadzone preserves shallow diagonals. Full travel keeps each role's normal speed.
 const strength=Math.max(0,(fraction-.14)/.86);
 stick.x=distance?delta.x/distance*strength:0;stick.forward=distance?-delta.y/distance*strength:0;
}
moveStick.onpointerdown=e=>{
 if(mode!=='play'||e.button!==0||stick.id!==null)return;
 e.preventDefault();courtAudio.wake();
 const bounds=moveStick.getBoundingClientRect();
 stick.cx=bounds.left+bounds.width/2;stick.cy=bounds.top+bounds.height/2;stick.radius=moveStick.clientWidth*.32;
 stick.id=e.pointerId;moveStick.setPointerCapture(e.pointerId);moveStick.classList.add('engaged');moveThumb(e);
};
moveStick.onpointermove=moveThumb;
moveStick.onpointerup=moveStick.onpointercancel=moveStick.onlostpointercapture=e=>{if(stick.id===e.pointerId)resetStick();};
function pressKey(code,source){
 if(!keySources.has(code))keySources.set(code,new Set());
 keySources.get(code).add(source);keys.add(code);
}
function releaseKey(code,source='keyboard'){
 const sources=keySources.get(code);sources?.delete(source);
 if(!sources?.size){keySources.delete(code);keys.delete(code);}
 if(!keys.has('ShiftLeft')&&!keys.has('ShiftRight'))releaseToSprint=false;
}
function clearInput(){
 keySources.clear();keys.clear();drag=null;releaseToSprint=false;resetStick();
 const id=sprintPointer;sprintPointer=null;sprintButton.classList.remove('held');
 if(id!==null&&sprintButton.hasPointerCapture(id))sprintButton.releasePointerCapture(id);
}
function newSession(usePreparedLayout=false,nextLayout=null){
 resultMotionLeft=escapeLeft=escapeOutSpeed=escapeSideSpeed=0;guardFootfall.clear();
 clothAir.value.set(0,0,0,0);
 $('result').hidden=true;
 $('sound').after($('enter'));
 $('enter').removeAttribute('aria-describedby');
 guardAwake=false;guardPace=0;roleSkills.reset();
 courtyardBuffEffects.clear();
 courtAudio.rewindMusic();courtAudio.quietChase();courtAudio.resetPlayerBreath();nextAcousticCheck=0;openPassage=false;
 stamina=1;releaseToSprint=false;showStamina();clearDanger();grabElapsed=0;grabWarned=false;playerStride=guardStride=0;
 // The opening menu covers a complete, unplayed random maze. Start on that layout.
 if(usePreparedLayout)clockmakerMotion.mount(player);
 else mountLayout(nextLayout||prepareLayout(randomPlan()));
 time=0;freeze=beat=0;nearest=null;guardRoutes=echoRoutes=null;inventory=[];mode='play';
 document.body.classList.remove('ended');document.body.classList.add('play');clearInput();belt();
 const start=point(plan.start),next=point(route(plan.start,plan.exit)[0]);
 yaw=Math.atan2(next.x-start.x,start.z-next.z);drag=null;pitch=0;cameraReach=3;player.rotation.y=-yaw;
 $('target').hidden=true;$('openBox').disabled=true;$('enter').textContent='重新开始';showRoundTime();$('status').textContent='';
 gatekeeperMotion.setAwake(false);resetSleepingBeacon();note('',0);showWakeTime(wakeDelay);updateCamera(0);
}
function finish(won,msg,caught=false){
 // The ending keeps the gear and lighting visible at the moment of escape.
 if(mode!=='play')return;
 guardFootfall.clear();
 guide.hide();sleepingBeacon.visible=false;$('awakening').hidden=true;
 sleepingBeacon.material.uniforms.strength.value=0;
 courtyardBuffEffects.clear();
 courtAudio.quietChase();courtAudio.resetPlayerBreath();clearDanger();
 courtAudio.musicPlaying(false);courtAudio.cue(caught?'抓住':won?'逃出':'结束');
 if(caught&&!reducedMotion.matches)captureFade=dangerEdge.animate([{opacity:.74},{opacity:0}],{duration:750,easing:'ease-out'});
 mode='ended';document.body.classList.replace('play','ended');clearInput();belt();
 resultMotionLeft=2.5;
 $('target').hidden=true;$('openBox').disabled=true;$('roleSkill').disabled=true;
 $('status').textContent=won?'已逃出庭院':'本局结束';note(msg,Infinity);
 const result=$('result'),elapsed=Math.floor(Math.min(roundDuration,time));
 result.dataset.outcome=won?'escaped':caught?'caught':'timeout';
 $('resultTitle').textContent=won?'逃出成功':caught?'被守卫抓住了':'时间到了';
 $('resultRole').textContent=courtyardRoles[roleId].name;
 $('resultTime').textContent=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
 $('resultChests').textContent=boxes.filter(box=>box.open).length+' 个';
 const replay=$('enter');replay.textContent='再来一局';
 replay.setAttribute('aria-describedby','resultTitle');$('resultActions').append(replay);
 if(won&&!reducedMotion.matches){
  escapeLeft=escapeStride;
 }else revealResult();
}
function revealResult(){
 escapeLeft=0;$('result').hidden=false;$('enter').focus({preventScroll:true});
}
function advanceEscape(dt){
 const east=plan.exit%W===W-1,used=Math.min(dt,escapeLeft);
 if(used<=0)return;
 const from=escapeLeft/escapeStride,to=(escapeLeft-used)/escapeStride;
 const outward=escapeOutSpeed*used*(from+to)*.5;
 // Lateral momentum fades sooner to keep an oblique finish inside the stone jambs.
 const gate=point(plan.exit),v=player.position,offset=east?v.z-gate.z:v.x-gate.x;
 let side=escapeSideSpeed*escapeStride*(from**4-to**4)*.25;
 const clearance=gatePier.offset-gatePier.width*.5-.30;
 side=T.MathUtils.clamp(side,Math.min(0,-clearance-offset),Math.max(0,clearance-offset));
 const dx=east?outward:side,dz=east?side:-outward;
 v.x+=dx;v.z+=dz;
 if(dx||dz){
  const heading=Math.atan2(-dx,-dz);
  const angle=T.MathUtils.euclideanModulo(heading-player.rotation.y+Math.PI,2*Math.PI)-Math.PI;
  player.rotation.y+=T.MathUtils.clamp(angle,-9*used,9*used);
 }
 const speed=Math.hypot(dx,dz)/used;
 clockmakerMotion.update(used,speed>.75,false,0,speed/4.5,false);
 escapeLeft-=used;
 if(escapeLeft<=0)revealResult();
}
function lightExitStride(){
 // Borrow the farthest sconce so the lantern nearest the runner keeps lighting the arch.
 const east=plan.exit%W===W-1,gate=point(plan.exit),lamp=wallLights[wallLights.length-1];
 const x=east?halfX:gate.x,z=east?gate.z:-halfZ;
 const travel=1-escapeLeft/escapeStride;
 lamp.position.set(x+(east?1.25:-.7),2.95,z+(east?.7:-1.25));
 lamp.target.position.set(x+(east?.95:0),1.0,z-(east?0:.95));
 lamp.intensity=42*Math.sin(Math.PI*travel);lamp.userData.site=null;lamp.shadow.needsUpdate=true;
}
const keyGuide=$('keyGuide');
$('showKeys').onclick=()=>{
 if(mode!=='play'||graphicsLost)return;
 mode='controls';clearInput();renderer.setAnimationLoop(null);
 courtAudio.musicPlaying(false);courtAudio.quietChase();courtAudio.resetPlayerBreath();
 keyGuide.showModal();
};
keyGuide.addEventListener('close',()=>{
 if(mode!=='controls')return;
 clearInput();before=performance.now();
 mode=graphicsLost?'recovering':'play';canvas.focus({preventScroll:true});
 if(!graphicsLost){courtAudio.musicPlaying(true);renderer.setAnimationLoop(frame);}
});
const picker=$('rolePicker');
let pickerReturn='ready',nextLayout=null;
function prepareReplay(){
 if(!nextLayout)nextLayout=prepareLayout(randomPlan());
}
picker.querySelector('form').addEventListener('submit',e=>{
 if(e.submitter===$('startGame'))courtAudio.wake();
});
function chooseRole(){
 if(graphicsLost)return;
 pickerReturn=mode;mode='select';clearInput();courtAudio.musicPlaying(false);
 if(pickerReturn==='play'){courtAudio.quietChase();courtAudio.resetPlayerBreath();}
 renderer.setAnimationLoop(null);
 if(pickerReturn!=='ready')prepareReplay();
 rolePickerMenu.open(roleId,pickerReturn);
}
picker.addEventListener('close',()=>{
 if(picker.returnValue==='start'){
  roleId=picker.querySelector('input:checked').value;newSession(pickerReturn==='ready',nextLayout);nextLayout=null;
 }else mode=pickerReturn;
 if(graphicsLost&&mode==='play')mode='recovering';
 before=performance.now();(mode==='ended'?$('enter'):canvas).focus({preventScroll:true});
 if(mode==='play')courtAudio.musicPlaying(true);
 if(mode==='play'||resultMotionLeft>0)renderer.setAnimationLoop(frame);
});
$('enter').onclick=chooseRole;
bindPlayButton($('roleSkill'),()=>{roleSkills.use();canvas.focus();});
const wakeDelay=30;
let guardAwake=false;
const wakeBanner=$('awakening');
const wakeTitles={waiting:'距守卫苏醒',warning:'守卫将醒',awake:'守卫已苏醒'};
let shownSeconds=-1;
function showWakeTime(seconds){
 if(!wakeBanner.hidden&&shownSeconds===seconds)return;
 shownSeconds=seconds;wakeBanner.hidden=false;wakeBanner.classList.remove('departing');
 const stage=seconds===0?'awake':seconds<=5?'warning':'waiting';
 if(wakeBanner.dataset.stage!==stage){
  wakeBanner.dataset.stage=stage;
  $('wakeTitle').textContent=wakeTitles[stage];
  $('wakeTimer').hidden=seconds===0;$('wakeEye').hidden=seconds!==0;
 }
 wakeBanner.style.setProperty('--hand-angle',(seconds*6)+'deg');
 if(stage==='warning')wakeBanner.style.setProperty('--seal-arc',(seconds*72)+'deg');
 $('wakeSeconds').textContent=String(seconds).padStart(2,'0');
}
const guardSpeed=5;
let guardRoutes=null,guardPace=0;
function mixCourtyard(distance,clear,bearing=0){
 const e=point(plan.exit),dx=e.x-player.position.x,dz=e.z-player.position.z;
 const range=Math.hypot(dx,dz);
 const pan=.74*(dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(.01,range);
 courtAudio.pursuit(distance,clear,range,pan,bearing);
}
let echoRoutes=null;
function approach(g,v,gc,pc,tree){
 const sameCell=gc===pc;
 let target=v, soundOrigin=g;
 let distance=Math.hypot(v.x-g.x,v.z-g.z);
 if(!sameCell){
  // Each predecessor is one open passage closer to the player's current cell.
  const next=tree.prev[gc],a=point(gc),b=point(next);
  const doorX=(a.x+b.x)/2,doorZ=(a.z+b.z)/2;
  // Aim slightly through the doorway so boundary rounding cannot stall a turn.
  target={x:doorX+.04*(b.x-a.x),z:doorZ+.04*(b.z-a.z)};
  // Bring the heavy body into the junction before cutting across to a side door.
  const nx=(b.x-a.x)/cell,nz=(b.z-a.z)/cell;
  const forward=(g.x-a.x)*nx+(g.z-a.z)*nz;
  const lateral=(g.x-a.x)*nz-(g.z-a.z)*nx;
  if(forward<.35&&Math.abs(lateral)>.72)target={x:a.x+.35*nx,z:a.z+.35*nz};
  let last=gc;
  while(tree.prev[last]!==pc)last=tree.prev[last];
  const c=point(last),end=point(pc);
  soundOrigin={x:(c.x+end.x)/2,z:(c.z+end.z)/2};
  const cellsApart=tree.dist[gc];
  distance=Math.hypot(g.x-doorX,g.z-doorZ)+(cellsApart-1)*4+Math.hypot(v.x-soundOrigin.x,v.z-soundOrigin.z);
 }
 return {target,soundOrigin,distance};
}
function advanceGuard(g,target,dt){
 const dx=target.x-g.x,dz=target.z-g.z,len=Math.hypot(dx,dz);
 if(!len||!dt)return 0;
 const yaw=Math.atan2(-dx,-dz),turn=Math.atan2(Math.sin(yaw-guard.rotation.y),Math.cos(yaw-guard.rotation.y));
 const rotation=T.MathUtils.clamp(turn,-2.8*dt,2.8*dt);
 guard.rotation.y+=rotation;
 const angle=Math.abs(turn-rotation*.5);
 // Plant the feet on a reversal. As the shoulders line up, lengthen the stride again.
 const limit=guardSpeed*(1-T.MathUtils.smoothstep(angle,.20,1.90));
 guardPace=Math.min(limit,guardPace+4.8*dt);
 const step=Math.min(len,guardPace*dt);
 g.x+=dx*step/len;g.z+=dz*step/len;
 return step;
}
function moveGuard(dt,pc){
 const g=guard.position,v=player.position,gc=cellAt(g.x,g.z),sameCell=gc===pc;
 if(guardRoutes?.target!==pc)guardRoutes={target:pc,...routes(pc)};
 const playerPath=approach(g,v,gc,pc,guardRoutes);
 const {distance,soundOrigin}=playerPath;
 let target=playerPath.target;
 const echo=roleSkills.echo;
 if(echo){
  const dest=cellAt(echo.position.x,echo.position.z);
  if(echoRoutes?.target!==dest)echoRoutes={target:dest,...routes(dest)};
  target=approach(g,echo.position,gc,dest,echoRoutes).target;
 }
 // Through masonry the first open doorway remains the apparent source.
 // Only resample the longer acoustic sightline six times per second.
 if(time>=nextAcousticCheck){
  openPassage=distance<warningRange.footsteps&&(sameCell||canSeeAcrossPassage(g,v));
  nextAcousticCheck=time+.16;
 }
 const origin=openPassage?g:soundOrigin;
 const sx=origin.x-v.x,sz=origin.z-v.z;
 const angle=Math.atan2(sx,-sz)-yaw;
 mixCourtyard(freeze>0?Infinity:distance,openPassage,angle);
 if(freeze>0){guardPace=0;grabWarned=false;grabElapsed=0;return distance;}
 const nearAndClear=!echo&&distance<(grabWarned?8:6)&&canSeeAcrossPassage(g,v);
 if(!nearAndClear){grabWarned=false;grabElapsed=0;}
 else if(!grabWarned){
  grabWarned=true;grabElapsed=0;
  courtAudio.windup();
 }
 const windingUp=grabWarned&&grabElapsed<grabWindup;
 if(windingUp)grabElapsed+=dt;
 const step=advanceGuard(g,target,dt);
 const pan=.88*T.MathUtils.clamp((sx*Math.cos(yaw)+sz*Math.sin(yaw))/Math.max(.01,Math.hypot(sx,sz)),-1,1);
 const stride=gatekeeperMotion.stepLength;
 const previousFoot=Math.floor(guardStride/stride);
 guardStride=(guardStride+step)%(2*stride);
 if(step>0)gatekeeperMotion.pose(guardStride);
 const planted=Math.floor(guardStride/stride);
 if(planted!==previousFoot){
  if(distance<12)guardFootfall.strike(gatekeeperMotion.contactFoot(planted),guard.rotation.y);
  if(distance<warningRange.footsteps){
   const proximity=1-distance/warningRange.footsteps;
   const gain=T.MathUtils.lerp(proximity,1,T.MathUtils.smoothstep(proximity,.45,.92));
   courtAudio.step(true,gain,pan);
  }
 }
 gatekeeperMotion.reach(grabWarned?(windingUp?.40*T.MathUtils.smoothstep(grabElapsed,0,.65):.40+.60*(1-T.MathUtils.smoothstep(distance,.65,5))):0,dt);
 if(grabWarned&&!windingUp&&cellAt(g.x,g.z)===pc){
  const dx=v.x-g.x,dz=v.z-g.z,reach=Math.hypot(dx,dz);
  const ahead=-dx*Math.sin(guard.rotation.y)-dz*Math.cos(guard.rotation.y);
  if(reach<grabRadius&&ahead>=reach*.4)finish(false,'被守卫抓住了',true);
 }
 return distance;
}
function chaseGlanceShoulder(distance){
 if(distance>=warningRange.edge||freeze>0||roleSkills.echo)return null;
 // Around a corner, a glance must not reveal the guard's position through the wall.
 if(!openPassage)return 0;
 const dx=guard.position.x-player.position.x,dz=guard.position.z-player.position.z;
 const sin=Math.sin(player.rotation.y),cos=Math.cos(player.rotation.y);
 const across=dx*cos-dz*sin,forward=-dx*sin-dz*cos;
 if(forward>Math.abs(across))return null;
 return Math.abs(across)>.5?Math.sign(across):0;
}
function canStepTo(fromX,fromZ,x,z,solidGuard){
 if(blocking(x,z))return false;
 if(!solidGuard)return true;
 const g=guard.position;
 const nextDistanceSq=(x-g.x)**2+(z-g.z)**2;
 // After a phase or an awakening the runner may already overlap the guard.
 // Always allow a step out of contact, including sideways around a shoulder.
 return nextDistanceSq>=guardBodyRadius**2||nextDistanceSq>=(fromX-g.x)**2+(fromZ-g.z)**2;
}
function tick(dt){
 guardFootfall.advance(dt);
 for(const foot of footprints){
  if(!foot.visible||foot.material.roughness>=.8)continue;
  const dry=T.MathUtils.smoothstep(time-foot.userData.landed,0,2.6);
  foot.material.roughness=.25+.55*dry;foot.material.opacity=.86-.30*dry;
 }
 freeze=Math.max(0,freeze-dt);
 if(courtyardBuffEffects.update(dt,world,guard)){
  freeze=3;courtAudio.quietChase();courtyardBuffEffects.freezeFeet(world,guard,freeze);
 }
 yaw+=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*1.9;
 time+=dt;
 if(!guardAwake){
  const remaining=Math.ceil(wakeDelay-time-1e-8);
  if(remaining>0)showWakeTime(remaining);
  else{
   guardAwake=true;gatekeeperMotion.setAwake(true);showWakeTime(0);
   const dx=guard.position.x-player.position.x,dz=guard.position.z-player.position.z;
   const range=Math.hypot(dx,dz),pan=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(.01,range);
   courtAudio.bell(1/(1+range/32),.78*pan);
  }
 }else if(!wakeBanner.hidden&&time>=wakeDelay+3){
  if(time>=wakeDelay+3.5)wakeBanner.hidden=true;
  else if(!wakeBanner.classList.contains('departing'))wakeBanner.classList.add('departing');
 }
 const v=player.position;
 if(sleepingBeacon.visible){
  const beam=sleepingBeacon.material.uniforms;
  beam.secondsLeft.value=T.MathUtils.clamp(reducedMotion.matches?Math.ceil(wakeDelay-time):wakeDelay-time,0,5);
  if(!reducedMotion.matches)beam.drift.value=time*.36;
  if(guardAwake){
   gatekeeperMotion.igniteEyes(time-wakeDelay);
   beam.strength.value=1-T.MathUtils.smoothstep(time-wakeDelay,0,.7);
   sleepingBeacon.visible=beam.strength.value>0;
  }
 }
 const guardActive=guardAwake&&gatekeeperMotion.ready;
 const chaseDt=Math.min(dt,Math.max(0,time-wakeDelay));
 const pc=cellAt(v.x,v.z),distance=guardActive?moveGuard(chaseDt,pc):Infinity;if(mode!=='play')return;
 if(!guardActive)mixCourtyard(Infinity,false);
 const role=courtyardRoles[roleId],sprintSeconds=role.endurance,recoverySeconds=role.recovery;
 const pressure=freeze<=0?T.MathUtils.clamp((8-distance)/5,0,1):0;
 const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.x;
 const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.forward;
 const dx=right*Math.cos(yaw)+forward*Math.sin(yaw),dz=right*Math.sin(yaw)-forward*Math.cos(yaw),len=Math.hypot(dx,dz);
 const wantsSprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
 if(!wantsSprint)releaseToSprint=false;
 const sprintTime=len&&wantsSprint&&!releaseToSprint?Math.min(dt,stamina*sprintSeconds):0;
 const boosting=sprintTime>0;
 const oldX=v.x,oldZ=v.z;
 let moved=0,turnStep=0;
 if(len){
 const runSpeed=roleSkills.lit?role.litRun:role.run*(1-.08*pressure);
 const step=(runSpeed*(dt-sprintTime)+role.sprint*sprintTime)/Math.max(1,len);
 const tx=v.x+dx*step,tz=v.z+dz*step;
 const solidGuard=guardActive&&freeze<=0;
 if(tx>=-halfX+.30&&canStepTo(v.x,v.z,tx,v.z,solidGuard))v.x=tx;
 if(canStepTo(v.x,v.z,v.x,tz,solidGuard))v.z=tz;
 moved=Math.hypot(v.x-oldX,v.z-oldZ);
 // Almost head-on contact can leave a tiny tangential component. Treat it
 // as a blocked step so it cannot turn the runner sideways or drain stamina.
 if(moved<step*len*.05){v.x=oldX;v.z=oldZ;moved=0;}
 playerStride+=moved;
 const stride=boosting?1.72:1.55;
 if(playerStride>=stride){playerStride%=stride;leavePrint(v.x,v.z,v.x-oldX,v.z-oldZ);courtAudio.step(false,boosting?.85:.7,0);}
  const target=moved>0?Math.atan2(oldX-v.x,oldZ-v.z):Math.atan2(-dx,-dz);
  let angle=T.MathUtils.euclideanModulo(target-player.rotation.y+Math.PI,2*Math.PI)-Math.PI;
  // Choose a consistent shoulder on a head-on reversal, including tiny rounding errors.
  if(Math.abs(angle)>Math.PI-.0001)angle=-Math.PI;
  const maxStep=dt*(boosting?9:7);
  turnStep=T.MathUtils.clamp(angle,-maxStep,maxStep);
  player.rotation.y+=turnStep;
 }
 let exhausted=false;
 if(boosting&&moved>0){
  stamina=Math.max(0,stamina-sprintTime/sprintSeconds);
  if(stamina<1e-8){stamina=0;releaseToSprint=true;exhausted=true;}
 }else{
  stamina=Math.min(1,stamina+dt/recoverySeconds);
 }
 showStamina(boosting&&moved>0);courtAudio.updatePlayerBreath(stamina,roleId);
 const breeze=reducedMotion.matches?0:T.MathUtils.damp(clothAir.value.w,dt>0?Math.min(1,moved/(6*dt)):0,7,dt);
 clothAir.value.set(v.x,v.z,time,breeze);
 const moving=moved>.00001;
 if((moved||turnStep)&&inventory.includes('穿墙'))updatePhaseReadiness();
 updateDanger(distance,dt,exhausted);
 const playbackSpeed=moving?Math.max(.42,moved/(4.5*dt)):0;
 clockmakerMotion.update(dt,moving,exhausted,-Math.atan2(right,forward),playbackSpeed,len>0&&!moving,dt>0?turnStep/dt:0,
  moving?chaseGlanceShoulder(distance):null);
 if(cellAt(v.x,v.z)===plan.exit&&(v.x>halfX+.35||v.z< -halfZ-.35)){
  const east=plan.exit%W===W-1;
  escapeOutSpeed=dt>0?Math.max(0,(east?v.x-oldX:oldZ-v.z)/dt):0;
  escapeSideSpeed=dt>0?(east?v.z-oldZ:v.x-oldX)/dt:0;
  finish(true,'已穿过钟楼拱门 · 逃离成功');return;
 }
 roleSkills.update(dt);
 showRoundTime();
 if(time>=roundDuration){finish(false,'钟声落下 · 时间已到');return;}
 updateChestTarget(v);guide.update(dt,v);
}
const passageRay=new T.Ray(),wallHit=new T.Vector3();
function firstWallHit(v,ux,uz,length,boxKey){
 const endX=v.x+ux*length,endZ=v.z+uz*length;
 const first=cellAt(Math.min(v.x,endX),Math.min(v.z,endZ));
 const last=cellAt(Math.max(v.x,endX),Math.max(v.z,endZ));
 passageRay.origin.set(v.x,1,v.z);passageRay.direction.set(ux,0,uz);
 let nearestHit=Infinity;
 for(let row=Math.floor(first/W);row<=Math.floor(last/W);row++){
  for(let col=first%W;col<=last%W;col++){
   for(const wall of wallBins[row*W+col]){
    const box=wall[boxKey];
    if(box.containsPoint(passageRay.origin))return 0;
    if(passageRay.intersectBox(box,wallHit)){
     const hit=(wallHit.x-v.x)*ux+(wallHit.z-v.z)*uz;
     if(hit<=length)nearestHit=Math.min(nearestHit,hit);
    }
   }
  }
 }
 return nearestHit;
}
function updateCamera(dt){
 const v=player.position,forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw);
 // Trace the entire shoulder boom, including its lateral offset, before placing the lens.
 // On tall screens the left-hand controls occupy the usual shoulder framing.
 const shoulder=.42*T.MathUtils.smoothstep(camera.aspect,.78,1.25);
 const boomX=-2.45*forwardX+shoulder*Math.cos(yaw),boomZ=-2.45*forwardZ+shoulder*Math.sin(yaw);
 const length=Math.hypot(boomX,boomZ),ux=boomX/length,uz=boomZ/length;
 const clear=Math.min(length,Math.max(0,firstWallHit(v,ux,uz,length,'cameraBox')-.002));
 cameraReach=Math.min(clear,cameraReach+dt*3.2);
 // A wall limits horizontal clearance. Use the vertical space inside the
 // passage to keep the runner in frame while preserving the mouse heading.
 const tight=1-T.MathUtils.smoothstep(cameraReach,.45,2.2);
 const eyeOffset=roleId==='apprentice'?-.34:0;
 const height=1.77+eyeOffset+.10*cameraReach+.98*tight;
 camera.position.set(v.x+ux*cameraReach,height,v.z+uz*cameraReach);
 // Keep the visible distance measured from the character as the camera retracts.
 courtyardFog.centerOn(v);
 scene.fog.near=.24+.15*cameraReach;
 scene.fog.far=cameraReach+7.5+12.5*roleSkills.clarity;
 updateWallLights(v);
 courtyardChests.updateVisibility(camera.position,wallLights);
 // With a wall at the runner's back, keep the next few strides in the shot.
 const lookAhead=Math.max(1.10,2.45/length*cameraReach+.28);
 const closePitch=-Math.atan2(height-1.1-eyeOffset,lookAhead);
 camera.rotation.set(T.MathUtils.lerp(-.13+pitch,closePitch+pitch*.25,tight),-yaw,0,'YXZ');
}
let drag=null;
function beginCameraDrag(e){
 if(e.button!==0||!(e.buttons&1)||mode!=='play'||drag&&drag.id!==e.pointerId)return;
 canvas.focus();courtAudio.wake();
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 e.currentTarget.setPointerCapture(e.pointerId);
}
canvas.onpointerdown=beginCameraDrag;
function moveCameraDrag(e){
 // Chorded mouse buttons report the second press as a pointermove.
 if(!drag&&e.button===0&&(e.buttons&1)){beginCameraDrag(e);return;}
 if(drag?.id!==e.pointerId||mode!=='play')return;
 if(!(e.buttons&1)){drag=null;return;}
 const delta=landscapeDelta(e.clientX-drag.x,e.clientY-drag.y);
 yaw+=delta.x*.006;
 pitch=T.MathUtils.clamp(pitch-delta.y*.003,-.22,.15);
 drag.x=e.clientX;drag.y=e.clientY;
}
canvas.onpointermove=moveCameraDrag;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.id!==e.pointerId)return;
 drag=null;
};
document.onkeydown=e=>{
 if(mode!=='play'||e.target.tagName==='SELECT')return;
 if(e.code==='KeyF'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();if(!e.repeat)roleSkills.use();return;}
 const hotkey=/^(?:Digit|Numpad)([123])$/.exec(e.code);
 if(hotkey){
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();
  if(!e.repeat)use(Number(hotkey[1])-1);
  return;
 }
 if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyE'].includes(e.code)){
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();if(!e.repeat)courtAudio.wake();pressKey(e.code,'keyboard');
 }
 if(e.code==='KeyE'&&!e.repeat)openChest();
};
document.onkeyup=e=>releaseKey(e.code);window.onblur=clearInput;
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();before=performance.now();});
canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault();graphicsLost=true;clearInput();courtAudio.musicPlaying(false);
 if(!prepared)courtyardPreload.fail('图形连接中断，请重新加载');
 if(escapeLeft>0)revealResult();
 if(mode==='play')mode='recovering';
 courtAudio.quietChase();courtAudio.resetPlayerBreath();
 $('graphicsStatus').hidden=false;
});
canvas.addEventListener('webglcontextrestored',()=>{
 graphicsLost=false;
 if(mode==='recovering'){mode='play';courtAudio.musicPlaying(true);renderer.setAnimationLoop(frame);}
 for(const lamp of wallLights)lamp.shadow.needsUpdate=true;
 if(prepared)renderer.render(scene,camera);
 before=performance.now();clearInput();
 $('graphicsStatus').hidden=true;
});
rotatedTouchLayout.addEventListener('change',clearInput);
sprintButton.onpointerdown=e=>{
 if(e.button!==0||mode!=='play'||sprintPointer!==null)return;
 e.preventDefault();sprintPointer=e.pointerId;sprintButton.setPointerCapture(e.pointerId);pressKey('ShiftLeft',e.pointerId);
 sprintButton.classList.add('held');beginCameraDrag(e);
};
sprintButton.onpointermove=e=>{if(sprintPointer===e.pointerId)moveCameraDrag(e);};
sprintButton.onpointerup=sprintButton.onpointercancel=sprintButton.onlostpointercapture=e=>{
 if(sprintPointer!==e.pointerId)return;
 sprintPointer=null;sprintButton.classList.remove('held');
 releaseKey('ShiftLeft',e.pointerId);
 if(drag?.id===e.pointerId)drag=null;
};
// A secondary finger gets pointer events even when the browser skips its click.
function bindPlayButton(button,action){
 const held=new Set();
 button.onpointerdown=e=>{if(e.button===0)held.add(e.pointerId);};
 button.onpointerleave=button.onpointercancel=button.onlostpointercapture=e=>held.delete(e.pointerId);
 button.onpointerup=e=>{
  if(!held.delete(e.pointerId)||button.disabled)return;
  if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))action();
 };
 button.onclick=e=>{if(e.detail===0)action();};
}
bindPlayButton($('openBox'),openChest);
itemKeys.forEach((button,i)=>{
 // An additional finger still sends pointerdown while the movement pad is held.
 button.onpointerdown=e=>{if(e.button===0){e.preventDefault();courtAudio.wake();use(i);}};
 button.onclick=e=>{if(e.detail===0)use(i);};
});
new ResizeObserver(()=>{
 renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
 camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);camera.updateProjectionMatrix();
 if(prepared&&(mode==='ended'||mode==='select'))renderer.render(scene,camera);
}).observe(canvas);
mode='select';
async function uploadCourtyardTextures(root,onProgress){
 const textures=new Set();
 root.traverse(o=>{
  if(!o.material)return;
  for(const m of [].concat(o.material))for(const value of Object.values(m)){
   if(value?.isTexture)textures.add(value);
  }
 });
 let uploaded=0,sincePaint=performance.now();
 for(const map of textures){
  renderer.initTexture(map);uploaded++;
  if(uploaded<textures.size&&performance.now()-sincePaint>=12){
   onProgress?.(uploaded/textures.size);
   await nextPaint();sincePaint=performance.now();
  }
 }
}
function nextPaint(){
 if(document.hidden)return Promise.resolve();
 return new Promise(resolve=>{
  const frame=requestAnimationFrame(done);
  function done(){cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',done);resolve();}
  document.addEventListener('visibilitychange',done,{once:true});
 });
}
async function enterCourtyard(){
 await nextPaint();
 newSession();mode='select';
 // The masonry can upload and compile while the character rigs are still arriving.
 const surfaces=courtyardSurfaces.ready().then(async()=>{
  await uploadCourtyardTextures(scene,part=>courtyardPreload.update('surfaces',part));
  courtyardPreload.update('surfaces');
  return renderer.compileAsync(scene,camera);
 });
 const resultArt=document.querySelector('.resultObject img');
 await Promise.all([
  courtyardChests.prepareIcons($('relicAtlas')),
  resultArt.decode().catch(()=>{resultArt.parentElement.hidden=true;}),
  document.querySelector('.bootBackdrop').decode().catch(()=>{}),
  surfaces,
  gatekeeperMotion.load(),clockmakerMotion.load(),
  nextPaint().then(()=>courtAudio.prepare()).then(()=>courtyardPreload.update('audio'))
 ]);
 resetSleepingBeacon();courtyardFog.bind(player);courtyardFog.bind(guard);
 await uploadCourtyardTextures(player);await uploadCourtyardTextures(guard);
 await Promise.all([
  renderer.compileAsync(scene,camera).then(()=>courtyardPreload.update('scene')),
  courtyardBuffEffects.warm(renderer,scene,camera).then(()=>courtyardPreload.update('effects',.5))
 ]);
 let actors=0;
 // compileAsync covers colour programs. Actual lamp passes also prepare the depth
 // variants for a moving rig and a dissolving coffer, even on an unlit spawn.
 const chest=boxes[0];
 function aimWarmLights(){
  for(const [i,v] of [player.position,guard.position,chest.root.position].entries()){
   const light=wallLights[i];
   light.position.set(v.x+.2,3.5,v.z+.6);light.target.position.set(v.x,.7,v.z);
   light.intensity=14;light.shadow.needsUpdate=true;light.userData.site=null;
  }
 }
 const wasVisible=chest.root.visible;
 try{
  chest.root.visible=true;aimWarmLights();renderer.render(scene,camera);
  await clockmakerMotion.prepareOtherRoles(async (figure,id)=>{
   await uploadCourtyardTextures(figure);
   await renderer.compileAsync(scene,camera);
   aimWarmLights();
   if(id==='maker'){
    // Each coffer owns its fade material. Prime a fresh shadow variant for
    // roles without the keeper's lantern, as on first approaching another chest.
    chest.depth.needsUpdate=true;
    await courtyardBuffEffects.warm(renderer,scene,camera);
    aimWarmLights();await roleSkills.warm(renderer,scene,camera);
    courtyardPreload.update('effects');
   }else renderer.render(scene,camera);
   courtyardPreload.update('actors',++actors/2);
  });
 }finally{chest.root.visible=wasVisible;}
 await rolePickerMenu.prepare();
 updateCamera(0);renderer.render(scene,camera);courtyardPreload.update('frame');
 if(!courtyardPreload.complete())return;
 await nextPaint();
 before=performance.now();clearInput();prepared=true;$('enter').disabled=false;
 for(const part of document.querySelectorAll('main>[inert]'))part.inert=false;
 rolePickerMenu.ready(roleId);document.body.classList.remove('loading');
}
let before=0;
function frame(now){
 if(graphicsLost||mode==='select'||document.hidden){before=now;return;}
 // Keep the drifting fog and final chest animation alive behind the result.
 if(mode==='ended'&&!escapeLeft&&now-before<1000/30-1)return;
 const dt=Math.min(.2,Math.max(0,(now-before)/1000));before=now;
 if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)note('',0);}
 // Keep movement and stamina on game time when a rendered frame takes over 50 ms.
 if(!reducedMotion.matches)courtyardFog.advance(dt);
 for(const chest of boxes)courtyardChests.animate(chest,dt);
 const steps=Math.max(1,Math.ceil(dt/.05));
 let played=0;
 for(let i=0;i<steps&&mode==='play';i++){tick(dt/steps);played++;}
 const escaping=escapeLeft>0;
 if(escaping)advanceEscape(dt*(steps-played)/steps);
 else if(mode==='ended'&&$('result').dataset.outcome==='escaped'&&!reducedMotion.matches){
  clockmakerMotion.update(dt,false,false,0,0,false);
 }
 updateCamera(dt);
 if(escapeLeft>0&&escapeLeft<escapeStride)lightExitStride();
 renderer.render(scene,camera);
 if(mode==='ended'){
  // Let the last coffer and the result transition settle, then keep the finished frame.
  resultMotionLeft=Math.max(0,resultMotionLeft-dt);
  if(!resultMotionLeft){renderer.setAnimationLoop(null);prepareReplay();}
 }
 }
enterCourtyard().catch(error=>{
 console.error(error);courtyardPreload.fail('庭院加载失败，请重试');
});
