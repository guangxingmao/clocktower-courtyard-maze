// The sleeping guard stands inside the mist. All three surfaces respect the courtyard depth buffer.
function createSleepingBeacon(){
 const T=THREE,height=38;
 const uniforms={strength:{value:1},drift:{value:0},secondsLeft:{value:5}};
 const surface={uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  side:T.DoubleSide,forceSinglePass:true};
 const geometry=new T.PlaneGeometry(1,height,1,8).translate(0,height/2,0);
 const vertices=geometry.attributes.position;
 // Fit the transparent sheet to the flaring plume to avoid shading empty space near the player.
 for(let i=0;i<vertices.count;i++){
  const h=vertices.getY(i)/height;
  vertices.setX(i,vertices.getX(i)*(2.8+6.8*Math.sqrt(h)));
 }
 const mist=new T.ShaderMaterial({...surface,
  vertexShader:`varying vec2 local;
   void main(){
    local=position.xy;
    vec3 across=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
    vec3 p=modelMatrix[3].xyz+across*position.x+vec3(0.,position.y,0.);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec2 local;
   uniform float strength,drift;
   float falloff(float x){return exp2(-x*x);}
   void main(){
    float x=local.x,y=local.y,h=y/38.;
    float spread=.48+1.94*sqrt(h);
    float bend=sin(y*.48-drift*.72)+.48*sin(y*.93-drift);
    float t=(x-.12*spread*bend)/spread;
    float fold=sin(y*.64-drift+.65*sin(y*.28+drift*.3));
    float vapor=falloff(t*1.8)*(.74+.26*fold)*(.78+.22*cos(y*.97-drift*.8+t*4.));
    float silk=falloff((t-.34*fold)*6.)+.62*falloff((t+.39*sin(y*.42-drift+.8))*8.);
    float core=falloff((x-.045*bend)/(.095+.16*sqrt(h)));
    float foot=exp2(-y*1.65)*falloff(x/.44);

    // A few rising motes near the source. Derivative filtering softens subpixel specks at distance.
    vec2 grid=vec2(x*2.4,y*1.6-drift*.85);
    vec2 id=floor(grid);
    float seed=fract(52.9829189*fract(dot(id,vec2(.06711056,.00583715))));
    vec2 dotOffset=fract(grid)-(.2+.6*fract(seed*vec2(29.3,63.7)));
    float radius=length(dotOffset),aa=max(.012,fwidth(radius));
    float dust=(1.-smoothstep(.045,.045+aa,radius))*min(1.,.07/aa)
      *smoothstep(.76,.98,seed)*falloff(t*1.6)*(1.-smoothstep(3.,9.,y));

    // When the bell rings the source closes first, leaving the upper mist briefly suspended.
    float release=smoothstep(-.24,.06,h-(1.-strength)*1.22);
    float envelope=smoothstep(0.,.22,y)*(1.-smoothstep(.55,1.,h))*release;
    vec3 light=vec3(.15,.26,.32)*vapor+vec3(.26,.38,.44)*silk
              +vec3(.45,.50,.53)*core+vec3(.44,.33,.22)*(foot+dust*.8);
    gl_FragColor=vec4(light*(.23+.77*smoothstep(1.8,6.5,y)),envelope*strength);
   }`
 });
 const column=new T.Mesh(geometry,mist);
 column.name='Sleeping guard beacon';
 // The envelope starts at the dial's inner circumference; its two sides remain visible around the armour.
 const mantle=new T.Mesh(new T.CylinderGeometry(.80,1.25,6.4,48,1,true),new T.ShaderMaterial({
  ...surface,side:T.FrontSide,
  vertexShader:`varying vec2 tubeUv;varying float facing;
   void main(){
    tubeUv=uv;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    facing=dot(normalMatrix*normal,normalize(-eye.xyz));
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying vec2 tubeUv;varying float facing;
   uniform float strength,drift;
   void main(){
    float h=tubeUv.y,a=tubeUv.x*6.2831853;
    float twist=a+.42*sin(h*4.-drift*.28)+h*.85;
    float folds=.5+.5*cos(5.*twist);
    float threads=pow(folds,5.)*(.6+.4*cos(3.*a+h*11.-drift));
    float rim=exp2(-h*42.);
    float alpha=(.085+.30*threads+.23*rim)*(1.-smoothstep(.51,1.,h));
    alpha*=smoothstep(0.,.56,facing);
    gl_FragColor=vec4(mix(vec3(.39,.70,.83),vec3(.83,.80,.63),rim),alpha*strength*strength);
   }`
 }));
 mantle.position.y=3.2;column.add(mantle);
 const dial=new T.Mesh(new T.PlaneGeometry(3.65,3.65),new T.ShaderMaterial({...surface,
  vertexShader:`varying vec2 dialUv;
   void main(){dialUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 dialUv;
   uniform float strength,drift,secondsLeft;
   void main(){
    float r=length(dialUv),bearing=atan(dialUv.y,dialUv.x),angle=bearing+drift*.06;
    float aa=max(.002,fwidth(r));
    float rim=1.-smoothstep(.008,.008+aa,abs(r-.78));
    float inner=1.-smoothstep(.006,.006+aa,abs(r-.55));
    float notch=abs(sin(angle*12.))*r;
    float ticks=(1.-smoothstep(.018,.018+aa*9.,notch))*smoothstep(.59,.63,r)*(1.-smoothstep(.72,.76,r));
    float haze=exp2(-26.*(r-.68)*(r-.68));
    // Five fixed brass arcs unwind by the second as the moving inner dial runs down.
    float sector=fract(bearing/6.2831853+.25)*5.;
    float cut=1.-smoothstep(.424,.485,abs(fract(sector)-.5));
    float track=1.-smoothstep(.018,.018+aa,abs(r-.89));
    float lit=smoothstep(0.,.24,secondsLeft-floor(sector));
    float engraving=track*cut*(.07+.75*lit);
    float ink=rim*.68+inner*.32+ticks*.54+haze*.09+engraving;
    gl_FragColor=vec4(1.,.72,.37,ink*strength*strength);
   }`
 }));
 dial.rotation.x=-Math.PI/2;
 column.add(dial);
 return column;
}
