// All rates are in metres or seconds of game time.
const courtyardRoles={
 keeper:{name:'巡夜人',identity:'男性',run:4,sprint:6,endurance:5,recovery:7.5,litRun:4.8,traits:['平稳','平稳','持久','较慢'],skill:'驱雾灯',duration:10,cooldown:24,cooldownFrom:'灯熄后',description:'举灯驱散周围的浓雾。灯亮的 10 秒内，视野扩大，常跑速度提升。'},
 maker:{name:'钟表师',identity:'女性',run:4.2,sprint:6.2,endurance:4,recovery:6.8,traits:['轻快','轻快','适中','平稳'],skill:'回程怀表',cooldown:30,cooldownFrom:'回表后',description:'在脚下放下怀表。本局内随时可再次发动，回到放表处，保留此刻的体力和道具。'},
 apprentice:{name:'学徒',identity:'小孩',run:3.8,sprint:6.5,endurance:3,recovery:6.5,traits:['较慢','迅捷','偏低','迅速'],skill:'替身快跑',cost:.25,windup:.7,duration:6,cooldown:46,cooldownFrom:'分身消失后',description:'守卫苏醒后，消耗四分之一体力放出娃娃。娃娃在 0.7 秒后化为你的分身，引开守卫 6 秒。'}
};


// Keep the spacing and opposition of the running fist, then fit it to the object.
const courtyardGrips={
 keeper:{runGrip:1,fingertip:31,thumbTip:18,depth:.59},
 maker:{runGrip:.81,fingertip:14,thumbTip:13,depth:.48},
 apprentice:{depth:.75,curl:{Index:[44,51,20],Middle:[48,56,22],Ring:[52,60,24],Pinky:[55,62,25],Thumb:[29,25,10]}}
};

function equipCourtyardActor(actor,id,model,runClip){
 const T=THREE,hand=actor.getObjectByName('RightHand'),socket=new T.Group(),prop=new T.Group();
 const grip=courtyardGrips[id],middle=actor.getObjectByName('RightHandMiddle1');
 const phalanx=actor.getObjectByName('RightHandMiddle2').position.length();
 socket.position.copy(middle.position);
 socket.position.x*=.25;
 socket.position.y-=phalanx*(id==='maker'?.54:.11);
 socket.position.z+=phalanx*grip.depth;
 hand.add(socket);socket.add(prop);prop.add(model);
 if(id==='keeper'){
  prop.name='HeldLantern';model.position.set(0,-.153,0);
 }else if(id==='maker'){
  prop.name='HeldWatch';model.scale.setScalar(1.42);model.rotation.x=Math.PI/2;
  model.position.set(-.004,.003,.045);
 }else{
  prop.name='HeldDoll';model.scale.setScalar(.158);model.rotation.z=.8;
  // Hang the doll by its cloth hand, with the head resting to the side.
  model.position.set(.46,-.13,.015).multiplyScalar(-model.scale.x).applyQuaternion(model.quaternion);
 }
 const handWorld=new T.Quaternion(),propWorld=new T.Quaternion(),worldScale=new T.Vector3();
 hand.getWorldScale(worldScale);socket.scale.set(1/worldScale.x,1/worldScale.y,1/worldScale.z);
 hand.getWorldQuaternion(handWorld);
 const joints=[];
 const runTracks=new Map(runClip.tracks.map(track=>[track.name,track]));
 const sampleTime=runClip.duration*.5;
 for(const finger of ['Index','Middle','Ring','Pinky','Thumb']){
  for(let segment=1;segment<=3;segment++){
   const bone=actor.getObjectByName('RightHand'+finger+segment);
   if(id==='apprentice'){
    // Her retargeted running fingers fold sideways. Bend in her own palm plane.
    const axis=finger==='Thumb'?new T.Vector3(.29,-.22,.93).normalize():new T.Vector3(1,0,0);
    axis.applyQuaternion(handWorld).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
    const turn=new T.Quaternion().setFromAxisAngle(axis,T.MathUtils.degToRad(grip.curl[finger][segment-1]));
    joints.push({bone,closed:bone.quaternion.clone().multiply(turn),authored:bone.quaternion.clone()});
    continue;
   }
   const track=runTracks.get(bone.name+'.quaternion');
   const sample=new T.Quaternion().fromArray(track.createInterpolant().evaluate(sampleTime)).normalize();
   const closed=bone.quaternion.clone().slerp(sample,grip.runGrip);
   // The source take leaves the distal joints in bind pose. Wrap the pads around the prop.
   if(segment===3){
    const thumb=finger==='Thumb';
    const localAxis=(thumb?new T.Vector3(.62,-.45,.68).normalize():new T.Vector3(1,0,0))
     .applyQuaternion(handWorld).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
    closed.multiply(new T.Quaternion().setFromAxisAngle(localAxis,T.MathUtils.degToRad(thumb?grip.thumbTip:grip.fingertip)));
   }
   joints.push({bone,closed,authored:bone.quaternion.clone()});
  }
 }
 // At rest, bring the watch up in front of the apron and turn the palm towards the dial.
 const forearm=hand.parent,forearmSample=new T.Quaternion(),wristSample=new T.Quaternion();
 const rotation=new T.Quaternion(),parentRotation=new T.Quaternion(),worldDirection=new T.Vector3();
 const reach=new T.Vector3(-.22,-.08,.93).normalize(),alongArm=hand.position.clone().normalize();
 const wristForward=new T.Vector3(-.10,.07,.99).normalize();
 const wristAcross=new T.Vector3().crossVectors(wristForward,new T.Vector3(.20,.98,.07)).normalize();
 const wristUp=new T.Vector3().crossVectors(wristAcross,wristForward);
 const watchWrist=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(wristAcross,wristForward,wristUp));
 // Tilt the palm and watch together so the dial clears the curled fingers.
 watchWrist.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.61));
 function liftWatch(amount){
  forearmSample.copy(forearm.quaternion);wristSample.copy(hand.quaternion);
  actor.getWorldQuaternion(propWorld);
  forearm.getWorldQuaternion(handWorld);
  worldDirection.copy(alongArm).applyQuaternion(handWorld);
  const wanted=up.copy(reach).applyQuaternion(propWorld);
  rotation.setFromUnitVectors(worldDirection,wanted).multiply(handWorld);
  forearm.parent.getWorldQuaternion(parentRotation);
  forearm.quaternion.slerp(parentRotation.invert().multiply(rotation),amount);
  forearm.getWorldQuaternion(parentRotation);
  rotation.copy(propWorld).multiply(watchWrist);
  hand.quaternion.slerp(parentRotation.invert().multiply(rotation),amount);
 }
 let weight=0,applied=false,lifted=false;
 // The mixer may skip writes for constant tracks (notably Idle). Restore its last
 // sampled values before advancing so the grip never gets baked into an empty hand.
 function restore(){
  if(applied)for(const j of joints)j.bone.quaternion.copy(j.authored);
  if(lifted){forearm.quaternion.copy(forearmSample);hand.quaternion.copy(wristSample);lifted=false;}
  applied=false;
 }
 const bar=new T.Vector3(),up=new T.Vector3(),front=new T.Vector3(),basis=new T.Matrix4();
 function settle(dt,idleWeight,snap=false){
  const target=Number(prop.visible);
  weight=snap?target:T.MathUtils.damp(weight,target,24,dt);
  if(Math.abs(weight-target)<.001)weight=target;
  for(const j of joints){
   j.authored.copy(j.bone.quaternion);
   if(weight)j.bone.quaternion.slerp(j.closed,weight);
  }
  applied=weight>0;
  if(id==='maker'&&weight*idleWeight>.001){liftWatch(weight*idleWeight);lifted=true;}
  if(!prop.visible||id==='maker')return;
  hand.getWorldQuaternion(handWorld);
  if(id==='keeper'){
   // Keep the bail across the fingers; it can swivel about the grip under gravity.
   bar.set(1,0,0).applyQuaternion(handWorld);
   up.set(0,1,0).addScaledVector(bar,-bar.y);
   if(up.lengthSq()<.001)up.set(0,0,1).addScaledVector(bar,-bar.z);
   up.normalize();front.crossVectors(bar,up);
   propWorld.setFromRotationMatrix(basis.makeBasis(bar,up,front));
  }else actor.getWorldQuaternion(propWorld);
  socket.quaternion.copy(handWorld.invert()).multiply(propWorld);
 }
 return {prop,restore,settle};
}

function createCourtyardSkills(){
 const T=THREE,watch=new T.Group(),dial=new T.Group(),throwStart=new T.Vector3();
 const effects=createRoleEffects(),minuteTrack=createWatchAnchor();
 watch.add(dial,minuteTrack);
 function setWatchModel(model){
  const copy=model.clone(true);copy.position.set(0,0,0);copy.rotation.set(0,0,0);copy.scale.setScalar(2.6);
  // The exported origin sits above the case. Set the lowest fitting on the paving.
  copy.position.y=.041-new T.Box3().setFromObject(copy,true).min.y;
  copy.traverse(part=>{
   if(!part.isMesh)return;
   const tone={'Ivory enamel':0xb9aa84,'Worn brass edges':0x6e542d}[part.material.name];
   if(tone!==undefined){part.material=part.material.clone();part.material.emissive.setHex(tone);}
  });
  dial.add(copy);courtyardFog.bind(watch);
 }
 let setBurn=null;
 function setLanternModel(model){setBurn=createHeldLanternEffect(model,softMap);}
 const button=$('roleSkill'),name=$('skillName'),detail=$('skillDetail');
 let lastCharge=-1,dropTime=0;
 let remaining=0,cooldown=0,clarity=0,echo=null,waypoints=[],lastLabel='';
 let forming=0,echoHeading=0;
 async function warm(renderer,scene,camera){
  echo=clockmakerMotion.createEcho();
  const group=new T.Group();group.add(watch,echo.root);effects.prepare(group);
  try{
   await uploadCourtyardTextures(group);await renderer.compileAsync(group,camera,scene);
   // Draw once under the opening screen to upload the decoy's own skeleton and the watch mesh.
   group.position.copy(player.position);scene.add(group);renderer.render(scene,camera);
  }finally{group.removeFromParent();watch.removeFromParent();echo.root.removeFromParent();effects.clear();}
 }
 function end(){
  setBurn?.(0);watch.removeFromParent();echo?.root.removeFromParent();remaining=forming=0;waypoints=[];
 }
 function reset(){end();effects.clear();dropTime=0;clockmakerMotion.holdProp(true);cooldown=clarity=0;courtyardFog.setClarity(0);lastLabel='';button.dataset.role=roleId;$('roleSkill').title=courtyardRoles[roleId].description;hud();}
 function hud(){
  const role=courtyardRoles[roleId];
  let title=role.skill,status='',state='ready',charge=1;
  if(forming>0){state='active';title='布偶成形';charge=1-forming/role.windup;}
  else if(watch.parent){state='recall';title='返回怀表';}
  else if(remaining>0){
   state='active';status='剩余 '+Math.ceil(remaining-1e-7)+' 秒';charge=remaining/role.duration;
   if(roleId==='apprentice')title='分身引敌';
  }
  else if(cooldown>0){state='cooldown';status='冷却 '+Math.ceil(cooldown-1e-7)+' 秒';charge=1-cooldown/role.cooldown;}
  else if(roleId==='apprentice'&&(!guardAwake||stamina<role.cost)){
   state='locked';charge=0;status=guardAwake?'体力不足':'待守卫苏醒';
  }
  if(roleId==='maker'&&state==='ready')title='放下怀表';
  const label=title+status;
  if(label!==lastLabel){
   name.textContent=title;detail.textContent=status;button.dataset.state=state;
   button.toggleAttribute('data-luring',roleId==='apprentice'&&remaining>0);
   button.disabled=state!=='ready'&&state!=='recall';
   lastLabel=label;
  }
  const percent=Math.round(charge*100);
  if(percent!==lastCharge){button.style.setProperty('--charge',String(100-percent));lastCharge=percent;}
 }
 function pathForEcho(v,heading){
  let id=cellAt(v.x,v.z),prev=-1,dx=Math.sin(heading),dz=-Math.cos(heading);const path=[];
  for(let i=0;i<10;i++){
   const c=point(id),next=plan.graph[id].slice().sort((a,b)=>score(b)-score(a))[0];
   function score(n){const p=point(n);return (p.x-c.x)*dx+(p.z-c.z)*dz-(n===prev?12:0);}
   const p=point(next);
   if(i===0)path.push({x:(c.x+p.x)/2,z:(c.z+p.z)/2});
   path.push(p);dx=(p.x-c.x)/4;dz=(p.z-c.z)/4;prev=id;id=next;
  }
  return path;
 }
 function turnEcho(v,seconds){
  const next=waypoints[0];if(!next)return;
  const dx=next.x-v.x,dz=next.z-v.z;
  let heading=Math.atan2(-dx,-dz);
  const after=waypoints[1];
  if(after){
   const outgoing=Math.atan2(next.x-after.x,next.z-after.z);
   const bend=T.MathUtils.euclideanModulo(outgoing-heading+Math.PI,2*Math.PI)-Math.PI;
   // Start turning before a corner; the shortest walkable route still drives position.
   heading+=bend*.5*(1-T.MathUtils.smoothstep(Math.hypot(dx,dz),0,.85));
  }
  const turn=T.MathUtils.euclideanModulo(heading-echo.root.rotation.y+Math.PI,2*Math.PI)-Math.PI;
  echo.root.rotation.y+=T.MathUtils.clamp(turn,-8*seconds,8*seconds);
 }
 function use(){
  if(mode!=='play'||cooldown>0||forming>0||remaining>0)return;
  const role=courtyardRoles[roleId],v=player.position;
  if(roleId==='maker'){
   if(watch.parent){
    // Snap to the clear shoulder distance at the anchor on the return frame.
    effects.cast('depart',world,v);
    v.copy(watch.position);effects.cast('return',world,v);cameraReach=3;updateCamera(0);updateChestTarget(v);updatePhaseReadiness();guardRoutes=null;nextAcousticCheck=0;
    watch.removeFromParent();cooldown=role.cooldown;
   }else{
    effects.cast('place',world,v);watch.position.copy(v);world.add(watch);minuteTrack.visible=false;
    clockmakerMotion.releasePoint(throwStart);throwStart.sub(v);
    dial.position.copy(throwStart);dial.rotation.x=Math.PI/2;dial.scale.setScalar(.36);dropTime=.24;
    clockmakerMotion.holdProp(false);
   }
  }else if(roleId==='apprentice'){
   if(!guardAwake||stamina<role.cost)return;
   effects.cast('doll',world,v);forming=role.windup;echoHeading=yaw;
   echo.beginForm(world,v,echoHeading);clockmakerMotion.holdProp(false);
   stamina=Math.max(0,stamina-role.cost);showStamina();
  }else{remaining=role.duration;setBurn(remaining,role.duration);}
  hud();
 }
 function update(dt){
  effects.update(dt);
  if(watch.parent){
   if(dropTime>0){
    dropTime=Math.max(0,dropTime-dt);const t=1-dropTime/.24;
    dial.position.copy(throwStart).multiplyScalar(1-t);dial.position.y+=.16*Math.sin(Math.PI*t);
    dial.scale.setScalar(.36+.64*t);dial.rotation.x=(1-t)*Math.PI/2;
   }
   const distance=player.position.distanceTo(watch.position);
   const near=1-T.MathUtils.smoothstep(distance,3.5,6);
   minuteTrack.visible=dropTime===0&&near>0;
   if(minuteTrack.visible)minuteTrack.material.opacity=.84*near;
  }
  if(forming>0){
   const elapsed=Math.min(forming,dt);forming-=elapsed;dt-=elapsed;
   echo.mixer.update(elapsed);
   echo.form(player.position,1-forming/courtyardRoles.apprentice.windup);
   if(forming<1e-7){
    forming=0;const v=player.position;
    echo.form(v,1);
    waypoints=pathForEcho(v,echoHeading);remaining=courtyardRoles.apprentice.duration;
    grabWarned=false;grabElapsed=0;
   }
  }
  if(remaining>0){
   const live=Math.min(dt,remaining);
   if(roleId==='apprentice'){
    let travel=live*4.2;const v=echo.root.position;
    while(travel>0&&waypoints.length){
     const p=waypoints[0],dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz);
     if(d<.0001){waypoints.shift();continue;}
     const step=Math.min(d,travel);v.x+=dx/d*step;v.z+=dz/d*step;travel-=step;
     if(step===d)waypoints.shift();
    }
    turnEcho(v,live);echo.mixer.update(live);
   }
   remaining=Math.max(0,remaining-dt);
   if(roleId==='apprentice')echo.fade(remaining);
   if(remaining<1e-7){end();cooldown=courtyardRoles[roleId].cooldown;}
   else if(roleId==='keeper')setBurn(remaining,courtyardRoles.keeper.duration);
  }else if(cooldown>0){
   cooldown=Math.max(0,cooldown-dt);
   if(cooldown<1e-7){cooldown=0;clockmakerMotion.holdProp(true);}
  }
  const target=roleId==='keeper'&&remaining>0?1:0;
  clarity=T.MathUtils.damp(clarity,target,target?9:5,dt);courtyardFog.setClarity(clarity);hud();
 }
 return {use,reset,update,warm,setWatchModel,setLanternModel,get clarity(){return clarity;},get echo(){return roleId==='apprentice'&&remaining>0?echo.root:null;},get lit(){return roleId==='keeper'&&remaining>0;}};
}
