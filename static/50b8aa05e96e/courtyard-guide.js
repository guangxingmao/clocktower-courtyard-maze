// A short illuminated track on the paving. Distance along the strip drives the
// direction marks, including around bends where screen-space arrows get ambiguous.
function createCourtyardGuide(){
 const T=THREE, root=new T.Group(), duration=5, range=12, halfWidth=.42;
 const uniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{
  age:{value:0},fade:{value:0},lead:{value:0}
 }]);
 const glow=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  side:T.DoubleSide,forceSinglePass:true,fog:true,
  vertexShader:`attribute float routeStation;varying vec2 road;varying float along;
   #include <fog_pars_vertex>
   void main(){
    road=uv;along=routeStation;vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
   }`,
  fragmentShader:`varying vec2 road;varying float along;uniform float age,fade,lead;
   #include <fog_pars_fragment>
   void main(){
    float x=abs(road.x),s=road.y;
    float core=exp(-x*80.),wash=exp(-x*10.);
    float wave=.5+.5*cos((along-age*2.25)*3.2);
    float chevron=abs(mod(along+.85,1.70)-.85+x*1.18);
    float shape=(1.-smoothstep(.022,.048+fwidth(s),chevron))*(1.-smoothstep(.18,.245,x));
    float edge=exp(-abs(x-.27)*105.)*(.3+.7*pow(wave,4.));
    float mask=fade*(1.-smoothstep(9.,12.,s))*(1.-smoothstep(lead-.42,lead,s));
    float alpha=mask*(.21*wash+.65*core+shape*.94+edge*.35);
    vec3 c=mix(vec3(.045,.52,.31),vec3(.47,.93,.62),core+edge*.15);
    c=mix(c,vec3(.99,.83,.40),shape*(.66+.34*wave));
    gl_FragColor=vec4(c,min(.98,alpha));
    #include <colorspace_fragment>
    #include <fog_fragment>
   }`
 });
 // Preallocate the short strip once. Each bend is a trimmed quadratic inside an open cell.
 const capacity=64,pos=new T.Float32BufferAttribute(capacity*6,3),uv=new T.Float32BufferAttribute(capacity*4,2);
 pos.setUsage(T.DynamicDrawUsage);uv.setUsage(T.DynamicDrawUsage);
 const geometry=new T.BufferGeometry(),indices=[];
 for(let i=0;i<capacity-1;i++){const a=2*i;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 const station=new T.Float32BufferAttribute(capacity*2,1).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('routeStation',station);geometry.setAttribute('position',pos);geometry.setAttribute('uv',uv);geometry.setIndex(indices);geometry.setDrawRange(0,0);
 const trail=new T.Mesh(geometry,glow);trail.frustumCulled=false;trail.name='Guide thread';root.add(trail);
 const ringCanvas=document.createElement('canvas');ringCanvas.width=ringCanvas.height=256;
 const pen=ringCanvas.getContext('2d');pen.translate(128,128);
 pen.strokeStyle='#a3efbe';pen.shadowColor='#55d595';pen.shadowBlur=4;
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2;pen.lineWidth=1.7;pen.beginPath();pen.arc(0,0,82,a+.13,a+1.35);pen.stroke();
 }
 for(let i=0;i<24;i++){
  pen.save();pen.rotate(i*Math.PI/12);pen.lineWidth=i%3===0?2.4:1.4;
  pen.beginPath();pen.moveTo(0,-83);pen.lineTo(0,i%3===0?-94:-87);pen.stroke();pen.restore();
 }
 pen.shadowColor='#ffdb83';pen.fillStyle='#ffdf86';pen.beginPath();
 pen.moveTo(0,-124);pen.lineTo(12,-91);pen.lineTo(0,-98);pen.lineTo(-12,-91);pen.closePath();pen.fill();
 const ringMap=new T.CanvasTexture(ringCanvas);ringMap.colorSpace=T.SRGBColorSpace;
 const ringMat=new T.MeshBasicMaterial({map:ringMap,transparent:true,depthWrite:false});
 const dial=new T.Mesh(new T.PlaneGeometry(2.0,2.0),ringMat);dial.rotation.order='YXZ';dial.rotation.x=-Math.PI/2;root.add(dial);

 // A floating spark marks the next few strides. Both it and its halo depth-test against walls.
 const haloMat=new T.SpriteMaterial({map:softMap,color:0x64efac,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
 const halo=new T.Sprite(haloMat);root.add(halo);
 const sparkMat=new T.MeshBasicMaterial({color:0xffe8a1,transparent:true,depthWrite:false});
 const spark=new T.Mesh(new T.OctahedronGeometry(1),sparkMat);spark.scale.set(.055,.125,.055);root.add(spark);
 const samples=Array.from({length:capacity},()=>new T.Vector2());
 const distances=new Float32Array(capacity);
 let tree,exit,remaining=0,lastCell=-1,lastX=Infinity,lastZ=Infinity,count=0;
 // A fixed coordinate along the maze route keeps chevrons on the same stones
 // as the moving end of the thread takes a shortcut through a bend.
 const controls=Array.from({length:8},()=>({x:0,z:0,s:0}));
 let controlCount=0;
 function control(x,z,s){
  const p=controls[controlCount++];p.x=x;p.z=z;p.s=s;
 }
 function append(x,z,s){
  if(count&&Math.hypot(x-samples[count-1].x,z-samples[count-1].y)<.005)return;
  station.setX(2*count,s);station.setX(2*count+1,s);
  samples[count++].set(x,z);
 }
 function rebuild(v,cellId){
  const first=point(cellId);
  let current=cellId;
  controlCount=1;
  // Route coordinates increase by one cell length between successive centres.
  // The midpoint is the open doorway even when the runner hugs a wall.
  for(let i=0;i<5&&current!==exit;i++){
   const next=tree.prev[current],p=point(next),s=-tree.dist[next]*cell;
   if(!i)control((first.x+p.x)/2,(first.z+p.z)/2,s-cell/2);
   control(p.x,p.z,s);current=next;
  }
  if(current===exit){
   const end=point(exit),east=exit%W===W-1;
   control(end.x+(east?2.8:0),end.z-(east?0:2.8),2.8);
  }
  const target=controls[1],runner=controls[0];
  runner.x=v.x;runner.z=v.z;runner.s=target.s-Math.hypot(v.x-target.x,v.z-target.z);
  count=0;append(v.x,v.z,runner.s);
  for(let i=1;i<controlCount-1;i++){
   const a=controls[i-1],b=controls[i],c=controls[i+1];
   const back=Math.hypot(a.x-b.x,a.z-b.z),forth=Math.hypot(c.x-b.x,c.z-b.z);
   const trim=Math.min(.72,back*.38,forth*.38);
   const u=back?trim/back:0,v=forth?trim/forth:0;
   const sx=b.x+(a.x-b.x)*u,sz=b.z+(a.z-b.z)*u,ss=b.s+(a.s-b.s)*u;
   const ex=b.x+(c.x-b.x)*v,ez=b.z+(c.z-b.z)*v,es=b.s+(c.s-b.s)*v;
   append(sx,sz,ss);
   for(let k=1;k<=5;k++){
    const t=k/5,h=1-t;
    append(h*h*sx+2*h*t*b.x+t*t*ex,h*h*sz+2*h*t*b.z+t*t*ez,h*h*ss+2*h*t*b.s+t*t*es);
   }
  }
  const end=controls[controlCount-1];append(end.x,end.z,end.s);distances[0]=0;
  for(let i=0;i<count;i++){
   const p=samples[i],a=samples[Math.max(0,i-1)],b=samples[Math.min(count-1,i+1)];
   const dx=b.x-a.x,dz=b.y-a.y,l=Math.hypot(dx,dz)||1,nx=-dz/l*halfWidth,nz=dx/l*halfWidth;
   if(i)distances[i]=distances[i-1]+p.distanceTo(a);
   pos.setXYZ(2*i,p.x-nx,.062,p.y-nz);pos.setXYZ(2*i+1,p.x+nx,.062,p.y+nz);
   uv.setXY(2*i,-halfWidth,distances[i]);uv.setXY(2*i+1,halfWidth,distances[i]);
  }
  geometry.setDrawRange(0,(count-1)*6);pos.needsUpdate=true;uv.needsUpdate=true;station.needsUpdate=true;
  lastCell=cellId;lastX=v.x;lastZ=v.z;
 }
 function hide(){remaining=0;root.visible=false;}
 function update(dt,v){
  if(!remaining)return;
  remaining=Math.max(0,remaining-dt);if(!remaining){hide();return;}
  const cell=cellAt(v.x,v.z);
  if(cell!==lastCell||Math.hypot(v.x-lastX,v.z-lastZ)>.065)rebuild(v,cell);
  const age=duration-remaining,still=reducedMotion.matches;
  const fade=T.MathUtils.smoothstep(remaining,0,.48);
  const lead=still?range+1:Math.min(range+1,1.75+age*23);
  uniforms.age.value=still?0:age;uniforms.fade.value=fade;uniforms.lead.value=lead;
  const a=samples[0],b=samples[Math.min(1,count-1)];
  dial.position.set(v.x,.071,v.z);dial.rotation.y=Math.atan2(a.x-b.x,a.y-b.y);ringMat.opacity=fade*.88;
  const distance=Math.min(lead-.36,distances[count-1],3.45);
  let i=1;while(i<count-1&&distances[i]<distance)i++;
  const prev=samples[i-1],next=samples[Math.min(i,count-1)];
  const t=T.MathUtils.clamp((distance-distances[i-1])/Math.max(.001,distances[Math.min(i,count-1)]-distances[i-1]),0,1);
  const breath=still?0:Math.sin(age*3.2);
  // The spark lifts off the paving to clear the runner's shoulder in a straight lane.
  const cruiseHeight=roleId==='apprentice'?.90:1.38;
  const lift=still?1:T.MathUtils.smoothstep(age,0,.42);
  const height=T.MathUtils.lerp(.18,cruiseHeight,lift)+.035*breath;
  spark.position.set(T.MathUtils.lerp(prev.x,next.x,t),height,T.MathUtils.lerp(prev.y,next.y,t));
  spark.rotation.y=still?0:age*1.7;sparkMat.opacity=fade;halo.position.copy(spark.position);
  halo.scale.setScalar(.74+.08*breath);haloMat.opacity=.65*fade;
 }
 function mount(world,exitCell){hide();world.add(root);exit=exitCell;tree=routes(exit);}
 function show(v){remaining=duration;lastCell=-1;root.visible=true;update(0,v);}
 return {root,mount,show,update,hide};
}
