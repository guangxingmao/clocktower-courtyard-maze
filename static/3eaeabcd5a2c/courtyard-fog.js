// Integrate the illuminated mist only along the sightline up to the visible surface.
// A wall in front of a lantern therefore cuts off its glow, including in tight camera views.
function createCourtyardFog(count,skyMap,skyIntensity){
 const linked=new WeakSet(),pools={value:Array.from({length:count},()=>new THREE.Vector4())};
 const drift={value:0},runner={value:new THREE.Vector2()};
 const clarity={value:0};
 const uniforms={mistClarity:clarity,mistPools:pools,mistDrift:drift,mistRunner:runner,mistSky:{value:skyMap},skyStrength:{value:skyIntensity}};
 // The same ray must see the same distant air on either side of a wall silhouette.
 // Compose in the target colour space, at the same stage as Three's standard fog.
 const atmosphere=`
  uniform float mistDrift,skyStrength,mistClarity;
  uniform vec2 mistRunner;uniform vec4 mistPools[${count}];uniform sampler2D mistSky;
  vec3 distantAir(vec3 ray){
   float opening=smoothstep(.12,.47,ray.y);
   if(opening<=0.)return fogColor;
   vec3 sky=texture2D(mistSky,equirectUv(ray)).rgb*skyStrength;
   return mix(fogColor,linearToOutputTexel(vec4(sky,1.)).rgb,opening);
  }
  vec3 lampMist(vec3 color,vec3 ray,float travel){
   float lit=0.;
   for(int i=0;i<${count};i++){
    vec4 pool=mistPools[i];vec3 invRadius=vec3(.90,1./max(.25,pool.y),.90);
    vec3 a=(cameraPosition-pool.xyz)*invRadius,b=ray*invRadius;
    float bb=dot(b,b),mid=-dot(a,b)/bb;
    vec3 closest=a+b*mid;float chord=1.-dot(closest,closest);
    if(chord<=0.||pool.w<=0.)continue;
    float halfSpan=sqrt(chord/bb);
    float entry=max(0.,mid-halfSpan),leave=min(travel,mid+halfSpan);
    if(leave<=entry)continue;
    float span=leave-entry;
    vec3 samplePoint=a+b*((entry+leave)*.5);
    // Exact integral for a quadratic density, also when clipped by a foreground object.
    float mass=span*max(0.,1.-dot(samplePoint,samplePoint)-bb*span*span/12.);
    float driftBand=sin(dot(samplePoint,vec3(2.4,5.,1.7))+mistDrift);
    lit+=mass*(.93+.12*driftBand)*pool.w*(1.-smoothstep(fogNear,fogFar,entry));
   }
   return mix(color,vec3(.91,.64,.36),1.-exp(-.32*lit*(1.-mistClarity)));
  }`;
 // A far-depth triangle shades only the sky left uncovered by opaque geometry.
 const skyMaterial=new THREE.ShaderMaterial({
  fog:true,depthWrite:false,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),...uniforms},
  vertexShader:`varying vec3 mistRay;
   void main(){
    vec3 eye=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
    mistRay=transpose(mat3(viewMatrix))*eye;
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:`#include <common>
   #include <fog_pars_fragment>
   varying vec3 mistRay;
   ${atmosphere}
   void main(){vec3 ray=normalize(mistRay);gl_FragColor=vec4(lampMist(distantAir(ray),ray,fogFar+4.),1.);}`
 });
 const triangle=new THREE.BufferGeometry();
 triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const sky=new THREE.Mesh(triangle,skyMaterial);sky.name='Courtyard sky';sky.frustumCulled=false;sky.renderOrder=10000;
 function setLamp(i,site,level){
  const pool=pools.value[i];
  if(!site){pool.w=0;return;}
  pool.set(site.x+site.nx*.54,site.height*.65,site.z+site.nz*.54,level);
 }
 function bind(root){
  root.traverse(o=>{
   if(!o.isMesh)return;
   for(const mat of [].concat(o.material)){
    if(linked.has(mat)||!mat.isMeshStandardMaterial)continue;
    linked.add(mat);
    const prepare=mat.onBeforeCompile,baseKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>baseKey+'|courtyard-mist';
    mat.onBeforeCompile=function(s,r){
     prepare.call(this,s,r);
     Object.assign(s.uniforms,uniforms);
     s.vertexShader='varying vec3 mistRay;\n'+s.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      mistRay=transpose(mat3(viewMatrix))*mvPosition.xyz;`);
     s.fragmentShader=s.fragmentShader.replace('#include <fog_pars_fragment>',`
      #include <fog_pars_fragment>
      varying vec3 mistRay;
      #ifdef USE_FOG
      ${atmosphere}
      #endif`);
     // An opaque stone beyond full mist has exactly the sky's colour. Keep its
     // depth so the distant beam still disappears correctly behind the wall.
     s.fragmentShader=s.fragmentShader.replace('#include <alphahash_fragment>',`#include <alphahash_fragment>
      #if defined(USE_FOG) && defined(USE_INSTANCING) && defined(OPAQUE)
       vec2 fromRunner=cameraPosition.xz+mistRay.xz-mistRunner;
       float cutoff=mistClarity>0.?20.:9.5;
       if(dot(fromRunner,fromRunner)>=cutoff*cutoff){
        float travel=max(length(mistRay),.001);
        vec3 ray=mistRay/travel;
        gl_FragColor=vec4(lampMist(distantAir(ray),ray,travel),1.);
        #include <dithering_fragment>
        return;
       }
      #endif`);
     s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef USE_FOG
       float travel=max(length(mistRay),.001);
       vec3 ray=mistRay/travel,hit=cameraPosition+mistRay;
       float low=1.-smoothstep(.15,1.85,hit.y);
       float folds=.5+.5*sin(hit.x*1.21+hit.z*.76+mistDrift+.8*sin(hit.z*1.6-mistDrift*.49));
       float veil=(.10+.25*low*(.35+.65*folds))*(1.-exp(-travel*.58));
       // Keep the transition fixed in the maze when the shoulder camera retracts or turns.
       float rangeToRunner=length(hit.xz-mistRunner);
       float farFog=mix(smoothstep(.65,9.5,rangeToRunner),smoothstep(16.,20.,rangeToRunner),mistClarity);
       vec3 veiled=mix(gl_FragColor.rgb,fogColor,veil*(1.-mistClarity));
       gl_FragColor.rgb=lampMist(mix(veiled,distantAir(ray),farFog),ray,travel);
      #endif`);
    };
    mat.needsUpdate=true;
   }
  });
 }
 return {sky,setLamp,bind,setClarity(value){clarity.value=value;},centerOn(v){runner.value.set(v.x,v.z);},advance(dt){drift.value+=dt*.26;}};
}
