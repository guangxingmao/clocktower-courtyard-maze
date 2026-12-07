'use strict';
const courtAudio=(()=>{
 let ctx,master,noise,guardFilter,guardBus,heartBus,heartDuck,muted=false;
 let nextTick=0,lastMix=-1,lastWarning=-10;
 let musicBus,scoreBuffer,scoreSource,scoreLoad,scoreWanted=false,lastMusicLevel=-1,scoreOffset=0;
 let guardPosition,guardBalance,reflectionLevel;
 let playerBreath=null,nextBreath=0;
 const chaseVoices=new Set();
 const takes={},takeIndex={};
 function gainBus(level,output){
  const node=ctx.createGain();node.gain.value=level;node.connect(output);return node;
 }
 function connect(){
  try{
   if(!ctx){
    ctx=new AudioContext();
    master=ctx.createGain();master.gain.value=muted?0:.78;
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-9;limiter.knee.value=12;limiter.ratio.value=5;
    limiter.attack.value=.004;limiter.release.value=.16;
    master.connect(limiter);limiter.connect(gainBus(.60,ctx.destination));
    // Keep the close, dry valve sounds above the deep rumble of the stone floor.
    const heartBody=ctx.createBiquadFilter();heartBody.type='lowshelf';
    heartBody.frequency.value=125;heartBody.gain.value=-7;heartBody.connect(master);
    heartDuck=gainBus(1,heartBody);heartBus=gainBus(1,heartDuck);
    musicBus=gainBus(0,master);
    guardBus=gainBus(1,master);
    guardFilter=ctx.createBiquadFilter();guardFilter.type='lowpass';
    guardFilter.frequency.value=1900;guardFilter.Q.value=.55;
    // Keep the listener fixed. The source bearing is already relative to the camera.
    guardPosition=ctx.createPanner();guardPosition.panningModel='HRTF';
    guardPosition.rolloffFactor=0;guardPosition.positionZ.value=-1;
    guardBalance=ctx.createStereoPanner();
    guardFilter.connect(guardPosition);guardPosition.connect(guardBalance);guardBalance.connect(guardBus);
    // Two quiet stone-wall reflections follow the same footfall and stop at the guard bus.
    reflectionLevel=gainBus(0,guardBus);
    for(const [delay,pan,gain] of [[.036,-.66,.65],[.071,.60,.43]]){
     const tap=ctx.createDelay(.1),damping=ctx.createBiquadFilter(),side=ctx.createStereoPanner();
     tap.delayTime.value=delay;damping.type='lowpass';damping.frequency.value=1320;
     side.pan.value=pan;guardFilter.connect(tap);tap.connect(damping);damping.connect(side);
     side.connect(gainBus(gain,reflectionLevel));
    }
   }
  }catch{}
 }
 function audioBytes(encoded){
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
  else{
   const raw=atob(encoded);bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  }
  return bytes;
 }
 function decodeTake(encoded){
  const bytes=audioBytes(encoded);
  const pcm=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const buffer=new AudioBuffer({numberOfChannels:1,length:bytes.length/2,sampleRate:24000});
  const channel=buffer.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=pcm.getInt16(i*2,true)/32768;
  return buffer;
 }
 function musicPlaying(active){
  scoreWanted=active;
  if(!musicBus||!scoreBuffer)return;
  const now=ctx.currentTime;
  if(active&&!scoreSource){
   const source=ctx.createBufferSource(),fade=gainBus(0,musicBus);
   source.buffer=scoreBuffer;source.loop=true;
   source.connect(fade);source.onended=()=>{source.disconnect();fade.disconnect();};
   const offset=scoreOffset;
   scoreSource={source,fade,startedAt:now,offset};
   if(lastMusicLevel<0)lastMusicLevel=.30;
   musicBus.gain.setTargetAtTime(lastMusicLevel,now,.25);
   fade.gain.setTargetAtTime(1,now,.22);source.start(now,offset);
  }else if(!active&&scoreSource){
   const {source,fade,startedAt,offset}=scoreSource;scoreSource=null;
   scoreOffset=(offset+now-startedAt)%scoreBuffer.duration;
   fade.gain.setTargetAtTime(0,now,.085);source.stop(now+.55);
  }
 }
 function rewindMusic(){scoreOffset=0;lastMusicLevel=-1;}
 async function prepareFoley(){
  try{
   // Decode at the recorded rate so each indexed take keeps its exact attack and duration.
   const decoder=new OfflineAudioContext(1,1,24000);
   const atlas=await decoder.decodeAudioData(audioBytes(guardFoleyAtlas).buffer);
   const pcm=atlas.getChannelData(0);
   for(const [kind,clips] of Object.entries(guardFoleyClips)){
    takeIndex[kind]=0;
    takes[kind]=clips.map(([start,length])=>{
     if(start+length>pcm.length)throw Error('Incomplete foley atlas');
     const buffer=new AudioBuffer({numberOfChannels:1,length,sampleRate:24000});
     buffer.copyToChannel(pcm.subarray(start,start+length),0);return buffer;
    });
   }
  }catch{
   // The original PCM takes can also play on devices without a native FLAC decoder.
   await courtyardPreload.loadScripts([{href:new URL('assets/guard-foley.js',document.baseURI).href}]);
   for(const [kind,clips] of Object.entries(guardFoley)){
    takeIndex[kind]=0;takes[kind]=clips.map(decodeTake);
   }
  }
 }
 function prepare(){
  // Build the graph silently. The first gesture only unlocks playback.
  connect();
  if(noise||typeof AudioBuffer==='undefined')return scoreLoad;
  if(ctx){
   scoreLoad=ctx.decodeAudioData(audioBytes(courtyardScore).buffer).then(buffer=>{
    scoreBuffer=buffer;if(scoreWanted)musicPlaying(true);
   }).catch(err=>console.warn('庭院配乐解码失败',err));
  }
  scoreLoad=Promise.all([scoreLoad,prepareFoley()]);
  const rate=ctx?.sampleRate||48000;
  noise=new AudioBuffer({numberOfChannels:1,length:rate*2,sampleRate:rate});
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  return scoreLoad;
 }
 function wake(){
  if(!noise)return;
  if(!ctx)connect();
  if(ctx&&(ctx.state==='suspended'||ctx.state==='interrupted'))ctx.resume().catch(()=>{});
 }
 function setMuted(value){
  muted=value;
  if(master)master.gain.setTargetAtTime(value?0:.78,ctx.currentTime,.025);
 }
 function voice(source,tail,at,duration,level,pan,attack=.014,out=master){
  const env=ctx.createGain(),stereo=out===guardFilter?null:ctx.createStereoPanner();
  env.gain.setValueAtTime(.00001,at);
  env.gain.exponentialRampToValueAtTime(Math.max(.0001,level),at+Math.min(attack,duration*.55));
  env.gain.exponentialRampToValueAtTime(.00001,at+duration);
  tail.connect(env);
  if(stereo){stereo.pan.value=pan;env.connect(stereo);stereo.connect(out);}
  else env.connect(out);
  if(out===guardFilter)chaseVoices.add(source);
  source.onended=()=>{chaseVoices.delete(source);source.disconnect();tail.disconnect();env.disconnect();stereo?.disconnect();};
  if(source.buffer)source.start(at,Math.random()*Math.max(0,source.buffer.duration-duration-.03));
  else source.start(at);
  source.stop(at+duration+.01);
 }
 function tone(from,to,volume,duration,delay=0,pan=0,type='sine',out=master,attack=.014){
  if(!ctx||muted)return;
  const osc=ctx.createOscillator(),at=ctx.currentTime+delay;
  osc.type=type;osc.frequency.setValueAtTime(from,at);osc.frequency.exponentialRampToValueAtTime(to,at+duration);
  voice(osc,osc,at,duration,volume,pan,attack,out);
 }
 function rustle(hz,volume,duration,pan=0,attack=.014,out=master,delay=0){
  if(!ctx||muted)return;
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();src.buffer=noise;
  filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.72;src.connect(filter);
  voice(src,filter,ctx.currentTime+delay,duration,volume,pan,attack,out);
 }
 function playTake(kind,volume,rate,delay=0,out=guardFilter){
  if(!ctx||muted||ctx.state!=='running')return;
  const pool=takes[kind],src=ctx.createBufferSource();
  src.buffer=pool[takeIndex[kind]++%pool.length];
  src.playbackRate.value=rate;
  // Each recording already has its own attack and tail. Preserve its natural envelope.
  const trim=gainBus(volume,out);src.connect(trim);
  if(out===guardFilter||out===heartBus)chaseVoices.add(src);
  src.onended=()=>{
   chaseVoices.delete(src);src.disconnect();trim.disconnect();
   if(playerBreath?.src===src)playerBreath=null;
  };
  src.start(ctx.currentTime+delay);
  return {src,trim};
 }
 function step(heavy,gain,pan){
  const variance=.95+Math.random()*.10;
  if(!heavy){
   playTake('sole',.15*gain,variance,0,master);
   return;
  }
  // Slab impact, ground resonance and settling chips share the animated foot contact.
  const weightedStep=takeIndex.stomp%2===0;
  const impact=playTake('stomp',(weightedStep?1.54:1.40)*gain,.96+(variance-1)*.7);
  if(impact){
   // Briefly make room for contact; restore the pulse between planted feet.
   const now=ctx.currentTime;
   heartDuck.gain.cancelScheduledValues(now);
   heartDuck.gain.setTargetAtTime(1-.48*gain*gain,now,.008);
   heartDuck.gain.setTargetAtTime(1,now+.085,.043);
  }
 }
 const breaths={
  keeper:{take:'breathKeeper',spacing:2.42},
  maker:{take:'breathMaker',spacing:2.16},
  apprentice:{take:'breathApprentice',spacing:1.62}
 };
 function updatePlayerBreath(stamina,role){
  const fatigue=1-stamina;
  if(!ctx||muted||ctx.state!=='running'||fatigue<.45||playerBreath||ctx.currentTime<nextBreath)return;
  const profile=breaths[role];
  playerBreath=playTake(profile.take,.10+.33*fatigue,.96+.08*fatigue,0,master);
  nextBreath=ctx.currentTime+profile.spacing+.85*(.55-fatigue)+Math.random()*.13;
 }
 function resetPlayerBreath(){
  nextBreath=0;
  if(!playerBreath)return;
  playerBreath.trim.gain.setTargetAtTime(0,ctx.currentTime,.018);
  playerBreath.src.stop(ctx.currentTime+.08);playerBreath=null;
 }
 function heartbeat(threat,secondAt){
  if(!ctx||muted||ctx.state!=='running')return;
  // Use paired stethoscope takes. Schedule the second sound separately as the pulse accelerates.
  const level=.55+.30*threat,rate=1.05+.05*threat;
  const now=ctx.currentTime;
  heartBus.gain.cancelScheduledValues(now);heartBus.gain.setTargetAtTime(1,now,.008);
  playTake('lub',level,rate,0,heartBus);
  playTake('dub',level*.79,rate,secondAt,heartBus);
 }
 function pursuit(distance,clear,towerDistance,towerPan,bearing=0){
  if(!ctx||muted||ctx.state!=='running')return;
  const now=ctx.currentTime,elapsed=now-lastMix;
  if(elapsed<.065)return;
  lastMix=now;
  if(scoreSource){
   const proximity=Math.max(0,Math.min(1,(32-distance)/24));
   const level=.30*Math.pow(.25,proximity);
   if(Math.abs(level-lastMusicLevel)>.002){
    musicBus.gain.setTargetAtTime(level,now,level<lastMusicLevel?.23:.85);
    lastMusicLevel=level;
   }
  }
  const lateral=Math.sin(bearing);
  guardPosition.positionX.setTargetAtTime(lateral,now,.035);
  // Reinforce the heel's lateral cue on speakers; HRTF carries the front/back difference.
  guardBalance.pan.setTargetAtTime(.25*lateral,now,.035);
  guardPosition.positionZ.setTargetAtTime(-Math.cos(bearing),now,.035);
  reflectionLevel.gain.setTargetAtTime(clear?.08:.15,now,.18);
  guardFilter.frequency.setTargetAtTime(clear?6600:2450,now,clear?.10:.20);
  guardBus.gain.setTargetAtTime(Number(Number.isFinite(distance)),now,.08);
  if(distance>=48&&towerDistance<10&&now+.09>=nextTick){
   const near=1-towerDistance/10,level=.043*near;
   rustle(490,level,.031,towerPan,.004,master,.01);
   rustle(370,level*.78,.033,towerPan,.005,master,.49);
   nextTick=now+1;
  }
 }
 function windup(){
  if(!ctx||muted)return;
  const now=ctx.currentTime;
  if(now-lastWarning<1.9)return;
  lastWarning=now;
  // The damped armour knock comes from the guard's position at the start of the grab.
  playTake('mail',.40,.86);
  playTake('mail',.23,.74,.13);
 }
 function quietChase(){
  nextTick=0;lastMix=-1;lastWarning=-10;
  if(!ctx)return;
  const now=ctx.currentTime;
  for(const source of chaseVoices)source.stop(now+.10);
  chaseVoices.clear();
  heartBus.gain.cancelScheduledValues(now);heartBus.gain.setTargetAtTime(0,now,.015);
  heartDuck.gain.cancelScheduledValues(now);heartDuck.gain.setValueAtTime(1,now);
  guardBus.gain.setTargetAtTime(0,now,.035);
 }
 function bell(level=1,pan=0){
  tone(175,174,.31*level,1.9,0,pan);
  tone(414,410,.11*level,1.12,0,pan);
  tone(521,515,.065*level,.66,0,pan);
 }
 function cue(id){
  switch(id){
   case '箱':
    tone(780,360,.13,.045,0,0,'triangle');rustle(470,.11,.07);
    tone(145,94,.14,.12,.09,0,'triangle');
    tone(622,621,.095,.28,.32);tone(932,930,.052,.32,.37);break;
   case '冰封':rustle(4300,.31,.29);tone(1850,1060,.12,.40);tone(2440,1720,.06,.33,.065);break;
   case '穿墙':rustle(470,.34,.34);tone(260,64,.20,.34,0,0,'triangle');break;
   case '引路':tone(620,620,.14,.24);tone(930,930,.12,.35,.13);break;
   case '逃出':bell();break;
   case '抓住':tone(122,48,.65,.25,0,0,'triangle');tone(228,92,.22,.15,.016);playTake('mail',.42,.87,.028,master);break;
   case '结束':
    tone(390,210,.09,.055,0,0,'triangle');
    tone(146,145,.26,1.65,.62);tone(351,347,.085,.93,.62);break;
  }
 }
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else wake();});
 return {prepare,wake,musicPlaying,rewindMusic,setMuted,step,updatePlayerBreath,resetPlayerBreath,heartbeat,bell,cue,pursuit,quietChase,windup};
})();
