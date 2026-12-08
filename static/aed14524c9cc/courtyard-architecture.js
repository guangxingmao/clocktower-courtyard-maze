// Profiles are authored in metres. Instances reuse the same castings throughout the courtyard.
function prepareArchitecture(){
 const profile=(points,sides)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),sides);
 // The stone coping sheds water on both faces. Its sloping edge catches side light.
 const section=new T.Shape();
 section.moveTo(-.43,-.5);section.lineTo(.43,-.5);section.lineTo(.5,-.27);section.lineTo(.5,-.04);
 section.lineTo(.23,.43);section.lineTo(0,.5);section.lineTo(-.23,.43);section.lineTo(-.5,-.04);
 section.lineTo(-.5,-.27);section.closePath();
 geo.coping=new T.ExtrudeGeometry(section,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(Math.PI/2);
 // A sloping stone shoulder and a recessed drip course catch grazing light at foot level.
 const plinth=new T.Shape();
 plinth.moveTo(-.5,-.5);plinth.lineTo(.5,-.5);plinth.lineTo(.5,-.32);
 plinth.lineTo(.455,-.26);plinth.lineTo(.455,.22);plinth.lineTo(.49,.24);
 plinth.lineTo(.49,.32);plinth.lineTo(.38,.5);plinth.lineTo(-.38,.5);
 plinth.lineTo(-.49,.32);plinth.lineTo(-.49,.24);plinth.lineTo(-.455,.22);
 plinth.lineTo(-.455,-.26);plinth.lineTo(-.5,-.32);plinth.closePath();
 geo.wallPlinth=new T.ExtrudeGeometry(plinth,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(Math.PI/2);
 const pier=new T.Shape();
 pier.moveTo(-.34,-.5);pier.lineTo(.34,-.5);pier.lineTo(.5,-.45);pier.lineTo(.5,.45);
 pier.lineTo(.34,.5);pier.lineTo(-.34,.5);pier.lineTo(-.5,.45);pier.lineTo(-.5,-.45);pier.closePath();
 geo.wallPier=new T.ExtrudeGeometry(pier,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateX(-Math.PI/2);
 geo.junctionGrate=new T.CircleGeometry(.5,40).rotateX(-Math.PI/2);
 const grate=material(0xb7b0a0);
 grate.map=courtyardSurfaces.junctionGrate();grate.bumpMap=grate.map;grate.bumpScale=.022;
 grate.metalness=.42;grate.roughness=.61;
 function tubing(points,radius){
  const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)));
  return new T.TubeGeometry(curve,24,radius,6,false);
 }
 const foliage=material(0xe3e1cd);
 foliage.map=courtyardSurfaces.ivy();foliage.emissiveMap=foliage.map;
 foliage.emissive.setHex(0x30392f);foliage.alphaTest=.42;foliage.roughness=.97;
 for(let variant=0;variant<3;variant++){
  const sprig=new T.PlaneGeometry(1,1,4,5);
  const positions=sprig.attributes.position,uvs=sprig.attributes.uv;
  for(let i=0;i<positions.count;i++){
   const drop=.5-positions.getY(i);
   positions.setZ(i,.02+.11*Math.exp(-drop*8)+.012*Math.cos(positions.getX(i)*11-drop*4));
   uvs.setX(i,(variant+.004+.992*uvs.getX(i))/3);
  }
  sprig.computeVertexNormals();geo['ivy'+variant]=sprig;
 }
 geo.scroll=tubing([[0,0],[.11,.015],[.23,.12],[.32,.29],[.29,.42],[.18,.47],[.10,.40],[.11,.32],[.17,.30],[.20,.34]],.021);
 geo.bloom=profile([[.03,0],[.10,.06],[.06,.12],[.11,.21],[.06,.28],[0,.43]],8);
 geo.capital=profile([[.26,0],[.27,.04],[.23,.06],[.22,.12],[.29,.18],[.29,.22],[.32,.24],[.32,.28]],8);
 const plate=new T.Shape();plate.moveTo(0,.5);
 plate.bezierCurveTo(.16,.36,.43,.39,.45,.17);plate.bezierCurveTo(.50,-.16,.19,-.39,0,-.5);
 plate.bezierCurveTo(-.19,-.39,-.50,-.16,-.45,.17);plate.bezierCurveTo(-.43,.39,-.16,.36,0,.5);
 geo.sconcePlate=new T.ShapeGeometry(plate,8);
 const uv=geo.sconcePlate.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+.5,uv.getY(i)+.5);
 const plateMaterial=material(0xd2c4a2);plateMaterial.map=courtyardSurfaces.lampPlate();
 plateMaterial.roughness=.63;plateMaterial.metalness=.32;
 geo.lampShade=profile([[0,0],[.21,0],[.245,.026],[.205,.059],[.118,.15],[.075,.16],[.075,.21],[.052,.23],[.045,.26],[0,.26]],8);
 geo.lampCup=profile([[0,-.17],[.035,-.14],[.045,-.11],[.04,-.09],[.10,-.064],[.13,-.026],[.185,-.018],[.185,.012],[0,.012]],8);
 geo.lampLens=profile([[.15,0],[.205,.34]],8);
 geo.lampBead=profile([[.19,0],[.202,.014],[.19,.025]],8);
 const ribLength=Math.hypot(.055,.34);
 geo.lampRib=new T.CylinderGeometry(.011,.011,ribLength,6,1,true);
 geo.lampRib.rotateZ(-Math.atan2(.055,.34));geo.lampRib.translate(.1775,.17,0);
 geo.bell=profile([[.09,.70],[.18,.65],[.22,.55],[.26,.35],[.34,.16],[.43,.08],[.45,.03],[.42,0],[.37,.025],[.30,.12],[.18,.49],[.08,.63]],36);
 // Folded copper covers a low, four-sided hip roof. Each plane has a real pitch.
 const roofPoints=[[-2.04,0,-1.41],[2.04,0,-1.41],[2.04,0,1.41],[-2.04,0,1.41],[-.32,1.03,-.37],[.32,1.03,-.37]];
 const roof=new T.BufferGeometry(),positions=[],texcoords=[];
 for(const tri of [[0,4,5],[0,5,1],[1,5,2],[2,5,4],[2,4,3],[3,4,0]]){
  for(const i of tri){const [x,y,z]=roofPoints[i];positions.push(x,y,z);texcoords.push(x*.24+.5,z*.34+.5);}
 }
 roof.setAttribute('position',new T.Float32BufferAttribute(positions,3));roof.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
 roof.computeVertexNormals();geo.gateHip=roof;
 const jacket=material(0x779890);jacket.map=courtyardSurfaces.patina();jacket.metalness=.39;jacket.roughness=.68;
 jacket.emissiveMap=jacket.map;jacket.emissive.setHex(0x748e89);
 geo.gateFinial=profile([[.13,0],[.13,.035],[.07,.075],[.055,.13],[.12,.16],[.14,.23],[.125,.30],[.07,.34],[.02,.36],[0,.43]],16);
 geo.gateSeams=new T.BufferGeometry();const seamVertices=[];
 const crest=new T.Vector3(),edge=new T.Vector3(),across=new T.Vector3();
 for(let side=0;side<4;side++){
  const left=new T.Vector3(...roofPoints[side]),right=new T.Vector3(...roofPoints[(side+1)%4]);
  across.subVectors(right,left).normalize().multiplyScalar(.016);
  for(let seam=0;seam<6;seam++){
   const t=seam/6;edge.copy(left).lerp(right,t);crest.set(side===0?-.32+.64*t:side===2?.32-.64*t:side===1?.32:-.32,1.03,-.37);
   const tip=edge.clone().lerp(crest,.94);tip.y+=.017;edge.y+=.017;
   for(const [v,sign] of [[edge,-1],[tip,-1],[tip,1],[edge,-1],[tip,1],[edge,1]])seamVertices.push(v.x+sign*across.x,v.y,v.z+sign*across.z);
  }
 }
 geo.gateSeams.setAttribute('position',new T.Float32BufferAttribute(seamVertices,3));geo.gateSeams.computeVertexNormals();
 geo.exitArch=archStone();
 geo.seal=new T.CircleGeometry(.5,80);geo.seal.rotateX(-Math.PI/2);
 geo.sign=new T.PlaneGeometry();
 geo.standard=new T.PlaneGeometry(1,1,16,6);
 const cloth=geo.standard.attributes.position;
 for(let i=0;i<cloth.count;i++){
  const x=cloth.getX(i),y=cloth.getY(i),hem=.5-y;
  cloth.setZ(i,.024*Math.cos(x*22+.65*hem)+.032*hem*hem);
  cloth.setY(i,y-hem**4*(.16*(1-2*Math.abs(x))+.018*Math.sin(x*87)));
 }
 geo.standard.computeVertexNormals();
 geo.standard.computeBoundingBox();geo.standard.boundingBox.expandByScalar(.07);
 geo.standard.computeBoundingSphere();geo.standard.boundingSphere.radius+=.07;
 for(const [color,moon] of [[0xe8d3bc,false],[0xd2e0d7,true]]){
  const fabric=material(color);fabric.map=courtyardSurfaces.hangingStandard(moon);
  fabric.roughness=1;fabric.emissiveMap=fabric.map;fabric.emissive.setHex(0x4a4940);
  bindHangingCloth(fabric);
 }
 const glazing=material(0xeaccaa);glazing.map=courtyardSurfaces.fanlight();
 glazing.emissiveMap=glazing.map;glazing.emissive.setHex(0xab9777);glazing.alphaTest=.45;glazing.roughness=.42;
 const stoneStart=.006,stoneArc=Math.PI/6-.012,stoneInner=1.68,stoneWidth=.94;
 const course=new T.RingGeometry(stoneInner,stoneInner+stoneWidth,8,4,stoneStart,stoneArc);
 const stonePoints=course.attributes.position,stoneUV=course.attributes.uv;
 const sectionR=[0,.045,.50,.955,1],sectionY=[0,.016,.020,.016,0];
 for(let row=0;row<5;row++)for(let col=0;col<=8;col++){
  const i=row*9+col,a=stoneStart+stoneArc*col/8,r=stoneInner+stoneWidth*sectionR[row];
  stonePoints.setXYZ(i,r*Math.cos(a),r*Math.sin(a),sectionY[row]);
  stoneUV.setXY(i,col/8,sectionR[row]);
 }
 course.computeVertexNormals();geo.courtStone=course.rotateX(-Math.PI/2);
 const courseStone=material(0xc7bfa9);courseStone.map=courtyardSurfaces.sealCourse(material(limestone).map.image);
 courseStone.roughness=.82;courseStone.emissiveMap=courseStone.map;courseStone.emissive.setHex(0x454a45);
 geo.urn=profile([[.18,0],[.23,.035],[.23,.08],[.16,.12],[.13,.20],[.24,.24],[.34,.38],[.35,.49],[.37,.51],[.37,.55],[.31,.55],[.29,.47]],20);
 geo.cypress=profile([[.17,0],[.36,.17],[.43,.50],[.42,.94],[.36,1.34],[.28,1.74],[.22,2.08],[.12,2.49],[0,2.75]],11);
 // Use the same moonlit fill across all the arch voussoirs.
 for(const [tone,fill] of [[0xb9b3a1,0x48504e],[0xd4c8ac,0x515950],[0xb4b7a6,0x464f4d],[0xaaa797,0x434a48],[0xc3bbad,0x4d5655],[0xd4ccb6,0x566057],[0xb4b9a8,0x4a5351]]){
  const stone=material(tone);stone.map=material(limestone).map;
  stone.emissiveMap=stone.map;stone.emissive.setHex(fill);stone.roughness=.88;
 }
 const seal=material(0xdfcb94);seal.map=courtyardSurfaces.gateSeal();seal.roughness=.68;seal.metalness=.22;
 const inlay=material(0xe0d4b5);inlay.map=courtyardSurfaces.bellInlay();inlay.roughness=.67;inlay.metalness=.20;
 const enamel=material(0xf0e6c9);enamel.map=courtyardSurfaces.gateSign();
 enamel.emissiveMap=enamel.map;enamel.emissive.setHex(0x807362);
 const opal=material(0xffdf9a);opal.emissive.setHex(0xffbd5e);opal.emissiveIntensity=.75;
}
// A runner's slipstream lifts the loose hem. The top edge stays sewn to the rail.
// Use the same deformation in the lantern shadow and the colour pass.
function bindHangingCloth(material){
 material.onBeforeCompile=shader=>{
  shader.uniforms.clothAir=clothAir;
  shader.vertexShader='uniform vec4 clothAir;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   #ifdef USE_INSTANCING
    vec2 rail=(modelMatrix*instanceMatrix[3]).xz;
    float nearRunner=1.-smoothstep(.7,3.4,distance(rail,clothAir.xy));
    float hem=1.-uv.y;
    float lift=.065*hem*hem*clothAir.w*nearRunner;
    float phase=clothAir.z*5.4+dot(rail,vec2(.37,.63))+uv.x*4.9+hem*2.1;
    transformed.z+=lift*(.57+.43*sin(phase));
    transformed.x+=lift*.25*sin(phase*.83);
   #endif`);
 };
 return material;
}
// Only the few pools of lamplight around the runner carry visible dust.
function createLampDust(scene,map,slots){
 const perLamp=7,capacity=slots*perLamp;
 const geometry=new THREE.BufferGeometry();
 const positions=new THREE.Float32BufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
 const colors=new THREE.Float32BufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',positions);geometry.setAttribute('color',colors);
 const dust=new THREE.Points(geometry,new THREE.PointsMaterial({map,size:.038,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 dust.name='Sconce dust';dust.frustumCulled=false;dust.visible=false;scene.add(dust);
 return function update(sites,t,enabled){
  let count=0;
  if(enabled)for(let i=0;i<Math.min(sites.length,slots);i++){
   const s=sites[i],near=1-THREE.MathUtils.smoothstep(s.distance,3,5.8);
   if(near<=0)break;
   const phase=s.x*.71+s.z*.43;
   for(let j=0;j<perLamp;j++){
    const a=t*.58+phase+j*2.4;
    const rise=THREE.MathUtils.euclideanModulo(t*(.16+j*.009)+phase+j*.618,1);
    const across=Math.sin(a)*.32,forward=.20+.19*Math.cos(a*.81);
    positions.setXYZ(count,s.x+s.nx*forward+s.nz*across,s.height-.79+rise*.82,s.z+s.nz*forward-s.nx*across);
    const glint=near*Math.sin(Math.PI*rise)*(.37+.30*Math.sin(a)**2);
    colors.setXYZ(count++,glint,glint*.74,glint*.39);
   }
  }
  geometry.setDrawRange(0,count);dust.visible=count>0;
  if(count){positions.needsUpdate=true;colors.needsUpdate=true;}
 };
}
function rotundaPaving(){
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  stamp('courtStone',0xc7bfa9,0,.042,0,1,1,1,a);
 }
}
function archStone(){
 // One voussoir, including its underside and reveals. Small gaps read as mortar.
 const segments=15,half=Math.PI/(2*segments)-.006,inner=1.62,outer=1.99;
 const s=new T.Shape();
 s.moveTo(inner*Math.cos(-half),inner*Math.sin(-half));
 s.absarc(0,0,inner,-half,half,false);
 s.lineTo(outer*Math.cos(half),outer*Math.sin(half));
 s.absarc(0,0,outer,half,-half,true);s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:true,bevelSegments:1,bevelThickness:.012,bevelSize:.012,curveSegments:4});
 return g.translate(0,0,-.5);
}
const gatePier={offset:1.90,width:.62,depth:1.47};
function exitTower(x,z,turn,layout){
 // The gate faces the player along local -Z. Keep tower batches local for frustum culling.
 const group=new T.Group();group.name='Clocktower exit';group.position.set(x,0,z);group.rotation.y=turn;layout.world.add(group);
 const landscape=batches;batches=new Map();
 const ashlar=0xc3bbad,lightStone=0xd4ccb6,iron=0x394b49,opal=0xffdf9a;
 const box=(c,x,y,z,w,h,d)=>stamp('box',c,x,y,z,w,h,d);
 // Paving continues through the portal to a landing beyond the finish line.
 box(paving[2],0,.005,1.32,3.45,.054,3.26);
 // The player finishes at the threshold. Beyond it, three shallow steps lead into a moonlit garden.
 box(0x45574b,0,-.34,6.7,13,.58,10.4);
 for(let i=0;i<3;i++)box(ashlar,0,.04+i*.10,3.18+i*.38,3.65+i*.22,.10+i*.20,.42);
 box(paving[1],0,.16,7.46,4.23,.34,7.8);
 box(ashlar,0,.13,10.0,10,.36,2.27);
 for(const side of [-1,1]){
  box(ashlar,side*2.28,.28,6.43,.46,.62,5.82);
  box(lightStone,side*2.28,.60,6.43,.54,.10,5.9);
  for(const [depth,offset,height] of [[4.8,2.72,1.1],[8.6,3.55,1.48],[10.15,4.65,1.28]]){
   const pos=side*offset;
   box(ashlar,pos,.26,depth,.87,.54,.87);
   box(lightStone,pos,.56,depth,.97,.11,.97);
   stamp('urn',copper,pos,.62,depth,1.18,1.18,1.18);
   stamp('cypress',0x405e50,pos,1.21,depth,height,height,height,side*.39);
   for(let i=0;i<5;i++){
    const a=i*2.40,r=.19*height;
    stamp('cypress',i%2?0x415f50:0x3a594b,pos+Math.cos(a)*r,1.22,depth+Math.sin(a)*r,.65*height,height*(.57+i*.048),.65*height,a);
   }
  }
 }
 // A stone seat and low parapet end the vista horizontally behind the open gate.
 box(ashlar,0,.67,10.95,9.2,.72,.40);
 box(lightStone,0,1.07,10.95,9.35,.12,.54);
 for(const sx of [-.82,.82])box(ashlar,sx,.49,9.29,.26,.34,.47);
 box(lightStone,0,.70,9.29,2.35,.14,.61);
 for(const pos of [-2.70,-2.56,-.25,.06])box(brassTrim,0,.039,pos,3.18,.005,.028);
 stamp('seal',0xe0d4b5,0,.042,-1.51,1.60,1,1.60,Math.PI);
 const glassOnStone=new T.Mesh(geo.spill,paneLight);
 glassOnStone.name='Fanlight on threshold';glassOnStone.rotation.order='YXZ';
 glassOnStone.rotation.set(-Math.PI/2,.18,0);glassOnStone.scale.set(2.6,2.24,1);
 glassOnStone.position.set(.13,.051,-.92);glassOnStone.receiveShadow=true;group.add(glassOnStone);
 box(iron,0,.041,-2.61,.52,.008,.078);
 box(opal,0,.047,-2.61,.37,.004,.025);
 for(const side of [-1,1]){
  const px=side*gatePier.offset,east=layout.plan.exit%W===W-1;
  indexBarrier(layout,x+(east?0:px),z+(east?px:0),east?gatePier.depth:gatePier.width,east?gatePier.width:gatePier.depth);
  for(let i=0;i<6;i++)box(i%2?ashlar:0xb4b7a6,px,.192+i*.355,0,.54,.346,1.31);
  box(lightStone,px,.15,0,gatePier.width,.30,gatePier.depth);
  box(lightStone,px,2.15,0,.65,.17,1.49);
  box(brassTrim,px,2.22,0,.66,.045,1.50);
  // Engaged colonnettes carry the inner archivolt.
  for(const front of [-1,1]){
   stamp('pole',lightStone,px-side*.16,1.16,front*.70,.16,1.77,.16);
   stamp('capital',ashlar,px-side*.16,1.99,front*.70,.50,.78,.50);
  }
  // Iron gate leaves are folded open against the outer returns.
  for(let j=0;j<7;j++){
   const depth=.71+j*.22,high=1.62+.20*Math.sin(j*Math.PI/6);
   box(iron,side*1.78,high/2,depth,.045,high,.044);
   stamp('bloom',brassTrim,side*1.78,high,depth,.36,.42,.36);
  }
  for(const high of [.34,1.33])box(copper,side*1.78,high,1.37,.068,.054,1.45);
  for(const high of [.34,1.33]){
   stamp('pole',brassTrim,side*1.78,high,.71,.092,.17,.092);
   stamp('scroll',copper,side*1.78,high+.025,.94,.92,.91,.92,-Math.PI/2);
   stamp('scroll',copper,side*1.78,high+.025,1.82,.92,.91,.92,Math.PI/2);
  }
  // Light the actual gate lanterns using the same local pools as the passage lanterns.
  const lamp=group.localToWorld(new T.Vector3(px,2.05,-1.00));
  layout.lampSites.push({x:lamp.x,z:lamp.z,height:lamp.y,nx:-Math.sin(turn),nz:-Math.cos(turn),distance:0});
  box(iron,px,2.02,-.79,.35,.62,.14);
  stamp('lampLens',lampGlass,px,1.85,-1,.84,1.26,.84);
  stamp('lampShade',copper,px,2.28,-1,.99,.90,.99);
  stamp('lampCup',brassTrim,px,1.85,-1,.89,1.00,.89);
  for(let k=0;k<8;k++)stamp('lampRib',iron,px,1.85,-1,.84,1.26,.84,k*Math.PI/4);
  stamp('lampBead',brassTrim,px,2.22,-1,.85,1,.85);
 }
 for(let i=0;i<15;i++){
  const angle=(i+.5)*Math.PI/15,keystone=i===7;
  const stone=keystone?lightStone:[ashlar,0xb4b7a6,0xaaa797][i%3];
  stamp('exitArch',stone,0,2.21,0,1,keystone?1.035:1,keystone?1.56:1.40,0,angle);
 }
 // The spandrel sits behind the masonry ring, with a matching open arch cut through it.
 stamp('spandrel',ashlar,0,2.21,0,1,1,1.12);
 // Recess the leaded glass into the arch; the transom leaves over three metres of headroom.
 stamp('sign',0xeaccaa,0,3.43,-.36,2.53,.69,1,Math.PI);
 box(copper,0,3.09,-.36,2.65,.055,.09);
 box(lightStone,0,4.33,0,4.37,.22,1.80);box(copper,0,4.48,0,4.38,.11,1.82);
 box(iron,0,3.93,-.84,1.40,.34,.08);
 stamp('sign',0xf0e6c9,0,3.93,-.89,1.32,.29,1,Math.PI);
 // Keep the original gate, nameplate, dial and bell. Broader courses support the lower copper crown.
 box(ashlar,0,5.38,0,3.36,1.77,2.12);
 for(let j=0;j<4;j++){
  const y=4.735+j*.43;
  for(const sz of [-1,1]){
   let left=-1.66;
   for(let k=0;left<1.65;k++){
    const w=Math.min(1.66-left,k===0&&j%2?.38:.76);
    box([ashlar,0xb4b9a8,lightStone][(j+k)%3],left+w/2,y,sz*1.09,w-.015,.421,.12);left+=w;
   }
  }
  for(const sx of [-1,1])for(const sz of [-1,1])box(j%2?ashlar:lightStone,sx*1.62,y,sz*.99,.27,.424,.30);
 }
 for(let side=0;side<4;side++){
  const a=side*Math.PI/2,dx=Math.sin(a),dz=Math.cos(a),depth=side%2?1.72:1.17;
  const face=(kind,col,offset,w,h,d)=>stamp(kind,col,dx*(depth+offset),5.39,dz*(depth+offset),w,h,d,a);
  face('box',lightStone,.015,1.72,1.72,.068);
  face('dial',dialColor,.071,1.49,1.49,1);
  face('rim',copper,.075,1.58,1.58,.76);
  face('rim',brassTrim,.098,1.49,1.49,.47);
 }
 box(lightStone,0,6.32,0,3.61,.16,2.34);
 // Small side openings still reveal the original bronze bell beneath the eaves.
 for(const sx of [-1,1])for(const sz of [-1,1])box(ashlar,sx*1.53,6.62,sz*.92,.30,.48,.31);
 box(iron,0,6.77,0,2.97,.09,.13);
 stamp('bell',brassTrim,0,6.37,0,.71,.57,.71);
 box(copper,0,6.88,0,3.87,.12,2.56);
 box(0x779890,0,6.97,0,4.08,.085,2.82);
 stamp('gateHip',0x779890,0,7.01,0,1,1,1);
 stamp('gateSeams',copper,0,7.02,0,1,1,1);
 box(copper,0,8.06,-.37,.70,.072,.08);stamp('gateFinial',copper,0,8.08,-.37,1,1,1);
 flushStamps(group);batches=landscape;
}
function gateSpandrel(){
 const outline=new T.Shape();
 outline.moveTo(-2.12,0);outline.lineTo(-1.91,0);
 outline.absarc(0,0,1.91,Math.PI,0,true);
 outline.lineTo(2.12,0);outline.lineTo(2.12,2.08);outline.lineTo(-2.12,2.08);outline.closePath();
 const mesh=new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false,curveSegments:24});
 return mesh.translate(0,0,-.5);
}
