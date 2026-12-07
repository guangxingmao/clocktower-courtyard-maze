// World-space effects use simulation time so the wave front and its hits stay together.
const courtyardBuffEffects=(()=>{
 const T=THREE, radius=8, speed=8, effects=[], waves=[];
 const transform=new T.Object3D();
 const clamp=T.MathUtils.clamp;
 // A mipmapped mask of fern ice. Each frond has a curved spine, paired pinnae and
 // finer side branches; the same grain appears on the paving, wall and armour.
 function frostTexture(){
  let seed=42271;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const tile=document.createElement('canvas');tile.width=tile.height=1024;
  const c=tile.getContext('2d');c.fillStyle='black';c.fillRect(0,0,1024,1024);
  for(let motif=0;motif<34;motif++){
   const leaf=document.createElement('canvas');leaf.width=leaf.height=256;
   const pen=leaf.getContext('2d'),bend=(random()-.5)*95;
   const spine=t=>[16+t*220,132+bend*t*t];
   function stroke(x,y,ex,ey,bow,width,alpha){
    pen.beginPath();pen.moveTo(x,y);pen.quadraticCurveTo((x+ex)/2,(y+ey)/2+bow,ex,ey);
    pen.strokeStyle='rgba(255,255,255,'+alpha+')';pen.lineWidth=width;pen.stroke();
   }
   pen.lineCap='round';
   for(let i=0;i<31;i++){
    const t=i/31,[x,y]=spine(t),[ex,ey]=spine((i+1)/31);
    stroke(x,y,ex,ey,0,2.9-2.4*t,.92);
    for(const side of [-1,1]){
     const len=(7+54*(1-t))*(.48+.50*random());
     const dx=len*(.58+.20*random()),dy=side*len*.69+bend*t*.11;
     stroke(x,y,x+dx,y+dy,side*3,1.5-.55*t,.74);
     for(let k=1;k<6;k++){
      const u=k/7,twig=len*(1-u)*(.20+.12*random());
      stroke(x+u*dx,y+u*dy,x+u*dx+twig,y+u*dy+side*twig*.15,0,.75,.57);
     }
    }
   }
   const x=random()*1024,y=random()*1024,angle=random()*6.28,size=95+random()*160;
   const arms=3+Math.floor(random()*3),bias=random();
   for(let arm=0;arm<arms;arm++){
    const theta=angle+arm*Math.PI/3+(random()-.5)*.15;
    const length=size*(arm===0?1:.36+.58*random());
    c.globalAlpha=.42+.38*bias;
    for(const ox of [-1024,0,1024])for(const oy of [-1024,0,1024]){
     c.save();c.translate(x+ox,y+oy);c.rotate(theta);
     c.drawImage(leaf,-length*.065,-length*.516,length,length);c.restore();
    }
   }
  }
  // Fine secondary fissures join neighbouring frost patches. Keep them quieter than the fronds.
  c.globalAlpha=1;
  for(let i=0;i<21;i++){
   let x=random()*1024,y=random()*1024,a=random()*6.28;
   for(let j=0;j<14;j++){
    a+=(random()-.5)*.67;const len=9+random()*19,dx=len*Math.cos(a),dy=len*Math.sin(a);
    for(const ox of [-1024,0,1024])for(const oy of [-1024,0,1024]){
     c.beginPath();c.moveTo(x+ox,y+oy);c.lineTo(x+ox+dx,y+oy+dy);
     c.strokeStyle='rgba(255,255,255,.48)';c.lineWidth=.85+random()*.6;c.stroke();
     if(j%3===0){c.beginPath();c.moveTo(x+ox,y+oy);c.lineTo(x+ox+.67*dx-.6*dy,y+oy+.67*dy+.6*dx);c.lineWidth=.8;c.stroke();}
    }
    x+=dx;y+=dy;
   }
  }
  const map=new T.CanvasTexture(tile);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map;
 }
 const fernMap=frostTexture();
 const vertex=`varying vec2 vUv; varying vec3 vLocal;
 void main(){vUv=uv;vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const frostFragment=`varying vec3 vLocal;
 uniform float front,fade,vertical;
 uniform vec2 origin;
 uniform sampler2D ferns,stoneNormal;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float grain(vec2 p){
  vec2 c=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(c),hash(c+vec2(1,0)),u.x),mix(hash(c+vec2(0,1)),hash(c+1.),u.x),u.y);
 }
 void main(){
  vec2 p=vLocal.xz,world=p+origin;float height=vLocal.y;
  vec2 st=mix(world,vec2(world.x+world.y,height),vertical);
  float cloud=.68*grain(st*1.8)+.32*grain(st*5.7);
  float fern=texture2D(ferns,st*.38+.026*cloud).r;
  float lace=texture2D(ferns,st.yx*.70+vec2(.39,.13)).r;
  float relief=texture2D(stoneNormal,world*vec2(.34,-.34)).g;
  // The ground contour is a distance field around the cast point. Texture and height
  // can break up frost on a wall, but never shift or straighten the ground rim.
  float distanceXZ=length(p);
  float radialLag=min(front,${radius.toFixed(1)})-distanceXZ;
  float wallLag=front-distanceXZ-1.50*height-(cloud-.5)*.34+fern*.17;
  float lag=mix(radialLag,wallLag,vertical);
  float aa=max(.018,min(fwidth(distanceXZ),.09));
  float melt=fade*1.44-.32*(1.-cloud)-.12*(1.-fern);
  float cover=smoothstep(0.,aa+.09,radialLag)*smoothstep(0.,.67,melt);
  cover*=mix(1.,smoothstep(-.035,.12,wallLag),vertical);
  cover*=mix(1.,1.-smoothstep(.18,.84,height+.31*cloud-.32*fern),vertical);
  if(cover<.004)discard;
  float rim=exp(-abs(lag-.06)*9.5);
  float joints=smoothstep(.12,.37,abs(relief-.51));
  float feather=clamp(fern*1.48+lace*.48,0.,1.);
  vec3 viewDir=normalize(cameraPosition-vec3(world.x,height,world.y));
  float glaze=pow(1.-clamp(viewDir.y,0.,1.),3.)*(.22+.78*cloud);
  vec3 tint=mix(vec3(.023,.093,.16),vec3(.16,.38,.48),cloud+glaze*.27);
  tint=mix(tint,vec3(.59,.78,.82),feather*.84+joints*.12);
  float sheen=exp(-abs(dot(normalize(viewDir.xz+vec2(.0001)),vec2(.71,.70))+.12+relief*.19)*5.);
  tint+=vec3(.12,.22,.26)*sheen*glaze*(.35+cloud);
  float crest=exp(-abs(lag-.07)*30.);
  tint+=rim*vec3(.21,.40,.52)*(.48+feather+cloud*.40)+crest*vec3(.36,.59,.64);
  tint+=vec3(.040,.091,.12)*exp(-abs(lag-.36)*7.)*(.55+cloud);
  // A softer inner arc makes the direction readable while the leading edge crosses a doorway.
  float wake=(1.-vertical)*exp(-abs(radialLag-.55)*11.)*smoothstep(.8,2.,front);
  tint+=wake*vec3(.085,.19,.23);
  float alpha=.37+.24*cloud+.32*feather+.13*joints+.18*rim;
  gl_FragColor=vec4(tint,min(.88,alpha)*cover);
  #include <colorspace_fragment>
 }`;
 // The wall splits vertically. On the paving the same brass and violet light
 // rolls forward from the crossing, giving the overhead camera a clear landing cue.
 const riftFragment=`varying vec2 vUv;
 uniform float age,ground,quiet;
 float stroke(float d,float width){
  return 1.-smoothstep(width,width+max(fwidth(d),.003),abs(d));
 }
 void main(){
  vec2 p=vUv*2.-1.;
  float t=clamp(age/1.08,0.,1.);
  float motion=t*(1.-quiet),envelope=(1.-smoothstep(.47,1.,t))*(1.-.38*quiet);
  vec3 brass=vec3(1.,.63,.24),pearl=vec3(.99,.87,.71),violet=vec3(.49,.27,.88);
  vec3 light;float alpha;
  if(ground<.5){
   float span=1.-smoothstep(.07,.96,abs(p.y));
   float bend=span*(.05*sin(p.y*8.+motion*2.)+.022*sin(p.y*20.-motion*2.));
   float seam=abs(p.x-bend);
   float aperture=span*(.048+.18*(1.-quiet))*smoothstep(-.09,.12,t)*(1.-smoothstep(.31,.88,t));
   float lip=seam-aperture;
   float filament=stroke(lip,.009)*span;
   float fringe=exp(-abs(lip)*18.)*span;
   float inset=(1.-smoothstep(-.015,.015,lip))*span;
   float yarn=stroke(seam-aperture*1.45-.025*span,.004)*span;
   vec2 oval=p/vec2(.82,.94);float r=length(oval),a=atan(oval.y,oval.x);
   float engraved=stroke(r-.93,.006)*smoothstep(.24,.58,abs(sin(3.*a+.3)));
   float ticks=stroke(r-.87,.025)*smoothstep(.89,.99,cos(24.*a));
   float metal=(engraved+.65*ticks)*(.38+.27*cos(a*2.-motion*5.));
   light=mix(violet,pearl,filament);light=mix(light,brass,clamp(yarn+metal,0.,1.));
   light=mix(light,vec3(.052,.019,.12),inset*(1.-filament)*.92);
   alpha=envelope*(filament+.59*fringe+.76*inset+.62*yarn+metal);
  }else{
   // Split arcs and narrowing slipstreams leave flagstone visible between them.
   vec2 q=p-vec2(0.,-.17);float angle=atan(q.y,q.x);
   float r=length(q*vec2(1.,1.20));
   float front=.48+.37*(1.-pow(1.-motion,3.));
   float arc=stroke(r-front,.011)*smoothstep(-.48,.20,cos(angle*3.+.50));
   float inner=stroke(r-front*.80,.005)*smoothstep(.05,.65,cos(angle*5.-.2));
   float along=clamp((p.y+.84)/1.72,0.,1.);
   float side=abs(p.x);
   float lane=.08+.37*sin(along*2.82);
   float streak=stroke(side-lane,.010)+.56*stroke(side-lane*(.64+.13*along),.006);
   float ends=smoothstep(0.,.23,along)*(1.-smoothstep(.69,1.,along));
   streak*=ends;
   float glint=exp(-abs(along-.16-motion*.90)*8.);
   float haze=.15*exp(-abs(r-front)*13.)+.14*exp(-abs(side-lane)*17.)*ends;
   light=mix(violet,brass,clamp(inner+streak*(.38+.8*glint),0.,1.));
   light=mix(light,pearl,arc*.55);
   alpha=envelope*(arc*.88+inner*.67+streak*(.48+.65*glint)+haze);
  }
  gl_FragColor=vec4(light,min(.96,alpha));
  #include <colorspace_fragment>
 }`;
 function shader(fragment,uniforms){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,
   transparent:true,depthWrite:false,side:T.DoubleSide});
 }
 // Keep compiled materials between casts. Simultaneous casts
 // take independent uniforms from the pool so their wave fronts and fades can overlap.
 const materialPools={surface:[],crystal:[],mist:[],rift:[],sparks:[]};
 function takeMaterial(kind){
  if(materialPools[kind].length)return materialPools[kind].pop();
  if(kind==='crystal')return iceMaterial();
  if(kind==='mist')return mistMaterial();
  if(kind==='sparks')return sparkMaterial();
  if(kind==='rift')return shader(riftFragment,{age:{value:0},ground:{value:0},quiet:{value:0}});
  return shader(frostFragment,{front:{value:0},fade:{value:1},vertical:{value:0},
   origin:{value:new T.Vector2()},ferns:{value:fernMap},stoneNormal:{value:flagstone.normalMap}});
 }
 function warm(renderer,scene,camera){
  const group=new T.Group(),surface=takeMaterial('surface'),ice=takeMaterial('crystal'),mist=takeMaterial('mist');
  const sample=new T.InstancedMesh(crystal,ice,1);
  const mistSample=new T.BufferGeometry();
  mistSample.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  mistSample.setAttribute('seed',new T.Float32BufferAttribute([.5,0,.5],3));
  group.add(new T.Mesh(iceDisc,surface),sample,new T.Points(mistSample,mist));
  const rifts=Array.from({length:3},()=>takeMaterial('rift'));
  for(const mat of rifts)group.add(new T.Mesh(sheet,mat));
  const sparks=takeMaterial('sparks');group.add(new T.Points(phaseSeeds,sparks));
  renderer.initTexture(fernMap);
  return renderer.compileAsync(group,camera,scene).then(()=>{
   // Exercise the same vertex buffers and driver pipelines while the loading art covers the scene.
   group.position.copy(player.position);group.position.y=.3;
   scene.add(group);renderer.render(scene,camera);
  }).finally(()=>{
   group.removeFromParent();sample.dispose();mistSample.dispose();
   materialPools.rift.push(...rifts);materialPools.sparks.push(sparks);
   materialPools.surface.push(surface);materialPools.crystal.push(ice);materialPools.mist.push(mist);
  });
 }
 function dispose(item){
  item.mesh.removeFromParent();
  if(item.mesh.isInstancedMesh)item.mesh.dispose();
  if(item.ownsGeometry)item.mesh.geometry.dispose();
  if(item.pool)materialPools[item.pool].push(item.mesh.material);
  else item.mesh.material.dispose();
 }
 function clear(){
  for(const effect of effects)dispose(effect);
  effects.length=0;waves.length=0;iceLevel.value=0;coatTime=0;
 }
 // Distance to the first wall along a unit ray in the ground plane.
 function rayLimit(dx,dz,bounds){
  let limit=radius;
  const invX=1/(dx||1e-12),invZ=1/(dz||1e-12);
  for(let i=0;i<bounds.length;i+=4){
   const x0=bounds[i]*invX,x1=bounds[i+1]*invX,z0=bounds[i+2]*invZ,z1=bounds[i+3]*invZ;
   const enter=Math.max(0,Math.min(x0,x1),Math.min(z0,z1));
   if(enter<limit&&enter<=Math.min(Math.max(x0,x1),Math.max(z0,z1)))limit=enter;
  }
  return limit;
 }
 function crystalGeometry(){
  const positions=[],colors=[],ridge=[];
  // A flattened, cleaved prism with unequal shoulders and an off-centre termination.
  const loop=[[1,.18],[.33,.55],[-.81,.42],[-1,-.14],[-.28,-.58],[.83,-.39]];
  const rings=[0,.25,.73].map((height,k)=>loop.map(([x,z],i)=>{
   const width=[.57,1,.78][k];
   return [x*width+.20*height,height+(k===2?.105*Math.sin(i+1):0),z*width];
  }));
  function face(a,b,c,shade,edges){
   ridge.push(...edges);
   positions.push(...a,...b,...c);
   for(const v of [a,b,c]){
    const h=v[1];colors.push((.11+.39*h)*shade,(.32+.38*h)*shade,(.43+.33*h)*shade);
   }
  }
  for(let i=0;i<6;i++){
   const j=(i+1)%6,shade=.69+.26*Math.sin(i*1.51);
   for(let k=0;k<2;k++){
    face(rings[k][i],rings[k+1][i],rings[k][j],shade,[0,0,1]);
    face(rings[k+1][i],rings[k+1][j],rings[k][j],shade,[1,0,0]);
   }
   face(rings[2][i],[.59,1,-.13],rings[2][j],shade+.19,[0,0,1]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('ridge',new T.Float32BufferAttribute(ridge,1));g.computeVertexNormals();return g;
 }
 const crystal=crystalGeometry(),sheet=new T.PlaneGeometry(1,1);
 // Slightly overscan the analytic circle so even a grazing camera sees its soft rim.
 const iceDisc=new T.CircleGeometry(radius+.08,128).rotateX(-Math.PI/2);
 function iceMaterial(){
  const mat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.19,metalness:.07,clearcoat:.8,
   clearcoatRoughness:.13,envMap:courtyardSkyMap,envMapIntensity:1.45,transparent:true,depthWrite:true});
  mat.onBeforeCompile=s=>{
   s.uniforms.ferns={value:fernMap};
   s.vertexShader='attribute float ridge;varying float vRidge;varying vec3 vCleavage;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvCleavage=position;vRidge=ridge;');
   s.fragmentShader='varying float vRidge;varying vec3 vCleavage;uniform sampler2D ferns;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    vec2 p=vec2(vCleavage.x*.31+vCleavage.z*.43,vCleavage.y);
    float feather=texture2D(ferns,p*.76).r;
    float stria=max(0.,1.-abs(sin(p.y*15.+p.x*2.3))/.085);
    vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float skyStrip=smoothstep(-.12,.12,reflection.y)*(1.-smoothstep(.12,.45,reflection.y));
    float edge=1.-smoothstep(0.,max(fwidth(vRidge)*1.05,.014),vRidge);
    outgoingLight+=vec3(.016,.06,.09)*(.40+vCleavage.y)+vec3(.22,.39,.44)*skyStrip+
      vec3(.38,.72,.79)*edge*(.24+.76*rim)+
      vec3(.28,.48,.54)*(rim*.69+feather*.44+stria*.14);
    #include <opaque_fragment>`);
  };
  return mat;
 }
 function crystals(world,sites,life,name){
  if(!sites.length)return;
  const mat=takeMaterial('crystal'),mesh=new T.InstancedMesh(crystal,mat,sites.length);
  mesh.name=name;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);world.add(mesh);
  const settledAt=sites.reduce((end,p)=>Math.max(end,p.at+.24),0);
  let settled=false;
  function draw(t){
   if(settled&&t<life-.43)return;
   settled=t>=settledAt;
   const melt=T.MathUtils.smoothstep(t,life-.43,life);
   mat.opacity=.84*(1-melt);
   sites.forEach((p,i)=>{
    const growth=T.MathUtils.smoothstep(t,p.at,p.at+.24);
    transform.position.set(p.x,.035-p.height*melt*.32,p.z);
    transform.rotation.set(p.tilt,p.yaw,p.lean,'YXZ');
    const w=p.width*growth;
    transform.scale.set(w,p.height*growth*(1-.53*melt),w);transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
   });
   mesh.instanceMatrix.needsUpdate=true;
  }
  draw(0);effects.push({mesh,pool:'crystal',age:0,life,draw});
 }
 function cluster(sites,x,z,at,height,direction){
  const count=6+Math.floor(Math.random()*5);
  for(let i=0;i<count;i++){
   const hero=i===0,a=direction+(Math.random()-.5)*2.9;
   const size=height*(hero?1:.17+.60*Math.random()),spread=hero?0:Math.random()*.24;
   sites.push({x:x+spread*Math.sin(a),z:z+spread*Math.cos(a),height:size,
    width:size*(.12+.15*Math.random()),tilt:hero?.17+Math.random()*.33:.33+Math.random()*.90,
    yaw:a,lean:(Math.random()-.5)*.5,at:at+(hero?.07:Math.random()*.13)});
  }
 }
 const iceLevel={value:0};
 function bindArmour(material){
  material.onBeforeCompile=s=>{
   s.uniforms.iceLevel=iceLevel;s.uniforms.armourFern={value:fernMap};
   s.vertexShader='varying vec3 vFrostWorld;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nvFrostWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 vFrostWorld;uniform float iceLevel;uniform sampler2D armourFern;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float coat=0.;
    if(iceLevel>0.){
     float frond=texture2D(armourFern,vec2(vFrostWorld.x+vFrostWorld.z*.77,vFrostWorld.y)*.59).r;
     float boundary=iceLevel*2.00-vFrostWorld.y+.45*frond+.14*sin(vFrostWorld.x*11.+vFrostWorld.y*5.);
     coat=smoothstep(.05,.42,boundary)*smoothstep(0.,.15,iceLevel);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.48,.57)+frond*.6,coat*(.47+.44*frond));
    }`).replace('#include <opaque_fragment>',`
     outgoingLight+=coat*vec3(.042,.095,.12)*(1.+pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));
     #include <opaque_fragment>`);
  };
 }
 function castIce(world,origin,walls){
  const {x,z}=origin,nearby=walls.filter(w=>Math.abs(w.x-x)<radius+w.w/2&&Math.abs(w.z-z)<radius+w.d/2);
  // All wave, mist and wall-contact rays start at the cast origin. Translate the
  // wall boxes once so each slab test needs only the two reciprocals of this ray.
  const bounds=new Float64Array(nearby.length*4);
  nearby.forEach((w,i)=>{
   const hx=w.w*.5+.055,hz=w.d*.5+.055;
   bounds[i*4]=w.x-x-hx;bounds[i*4+1]=w.x-x+hx;
   bounds[i*4+2]=w.z-z-hz;bounds[i*4+3]=w.z-z+hz;
  });
  const sites=[],wallPositions=[];
  for(const w of nearby){
   const alongX=w.w>w.d,side=Math.sign(alongX?z-w.z:x-w.x)||1;
   const normal=alongX?side*(w.d*.5):side*(w.w*.5);
   const length=alongX?w.w:w.d;
   const point=(offset,pad,h)=>alongX?[w.x+offset-x,h,w.z+normal+side*pad-z]:[w.x+normal+side*pad-x,h,w.z+offset-z];
   const visible=p=>{
    const d=Math.hypot(p[0],p[2]);
    return d>.001&&d<radius&&rayLimit(p[0]/d,p[2]/d,bounds)>=d-.025;
   };
   // Adjacent visible samples share a flat stone face and world-space frost.
   // Join each uninterrupted span without bridging an occluded sample.
   let start=-1;
   for(let i=0;i<=16;i++){
    if(i<16&&visible(point(length*((i+.5)/16-.5),.10,0))){
     if(start<0)start=i;
     continue;
    }
    if(start<0)continue;
    const lo=length*(start/16-.5),hi=length*(i/16-.5);
    for(const [bottom,top,pad] of [[.04,.43,.061],[.43,.53,.086],[.53,1.05,.036]]){
     const a=point(lo,pad,bottom),b=point(hi,pad,bottom),c=point(lo,pad,top),e=point(hi,pad,top);
     wallPositions.push(...a,...b,...c,...b,...e,...c);
    }
    start=-1;
   }
   for(let offset=-length*.48+Math.random()*.56;offset<length*.48;offset+=.68+Math.random()*.92){
    const p=point(offset,.18,0);if(!visible(p))continue;
    const h=.24+.69*Math.pow(Math.random(),1.5),d=Math.hypot(p[0],p[2]);
    cluster(sites,x+p[0],z+p[2],d/speed,h,alongX?(side>0?0:Math.PI):side*Math.PI/2);
   }
  }
  function surface(g,wall){
   const mat=takeMaterial('surface'),uniforms=mat.uniforms;
   uniforms.origin.value.set(x,z);uniforms.vertical.value=Number(wall);uniforms.front.value=0;uniforms.fade.value=1;
   const mesh=new T.Mesh(g,mat);mesh.position.set(x,wall?0:.048,z);
   mesh.name=wall?'Wall Rime':'Hoarfrost';world.add(mesh);
   const life=3.15;
   effects.push({mesh,pool:'surface',age:0,life,ownsGeometry:wall,draw(t){
    uniforms.front.value=Math.min(wall?radius+1.1:radius,t*speed);uniforms.fade.value=1-T.MathUtils.smoothstep(t,life-.88,life);
   }});
  }
  surface(iceDisc,false);
  if(wallPositions.length){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(wallPositions,3));
   surface(g,true);
  }
  crystals(world,sites,3.15,'Wall Crystal Fans');
  waveMist(world,x,z,bounds);
  waves.push({x,z,bounds,age:0});
 }
 function waveMist(world,x,z,bounds){
  const positions=[],seeds=[];
  for(let i=0;i<175;i++){
   const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),reach=rayLimit(dx,dz,bounds);
   const d=Math.sqrt(Math.random())*reach;
   positions.push(dx*d,.11,dz*d);seeds.push(Math.random(),d/speed,Math.random());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const mat=takeMaterial('mist'),uniforms=mat.uniforms;
  uniforms.time.value=0;
  const mesh=new T.Points(g,mat);mesh.position.set(x,0,z);world.add(mesh);
  mesh.onBeforeRender=r=>{uniforms.pixels.value=r.domElement.height*.5;};
  effects.push({mesh,pool:'mist',ownsGeometry:true,age:0,life:1.75,draw(t){uniforms.time.value=t;}});
 }
 function mistMaterial(){
  const uniforms={time:{value:0},pixels:{value:1}};
  return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
   vertexShader:`attribute vec3 seed;uniform float time,pixels;varying vec3 vMist;
    void main(){
     float t=clamp((time-seed.y)/.70,0.,1.);vec3 p=position;
     p.y+=t*(.08+.24*seed.x);p.x+=.10*t*sin(seed.z*35.);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp((.16+.33*t)*pixels*projectionMatrix[1][1]/max(.5,-mv.z),1.,116.);
     vMist=vec3(sin(3.141593*t),seed.x,seed.z);
    }`,fragmentShader:`varying vec3 vMist;
    void main(){
     vec2 p=gl_PointCoord*2.-1.;p.y*=2.4;p.y+=.26*sin(3.*p.x+vMist.z*14.);
     float fog=pow(max(0.,1.-dot(p,p)),2.)*.18;
     float fleck=(1.-smoothstep(.008,.10,length(p)))*step(.79,vMist.y);
     gl_FragColor=vec4(mix(vec3(.33,.50,.54),vec3(.81,.95,1.),fleck),vMist.x*(fog+fleck*.65));
     #include <colorspace_fragment>
    }`});
 }
 let coatTime=0,coatDuration=0;
 function freezeFeet(world,guard,seconds){
  const sites=[];
  for(const name of ['LeftFoot','RightFoot']){
   const bone=guard.getObjectByName(name)||guard;
   const foot=world.worldToLocal(bone.getWorldPosition(new T.Vector3()));
   for(let i=0;i<3;i++){
    const a=i*2.094+(name==='RightFoot'?1.4:0)+Math.random()*.7;
    cluster(sites,foot.x+.19*Math.sin(a),foot.z+.19*Math.cos(a),i*.033,.59+.54*Math.random(),a);
   }
  }
  crystals(world,sites,seconds,'Frostbound Boots');coatDuration=coatTime=seconds;
 }
 // Each point stores three repeatable seed values. The local negative Z axis
 // follows the crossing, so splinters spill into the destination passage.
 const phaseSeeds=new T.BufferGeometry();
 {
  const seeds=[];
  for(let i=0;i<24;i++)seeds.push((i*.618034)%1,(i*.754878+.19)%1,(i*.414214+.37)%1);
  phaseSeeds.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
 }
 function sparkMaterial(){
  return new T.ShaderMaterial({uniforms:{age:{value:0},pixels:{value:1}},transparent:true,depthWrite:false,
   vertexShader:`uniform float age,pixels;varying float strength,seed;
   void main(){
    vec3 s=position;float t=clamp((age-.15*s.z)/(.52+.36*s.y),0.,1.);
    float fly=t*(2.-t);
    vec3 pos=vec3((s.x-.5)*(.28+1.26*fly),.23+s.y*1.32+.48*sin(3.14159*t)-.24*t,-(.93+.74*s.z)*fly);
    vec4 mv=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.018+.026*s.z)*pixels*projectionMatrix[1][1]/max(.25,-mv.z),1.,24.);
    strength=smoothstep(0.,.14,t)*(1.-smoothstep(.47,1.,t));seed=s.x;
   }`,fragmentShader:`varying float strength,seed;void main(){
    vec2 q=abs(gl_PointCoord*2.-1.);float d=q.x+q.y*.77;
    gl_FragColor=vec4(mix(vec3(.68,.41,.98),vec3(1.,.79,.44),seed),strength*(1.-smoothstep(.36,1.,d)));
    #include <colorspace_fragment>
   }`});
 }
 function phaseRipple(world,x,y,z,rx,ry,w,h,delay,ground,quiet){
  const mat=takeMaterial('rift'),u=mat.uniforms,mesh=new T.Mesh(sheet,mat);
  mesh.name=ground?'Phase landing':'Phase seam';u.age.value=0;u.ground.value=Number(ground);u.quiet.value=Number(quiet);
  mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0,'YXZ');mesh.scale.set(w,h,1);
  mesh.visible=delay===0;world.add(mesh);
  effects.push({mesh,pool:'rift',age:0,life:delay+1.08,draw(t){mesh.visible=t>=delay;u.age.value=Math.max(0,t-delay);}});
 }
 function crossWall(world,walls,from,to){
  // Clip the actual crossing segment against the masonry. At a joint the entry and
  // exit can belong to different wall segments or face different directions.
  let entry=Infinity,exit=-Infinity,entryAxis,exitAxis;
  for(const wall of walls){
   let lo=-Infinity,hi=Infinity,nearAxis,farAxis;
   for(const axis of ['x','z']){
    const delta=to[axis]-from[axis],half=(axis==='x'?wall.w:wall.d)*.5+.13;
    if(Math.abs(delta)<1e-7){
     if(Math.abs(from[axis]-wall[axis])>half){lo=Infinity;break;}
     continue;
    }
    const mid=(wall[axis]-from[axis])/delta,span=half/Math.abs(delta);
    if(mid-span>lo){lo=mid-span;nearAxis=axis;}
    if(mid+span<hi){hi=mid+span;farAxis=axis;}
   }
   if(lo>hi||lo>1||hi<0)continue;
   if(lo<entry){entry=lo;entryAxis=nearAxis;}
   if(hi>exit){exit=hi;exitAxis=farAxis;}
  }
  const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz);
  if(d<.001)return;
  const yaw=Math.atan2(-dx,-dz),quiet=reducedMotion.matches;
  for(const [u,axis,delay] of [[entry,entryAxis,0],[exit,exitAxis,.055]]){
   if(!axis)continue;
   const x=T.MathUtils.lerp(from.x,to.x,clamp(u,0,1)),z=T.MathUtils.lerp(from.z,to.z,clamp(u,0,1));
   phaseRipple(world,x,1.24,z,0,axis==='x'?Math.PI/2:0,1.51,2.46,delay,false,quiet);
  }
  phaseRipple(world,to.x+.24*dx/d,.064,to.z+.24*dz/d,-Math.PI/2,yaw,2.06,2.70,0,true,quiet);
  if(quiet)return;
  const mat=takeMaterial('sparks'),mesh=new T.Points(phaseSeeds,mat);
  mat.uniforms.age.value=0;mesh.name='Phase splinters';mesh.frustumCulled=false;
  mesh.position.set(to.x,0,to.z);mesh.rotation.y=yaw;world.add(mesh);
  mesh.onBeforeRender=r=>{mat.uniforms.pixels.value=r.domElement.height*.5;};
  effects.push({mesh,pool:'sparks',age:0,life:1.04,draw(t){mat.uniforms.age.value=t;}});
 }
 function update(dt,world,guard){
  let hit=false;
  if(coatTime>0){
   coatTime=Math.max(0,coatTime-dt);
   iceLevel.value=T.MathUtils.smoothstep(coatDuration-coatTime,0,.46)*T.MathUtils.smoothstep(coatTime,0,.42);
  }
  for(let i=waves.length-1;i>=0;i--){
   const w=waves[i],old=w.age*speed;w.age+=dt;
   const dx=guard.position.x-w.x,dz=guard.position.z-w.z,d=Math.hypot(dx,dz);
   if(guard.visible&&d<=radius&&d+.38>=old&&d-.38<=w.age*speed&&
     (d<.001||rayLimit(dx/d,dz/d,w.bounds)>=d-.01)){
    hit=true;waves.splice(i,1);
   }else if(w.age*speed>radius+.38)waves.splice(i,1);
  }
  for(let i=effects.length-1;i>=0;i--){
   const e=effects[i];e.age+=dt;
   if(e.age>=e.life){dispose(e);effects.splice(i,1);}else e.draw(e.age);
  }
  return hit;
 }
 return {warm,castIce,freezeFeet,bindArmour,crossWall,update,clear};
})();
