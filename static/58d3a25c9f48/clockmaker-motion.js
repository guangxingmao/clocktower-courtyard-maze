// The rest-pose sphere includes the outstretched arms. Add reach for the running
// and stumble poses so both the view and the small lamp shadow frusta can cull it.
function boundCourtyardSkin(mesh){
 mesh.geometry.computeBoundingSphere();
 mesh.boundingSphere=mesh.geometry.boundingSphere.clone();
 mesh.boundingSphere.radius*=1.45;
 mesh.frustumCulled=true;
 mesh.onBeforeRender=syncCourtyardPose;
}
// Shadow and colour passes can visit different rigs in consecutive frames.
// Publish the current bones before the visible pass, including after a lamp switches.
function syncCourtyardPose(){this.skeleton.update();}
// The brass fittings of a prop are rigid siblings with baked vertex positions.
// Keep movable/special parts (including the wick and glass) as their own meshes.
function batchCourtyardProp(root){
 const T=THREE,parts=new Map(),identity=new T.Matrix4();
 root.traverse(mesh=>{
  if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.morphTargetInfluences||mesh.name==='Flame_export')return;
  if(mesh.children.length||!mesh.geometry.index||Array.isArray(mesh.material))return;
  mesh.updateMatrix();
  if(!mesh.matrix.equals(identity)||mesh.material.transparent||mesh.material.transmission)return;
  const attrs=mesh.geometry.attributes;
  const key=[mesh.parent.uuid,mesh.material.uuid,...Object.keys(attrs).sort()].join('|');
  if(!parts.has(key))parts.set(key,[]);
  parts.get(key).push(mesh);
 });
 for(const group of parts.values()){
  if(group.length<2)continue;
  const first=group[0],merged=new T.BufferGeometry();
  const vertices=group.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
  const indexCount=group.reduce((sum,m)=>sum+m.geometry.index.count,0);
  const indices=vertices>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
  let vi=0,ii=0;
  for(const name of Object.keys(first.geometry.attributes)){
   const stride=first.geometry.attributes[name].itemSize;
   const data=new Float32Array(vertices*stride);let offset=0;
   for(const mesh of group){
    const attr=mesh.geometry.attributes[name];
    for(let i=0;i<attr.count;i++)for(let c=0;c<stride;c++)data[offset++]=attr.getComponent(i,c);
   }
   merged.setAttribute(name,new T.BufferAttribute(data,stride));
  }
  for(const mesh of group){
   const g=mesh.geometry;
   for(let i=0;i<g.index.count;i++)indices[ii++]=vi+g.index.getX(i);
   vi+=g.attributes.position.count;
  }
  merged.setIndex(new T.BufferAttribute(indices,1));merged.computeBoundingSphere();
  const body=new T.Mesh(merged,first.material);body.name=first.material.name;
  first.parent.add(body);
  for(const mesh of group)mesh.removeFromParent();
 }
}
const pendingModelTransfers=[];
let availableModelTransfers=4;
async function fetchCourtyardModel(id,name,retry){
 if(availableModelTransfers>0)availableModelTransfers--;
 else await new Promise(resolve=>pendingModelTransfers.push(resolve));
 try{
  for(let attempt=0;;attempt++){
   const url=courtyardPreload.modelURL(id,attempt>0);
   try{return await readCourtyardModel(url,id,name,attempt>0||retry);}
   catch(error){
    if(attempt>0)throw error;
    courtyardPreload.retryModel(name);
   }
  }
 }finally{
  const next=pendingModelTransfers.shift();
  if(next)next();else availableModelTransfers++;
 }
}
async function readCourtyardModel(url,id,name,retry){
 const controller=new AbortController();
 let timer;
 function watch(){
  clearTimeout(timer);
  timer=setTimeout(()=>{if(document.hidden)watch();else controller.abort();},retry?20000:14000);
 }
 try{
  courtyardPreload.transferActivity(name);watch();
  let response;
  try{response=await fetch(url,{signal:controller.signal,cache:retry?'reload':'default'});}
  catch(error){throw Error(controller.signal.aborted?'连接超时':'网络连接失败',{cause:error});}
  if(!response.ok)throw Error('下载失败（HTTP '+response.status+'）');
  watch();
  let bytes;
  if(response.body?.getReader){
   const reader=response.body.getReader(),parts=[],header=new Uint8Array(12);
   let length=0,total=0;
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    if(length<12){
     header.set(value.subarray(0,12-length),length);
     if(length+value.length>=12){
      const view=new DataView(header.buffer);
      if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2)throw Error('收到的文件不是模型');
      total=view.getUint32(8,true);
     }
    }
    parts.push(value);length+=value.length;watch();courtyardPreload.transferActivity(name);
    if(total)courtyardPreload.model(name,.88*Math.min(1,length/total));
   }
   bytes=new Uint8Array(length);let offset=0;
   for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  }else bytes=new Uint8Array(await response.arrayBuffer());
  clearTimeout(timer);
  const view=new DataView(bytes.buffer);
  if(bytes.length<12||view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.length)throw Error('模型文件不完整');
  if(globalThis.crypto?.subtle){
   const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
   const hex=Array.from(sum,b=>b.toString(16).padStart(2,'0')).join('');
   if(hex!==courtyardPreload.modelHashes[id])throw Error('模型校验失败');
  }
  courtyardPreload.model(name,.88);return bytes.buffer;
 }catch(error){
  if(controller.signal.aborted)throw Error('连接超时',{cause:error});
  if(error instanceof TypeError)throw Error('下载中断',{cause:error});
  throw error;
 }finally{
  clearTimeout(timer);controller.abort();courtyardPreload.transferEnded(name);
 }
}
let modelDecoder,decoderAttempt=0;
function getModelDecoder(){
 if(!modelDecoder){
  const fast=globalThis.MeshoptDecoder;
  const fallback=async()=>{
   const url=new URL('vendor/meshopt-reference.mjs',document.baseURI);
   if(decoderAttempt++)url.searchParams.set('retry',decoderAttempt);
   return (await import(url.href)).MeshoptDecoder;
  };
  const ready=fast?.supported?fast.ready.then(()=>fast,fallback):fallback();
  modelDecoder=ready.catch(error=>{modelDecoder=null;throw error;});
 }
 return modelDecoder;
}
async function loadCourtyardModel(name,binaryKey,deliveryId=name){
  const loader=new CourtGLTFLoader();
  if(location.protocol!=='file:'){
   let retry=false,bytes;
   for(;;){
    let reason='模型解码失败';
    try{
     try{bytes??=await fetchCourtyardModel(deliveryId,name,retry);}
     catch(error){reason=error.message;throw error;}
     try{loader.setMeshoptDecoder(await getModelDecoder());}
     catch(error){reason='解码组件读取失败';throw error;}
     const model=await loader.parseAsync(bytes,document.baseURI);
     courtyardPreload.model(name,1);return model;
    }catch(error){
     if(reason==='模型解码失败')bytes=undefined;
     console.warn('Courtyard model',deliveryId,reason,error);
     await courtyardPreload.waitForRetry(name,reason);retry=true;
    }
   }
  }
  // file: browsers block fetch of sibling files but allow classic local scripts.
  await new Promise((ok,fail)=>{
   const tag=document.createElement('script');tag.src='assets/'+name+'-file.js';tag.onload=ok;tag.onerror=fail;
   document.head.append(tag);
  });
  courtyardPreload.model(name,.88);
  const encoded=window[binaryKey];delete window[binaryKey];
  let data;
  if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(encoded);
  else{
   const raw=atob(encoded);data=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
  }
  const model=await loader.parseAsync(data.buffer,'');courtyardPreload.model(name,1);return model;
 }

// Cache one independently skinned model and animation mixer per playable role.
const clockmakerMotion=(()=>{
 const modelForward=Math.PI;
 const rigs=new Map();
 let gear;
 let host=null,actor=null,mixer=null,active=null;
 let idleTime=0,lean=0,spine=null,gaitSpeed=1;
 let side=0,rear=false,pendingClip=null,pendingTime=0;
 const firstGlanceDelay=1.35;
 let glanceDelay=firstGlanceDelay,glanceLeft=0,glanceSide=0;
 const blending=new Map();
 let blendDuration=.16;
 let blendTime=0;
 let actions=new Map(),panicTargets=[];
 function faceDanger(danger){
  const weight=THREE.MathUtils.smoothstep(danger,.06,.90);
  for(const {weights,index} of panicTargets)weights[index]=weight;
 }
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const smooth=t=>t*t*(3-2*t);
 const stumbleName='Exhausted Stumble';
 // At 30 fps the wrists reach their low point on frame 9, then rise together.
 const stumbleEnd=9/30,stumbleBlendOut=7/30;
 // The three authored looping takes plant their lead foot at different phases.
 const footfallPhase=new Map([
  ['Standard Run',0],
  ['Left Look Behind Run',-1/96],['Right Look Behind Run',47/96]
 ]);
 function play(name,speed=1,restart=false){
  if(active?.getClip().name===name&&!restart){active.setEffectiveTimeScale(speed);return;}
  const next=actions.get(name);
  const previous=active?.getClip();
  if(restart||!next.isRunning()){
   next.reset();
   if(previous&&footfallPhase.has(name)&&(previous.name===stumbleName||footfallPhase.has(previous.name))){
    // Match the feet at the start of the recovery blend, while they are still moving.
    const outgoing=previous.name===stumbleName?39/96:active.time/previous.duration-footfallPhase.get(previous.name);
    const phase=outgoing+footfallPhase.get(name);
    next.time=(phase-Math.floor(phase))*next.getClip().duration;
   }
  }
  const wasPlaying=active!==null;
  blendDuration=name===stumbleName?.09:.16;
  if(previous?.name===stumbleName)blendDuration=Math.max(0,stumbleEnd-active.time);
  next.setEffectiveTimeScale(speed).setEffectiveWeight(blending.has(next)?next.getEffectiveWeight():Number(!wasPlaying)).play();
  blending.set(next,0);
  for(const action of blending.keys())blending.set(action,action.getEffectiveWeight());
  active=next;blendTime=0;
 }
 function advance(dt,leanTarget=0){
  blendTime=Math.min(blendDuration,blendTime+dt);
  const t=blendDuration>0?smooth(blendTime/blendDuration):1;
  for(const [action,start] of blending){
   action.setEffectiveWeight(start+(Number(action===active)-start)*t);
   if(action!==active&&blendTime===blendDuration){action.stop();blending.delete(action);}
  }
  // Undo the previous additive pose before sampling the next authored frame.
  if(lean)spine.rotateZ(-lean);
  gear.restore();mixer.update(dt);
  lean=THREE.MathUtils.damp(lean,leanTarget,9,dt);
  if(Math.abs(lean)<.0001)lean=0;
  if(lean)spine.rotateZ(lean);
  const idle=actions.get('Idle');
  gear.settle(dt,blending.has(idle)?idle.getEffectiveWeight():0);
 }
 function reset(){
  pendingClip=null;idleTime=pendingTime=0;side=0;rear=false;gaitSpeed=1;
  glanceDelay=firstGlanceDelay;glanceLeft=0;glanceSide=0;
  blending.clear();
  const rig=rigs.get(roleId);if(!rig)return;
  if(lean){spine.rotateZ(-lean);lean=0;}
  if(actor){gear.restore();mixer.stopAllAction();actor.removeFromParent();}
  ({actor,mixer,actions,spine,gear,panicTargets}=rig);
  host.add(actor);actor.rotation.y=modelForward;
  mixer.stopAllAction();active=null;play('Idle');mixer.update(0);
  holdProp(true);gear.settle(0,1,true);faceDanger(0);
 }
 function mount(group){host=group;reset();}
 async function prepareOtherRoles(prepare){
  for(const [id,rig] of rigs){
   if(rig.actor===actor)continue;
   actor.removeFromParent();host.add(rig.actor);
   try{await prepare(rig.actor,id);}
   finally{rig.actor.removeFromParent();host.add(actor);}
  }
 }
 function gait(offset,dt){
  offset=wrap(offset);
  const angle=Math.abs(offset)*180/Math.PI;
  if(angle<13)side=0;
  else if(!side||angle<160)side=offset>=0?1:-1;
  rear=angle>(rear?100:115);
  const wanted=rear?(side>0?'Right Look Behind Run':'Left Look Behind Run'):'Standard Run';
  if(wanted!==pendingClip){pendingClip=wanted;pendingTime=0;}
  pendingTime+=dt;
  if(pendingTime>=.12)return wanted;
  const current=active?.getClip().name;
  return current?.endsWith(' Look Behind Run')?current:'Standard Run';
 }
 function chaseGlance(dt,shoulder){
  if(shoulder===null){
   glanceDelay=firstGlanceDelay;glanceLeft=0;return null;
  }
  if(glanceLeft<=0){
   glanceDelay-=dt;
   if(glanceDelay>0)return null;
   // Lock the shoulder for this glance, even if the guard crosses behind us.
   glanceSide=shoulder||-glanceSide||(Math.random()<.5?-1:1);
   glanceLeft=.78;
   glanceDelay=3.2+Math.random()*2.2;
  }
  glanceLeft-=dt;
  return glanceSide>0?'Right Look Behind Run':'Left Look Behind Run';
 }
 function update(dt,moving,exhausted,lookOffset,speed,blocked,turnRate=0,chaseShoulder=null){
  if(!mixer||!host)return;
  const stumble=actions.get(stumbleName);
  if(exhausted&&!stumble.isRunning())play(stumbleName,1,true);
  if(active===stumble){
   chaseGlance(dt,null);
   if(stumble.time<stumbleBlendOut){
    // Track the requested running direction so recovery blends straight into that gait.
    if(moving)gait(lookOffset,dt);
    advance(dt);return;
   }
   idleTime=.14;
  }
  if(moving){
   idleTime=0;
   gaitSpeed=active===actions.get('Idle')?speed:THREE.MathUtils.damp(gaitSpeed,speed,14,dt);
   const run=gait(lookOffset,dt);
   const glance=chaseGlance(dt,rear||active===stumble?null:chaseShoulder);
   play(glance||run,gaitSpeed);
  }else{
   chaseGlance(dt,null);
   idleTime+=dt;
   if(idleTime>=(blocked?.14:.10)){
    side=0;rear=false;pendingClip=null;
    play('Idle');
   }
  }
  const intoTurn=spine&&moving?THREE.MathUtils.clamp(-turnRate*.025,-.08,.08):0;
  advance(dt,intoTurn);
 }
 async function load(){
  const files={keeper:['巡夜人','旧铜灯笼','lantern'],maker:['钟表师','回程怀表','watch'],apprentice:['学徒','布洋娃娃','doll']};
  await Promise.all(Object.entries(files).map(async ([id,[name,propName,propKey]])=>{
   const [model,item]=await Promise.all([
    loadCourtyardModel('角色动作/'+name,id+'RigBinary',id),
    loadCourtyardModel('独立道具/'+propName,propKey+'PropBinary',propKey)
   ]);
   const actor=model.scene,mixer=new THREE.AnimationMixer(actor),actions=new Map(),panicTargets=[];
   batchCourtyardProp(item.scene);
   if(id==='maker')roleSkills.setWatchModel(item.scene);
   const runClip=model.animations.find(clip=>clip.name==='Standard Run');
   const gear=equipCourtyardActor(actor,id,item.scene,runClip);
   actor.traverse(n=>{
    if(!n.isMesh)return;
    n.castShadow=n.receiveShadow=true;
    if(n.isSkinnedMesh)boundCourtyardSkin(n);
    const index=n.morphTargetDictionary?.Panic;
    if(index!==undefined)panicTargets.push({weights:n.morphTargetInfluences,index});
   });
   for(const clip of model.animations){
    // Clamp the one-shot timeline itself, including frames sampled during a crossfade.
    if(clip.name===stumbleName)clip.duration=Math.min(clip.duration,stumbleEnd);
    const action=mixer.clipAction(clip);
    if(clip.name===stumbleName){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;}
    actions.set(clip.name,action);
   }
   actions.get('Idle').play();mixer.update(0);gear.settle(0,1,true);
   const preview=cloneFigure(actor).copy;gear.restore();mixer.stopAllAction();
   if(id==='keeper')roleSkills.setLanternModel(item.scene);
   courtyardFog.bind(actor);
   rigs.set(id,{actor,preview,mixer,actions,spine:actor.getObjectByName('Spine'),gear,runClip,panicTargets});
  }));
  reset();
 }
 function holdProp(visible){
  if(gear)gear.prop.visible=visible;
 }
 function releasePoint(target){return gear.prop.getWorldPosition(target);}
 function cloneFigure(actor){
  const copy=actor.clone(true),src=[],dst=[];
  actor.traverse(n=>src.push(n));copy.traverse(n=>dst.push(n));
  const nodes=new Map(src.map((n,i)=>[n,dst[i]]));
  for(const mesh of src){
   if(!mesh.isSkinnedMesh)continue;
   const clone=nodes.get(mesh);
   clone.bind(new THREE.Skeleton(mesh.skeleton.bones.map(b=>nodes.get(b)),mesh.skeleton.boneInverses),mesh.bindMatrix);
   clone.onBeforeRender=syncCourtyardPose;
  }
  return {copy,nodes};
 }
 function createEcho(){
  const rig=rigs.get('apprentice'),{copy,nodes}=cloneFigure(rig.actor);
  copy.rotation.y=modelForward;
  const coverage={value:1};
  const depth=courtyardCoverageMaterial(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),coverage);
  copy.traverse(mesh=>{
   if(!mesh.isSkinnedMesh)return;
   const cloth=courtyardCoverageMaterial(mesh.material.clone(),coverage);
   cloth.emissive.setHex(0x152a28);
   const applyCoverage=cloth.onBeforeCompile;
   cloth.onBeforeCompile=shader=>{
    applyCoverage(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.7);
     totalEmissiveRadiance+=diffuseColor.rgb*.12+rim*vec3(.13,.36,.31);
    `);
   };
   mesh.material=cloth;mesh.customDepthMaterial=depth;
  });
  const doll=rig.gear.prop,shell=nodes.get(doll);
  const root=new THREE.Group(),figure=new THREE.Group();
  root.add(figure,shell);figure.add(copy);
  const offset=new THREE.Vector3(),initialScale=new THREE.Vector3(),orientation=new THREE.Quaternion();
  function beginForm(world,runner,heading){
   animation.setTime(0);coverage.value=1;
   root.rotation.y=-heading;world.add(root);
   doll.getWorldPosition(offset).sub(runner);doll.getWorldScale(initialScale);
   root.getWorldQuaternion(orientation).invert();doll.getWorldQuaternion(shell.quaternion);
   shell.quaternion.premultiply(orientation);shell.position.set(0,0,0);
   form(runner,0);
  }
  function form(runner,t){
   const grown=THREE.MathUtils.smoothstep(t,.18,1);
   root.position.copy(runner).addScaledVector(offset,1-grown);
   shell.visible=t<.87;shell.scale.copy(initialScale).multiplyScalar(1-THREE.MathUtils.smoothstep(t,.25,.87));
   figure.visible=grown>0;figure.scale.setScalar(grown);
  }
  courtyardFog.bind(root);
  const animation=new THREE.AnimationMixer(copy);animation.clipAction(rig.runClip).play();
  function fade(remaining){coverage.value=THREE.MathUtils.smoothstep(remaining,0,.65);}
  return {root,mixer:animation,beginForm,form,fade};
 }
 return {preview:id=>rigs.get(id)?.preview,mount,load,prepareOtherRoles,update,faceDanger,holdProp,releasePoint,createEcho,get clip(){return active?.getClip().name;}};
})();
