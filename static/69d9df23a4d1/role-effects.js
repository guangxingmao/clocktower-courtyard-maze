// The flame mesh, amber globe and hand socket move together in the animated rig.
function createHeldLanternEffect(model,glowMap){
 const T=THREE,flame=model.getObjectByName('Flame_export');
 const globe=model.getObjectByName('Hollow_blown_amber_globe_export');
 // The selection preview shares the original material. Only light the equipped lamp.
 const glass=globe.material.clone();globe.material=glass;
 // The globe is only a few pixels wide over the shoulder. Conventional glass keeps
 // the visible wick and cage without a second full-scene refraction pass.
 glass.transmission=0;glass.transparent=true;glass.opacity=.56;glass.depthWrite=false;
 const unlit=glass.emissive.clone(),amber=new T.Color(0xffa443);
 const wick=new T.Group();wick.name='DrivenLanternWick';
 flame.geometry.computeBoundingBox();flame.geometry.boundingBox.getCenter(wick.position);flame.add(wick);
 const light=new T.PointLight(0xffb461,0,2.4,2);wick.add(light);
 const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffbc62,blending:T.AdditiveBlending,depthWrite:false}));
 halo.scale.setScalar(.50);wick.add(halo);
 const motes=new Float32Array(18),geometry=new T.BufferGeometry();
 const positions=new T.BufferAttribute(motes,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',positions);
 const sparks=new T.Points(geometry,new T.PointsMaterial({map:glowMap,color:0xffcf81,size:.029,transparent:true,opacity:.85,
  blending:T.AdditiveBlending,depthWrite:false}));
 sparks.frustumCulled=false;wick.add(sparks);
 halo.visible=sparks.visible=false;
 return function setBurn(remaining,duration){
  if(remaining<=0){
   halo.visible=sparks.visible=false;light.intensity=0;glass.emissive.copy(unlit);return;
  }
  const t=duration-remaining,still=reducedMotion.matches;
  const pulse=still?1:1+.055*Math.sin(4.3*t)+.025*Math.sin(7.1*t);
  const strength=pulse*(.72+.28*T.MathUtils.smoothstep(t,0,.22))*(.76+.24*T.MathUtils.smoothstep(remaining,0,.35));
  glass.emissive.copy(amber).multiplyScalar(.93*strength);
  halo.visible=true;halo.material.opacity=.72*strength;
  light.intensity=2.3*strength;
  sparks.visible=!still;
  if(!still){
   for(let i=0;i<positions.count;i++){
    const phase=(t*.72+i*.618)%1,angle=i*2.4+phase*2.3;
    const spread=.045+.070*phase;
    positions.setXYZ(i,Math.cos(angle)*spread,.055+.29*phase,Math.sin(angle)*spread);
   }
   positions.needsUpdate=true;
  }
 };
}

// The minute track stays on the paving while the actual watch rests at its centre.
function createWatchAnchor(){
 const size=192,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const c=canvas.getContext('2d');c.translate(size/2,size/2);c.lineCap='round';
 const enamel=c.createRadialGradient(0,0,11,0,0,82);
 enamel.addColorStop(0,'#97c6ad3b');enamel.addColorStop(.62,'#789b891a');enamel.addColorStop(1,'#789b8900');
 c.fillStyle=enamel;c.fillRect(-96,-96,192,192);
 for(let hour=0;hour<12;hour++){
  const major=hour%3===0;
  c.strokeStyle=major?'#f6d49a':'#b5caba';c.lineWidth=major?2.6:1.8;
  c.beginPath();c.moveTo(0,-74);c.lineTo(0,major?-61:-68);c.stroke();
  if(major){c.beginPath();c.arc(0,0,80,-Math.PI/2-.21,-Math.PI/2+.21);c.stroke();}
  c.rotate(Math.PI/6);
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 const ink=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.8});
 const face=new THREE.Mesh(new THREE.PlaneGeometry(1.08,1.08),ink);
 face.name='Watch minute track';face.rotation.x=-Math.PI/2;face.position.y=.054;
 return face;
}

// One reusable seal per cue, advanced by the same game clock as the ability.
function createRoleEffects(){
 const T=THREE,tau=Math.PI*2;
 function seal(kind){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');g.translate(128,128);
  g.strokeStyle=g.shadowColor=g.fillStyle='white';g.shadowBlur=3;g.lineWidth=1.8;
  function arc(r,start=0,end=tau){g.beginPath();g.arc(0,0,r,start,end);g.stroke();}
  function line(x,y,xx,yy){g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();}
  if(kind==='watch'){
   arc(106);arc(101);arc(78);
   for(let i=0;i<60;i++){g.save();g.rotate(tau*i/60);line(0,-96,0,i%5?-92:-81);g.restore();}
   line(-15,8,0,0);line(0,0,0,-69);line(0,0,39,-17);arc(4);
  }else{
   g.setLineDash([6,7]);arc(91);g.setLineDash([]);
   for(let i=0;i<4;i++){g.rotate(tau/4);line(-5,-101,5,-82);line(5,-101,-5,-82);}
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
 }
 const maps={watch:seal('watch'),thread:seal('thread')};
 const cues={};
 for(const [id,kind,color,life,from,to] of [
  ['doll','thread',0xe2b9e6,.76,.94,.30],
  ['place','watch',0xd6ad76,.70,.78,.39],['depart','watch',0xbba3ee,.75,1.0,.15],
  ['return','watch',0xffdfa0,1.18,.36,1.20]
 ]){
  const root=new T.Group();root.name='SkillFX-'+id;
  const ink=new T.MeshBasicMaterial({map:maps[kind],color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide});
  const face=new T.Mesh(new T.PlaneGeometry(2,2),ink);face.rotation.x=-Math.PI/2;root.add(face);
  // A few tapered arcs above the floor keep the cast visible from the shoulder camera.
  const xyz=[];
  for(let j=0;j<6;j++)for(let k=0;k<12;k++)for(const t of [k/12,(k+1)/12]){
   const a=j*tau/6+t*(kind==='thread'?1.8:.6),r=.65+.22*t;
   xyz.push(Math.cos(a)*r,.03+t*.65,Math.sin(a)*r);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const thread=new T.LineBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const wisps=new T.LineSegments(geo,thread);root.add(wisps);
  let afterimage=null;
  if(id==='return'){
   const material=new T.SpriteMaterial({map:maps.watch,color:0xffcf85,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
   afterimage=new T.Sprite(material);root.add(afterimage);
  }
  cues[id]={root,ink,thread,wisps,afterimage,life,from,to,age:0};
 }
 const pool=Object.values(cues);
 function draw(c){
  const t=c.age/c.life,ease=1-(1-t)**2;
  const size=T.MathUtils.lerp(c.from,c.to,ease);
  c.root.scale.set(size,1,size);
  const alpha=(.65+.35*Math.min(t*8,1))*(1-t*t);
  c.ink.opacity=alpha*.91;c.thread.opacity=alpha*.64;
  c.root.rotation.y=reducedMotion.matches?0:(c.to>c.from?-1:1)*ease*1.7;
  c.wisps.position.y=.04+(reducedMotion.matches?0:ease*.44);
  if(c.afterimage){
   // A face-on afterimage remains readable when the shoulder camera hides the floor.
   const diameter=1.20+(reducedMotion.matches?0:ease*.52);
   c.afterimage.scale.set(diameter/size,diameter,1);
   c.afterimage.position.y=.92+ease*.30;
   c.afterimage.material.rotation=reducedMotion.matches?0:ease*1.8;
   c.afterimage.material.opacity=.55*Math.sin(Math.PI*t);
  }
 }
 return {
  prepare(group){for(const c of pool)group.add(c.root);},
  cast(id,world,at){const c=cues[id];c.age=0;c.root.position.copy(at);c.root.position.y+=.051;world.add(c.root);draw(c);},
  update(dt){for(const c of pool){if(!c.root.parent)continue;c.age+=dt;if(c.age>=c.life)c.root.removeFromParent();else draw(c);}},
  clear(){for(const c of pool)c.root.removeFromParent();}
 };
}
