// Drive the in-place march from path distance so the sole and the impact share one clock.
const gatekeeperMotion=(()=>{
 // Metres between alternating foot contacts. Shared by the march and its impact sound.
 const stepLength=5;
 let host,actor,mixer,clip,eyes,awake=false,leavingRest=false;
 let visorCore,visorGlow;
 const ember=new THREE.Color(0x9a421e),hotBrass=new THREE.Color(0xffdfa0);
 const restLegs=[],toes=[];
 // Painted metal, leather and cloth share an atlas. Use bind-space wear so it stays
 // attached to the armour while the bones turn, and apply ice on top afterwards.
 function weather(material){
  const bindIce=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
   bindIce.call(this,shader,renderer);
   shader.uniforms.sealLight=sleepingBeacon.material.uniforms.strength;
   shader.vertexShader='varying vec3 wearPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nwearPoint=position;');
   shader.fragmentShader=`varying vec3 wearPoint;uniform float sealLight;
    float wearHash(vec3 p){p=fract(p*.3183+vec3(.12,.57,.21));p+=dot(p,p.yxz+19.19);return fract((p.x+p.z)*p.y);}
    float wearGrain(vec3 p){
     vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
     return mix(mix(mix(wearHash(i),wearHash(i+vec3(1,0,0)),u.x),mix(wearHash(i+vec3(0,1,0)),wearHash(i+vec3(1,1,0)),u.x),u.y),
                mix(mix(wearHash(i+vec3(0,0,1)),wearHash(i+vec3(1,0,1)),u.x),mix(wearHash(i+vec3(0,1,1)),wearHash(i+1.),u.x),u.y),u.z);
    }
`+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     float bloom=wearGrain(wearPoint*13.),grain=wearGrain(wearPoint*68.);
     float scale=max(fwidth(wearPoint.x),max(fwidth(wearPoint.y),fwidth(wearPoint.z)));
     float worn=smoothstep(.48,.77,.69*bloom+.31*grain);
     float brass=smoothstep(.012,.095,diffuseColor.r-diffuseColor.b)*smoothstep(-.012,.035,diffuseColor.r-diffuseColor.g);
     float enamel=smoothstep(.002,.050,diffuseColor.g-diffuseColor.r);
     float metal=max(brass,enamel);
     float mud=(1.-smoothstep(.05,.64,wearPoint.y))*(.24+.76*bloom);
     diffuseColor.rgb*=1.-.34*worn-.18*mud;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.098,.081),brass*worn*.66);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.119,.064,.031),enamel*worn*.60);
     float scar=abs(fract(dot(wearPoint,vec3(11.,41.,9.))+grain*.13)-.5);
     float scratch=(1.-smoothstep(.006,.030+min(.16,scale*20.),scar))*(1.-smoothstep(.004,.025,scale));
     diffuseColor.rgb+=metal*scratch*smoothstep(.50,.74,bloom)*smoothstep(.31,.64,grain)*vec3(.105,.085,.052);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.073,.054,.038),mud*.42);`)
     .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.89,worn*.60+mud*.25);')
     .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      totalEmissiveRadiance+=sealLight*metal*(.22+.78*grazing*grazing)*vec3(.031,.077,.092);`);
  };
 }
 function installEyes(){
  const head=actor.getObjectByName('Head');
  eyes=new THREE.Group();eyes.name='Visor embers';head.add(eyes);
  const lens=new THREE.SphereGeometry(1,16,10);
  visorCore=new THREE.MeshBasicMaterial({color:ember});
  visorGlow=new THREE.SpriteMaterial({map:softMap,color:0xff5721,blending:THREE.AdditiveBlending,transparent:true,opacity:0,depthWrite:false});
  for(const side of [-1,1]){
   const eye=new THREE.Mesh(lens,visorCore);
   eye.position.set(side*.035,.003,.098);eye.scale.set(.018,.007,.005);eye.rotation.z=side*.14;eyes.add(eye);
   const halo=new THREE.Sprite(visorGlow);halo.position.copy(eye.position);halo.position.z+=.004;halo.scale.set(.083,.048,1);eyes.add(halo);
  }
  eyes.visible=awake;
 }
 function igniteEyes(elapsed){
  if(!eyes)return;
  const heat=THREE.MathUtils.smoothstep(elapsed,0,.48);
  visorCore.color.copy(ember).lerp(hotBrass,heat);
  visorGlow.opacity=.72*heat;
 }
 function setAwake(value){
  awake=value;leavingRest=value;
  if(!mixer)return;
  eyes.visible=value;
  if(value)igniteEyes(0);
  if(!value)pose(0);
 }

 let extension=0,reachApplied=false;
 const joints=[],axis=new THREE.Vector3(),rotation=new THREE.Quaternion(),parentRotation=new THREE.Quaternion();
 function removeReach(){
  if(!reachApplied)return;
  for(const joint of joints)joint.bone.quaternion.copy(joint.walkRotation);
  reachApplied=false;
 }
 function reach(target,dt){
  if(!mixer)return;
  removeReach();
  extension=THREE.MathUtils.damp(extension,target,target>extension?9:7,dt);
  if(extension<.001){extension=0;return;}
  for(const joint of joints){
   const bone=joint.bone;
   joint.walkRotation.copy(bone.quaternion);
   // Express the guard's pitch axis in the animated parent's frame, including the torso lean.
   parentRotation.identity();
   for(let p=bone.parent;p&&p!==host;p=p.parent)parentRotation.premultiply(p.quaternion);
   axis.set(1,0,0).applyQuaternion(parentRotation.invert());
   bone.quaternion.premultiply(rotation.setFromAxisAngle(axis,extension*joint.angle));
  }
  reachApplied=true;
 }
 function pose(distance){
  if(!mixer)return;
  removeReach();
  const half=distance/stepLength;
  // Contacts in the baked cycle are frame 10 (left) and frame 26 (right), looping at 31.
  const frame=half<1 ? 10+16*half : 26+15*(half-1);
  mixer.setTime((frame%31)/31*clip.duration);
  if(!awake||leavingRest){
   const blend=awake?THREE.MathUtils.smoothstep(distance,0,1.05):0;
   for(const {bone,position,rotation} of restLegs){
    bone.position.lerp(position,1-blend);bone.quaternion.slerp(rotation,1-blend);
   }
   if(blend===1)leavingRest=false;
  }
 }
 function mount(group){
  host=group;
  if(actor){host.add(actor);extension=0;pose(0);}
 }
 async function load(){
  const gltf=await loadCourtyardModel('gatekeeper','gatekeeperBinary');
  actor=gltf.scene;actor.rotation.y=Math.PI;actor.scale.set(1.76,1.88,1.82);
  actor.traverse(part=>{
   if(part.isMesh){
    part.castShadow=true;part.receiveShadow=true;
    if(part.isSkinnedMesh)boundCourtyardSkin(part);
    for(const material of [].concat(part.material)){courtyardBuffEffects.bindArmour(material);weather(material);}
   }
  });
  installEyes();
  for(const side of ['Left','Right'])toes.push(actor.getObjectByName(side+'ToeBase'));
  actor.traverse(bone=>{
   if(bone.isBone&&/^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/.test(bone.name)){
    restLegs.push({bone,position:bone.position.clone(),rotation:bone.quaternion.clone()});
   }
  });
  clip=THREE.AnimationClip.findByName(gltf.animations,'Gatekeeper March');
  for(const [name,angle] of [['Spine1',-.19],['RightArm',1.10],['RightForeArm',.33],['LeftArm',.52]]){
   joints.push({bone:actor.getObjectByName(name),angle,walkRotation:new THREE.Quaternion()});
  }
  mixer=new THREE.AnimationMixer(actor);mixer.clipAction(clip).play();mount(host);
 }
 return {stepLength,pose,reach,mount,load,setAwake,igniteEyes,contactFoot(side){return toes[side];},get ready(){return Boolean(mixer);}};
})();

// The damp paving sheds a few grains at the planted toe. One batch serves both boots.
function createGuardFootfall(){
 const T=THREE,count=9,grit=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
  new T.MeshStandardMaterial({color:0xb6a18a,roughness:.72,flatShading:true}),count);
 grit.name='Guard footfall';grit.visible=false;grit.receiveShadow=true;
 grit.instanceMatrix.setUsage(T.DynamicDrawUsage);
 grit.boundingSphere=new T.Sphere(new T.Vector3(0,.15,0),.94);
 const pose=new T.Object3D(),origin=new T.Vector3();
 const grains=Array.from({length:count},(_,i)=>({
  angle:i*2.39996,length:.23+.07*(i%5),lift:.055+.043*(i%4),size:.026+.006*(i%3),duration:.34+.035*(i%5)
 }));
 scene.add(grit);courtyardFog.bind(grit);
 let age=0;
 function advance(dt){
  if(!grit.visible)return;
  age+=dt;
  if(age>=.49||reducedMotion.matches){grit.visible=false;return;}
  for(let i=0;i<count;i++){
   const g=grains[i],u=Math.min(1,age/g.duration),spread=.12+g.length*u*(2-u);
   const lift=4*g.lift*u*(1-u),size=g.size*(1-T.MathUtils.smoothstep(u,.67,1));
   pose.position.set(Math.cos(g.angle)*spread,lift+size*.5,Math.sin(g.angle)*spread);
   pose.rotation.set(u*3.6+i,g.angle,u*4.1);
   pose.scale.set(size*1.35,size*.58,size);
   pose.updateMatrix();grit.setMatrixAt(i,pose.matrix);
  }
  grit.instanceMatrix.needsUpdate=true;
 }
 return {advance,clear(){grit.visible=false;},strike(foot,heading){
  if(!foot||reducedMotion.matches)return;
  foot.getWorldPosition(origin);
  if(blocking(origin.x,origin.z,.05))return;
  grit.position.set(origin.x,.042,origin.z);grit.rotation.y=heading;
  age=0;grit.visible=true;advance(0);
 }};
}
