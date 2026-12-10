'use strict';

(() => {
  const $=id=>document.getElementById(id);
  const panel=$('panel'),story=$('story'),canvas=$('maze-canvas'),overlay=$('room-objects'),hud=$('scene-hud');
  const U=LAB_UI,SOUND=LAB_SOUND,storeKey='edric-catacombs-1';
  const emptyPrefs={level:'easy',players:1,sound:true};
  let saved;try{saved=JSON.parse(localStorage.getItem(storeKey));}catch{}
  let prefs={...emptyPrefs,...saved?.prefs},state=LAB.migrate(saved?.run);
  let mode='home',modal='',work=null,battle=null,movie=null;
  let lastFrame=performance.now(),tabTime=Date.now(),nextMap=0,nextSave=0,foeGrace=0;
  let sceneText='',notice='',lastContext='',lastFoeNear=false,drag=null,lastPointer=-Infinity;
  const held=new Set(),pads=new Map(),objects=new Map(),puzzles=new Map();
  const view={hero:{x:26,y:21,facing:'down',travel:0,moving:false,vx:0,vy:0},foe:null,
    visible:new Map(),seen:new Set(),camX:26,camY:21,zoom:1,shake:0,focusRoom:null,cacheTimes:{},cinematic:null};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyDirs={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
  const dtMax=.070;
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  const ease=n=>{const t=clamp(n);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const b=U.btn;

  function save() {
    try{localStorage.setItem(storeKey,JSON.stringify({prefs,run:state}));}catch{}
  }
  function speak(text){$('live').textContent=text;}
  function trace(text){$('trail-text').textContent=text;}
  function displaySound(){
    SOUND.toggle(prefs.sound);
    $('sound-button').setAttribute('aria-pressed',String(prefs.sound));
    $('sound-label').textContent=prefs.sound?'Звук':'Без звука';
  }
  function clearMotion(){
    held.clear();pads.clear();
    view.hero.vx=0;view.hero.vy=0;view.hero.moving=false;
  }
  function home(){
    mode='home';closeMeta(false);clearMotion();SOUND.stop();
    $('expedition').hidden=true;$('landing').hidden=false;
    const actions=state?[
      b(state.finished?'epilogue':'resume',state.finished?'Посмотреть итог':'Продолжить','gold'),
      b('setup','Новый поход')
    ]:[b('setup','Начать квест','gold')];
    $('cover-actions').innerHTML=actions.join('');
  }
  function putMeta(kind,html){
    clearMotion();
    modal=kind;panel.innerHTML=html;panel.className='';
    if(!panel.open)panel.showModal();
  }
  function closeMeta(focus=true){
    if(modal==='guide'&&mode==='work'&&['shown','playing'].includes(work?.mode)){
      work.sequence++;work.mode='ready';work.sequenceIndex=-1;SOUND.stop();
    }
    modal='';
    if(panel.open)panel.close();
    if(focus&&mode!=='home')canvas.focus({preventScroll:true});
  }
  function resetView(foeIndex=0){
    const hero=view.hero;
    Object.assign(hero,{x:state.x,y:state.y,facing:state.facing,travel:0,vx:0,vy:0,moving:false});
    view.camX=state.x;view.camY=state.y;view.zoom=1;view.shake=0;view.focusRoom=null;view.cinematic=null;
    view.seen=new Set(state.seen);view.cacheTimes={};view.origin=null;
    const [x,y]=LAB.patrol[foeIndex];
    view.foe={x,y,facing:'left',travel:0,moving:false,mode:'patrol',routeIndex:foeIndex,
      trail:[],lastSeen:null,routeTime:0,seenTime:0,contact:0};
    lastContext='';lastFoeNear=false;nextMap=0;foeGrace=performance.now()+4200;
    look();
  }
  function showField(){
    closeMeta(false);$('landing').hidden=true;$('expedition').hidden=false;
    tabTime=Date.now();puzzles.clear();resetView();
  }
  function begin(form){
    const data=new FormData(form),players=Number(data.get('players')),level=String(data.get('level'));
    if(![1,2,3].includes(players)||!LAB.levels[level])return;
    if(state&&!state.finished&&!window.confirm('Начать новый поход? Текущий поход будет заменён.'))return;
    prefs={...prefs,players,level};
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    state=LAB.newRun(level,players,seed);
    work=null;battle=null;movie=null;notice='';sceneText='';
    save();resume();
  }
  function resume(){
    if(!state)return;
    mode='explore';showField();
    if(state.finished){ending();return}
    if(!state.intro){
      mode='wake';movie={kind:'wake',start:performance.now(),duration:2300};
      setHud('<span class="scene-cap">Зал пробуждения</span>');
    }
    paint();canvas.focus({preventScroll:true});
  }
  function awaken(){
    if(mode!=='wake')return;
    state.intro=true;movie=null;view.cinematic=null;mode='explore';save();
    sceneText='Ходы расходятся во все стороны. Сначала поищу снаряжение.';
    trace('Стрелки или WASD — движение. E — взаимодействие.');
    paint();canvas.focus({preventScroll:true});
  }
  function setHud(html=''){
    hud.hidden=!html;hud.innerHTML=html;
  }
  function setStory(html){
    const old=story.contains(document.activeElement)?document.activeElement:null;
    const act=old?.dataset.action,value=old?.dataset.value;
    story.innerHTML=html;
    if(act){
      const next=[...story.querySelectorAll('button[data-action]')].find(button=>button.dataset.action===act&&button.dataset.value===value);
      if(next&&!next.disabled)next.focus({preventScroll:true});
    }
  }
  function foeNearby(){
    const foe=view.foe;
    return !!foe&&!state.defeated&&LAB.gap(state.x,state.y,foe.x,foe.y)<3.05&&LAB.ray(state.x,state.y,foe.x,foe.y);
  }
  function interaction(){
    if(mode==='cache'&&work)return {action:'loot',id:work.place.id,label:work.place.id==='archive'?'Забрать оберег':'Забрать печать'};
    if(mode!=='explore')return null;
    const challenge=foeNearby()?{action:'challenge',id:null,label:'Вступить в бой'}:null;
    const place=LAB.nearby(state.x,state.y)??LAB.placeAt(state.x,state.y);
    if(!place||place.id==='center')return challenge;
    const atStation=LAB.gap(state.x,state.y,place.x,place.y)<1.70;
    if(atStation&&place.id==='exit')return {action:'gate',id:'exit',label:'Подойти к вратам'};
    if(challenge&&view.foe.mode==='hunt')return challenge;
    if(state.opened[place.id]&&!state.done[place.id]&&LAB.gap(state.x,state.y,place.loot.x,place.loot.y)<1.46)
      return {action:'loot',id:place.id,label:place.id==='archive'?'Забрать оберег':'Забрать печать'};
    if(!atStation)return challenge;
    if(place.skill){
      if(state.done[place.id])return challenge;
      if(state.opened[place.id])return {action:'cache-look',id:place.id,label:'Осмотреть тайник'};
      return {action:'start-work',id:place.id,label:place.id==='fresco'?'Осмотреть фрески':place.id==='seals'?'Осмотреть печати':
        place.id==='echo'?'Послушать отзвуки':place.id==='balance'?'Подойти к весам':place.id==='archive'?'Прочесть рельеф':'Осмотреть ключи'};
    }
    if(!state.gear[place.id])return {action:'find',id:place.id,label:place.id==='legend'?'Осмотреть гробницу':'Взять '+(place.id==='shield'?'щит':'меч')};
    return challenge;
  }
  function updateInteract(){
    const action=interaction(),btn=$('interact-button');
    btn.hidden=!action;
    if(action&&btn.dataset.label!==action.label){
      btn.dataset.label=action.label;btn.innerHTML='<kbd>E</kbd> '+action.label;
    }
  }
  function announceRoom(place){
    if(!place||place.id==='center'||state.done[place.id]||state.gear[place.id])return '';
    if(place.id==='exit')return 'За каменной дверью сквозит свет. Над замком пять гнёзд для печатей.';
    return place.intro;
  }
  function paint(){
    if(mode==='home')return;
    const at=LAB.placeAt(state.x,state.y);
    $('location').textContent=mode==='fight'||mode==='victory'?'Поединок с Минотавром':work&&['work','cache'].includes(mode)?work.place.title:at?.title||'Коридоры катакомб';
    $('map-card').hidden=['work','cache','arrival','fight','victory','defeat','finish'].includes(mode);
    $('field').classList.toggle('cinematic',['wake','arrival','victory','finish'].includes(mode));
    $('field').classList.toggle('room-focus',['work','cache','arrival','fight','victory','defeat','finish'].includes(mode));
    $('ledger').innerHTML=U.ledger(state);
    updateInteract();
    let html='';
    if(mode==='wake'){
      setHud('<span class="scene-cap">Зал пробуждения</span>');
      html=U.say('edric','<p>Помню свет над мостом Харвена. Теперь подо мной камень, на поясе пустые ножны, а внизу кто-то сотрясает стены.</p>',
        [b('awaken','Подняться','gold')]);
    }else if(mode==='work'){
      setHud(U.workHead(work));html=U.task(work);
    }else if(mode==='cache'){
      setHud('<span class="scene-cap">'+work.place.title+'</span>');
      html=U.say(U.who(work.place),'<p>'+ (work.place.id==='archive'?'Оберег хранителя светится в нише.':'Стенка отошла. За ней светится печать.')+'</p>',
        [b('loot',work.place.id==='archive'?'Забрать оберег':'Забрать печать','gold',work.place.id),b('stop-work','В коридор')]);
    }else if(mode==='arrival'){
      setHud('<span class="scene-cap">'+(movie.source==='gate'?'Врата рассвета':'Тяжёлые шаги')+'</span>');
      const text=movie.line==='0'?(movie.source==='gate'?'До выхода один шаг.':movie.source==='caught'?'Он настиг меня в коридоре.':'Минотавр сворачивает ко мне.'):
        movie.line==='1'?'Стены вздрогнули. Шаги за моей спиной.':'Топор касается камня.';
      html=U.say(movie.line==='2'?'foe':'edric','<p>'+text+'</p>');
    }else if(mode==='fight'||mode==='victory'){
      setHud(U.fightHead(battle));html=U.fight(battle,state);
    }else if(mode==='defeat'){
      setHud('<span class="scene-cap">Контрольная точка</span>');
      html=U.say('edric','<p>Я отступил в зал пробуждения. Снаряжение и собранные печати при мне. Можно вернуться к бою или продолжить поиски.</p>',
        [b('retry','Снова сразиться','gold'),b('continue','Продолжить исследование')]);
    }else if(mode==='finish'){
      setHud('<span class="scene-cap">Квест пройден · '+U.formatTime(state.seconds)+'</span>');
      html=U.say('edric','<p>На рассвете врата открылись. Свет Нити ещё пригодится мне в следующем походе.</p>',[b('home','На главную','gold'),b('setup','Новый поход')]);
    }else{
      setHud('');
      const danger=state.players===1&&view.foe?.mode==='hunt';
      const text=notice||sceneText||announceRoom(at)||'В темноте слышны отзвуки шагов. Карта запоминает открытые проходы.';
      const buttons=foeNearby()?[b('encounter','Вступить в бой','gold')]:[];
      html=U.say(danger?'edric':at?U.who(at):'edric','<p>'+(danger?'Минотавр меня заметил. Могу уйти за поворот или принять бой.':text)+'</p>',buttons);
    }
    setStory(html);
  }
  function look(){
    const origin=LAB.cell(state.x)+','+LAB.cell(state.y);
    if(view.origin===origin&&view.visible.size&&mode==='explore')return;
    view.origin=origin;
    view.visible=LAB.sight(state.x,state.y);
    for(const id of view.visible.keys())view.seen.add(id);
    state.seen=[...view.seen];
    for(const place of LAB.places)
      if(view.visible.has(LAB.key(place.x,place.y))&&!state.discovered.includes(place.id))state.discovered.push(place.id);
  }
  function currentPuzzle(place,stage=state.rounds[place.id]??0){
    const key=place.id+':'+stage;
    if(!puzzles.has(key))puzzles.set(key,RITES.task(place.id,LAB.levels[state.level].weight,stage,state.seed,state.players));
    return puzzles.get(key);
  }
  function newWork(place,stage=state.rounds[place.id]??0){
    const p=currentPuzzle(place,stage);
    return {place,puzzle:p,stage,part:0,answer:p.type==='logic'?Array(p.options.length).fill(null):[],mode:['fresco','echo'].includes(p.type)?'ready':'input',
      players:state.players,regionNumber:LAB.roomKey(place.id),selected:null,clue:null,sequence:0,sequenceIndex:-1,
      instrument:null,captions:false,feedback:'',bad:false,hints:0,complete:false};
  }
  function startWork(id){
    if(mode!=='explore')return;
    const place=LAB.rooms[id];
    if(!place?.skill||LAB.objective(state,place)||state.opened[id])return;
    if(work?.place!==place)work=newWork(place);
    clearMotion();mode='work';sceneText='';notice='';
    paint();canvas.focus({preventScroll:true});
  }
  function leaveWork(){
    if(work&&['shown','playing'].includes(work.mode)){
      work.sequence++;work.mode='ready';work.sequenceIndex=-1;SOUND.stop();
    }
    mode='explore';notice='';sceneText='';clearMotion();paint();canvas.focus({preventScroll:true});
  }
  function focusCache(place){
    if(!work||work.place!==place)work=newWork(place);
    mode='cache';clearMotion();paint();
  }
  function findGear(id){
    if(mode!=='explore'||!['shield','sword','legend'].includes(id)||state.gear[id])return;
    const place=LAB.rooms[id];
    if(LAB.gap(state.x,state.y,place.x,place.y)>1.78)return;
    if(id==='legend'&&LAB.sealCount(state)<3){
      sceneText='У клинка три углубления для печатей. Вернусь сюда, когда открою три тайника.';paint();return;
    }
    state.gear[id]=true;
    sceneText={shield:'Щит закреплён. Теперь смогу встретить натиск Минотавра.',sword:'Меч в ножнах. Я снова вооружён.',
      legend:'Клинок Нити пробудился. Отражённая цепочка угроз и удачный удар дают по одному заряду Света Нити.'}[id];
    SOUND.play('seal');speak(sceneText);save();paint();
  }
  function collectLoot(id){
    const place=LAB.rooms[id];
    if(!place?.skill||!state.opened[id]||state.done[id]||view.cacheTimes[id]&&performance.now()-view.cacheTimes[id]<1000)return;
    if(mode!=='cache'&&LAB.gap(state.x,state.y,place.loot.x,place.loot.y)>1.92)return;
    state.done[id]=true;delete state.rounds[id];delete state.opened[id];
    if(id==='archive')state.gear.amulet=true;
    sceneText=id==='archive'?'Оберег хранителя даст мне одно дополнительное деление стойкости.':
      'Печать у меня. Собрано '+LAB.sealCount(state)+' из 5.';
    SOUND.play('seal');speak(sceneText);save();work=null;mode='explore';paint();canvas.focus({preventScroll:true});
  }
  function interact(){
    if(modal)return;
    if(mode==='wake'){awaken();return}
    const action=interaction();
    if(!action)return;
    const moves={challenge:()=>approach('patrol'),gate:gate,'start-work':()=>startWork(action.id),
      'cache-look':()=>focusCache(LAB.rooms[action.id]),find:()=>findGear(action.id),loot:()=>collectLoot(action.id)};
    moves[action.action]?.();
  }

  function runMemory(kind,delay){
    const owner=work,id=++work.sequence;
    work.answer=[];work.feedback='';work.mode=kind;work.bad=false;
    const alive=()=>mode==='work'&&!modal&&work===owner&&owner.sequence===id;
    setTimeout(()=>{
      if(!alive())return;
      work.mode='input';work.sequenceIndex=-1;paint();
    },delay);
    paint();return alive;
  }
  function reveal(){
    if(mode!=='work'||work.complete||work.mode==='shown')return;
    SOUND.play('seal');runMemory('shown',work.puzzle.glimpse);
  }
  function playEcho(){
    if(mode!=='work'||work.complete||work.mode==='playing')return;
    if(!SOUND.unlock())work.captions=true;
    SOUND.stop();work.sequenceIndex=-1;work.instrument=null;
    const pattern=work.puzzle.parts[work.part].source,interval=[940,870,805][LAB.levels[state.level].weight];
    const alive=runMemory('playing',pattern.length*interval+120);
    pattern.forEach((tone,i)=>{
      SOUND.play(tone,(i*interval+170)/1000);
      setTimeout(()=>{if(alive()){work.sequenceIndex=i;if(work.captions)paint()}},i*interval+170);
    });
  }
  function soundTest(id){
    if(mode!=='work')return;
    const owner=work;
    SOUND.play(id);work.instrument=id;
    setTimeout(()=>{if(work===owner&&owner.instrument===id)owner.instrument=null},490);
  }
  function pick(value){
    if(mode!=='work'||work.complete||work.mode!=='input')return;
    const p=work.puzzle,part=p.parts?.[work.part];
    const max=part?.answer.length??p.count;
    if(p.type!=='echo')value=Number(value);
    const old=work.answer.indexOf(value);
    if(p.type!=='echo'&&old>=0)work.answer.splice(old,1);
    else if(work.answer.length<max){
      if(p.type==='echo')soundTest(value);
      work.answer.push(value);
    }else{
      work.feedback='Сними один выбранный предмет или очисти ответ.';
      work.bad=true;paint();return;
    }
    work.feedback='';work.bad=false;paint();
  }
  function selectKey(value){
    if(mode!=='work'||work.mode!=='input'||work.puzzle.type!=='logic')return;
    work.selected=work.selected===value?null:value;work.feedback='';paint();
  }
  function putKey(value,index){
    if(mode!=='work'||work.mode!=='input'||!work.puzzle.options.includes(value)||
      !Number.isInteger(index)||index<0||index>=work.answer.length)return;
    const prev=work.answer.indexOf(value),old=work.answer[index];
    if(prev>=0)work.answer[prev]=old??null;
    work.answer[index]=value;work.selected=null;work.feedback='';work.bad=false;paint();
  }
  function chooseSlot(value){
    if(mode!=='work'||work.mode!=='input')return;
    const index=Number(value),filled=work.answer[index];
    if(work.selected&&work.selected===filled)clearSubtask(index);
    else if(work.selected)putKey(work.selected,index);
    else if(filled)selectKey(filled);
  }
  function clearAnswer(){
    if(mode!=='work'||work.complete)return;
    work.answer=work.puzzle.type==='logic'?Array(work.puzzle.options.length).fill(null):[];
    work.selected=null;work.feedback='';paint();
  }
  function workHint(){
    if(mode!=='work'||work.complete)return;
    const p=work.puzzle,a=p.parts?.[work.part].answer??p.answer;
    work.hints++;work.bad=false;
    const tip={
      fresco:'Назови знак и материал до показа. Потом пройди глазами по каждому ряду.',
      echo:'Сначала послушай отдельные тембры. Проговаривай названия в нужном порядке.',
      seals:'Проверь весь набор признаков у каждой печати, прежде чем выбрать её.',
      balance:'Найди вес правой чаши, затем вычитай веса нужных грузов из этой суммы.',
      logic:'Поищи два соседних знака и сравни их расположение с другими надписями.'
    };
    const next={
      fresco:'Одна из нужных плит — '+(Number(a[0])+1)+'.',echo:'Первый звук в ответе — «'+RITES.signs[a[0]]+'».',
      seals:'Подходит плита '+(Number(a[0])+1)+'.',balance:'В одном подходящем наборе лежит груз весом '+(p.weights?.[a[0]]?.weight??0)+' мер.',
      logic:'Крайнее левое гнездо — «'+RITES.signs[a[0]]+'».'
    };
    work.feedback=work.hints===1?tip[p.type]:next[p.type];paint();
  }
  function verdict(){
    if(mode!=='work'||work.mode!=='input'||work.complete)return;
    if(!RITES.success(work.puzzle,work.answer,work.part)){
      work.feedback='Механизм не сдвинулся. Проверь условие и попробуй снова.';work.bad=true;state.errors++;save();paint();return;
    }
    SOUND.play('seal');
    if(work.puzzle.parts&&work.part<state.players-1){
      work.part++;work.answer=[];work.hints=0;work.mode=work.puzzle.type==='seals'?'input':'ready';
      work.feedback='Часть принята. Передай ход следующему ученику.';
    }else{
      work.complete=true;work.mode='complete';work.feedback='Верно. Каменный механизм сдвинулся.';
      if(work.stage+1===RITES.stageCount(work.place.id)){
        const solved=work;
        setTimeout(()=>{if(mode==='work'&&!modal&&work===solved)nextTask()},580);
      }
    }
    work.bad=false;speak(work.feedback);paint();
  }
  function nextTask(){
    if(mode!=='work'||!work?.complete)return;
    const {place,stage}=work;
    if(stage+1<RITES.stageCount(place.id)){
      state.rounds[place.id]=stage+1;save();work=newWork(place,stage+1);paint();return;
    }
    state.opened[place.id]=true;view.cacheTimes[place.id]=performance.now();save();SOUND.play('door');
    focusCache(place);
  }

  function gate(){
    if(mode!=='explore'||LAB.gap(state.x,state.y,LAB.rooms.exit.x,LAB.rooms.exit.y)>1.82)return;
    if(!state.defeated){state.gateAlert=true;save();approach('gate');return}
    if(!LAB.canLeave(state)){
      sceneText=LAB.sealCount(state)<5?'На замке пять гнёзд. У меня '+LAB.sealCount(state)+' печатей.':
        'В центре замка резьба в виде нити. Здесь нужен клинок Проводника.';
      SOUND.play('door');paint();return;
    }
    state.finished=true;save();SOUND.play('door');ending();
  }
  function approach(source){
    if(mode!=='explore'||state.defeated)return;
    clearMotion();
    const hero=view.hero,foe=view.foe;
    if(source==='gate'){
      foe.x=LAB.rooms.exit.x-2.67;foe.y=LAB.rooms.exit.y+2.42;
      foe.facing='right';foe.travel=0;foe.moving=true;
    }
    const distance=LAB.gap(hero.x,hero.y,foe.x,foe.y);
    const step=Math.max(0,distance-1.10)/Math.max(.01,distance);
    const destination=[foe.x+(hero.x-foe.x)*step,foe.y+(hero.y-foe.y)*step];
    const current=[state.x,state.y];
    movie={kind:'arrival',source,start:performance.now(),duration:source==='gate'?3400:2200,line:'0',
      hero:current,foe:[foe.x,foe.y],arrival:destination,foot:0};
    mode='arrival';notice='';sceneText='';save();paint();
  }
  function beginFight(checkpoint){
    const c=checkpoint??[state.x,state.y];
    state.encounter++;save();
    const f=RITES.startFight(LAB.levels[state.level].weight,state.gear,state.seed,state.encounter);
    const plan=RITES.attackPlan(f);
    battle={fight:f,plan,ready:!plan.memorize,showing:false,cue:-1,busy:false,effect:null,feedback:
      f.weapon==='fists'?'Удар рукой снимает половину деления. Каждый удачный удар усиливает натиск.':'',
      bad:false,checkpoint:c,ending:0};
    movie=null;view.cinematic=null;mode='fight';clearMotion();paint();
  }
  function watchFight(){
    if(mode!=='fight'||battle.busy||battle.showing)return;
    const owner=battle,plan=owner.plan;
    const same=()=>mode==='fight'&&battle===owner&&owner.plan===plan;
    owner.ready=false;owner.showing=true;owner.feedback='';owner.bad=false;owner.cue=-1;
    let delay=plan.watchMs;
    if(plan.phase===2){
      SOUND.stop();
      let cursor=165;
      for(const [i,cue] of plan.cues.entries()){
        setTimeout(()=>{if(same()){owner.cue=i;paint()}},cursor);
        for(let j=0;j<cue.beats;j++)SOUND.play('heavy',(cursor+plan.beatSpacing*j)/1000);
        cursor+=cue.beats*plan.beatSpacing+315;
      }
      delay=cursor+250;
    }
    setTimeout(()=>{
      if(!same())return;
      owner.ready=true;owner.showing=false;owner.cue=-1;paint();
    },delay);
    paint();
  }
  function fightAction(action){
    if(mode!=='fight'||!battle.ready||battle.showing||battle.busy)return;
    const owner=battle,plan=owner.plan,expected=plan.answer[owner.fight.step];
    const answer=RITES.takeAction(owner.fight,plan,action);
    if(answer.effect==='blocked')return;
    const effect=answer.effect,beat=LAB_ART.timing[effect],duration=reduced?440:beat.duration;
    owner.effect={kind:effect,start:performance.now(),duration,cue:expected==='dodge'?'swing':'charge'};
    owner.busy=true;owner.bad=effect==='hit';
    owner.feedback=effect==='hit'?'Удар отнял одно деление стойкости. Следи за новым выпадом.':
      answer.damage?'Урон '+String(answer.damage).replace('.',',')+(owner.fight.weapon==='fists'?'. Натиск усилился.':'.'):
      answer.exposed?'Минотавр открывается для ответа.':'Угроза отражена.';
    if(effect==='hit')state.errors++;
    if(effect==='ultimate'){
      if(!reduced)SOUND.play('thread');
      SOUND.play('thread-release',duration*beat.impact/1000);
    }
    if(effect==='dodge'||effect==='block'&&!owner.fight.shield)SOUND.play('swish',duration*.28/1000);
    const noise=effect==='hit'?'hurt':effect==='strike'||effect==='block'&&owner.fight.shield?'clash':null;
    if(noise)SOUND.play(noise,duration*beat.impact/1000);
    save();paint();
    setTimeout(()=>{
      if(mode!=='fight'||battle!==owner)return;
      if(answer.won){fightWon();return}
      if(answer.lost){fightLost();return}
      if(['strike','hit','ultimate'].includes(effect)){
        owner.plan=RITES.attackPlan(owner.fight);owner.ready=!owner.plan.memorize;
        if(answer.phase)owner.feedback='Минотавр меняет тактику. Стойкость Эдрика сохраняется.';
      }
      owner.busy=false;owner.effect=null;paint();
    },duration+44);
  }
  function fightWon(){
    state.defeated=true;battle.ending=performance.now();battle.busy=true;battle.effect=null;mode='victory';
    SOUND.play('door',.12);save();paint();
    setTimeout(()=>{
      if(mode!=='victory')return;
      battle=null;mode='explore';notice='';sceneText='Минотавр исчез за аркой. Теперь можно идти к вратам.';
      paint();canvas.focus({preventScroll:true});
    },2350);
  }
  function checkpoint(){
    [state.x,state.y]=LAB.checkpoint;state.facing='down';resetView();foeGrace=performance.now()+8200;save();
  }
  function fightLost(){
    mode='defeat';checkpoint();paint();
  }
  function retry(){
    if(mode!=='defeat')return;
    const destination=battle.checkpoint;
    [state.x,state.y]=destination;resetView();beginFight(destination);
  }
  function retreat(){
    if(mode!=='fight'||battle.busy||battle.showing)return;
    checkpoint();battle=null;mode='explore';
    sceneText='Я вернулся в зал пробуждения. Можно поискать снаряжение и снова дать бой.';paint();
  }
  function ending(){
    mode='finish';movie={kind:'finish',start:performance.now(),duration:2200};
    if($('expedition').hidden)showField();
    paint();
  }

  function steer(hero,dt){
    let dx=0,dy=0;
    for(const direction of new Set([...held,...pads.values()])){
      const [x,y]=LAB.dirs[direction];dx+=x;dy+=y;
    }
    const len=Math.hypot(dx,dy),speed=3.68;
    const reaction=1-Math.exp(-dt*(len?18:29));
    hero.vx+=(len?dx/len*speed-hero.vx:-hero.vx)*reaction;
    hero.vy+=(len?dy/len*speed-hero.vy:-hero.vy)*reaction;
    if(len){
      if(Math.abs(dx)>=Math.abs(dy))hero.facing=dx<0?'left':'right';
      else hero.facing=dy<0?'up':'down';
    }
    const axis=dx&&!dy?'x':dy&&!dx?'y':null;
    const [x,y]=LAB.steer(hero.x,hero.y,hero.vx*dt,hero.vy*dt,axis,.229);
    const shift=LAB.gap(x,y,hero.x,hero.y),step=LAB_ART.footfall('hero',hero.travel);
    hero.moving=shift>.0019;hero.travel+=shift;hero.x=x;hero.y=y;
    state.x=x;state.y=y;state.facing=hero.facing;
    if(LAB_ART.footfall('hero',hero.travel)!==step)SOUND.play('step');
  }
  function walkTowards(actor,dest,speed,dt){
    if(!dest){actor.moving=false;return false}
    const dx=dest[0]-actor.x,dy=dest[1]-actor.y,len=Math.hypot(dx,dy);
    if(len<.042){actor.moving=false;return true}
    const scale=Math.min(1,speed*dt/len);
    const [x,y]=LAB.move(actor.x,actor.y,dx*scale,dy*scale,.24);
    const shift=LAB.gap(x,y,actor.x,actor.y);
    actor.travel+=shift;actor.moving=shift>.001;
    if(Math.abs(dx)>.058)actor.facing=dx>0?'right':'left';
    actor.x=x;actor.y=y;
    return len<.09;
  }
  function moveFoe(dt,time){
    const foe=view.foe,hero=view.hero;
    if(!foe||state.defeated)return;
    const step=LAB_ART.footfall('foe',foe.travel);
    const distance=LAB.gap(hero.x,hero.y,foe.x,foe.y);
    const seen=distance<6.45&&LAB.ray(foe.x,foe.y,hero.x,hero.y);
    const canChase=state.players===1&&time>=foeGrace;
    const previous=foe.mode;
    if(canChase&&seen){
      foe.mode='hunt';foe.seenTime=time;foe.lastSeen=[hero.x,hero.y];
    }
    if(foe.mode==='hunt'&&time-foe.seenTime>3900){
      foe.mode='patrol';foe.trail=[];foe.contact=0;foeGrace=time+2100;
      const pos=LAB.patrol.map(([x,y],i)=>({i,gap:LAB.distance(x,y,LAB.cell(foe.x),LAB.cell(foe.y))}))
        .sort((a,b)=>a.gap-b.gap)[0];
      foe.routeIndex=pos.i;notice='Шаги стихли. Кажется, я оторвался.';
    }
    if(previous!==foe.mode)paint();
    if(foe.mode==='hunt'){
      if(time>=foe.routeTime&&foe.lastSeen){
        const [tx,ty]=foe.lastSeen,txc=LAB.cell(tx),tyc=LAB.cell(ty);
        const here=[LAB.cell(foe.x),LAB.cell(foe.y)];
        const track=LAB.path(...here,txc,tyc).slice(1);
        if(track.length)track[track.length-1]=[txc,tyc];
        if(!track.length||LAB.gap(txc,tyc,tx,ty)>.10)track.push([tx,ty]);
        foe.trail=track;foe.routeTime=time+235;
      }
      const rate=[2.50,2.77,3.05][LAB.levels[state.level].weight];
      if(walkTowards(foe,foe.trail[0],rate,dt))foe.trail.shift();
      if(distance<.67&&seen){
        foe.contact ||= time;
        if(time-foe.contact>580){approach('caught');return}
      }else foe.contact=0;
    }else{
      const goal=LAB.patrol[foe.routeIndex];
      let target=goal;
      if(!LAB.ray(foe.x,foe.y,...goal))target=LAB.path(LAB.cell(foe.x),LAB.cell(foe.y),...goal)[1]??goal;
      if(walkTowards(foe,target,1.58,dt)&&LAB.gap(foe.x,foe.y,...goal)<.12)foe.routeIndex=(foe.routeIndex+1)%LAB.patrol.length;
    }
    if(distance<5.4&&LAB_ART.footfall('foe',foe.travel)!==step){
      SOUND.play('heavy');
      view.shake=Math.max(view.shake,clamp((5.5-distance)*.83,0,4.7));
    }
  }
  function cutscene(time,dt){
    if(!movie)return;
    const t=clamp((time-movie.start)/movie.duration),hero=view.hero,foe=view.foe;
    view.cinematic={kind:movie.kind,progress:t};
    if(movie.kind==='arrival'){
      if(movie.source==='gate'){
        if(t<.28){
          const yy=movie.hero[1]-.56*ease(t/.28);
          if(LAB.fits(hero.x,yy))hero.y=yy;
          hero.facing='up';hero.moving=true;hero.travel+=dt*.72;
        }else{
          hero.moving=false;hero.facing=foe.x<hero.x?'left':'right';
        }
      }
      if(t>.18+movie.foot*.18&&movie.foot<4){
        movie.foot++;SOUND.play(movie.foot===4?'door':'heavy');view.shake=5.1;
      }
      if(t>.22&&t<.91)walkTowards(foe,movie.arrival,movie.source==='gate'?2.22:1.55,dt);
      else foe.moving=false;
      const line=t<.30?'0':t<.72?'1':'2';
      if(movie.line!==line){movie.line=line;paint()}
      if(t===1){beginFight(movie.hero);return}
    }else if(movie.kind==='finish'&&t>.13&&t<.92){
      const xy=LAB.move(hero.x,hero.y,0,-dt*1.40,.23);
      [hero.x,hero.y]=xy;hero.facing='up';hero.travel+=dt;hero.moving=true;
    }else if(t===1)hero.moving=false;
  }
  function camera(dt){
    const hero=view.hero;
    const target={x:hero.x,y:hero.y,zoom:1};
    view.focusRoom=null;
    if(work&&['work','cache'].includes(mode)){
      const place=work.place;
      view.focusRoom=place.id;
      target.x=mode==='cache'?place.loot.x-.32:place.focus.x;
      target.y=place.front+(mode==='cache'?.53:.43);
      target.zoom=canvas.clientWidth<590?.96:1.17;
    }else if(mode==='arrival'){
      target.x=mix(hero.x,view.foe.x,.32);
      target.y=mix(hero.y,view.foe.y,.20);
      target.zoom=1.09;
    }else if(mode==='wake'){
      target.x=hero.x-.30;target.y=hero.y-.52;target.zoom=1.14;
    }
    const speed=reduced?1:1-Math.exp(-dt*(mode==='explore'?12:4.7));
    view.camX=mix(view.camX,target.x,speed);view.camY=mix(view.camY,target.y,speed);view.zoom=mix(view.zoom,target.zoom,speed);
    view.shake*=Math.exp(-dt*7.2);
  }
  function getDisplays(){
    return LAB.places.flatMap(place=>{
      if(LAB.gap(view.camX,view.camY,place.x,place.y)>10||view.focusRoom!==place.id&&
        !view.visible.has(LAB.key(place.x,place.y))&&LAB.placeAt(state.x,state.y)!==place)return [];
      const current=work?.place===place&&['work','cache'].includes(mode)?work:null;
      const puzzle=place.skill?current?.puzzle??currentPuzzle(place):null;
      return [{place,puzzle,work:current,objects:LAB_ROOMS.layout(place,puzzle,current,state)}];
    });
  }
  function objectEnabled(display,o){
    if(!o.active||modal||['arrival','wake','finish','defeat'].includes(mode))return false;
    const place=display.place;
    const d=LAB.gap(state.x,state.y,place.x,place.y);
    if(o.kind==='altar'||o.kind==='gate')return mode==='explore'&&d<1.78;
    if(o.kind==='cache')return mode==='cache'&&work?.place===place||mode==='explore'&&
      LAB.gap(state.x,state.y,place.loot.x,place.loot.y)<1.92;
    return mode==='work'&&work?.place===place;
  }
  function updateObjects(displays,render){
    const updated=new Set();
    if(render)for(const d of displays)for(const o of d.objects){
      if(!objectEnabled(d,o))continue;
      const rect=render.pr.box(o);
      if(rect.x+rect.w<2||rect.x>render.w-2||rect.y+rect.h<2||rect.y>render.h-2)continue;
      const id=d.place.id+'-'+o.id;
      updated.add(id);
      let button=objects.get(id);
      if(!button){
        button=document.createElement('button');button.type='button';button.className='object-hit';
        objects.set(id,button);overlay.append(button);
      }
      const label=o.label;
      if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
      button.dataset.action=o.action;
      button.dataset.value=o.value??'';
      button.dataset.kind=o.kind;
      button.dataset.pull=o.pull??'';
      button.classList.toggle('picked',!!o.picked);
      button.style.width=rect.w.toFixed(1)+'px';button.style.height=rect.h.toFixed(1)+'px';
      button.style.transform='translate('+rect.x.toFixed(1)+'px,'+rect.y.toFixed(1)+'px)';
    }
    for(const [key,button] of objects)if(!updated.has(key)){button.remove();objects.delete(key)}
  }
  function updateClock(){
    if(!state||mode==='home'||document.hidden||state.finished||!state.intro)return;
    const now=Date.now(),elapsed=Math.floor((now-tabTime)/1000);
    if(elapsed>0){
      tabTime=now;state.seconds+=Math.min(elapsed,4);save();
      for(const clock of document.querySelectorAll('[data-clock]'))clock.textContent=U.formatTime(state.seconds);
    }
  }
  function frame(time){
    const dt=clamp((time-lastFrame)/1000,0,dtMax);lastFrame=time;
    requestAnimationFrame(frame);
    if(mode==='home'||!state)return;
    if(!modal&&!document.hidden&&mode==='explore'){
      steer(view.hero,dt);moveFoe(dt,time);look();
      const place=LAB.placeAt(state.x,state.y);
      const at=place?.id??'';
      if(at!==lastContext){
        if(lastContext&&notice==='')sceneText='';
        lastContext=at;paint();
      }
      const near=foeNearby();
      if(lastFoeNear!==near){lastFoeNear=near;paint()}
      updateInteract();
    }else if(!modal)cutscene(time,dt);
    camera(dt);
    if(mode==='fight'||mode==='victory'){
      LAB_ART.arena(canvas,battle,time);updateObjects([],null);
    }else{
      const displays=getDisplays();
      updateObjects(displays,LAB_ART.maze(canvas,state,view,displays,time));
    }
    if(time>=nextMap){
      nextMap=time+160;
      LAB_ART.minimap($('map-canvas'),state,view.seen,view.foe,view.visible);
      $('explored').textContent=Math.round(100*view.seen.size/LAB.totalWalkable)+'%';
    }
    if(time>=nextSave&&mode==='explore'){nextSave=time+1000;save()}
  }

  function guide(){
    const schedule=['Вступление и первый ориентир · 5 мин','Исследование и пять залов · 32 мин','Поединок и выход · 10 мин','Разговор о тактике и решениях · 3 мин'];
    const actions=mode==='work'?[b('guide-apply','Применить решение этапа','quiet',null,work.complete),b('close','К заданию','gold')]:
      [b('setup','Начать урок сначала')];
    putMeta('guide',U.dialog('Ведущему','План на 50 минут',
      '<p>Отряд играет у одного экрана. Выберите состав и сложность, затем передавайте управление по очереди.</p>'+
      '<ul class="guidelines">'+schedule.map(x=>'<li>'+x+'</li>').join('')+'</ul>'+
      '<p class="callout">В залах интерактивны сами предметы. Ключи можно перетаскивать мышью или пальцем и переносить двумя нажатиями. Нажмите на настенную надпись, чтобы прочесть её целиком.</p>'+
      '<p>Звёздный архив — дополнительный зал. В поединке без меча урон ниже, а каждый успешный удар усиливает Минотавра.</p>'+U.row(...actions)));
  }
  function guideApply(){
    if(modal!=='guide'||mode!=='work'||work.complete)return;
    const p=work.puzzle;
    if(p.parts)work.part=p.parts.length-1;
    work.answer=[...(p.parts?.[work.part].answer??p.answer)];
    work.mode='input';closeMeta();verdict();
  }
  function readClue(value){
    if(mode!=='work')return;
    work.clue=value==='rule'?'rule':Number(value);work.feedback='';paint();
  }
  function clearSubtask(value){
    if(mode!=='work'||work.puzzle.type!=='logic')return;
    work.answer[Number(value)]=null;work.selected=null;paint();
  }
  function onDragStart(event){
    const button=event.target.closest('button[data-pull]');
    if(!button?.dataset.pull||mode!=='work'||!event.isPrimary)return;
    drag={id:event.pointerId,value:button.dataset.pull,startX:event.clientX,startY:event.clientY,
      from:button.dataset.kind==='slot'?Number(button.dataset.value):null,ghost:null};
    overlay.setPointerCapture(event.pointerId);
  }
  function onDragMove(event){
    if(!drag||drag.id!==event.pointerId)return;
    const dist=Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY);
    if(!drag.ghost&&dist<5)return;
    if(!drag.ghost){
      drag.ghost=document.createElement('span');drag.ghost.className='drag-ghost';
      drag.ghost.setAttribute('aria-hidden','true');drag.ghost.innerHTML=U.icon(drag.value);
      overlay.append(drag.ghost);
    }
    const rect=overlay.getBoundingClientRect();
    drag.ghost.style.transform='translate('+(event.clientX-rect.x-21)+'px,'+(event.clientY-rect.y-21)+'px)';
    event.preventDefault();
  }
  function onDragEnd(event){
    if(!drag||drag.id!==event.pointerId)return;
    const {value,ghost,from}=drag;drag=null;
    if(!ghost){
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('button[data-pull]');
      if(target?.dataset.kind==='slot')chooseSlot(target.dataset.value);
      else if(target?.dataset.pull)selectKey(target.dataset.pull);
      lastPointer=performance.now();return;
    }
    ghost.remove();lastPointer=performance.now();
    const slot=document.elementsFromPoint(event.clientX,event.clientY).find(node=>node.dataset?.kind==='slot');
    if(slot)putKey(value,Number(slot.dataset.value));
    else if(from!==null&&overlay.contains(document.elementFromPoint(event.clientX,event.clientY)))clearSubtask(from);
  }
  overlay.addEventListener('pointerdown',onDragStart);
  overlay.addEventListener('pointermove',onDragMove);
  overlay.addEventListener('pointerup',onDragEnd);
  overlay.addEventListener('pointercancel',()=>{
    drag?.ghost?.remove();drag=null;
  });

  const handlers={
    setup:()=>putMeta('setup',U.setup(prefs)),resume,epilogue:ending,home,awaken,
    close:()=>{closeMeta();paint()},interact,find:findGear,loot:collectLoot,'start-work':startWork,'stop-work':leaveWork,
    reveal,'play-echo':playEcho,'sound-test':soundTest,pick,'select-key':selectKey,slot:chooseSlot,
    'read-clue':readClue,clear:clearAnswer,submit:verdict,hint:workHint,'task-next':nextTask,
    'sound-practice':()=>{if(mode==='work'){work.mode='ready';work.answer=[];paint()}},
    captions:()=>{if(mode==='work'){work.captions=!work.captions;paint()}},
    journal:()=>putMeta('journal',U.dialog('Поход','Катакомбы','<aside class="ledger">'+U.ledger(state,true)+'</aside>')),
    guide,'guide-apply':guideApply,encounter:()=>approach('patrol'),'boss-watch':watchFight,'fight-move':fightAction,
    retry,retreat,continue:()=>{battle=null;mode='explore';notice='';sceneText='Я снова в зале пробуждения.';paint()}
  };
  document.addEventListener('click',event=>{
    const button=event.target.closest('button[data-action]');
    if(!button||button.disabled||performance.now()-lastPointer<80&&button.classList.contains('object-hit'))return;
    SOUND.unlock();handlers[button.dataset.action]?.(button.dataset.value);
  });
  document.addEventListener('change',event=>{
    if(event.target.name==='players'&&modal==='setup')$('team-note').textContent=U.setupNotes[Number(event.target.value)];
  });
  panel.addEventListener('submit',event=>{
    if(event.target.id==='setup-form'){event.preventDefault();SOUND.unlock();begin(event.target)}
  });
  panel.addEventListener('cancel',event=>{
    event.preventDefault();closeMeta();paint();
  });
  document.addEventListener('keydown',event=>{
    if(mode==='home'||modal||event.ctrlKey||event.metaKey||event.altKey)return;
    if(mode==='explore'&&keyDirs[event.code]){
      event.preventDefault();SOUND.unlock();held.add(keyDirs[event.code]);
    }else if(event.code==='KeyE'&&!event.repeat){
      event.preventDefault();SOUND.unlock();interact();
    }else if(event.code==='Escape'&&['work','cache'].includes(mode))leaveWork();
  });
  document.addEventListener('keyup',event=>{
    if(keyDirs[event.code])held.delete(keyDirs[event.code]);
  });
  for(const button of document.querySelectorAll('[data-dir]')){
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();SOUND.unlock();button.setPointerCapture(event.pointerId);pads.set(event.pointerId,button.dataset.dir);
    });
    const up=event=>pads.delete(event.pointerId);
    button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);button.addEventListener('lostpointercapture',up);
    button.addEventListener('click',event=>{
      if(event.detail!==0||mode!=='explore')return;
      const dir=button.dataset.dir;
      held.add(dir);setTimeout(()=>held.delete(dir),115);
    });
  }
  $('home-button').addEventListener('click',()=>{
    if(!['arrival','fight','victory'].includes(mode))home();
  });
  $('guide-button').addEventListener('click',guide);
  $('sound-button').addEventListener('click',()=>{
    prefs.sound=!prefs.sound;displaySound();if(prefs.sound)SOUND.unlock();else SOUND.stop();save();
  });
  $('full-button').addEventListener('click',()=>{
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
    else document.documentElement.requestFullscreen?.().catch(()=>trace('Этот браузер не разрешил полноэкранный режим.'));
  });
  window.addEventListener('blur',clearMotion);
  document.addEventListener('visibilitychange',()=>{
    clearMotion();tabTime=Date.now();if(state)save();
  });
  addEventListener('pagehide',save);
  displaySound();home();setInterval(updateClock,1000);requestAnimationFrame(frame);
})();
