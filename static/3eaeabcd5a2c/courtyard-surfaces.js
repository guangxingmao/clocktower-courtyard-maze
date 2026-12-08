// Original, seeded canvas artwork. All surfaces are generated once and shared by every layout.
const courtyardSurfaces = (() => {
 const T = THREE;
 const masonryLoads=[];
 let seed = 231047;
 function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
 }
 function surface(w, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas.getContext('2d');
 }
 function texture(ctx, color = true) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  if (color) map.colorSpace = T.SRGBColorSpace;
  return map;
 }
 function grain(ctx, amount) {
  const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
   const n = (random() - .5) * amount;
   for (let c = 0; c < 3; c++) img.data[i+c] += n;
  }
  ctx.putImageData(img, 0, 0);
 }
 function masonry(wall) {
  const source=courtyardStone[wall?'wall':'path'];
  const loader=new T.TextureLoader();
  function load(uri,color) {
   let map;
   masonryLoads.push(new Promise((resolve,reject)=>{map=loader.load(uri,resolve,undefined,reject);}));
   map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
   if(color)map.colorSpace=T.SRGBColorSpace;
   return map;
  }
  return {map:load(source.diff,true),normalMap:load(source.nor_gl,false),normalScale:new T.Vector2(.8,.8)};
 }
 function ivy(){
  let map;
  masonryLoads.push(new Promise((resolve,reject)=>{map=new T.TextureLoader().load(courtyardIvyAtlas,resolve,undefined,reject);}));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
 }
 function cutStone(){
  const c=surface(256);c.fillStyle='#b7b9a9';c.fillRect(0,0,256,256);
  for(let i=0;i<36;i++){
   const x=random()*256,y=random()*256,radius=9+random()*36;
   const stain=c.createRadialGradient(x,y,0,x,y,radius);
   stain.addColorStop(0,i%2?'#736d5e29':'#ddcfac32');stain.addColorStop(1,'transparent');
   c.fillStyle=stain;c.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  for(let i=0;i<1150;i++){
   const x=random()*256,y=random()*256;
   c.fillStyle=i%3?'#57625a32':'#eff0d533';
   c.fillRect(x,y,1+random()*2,.5+random()*2.5);
  }
  for(let i=0;i<90;i++){
   const x=random()*256,y=random()*256;
   c.strokeStyle='#77827740';c.lineWidth=.7;c.beginPath();c.moveTo(x,y);
   c.lineTo(x+4,y+2);c.lineTo(x+11,y-1);c.lineTo(x+15,y);c.stroke();
  }
  grain(c,18);return texture(c);
 }
 function junctionGrate(){
  const c=surface(256);c.translate(128,128);
  c.fillStyle='#615c4e';c.fillRect(-128,-128,256,256);
  const field=c.createRadialGradient(-34,-38,10,0,0,120);
  field.addColorStop(0,'#887e64');field.addColorStop(.64,'#59605a');field.addColorStop(1,'#383f3b');
  c.fillStyle=field;c.beginPath();c.arc(0,0,118,0,2*Math.PI);c.fill();
  for(const [radius,color,width] of [[121,'#353b37',3],[116,'#978c70',3],[103,'#2e3431',5],[99,'#a29473',2],[36,'#363d38',4],[31,'#ab9972',2]]){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.stroke();
  }
  // Curved drainage slots and a worn lip on each opening.
  for(let i=0;i<12;i++){
   c.save();c.rotate(i*Math.PI/6);
   c.beginPath();c.moveTo(-5,-42);c.bezierCurveTo(-21,-51,-18,-78,-3,-96);
   c.bezierCurveTo(13,-86,15,-61,-5,-42);c.closePath();
   c.fillStyle='#242a28';c.fill();c.strokeStyle='#a09272';c.lineWidth=2;c.stroke();
   if(i%2===0){c.fillStyle='#b2a282';c.beginPath();c.arc(0,-110,3,0,Math.PI*2);c.fill();}
   c.restore();
  }
  c.fillStyle='#726f5d';c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.fill();
  grain(c,20);return texture(c);
 }
 function sealCourse(stone){
  const c=surface(256,160);
  c.drawImage(stone,0,0,256,160);
  const edge=c.createLinearGradient(0,0,0,160);
  for(const [t,color] of [[0,'#38393099'],[.06,'#f1e6c023'],[.30,'#ffffff00'],[.85,'#38393018'],[1,'#38393099']])edge.addColorStop(t,color);
  c.fillStyle=edge;c.fillRect(0,0,256,160);
  for(const y of [14,144]){
   c.fillStyle='#57574a';c.fillRect(0,y-2,256,4);
   c.fillStyle='#ac976b';c.fillRect(0,y-1,256,2);
  }
  // A recessed brass lozenge between two chisel cuts. All twelve stones face the seal.
  for(const [x,dx] of [[20,1],[236,-1]]){
   c.beginPath();c.moveTo(x,75);c.lineTo(x+62*dx,75);c.lineTo(x+79*dx,81);
   c.strokeStyle='#666657';c.lineWidth=3;c.stroke();
   c.translate(0,2);c.strokeStyle='#c5c3ad';c.lineWidth=1;c.stroke();c.translate(0,-2);
  }
  c.beginPath();c.moveTo(128,49);c.lineTo(151,80);c.lineTo(128,111);c.lineTo(105,80);c.closePath();
  c.fillStyle='#646658';c.fill();c.strokeStyle='#85734e';c.lineWidth=5;c.stroke();
  c.beginPath();c.moveTo(106,80);c.lineTo(128,51);c.lineTo(150,80);c.strokeStyle='#c3ae78';c.lineWidth=2;c.stroke();
  c.beginPath();c.arc(128,80,5,0,Math.PI*2);c.fillStyle='#b9aa85';c.fill();
  grain(c,15);return texture(c);
 }
 function patina(){
  const c=surface(256);c.fillStyle='#829c96';c.fillRect(0,0,256,256);
  for(let i=0;i<90;i++){
   const x=random()*256,y=random()*256,r=6+random()*22;
   const bloom=c.createRadialGradient(x,y,0,x,y,r);bloom.addColorStop(0,i%3?'#415e5a75':'#bc997069');bloom.addColorStop(1,'transparent');
   c.fillStyle=bloom;c.fillRect(x-r,y-r,2*r,2*r);
  }
  grain(c,15);return texture(c);
 }
 function lanternPanes(){
  // The lathe has eight actual panes. Each panel gets a hot centre, a smoked
  // upper edge and a short reflected line along the hand-blown glass.
  const c=surface(256,128);
  for(let i=0;i<8;i++){
   const x=i*32,g=c.createRadialGradient(x+15,78,1,x+15,65,70);
   g.addColorStop(0,'#fff1bd');g.addColorStop(.40,'#efcb85');g.addColorStop(1,'#826741');
   c.fillStyle=g;c.fillRect(x,0,32,128);
   c.fillStyle='#523d2f60';c.fillRect(x,0,3,128);
   c.fillStyle='#fff0bb56';c.fillRect(x+4,11,2,75);
   for(let j=0;j<14;j++){
    c.fillStyle=j%3?'#ffe4a830':'#664b3222';
    c.fillRect(x+5+random()*22,8+random()*108,.8+random(),1+random()*3);
   }
  }
  return texture(c);
 }
 function lampPlate(){
  const c=surface(128,192),wash=c.createLinearGradient(0,0,110,192);
  wash.addColorStop(0,'#45504a');wash.addColorStop(.48,'#a18a61');wash.addColorStop(1,'#3b4c47');
  c.fillStyle=wash;c.fillRect(0,0,128,192);grain(c,17);
  c.translate(64,96);
  for(const scale of [.94,.84,.77]){
   c.save();c.scale(scale,scale);c.beginPath();c.moveTo(0,-91);
   c.bezierCurveTo(17,-65,52,-70,54,-34);c.bezierCurveTo(62,31,22,72,0,93);
   c.bezierCurveTo(-22,72,-62,31,-54,-34);c.bezierCurveTo(-52,-70,-17,-65,0,-91);
   c.strokeStyle=scale===.84?'#474d3c':'#c5ad7a';c.lineWidth=2;c.closePath();c.stroke();c.restore();
  }
  for(const y of [-65,68]){
   c.fillStyle='#cab387';c.beginPath();c.arc(0,y,4,0,Math.PI*2);c.fill();
   c.strokeStyle='#4e4a3b';c.beginPath();c.moveTo(-2,y+1);c.lineTo(2,y-1);c.stroke();
  }
  return texture(c);
 }
 function softGlow() {
  const c=surface(64),g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#ffffffee');g.addColorStop(.18,'#ffffffa0');g.addColorStop(.45,'#ffffff38');g.addColorStop(1,'#ffffff00');
  c.fillStyle=g;c.fillRect(0,0,64,64);return texture(c);
 }
 function gateSeal(){
  const c=surface(512);c.translate(256,256);
  const stone=c.createRadialGradient(-74,-84,8,0,0,255);
  stone.addColorStop(0,'#89978a');stone.addColorStop(.78,'#506260');stone.addColorStop(1,'#384c4b');
  c.fillStyle=stone;c.fillRect(-256,-256,512,512);
  function ring(r,color,w){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
  for(const r of [247,233,202,189,123,43]){ring(r+2,'#273433',4);ring(r,'#c9b78c',3);}
  for(let i=0;i<48;i++){c.save();c.rotate(i*Math.PI/24);c.fillStyle='#d6bd90';c.fillRect(-2,207,4,i%4===0?20:9);c.restore();}
  for(let i=0;i<8;i++){
   c.save();c.rotate(i*Math.PI/4);const end=i%2?130:180;
   c.fillStyle='#d2bf91';c.beginPath();c.moveTo(0,-end);c.lineTo(-25,-45);c.lineTo(0,-63);c.closePath();c.fill();
   c.fillStyle='#93805e';c.beginPath();c.moveTo(0,-end);c.lineTo(25,-45);c.lineTo(0,-63);c.closePath();c.fill();
   c.restore();
  }
  ring(25,'#c7b18a',4);grain(c,25);return texture(c);
 }
 function bellInlay(){
  const c=surface(256),stone=c.createLinearGradient(28,0,216,256);
  stone.addColorStop(0,'#89938a');stone.addColorStop(.52,'#5e706c');stone.addColorStop(1,'#465753');
  c.fillStyle=stone;c.fillRect(0,0,256,256);grain(c,21);c.translate(128,128);
  c.lineCap='round';c.lineJoin='round';
  const border=new Path2D(),bell=new Path2D();
  for(const r of [118,109]){border.moveTo(r,0);border.arc(0,0,r,0,Math.PI*2);}
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,r=i%3?114:111;
   border.moveTo(r*Math.cos(a),r*Math.sin(a));border.lineTo(117*Math.cos(a),117*Math.sin(a));
  }
  bell.moveTo(-61,57);bell.lineTo(-61,-10);bell.arc(0,-10,61,Math.PI,2*Math.PI);bell.lineTo(61,57);
  bell.moveTo(-42,34);bell.bezierCurveTo(-17,9,-35,-26,-8,-33);
  bell.quadraticCurveTo(0,-40,8,-33);bell.bezierCurveTo(35,-26,17,9,42,34);bell.closePath();
  bell.moveTo(-9,42);bell.bezierCurveTo(-7,54,7,54,9,42);
  bell.moveTo(-21,65);bell.lineTo(21,65);
  for(const [path,width] of [[border,2],[bell,4]]){
   c.strokeStyle='#313d38';c.lineWidth=width+3;c.stroke(path);
   c.strokeStyle='#d9be8a';c.lineWidth=width;c.stroke(path);
  }
  return texture(c);
 }
 function hangingStandard(moon){
  const c=surface(192,320),gold='#c7ad72';
  const dye=c.createLinearGradient(0,0,192,34);
  for(const [at,shade] of [[0,0],[.19,1],[.37,0],[.58,1],[.82,0],[1,1]]){
   dye.addColorStop(at,moon?(shade?'#426a60':'#264940'):(shade?'#925544':'#623c35'));
  }
  c.fillStyle=dye;c.fillRect(0,0,192,320);
  c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(11,-8,170,330);c.lineWidth=1;c.strokeRect(17,-8,158,330);
  c.save();c.translate(96,133);
  for(const r of [54,49]){
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillStyle=gold;c.fillRect(-1,-61,2,i%3?4:8);}
  c.fillStyle=gold;c.beginPath();
  if(moon){
   c.moveTo(13,-27);c.bezierCurveTo(-9,-37,-32,-19,-30,3);
   c.bezierCurveTo(-29,29,3,40,23,18);c.bezierCurveTo(-5,25,-20,-10,13,-27);c.closePath();c.fill();
  }else{
   for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%2?17:i%4?27:37;c.lineTo(r*Math.sin(a),r*Math.cos(a));}
   c.closePath();c.fill();
  }
  c.restore();
  // Couching stitches, a folded header and pendants are part of the cloth,
  // so they follow its weave and silhouette in both moonlight and lamplight.
  c.strokeStyle='#debf83';c.lineWidth=1.7;c.setLineDash([4,3]);
  c.beginPath();c.arc(96,133,57,0,Math.PI*2);c.stroke();
  for(const x of [7,185]){c.beginPath();c.moveTo(x,4);c.lineTo(x,313);c.stroke();}
  c.setLineDash([]);c.fillStyle='#4a4032';c.fillRect(0,9,192,3);
  c.fillStyle='#b6a079';c.fillRect(0,13,192,1);
  for(const [x,y,r] of [[96,57,6],[83,65,2],[109,65,2],[96,210,6],[86,204,2],[106,204,2]]){
   c.fillStyle='#d1b07c';c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.57,y);
   c.lineTo(x,y+r);c.lineTo(x-r*.57,y);c.closePath();c.fill();
  }
  c.strokeStyle='#b79a6a';c.lineWidth=1.6;
  c.beginPath();c.moveTo(28,286);c.quadraticCurveTo(64,291,96,307);
  c.quadraticCurveTo(125,291,164,286);c.stroke();
  for(let x=0;x<192;x+=2){c.fillStyle=x%6?'#170e0a15':'#e1cdb214';c.fillRect(x,0,1,320);}
  for(let y=0;y<320;y+=3){c.fillStyle='#d4c6a913';c.fillRect(0,y,192,1);}
  grain(c,13);return texture(c);
 }
 function fanlight(){
  const c=surface(384,144);c.translate(192,141);c.scale(1,.72);
  c.save();c.beginPath();c.arc(0,0,186,Math.PI,2*Math.PI);c.clip();
  const glass=['#668a81','#b79a6b','#687e80','#937d60'];
  for(let i=0;i<12;i++){
   const a=Math.PI+i*Math.PI/12;
   c.fillStyle=glass[Math.min(i,11-i)%4];c.beginPath();c.moveTo(0,0);c.arc(0,0,188,a,a+Math.PI/12);c.closePath();c.fill();
  }
  c.strokeStyle='#343b38';c.lineWidth=4;
  for(let i=0;i<=12;i++){
   const a=Math.PI+i*Math.PI/12;c.beginPath();c.moveTo(41*Math.cos(a),41*Math.sin(a));c.lineTo(187*Math.cos(a),187*Math.sin(a));c.stroke();
  }
  for(const r of [42,105,180]){c.beginPath();c.arc(0,0,r,Math.PI,2*Math.PI);c.stroke();}
  c.fillStyle='#d8b777';c.beginPath();c.arc(0,0,38,Math.PI,2*Math.PI);c.fill();
  c.restore();grain(c,18);return texture(c);
 }
 function fanlightCast(glass){
  const c=surface(256,256);
  c.filter='blur(3px)';
  c.drawImage(glass.image,14,12,228,231);
  c.filter='none';
  // Light from the curved panes loses its definition toward the sill.
  const fade=c.createLinearGradient(0,25,0,249);
  fade.addColorStop(0,'#0008');fade.addColorStop(.5,'#000e');fade.addColorStop(1,'#0000');
  c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,256,256);
  return texture(c);
 }
 function gateSign(){
  const c=surface(512,112);c.fillStyle='#223a38';c.fillRect(0,0,512,112);
  c.strokeStyle='#c8b482';c.lineWidth=3;c.strokeRect(5,5,502,102);c.lineWidth=1;c.strokeRect(11,11,490,90);
  c.fillStyle='#f1ddb0';c.font='bold 59px "Songti SC",serif';c.textAlign='center';c.textBaseline='middle';
  ['钟','楼','出','口'].forEach((s,i)=>c.fillText(s,139+i*78,60));
  for(const x of [32,480])for(const y of [28,84]){c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();}
  grain(c,8);return texture(c);
 }
 function bootSole(){
  const c=surface(80,144);
  const sole=new Path2D('M37 6 C59 4 70 21 67 48 Q64 68 48 81 Q42 91 43 98 L24 98 Q16 80 13 59 C6 35 13 10 37 6 Z M24 105 Q35 102 48 105 L53 127 Q50 139 29 138 Q17 137 17 127 Z');
  c.fillStyle='#d1c1a5';c.fill(sole);c.clip(sole);
  c.globalCompositeOperation='destination-out';c.lineWidth=3.8;
  for(let y=17;y<141;y+=13){
   c.beginPath();c.moveTo(5,y-7);c.lineTo(36,y+2);c.lineTo(70,y-11);c.stroke();
  }
  c.fillRect(34,23,2.5,109);
  for(let i=0;i<38;i++)c.fillRect((i*43)%73,(i*59)%137,2+i%3,1.5);
  return texture(c);
 }
 function wetStone(){
  const c=surface(256);c.fillStyle='#d8d8d8';c.fillRect(0,0,256,256);
  // Wrap each patch over the edges so neighbouring ground tiles join.
  for(let i=0;i<42;i++){
   const x=random()*256,y=random()*256,r=8+random()*29;
   for(const ox of [-256,0,256])for(const oy of [-256,0,256]){
    const px=x+ox,py=y+oy,g=c.createRadialGradient(px,py,0,px,py,r);
    g.addColorStop(0,'rgba(65,65,65,.85)');g.addColorStop(1,'rgba(65,65,65,0)');
    c.fillStyle=g;c.fillRect(px-r,py-r,2*r,2*r);
   }
  }
  return texture(c,false);
 }
 function clockFace(hudDial,material) {
  const c=surface(256);c.translate(128,128);
  const patina=c.createRadialGradient(-30,-35,8,0,0,126);patina.addColorStop(0,'#dccba0');patina.addColorStop(.82,'#bbab86');patina.addColorStop(1,'#857351');
  c.fillStyle=patina;c.fillRect(-128,-128,256,256);
  for(const radius of [121,114,92,72,68]){c.strokeStyle='#645c45';c.lineWidth=radius===114?3:1;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();}
  for(let i=0;i<60;i++){c.save();c.rotate(i*Math.PI/30);c.fillStyle='#413e32';c.fillRect(-1,-110,i%5?1.4:3,i%5?5:10);c.restore();}
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  c.fillStyle='#393c32';c.font='bold 21px Georgia';c.textAlign='center';c.textBaseline='middle';
  numerals.forEach((s,i)=>{const a=i*Math.PI/6;c.fillText(s,85*Math.sin(a),-85*Math.cos(a));});
  if(hudDial)hudDial.getContext('2d').drawImage(c.canvas,0,0,hudDial.width,hudDial.height);
  grain(c,10);material.map=texture(c);material.emissiveMap=material.map;
  const hands={value:new THREE.Vector4()},sweep={value:new THREE.Vector3()};
  material.onBeforeCompile=shader=>{
   shader.uniforms.clockHands=hands;shader.uniforms.clockSecond=sweep;
   shader.fragmentShader='uniform vec4 clockHands;\nuniform vec3 clockSecond;\n'+shader.fragmentShader
    .replace('#include <common>',`#include <common>
     float clockHand(vec2 p,vec2 axis,float reach,float tail,float base,float aa){
      float along=dot(p,axis);
      float side=abs(dot(p,vec2(axis.y,-axis.x)));
      float width=base*(1.-max(along/reach,-along/tail));
      return (1.-smoothstep(width-aa,width+aa,side))*smoothstep(-tail-aa,-tail+aa,along)*(1.-smoothstep(reach-aa,reach+aa,along));
     }`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     vec2 dial=vMapUv-.5;
     float aa=max(.001,max(fwidth(dial.x),fwidth(dial.y))*.55);
     float hand=max(clockHand(dial,clockHands.xy,.217,.047,.021,aa),clockHand(dial,clockHands.zw,.307,.054,.012,aa));
     float second=clockHand(dial,clockSecond.xy,.393,.072,.006,aa)*clockSecond.z*(1.-smoothstep(.008,.022,aa));
     float hub=1.-smoothstep(.024-aa,.024+aa,length(dial));
     vec3 ink=mix(vec3(1.),vec3(.049,.095,.084),hand);
     ink=mix(ink,vec3(.39,.10,.047),second);
     ink=mix(ink,vec3(.52,.34,.16),hub);
     diffuseColor.rgb*=ink;totalEmissiveRadiance*=ink;`);
  };
  return function setTime(elapsed,quiet){
   const minutes=8+elapsed/60,hour=(10+minutes/60)*Math.PI/6,minute=minutes*Math.PI/30;
   hands.value.set(Math.sin(hour),Math.cos(hour),Math.sin(minute),Math.cos(minute));
   const second=elapsed*Math.PI/30;sweep.value.set(Math.sin(second),Math.cos(second),quiet?0:1);
  };
 }
 function sky() {
  const w=1024,h=512,c=surface(w,h),g=c.createLinearGradient(0,0,0,h);
  for(const [pos,col] of [[0,'#0b1928'],[.29,'#233a4a'],[.47,'#334750'],[.52,'#26363d'],[.65,'#17252c'],[1,'#101b21']])g.addColorStop(pos,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<430;i++){c.fillStyle='rgba(211,223,211,'+(.12+random()*.45)+')';c.fillRect(random()*w,random()*h*.40,random()<.12?1.7:1,.8);}
  for(let i=0;i<95;i++){const x=random()*w,y=(.19+random()*.30)*h,r=27+random()*79;
   for(const shift of [-w,0,w]){c.save();c.translate(x+shift,y);c.scale(1,.08+((i%7)/130));const mist=c.createRadialGradient(0,0,0,0,0,r);mist.addColorStop(0,'#78928d20');mist.addColorStop(1,'#78928d00');c.fillStyle=mist;c.fillRect(-r,-r,r*2,r*2);c.restore();}
  }
  const map=texture(c);map.mapping=T.EquirectangularReflectionMapping;return map;
 }
 return {ready:()=>Promise.all(masonryLoads),masonry,ivy,clockFace,sky,patina,lanternPanes,lampPlate,softGlow,cutStone,gateSign,gateSeal,bellInlay,junctionGrate,sealCourse,wetStone,bootSole,hangingStandard,fanlight,fanlightCast};
})();

// Fade solid silhouettes and their shadows with the same screen-door coverage.
// The remaining pixels still write depth, so the far side never bleeds through.
function courtyardCoverageMaterial(mat,coverage){
 const prepare=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'|coverage';
 mat.onBeforeCompile=function(shader,renderer){
  prepare.call(this,shader,renderer);
  shader.uniforms.courtCoverage=coverage;
  shader.fragmentShader='uniform float courtCoverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(courtCoverage<1.){
    vec2 pixel=floor(gl_FragCoord.xy);
    float threshold=fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))));
    if(threshold>=courtCoverage)discard;
   }`);
 };
 return mat;
}
