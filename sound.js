'use strict';

const LAB_SOUND=(()=>{
  let audio,master,noise,enabled=true;
  const active=new Set();
  function unlock(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return false;
    if(!audio){
      audio=new Context();
      master=audio.createGain();master.gain.value=enabled?.91:0;
      const compressor=audio.createDynamicsCompressor();
      compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=3;
      master.connect(compressor).connect(audio.destination);
      noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.52),audio.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return enabled;
  }
  function toggle(value){enabled=value;if(master)master.gain.value=enabled?.91:0}
  function release(source,end){
    active.add(source);
    source.onended=()=>active.delete(source);
    source.stop(end);
  }
  function tone(at,hz,end,volume,duration,type='sine',attack=.006){
    const src=audio.createOscillator(),gain=audio.createGain();
    src.type=type;
    src.frequency.setValueAtTime(hz,at);
    src.frequency.exponentialRampToValueAtTime(end,at+duration*.71);
    gain.gain.setValueAtTime(.0006,at);
    gain.gain.exponentialRampToValueAtTime(volume,at+attack);
    gain.gain.exponentialRampToValueAtTime(.0006,at+duration);
    src.connect(gain).connect(master);src.start(at);release(src,at+duration+.01);
  }
  function brush(at,hz,volume,duration,q=.73){
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    src.buffer=noise;
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
    gain.gain.setValueAtTime(volume,at);
    gain.gain.exponentialRampToValueAtTime(.0006,at+duration);
    src.connect(filter).connect(gain).connect(master);src.start(at);release(src,at+duration);
  }
  function play(key,offset=0){
    if(!audio||!enabled)return;
    const at=audio.currentTime+offset+.014;
    switch(key){
      case 'echo':
        tone(at,692,692,.28,.66);
        tone(at,1039,1037,.12,.59);
        tone(at,1518,1511,.076,.50);
        tone(at,2140,2130,.045,.31);
        break;
      case 'drum':
        tone(at,164,92,.53,.44,'triangle');
        tone(at,322,151,.21,.33);
        tone(at+.023,435,230,.16,.28,'triangle');
        brush(at,227,.31,.29);
        brush(at,840,.26,.092);
        break;
      case 'wood':
        tone(at,1198,1161,.42,.071,'triangle');
        tone(at,1991,1938,.20,.052);
        brush(at,2430,.26,.048,2);
        break;
      case 'strings':
        tone(at,392,392,.21,.42,'triangle');
        tone(at+.09,494,494,.19,.41,'triangle');
        tone(at+.18,659,659,.20,.42,'triangle');
        break;
      case 'step':
        brush(at,490,.055,.11);
        break;
      case 'heavy':
        tone(at,118,52,.28,.31,'triangle');
        tone(at,196,86,.12,.19);
        brush(at,347,.21,.19);
        break;
      case 'swish':
        brush(at,1320,.22,.21,.42);
        break;
      case 'clash':
        tone(at,990,795,.24,.21,'triangle');
        tone(at,1690,1530,.15,.13);
        brush(at,2320,.30,.15);
        break;
      case 'hurt':
        tone(at,168,77,.26,.24,'triangle');
        brush(at,440,.17,.14);
        break;
      case 'door':
        brush(at,265,.19,.39);
        tone(at,96,67,.16,.38,'triangle');
        tone(at+.12,170,102,.13,.31);
        break;
      case 'seal':
        tone(at,412,412,.15,.3);
        tone(at+.12,523,523,.17,.32);
        tone(at+.23,660,660,.14,.49);
        break;
      case 'thread':
        tone(at,110,220,.105,1.56,'sine',.26);
        for(const [i,n] of [247,330,392,494,660,784].entries()){
          tone(at+i*.215,n,n*1.023,.13,.61,'triangle',.085);
          tone(at+i*.215+.045,n*2,n*2.008,.034,.57,'sine',.046);
        }
        break;
      case 'thread-release':
        tone(at,143,54,.37,.64,'triangle',.022);
        brush(at,1560,.25,.47,.54);
        for(const [i,n] of [784,659,494,392].entries())tone(at+.07+i*.13,n,n*.993,.13,.64,'sine',.031);
        break;
    }
  }
  function stop(){
    for(const src of active){try{src.stop()}catch{}}
    active.clear();
  }
  return {unlock,toggle,play,stop};
})();
