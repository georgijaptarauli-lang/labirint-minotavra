'use strict';

const LAB_UI=(()=>{
  const icon=LAB_ART.glyph;
  const btn=(act,text,css='quiet',value=null,disabled=false,extra='')=>
    '<button type="button" class="'+css+'" data-action="'+act+'"'+(value===null?'':' data-value="'+value+'"')+
    (disabled?' disabled':'')+(extra?' '+extra:'')+'>'+text+'</button>';
  const head=(title,context)=>'<header class="dialog-head"><div>'+(context?'<p class="eyebrow"><span></span>'+context+'</p>':'')+
    '<h2 id="panel-title">'+title+'</h2></div>'+btn('close','×','close',null,false,'aria-label="Закрыть"')+'</header>';
  const dialog=(title,context,html)=>head(title,context)+'<div class="dialog-body">'+html+'</div>';
  const row=(...args)=>'<div class="action-row">'+args.join('')+'</div>';
  const groupName=n=>['','1 ученик','2 ученика','3 ученика'][n];
  const formatTime=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const times=n=>Array.from({length:n},(_,i)=>i);
  const role=(work,i)=>(work.regionNumber+work.stage+i)%work.players+1;
  const setupNotes=[
    '',
    'Ты управляешь Эдриком и решаешь все задачи. Если Минотавр заметит тебя, можно убежать или принять бой.',
    'В задачах на память ученики по очереди запоминают и восстанавливают свои части. В совместных задачах каждый читает свои условия.',
    'У каждого ученика свой участок проверки или часть записи. В совместных задачах объедините подсказки. В бою разделите разведку, защиту и ответный удар.'
  ];
  const portraits={edric:'edric-portrait',keeper:'keeper-portrait',foe:'minotaur-portrait'};
  const voices={edric:'Эдрик',keeper:'Хранитель',foe:'Минотавр'};

  function say(who,text,actions=[],extra=''){
    const portrait=portraits[who];
    return '<div class="voice '+(portrait?'has-portrait':'')+'">'+
      (portrait?'<img src="assets/'+portrait+'.webp" alt="">':'')+
      '<div class="speech">'+(who?'<strong>'+voices[who]+'</strong>':'')+text+
      (actions.length?row(...actions):'')+extra+'</div></div>';
  }
  function setup(prefs){
    return dialog('Соберите отряд','Подготовка к походу',
      '<form id="setup-form"><p class="setup-label">Сколько учеников играет</p><div class="setup-inline">'+
      [1,2,3].map(n=>'<label class="choice"><input name="players" type="radio" value="'+n+'"'+(prefs.players===n?' checked':'')+'>'+groupName(n)+'</label>').join('')+
      '</div><p class="setup-label">Сложность</p><div class="difficulty-grid">'+Object.entries(LAB.levels).map(([id,level])=>
        '<label class="choice"><input name="level" type="radio" value="'+id+'"'+(id===prefs.level?' checked':'')+'><span><span class="level-name">'+level.name+
        '</span><small>'+level.grades+'</small><small>'+level.note+'</small></span></label>').join('')+
      '</div><p id="team-note" class="hint-box">'+setupNotes[prefs.players]+'</p><div class="action-row"><button type="submit" class="gold">Начать поход</button></div></form>');
  }
  function briefGoal(state){
    if(state.finished)return 'Эдрик вышел на поверхность.';
    if(!LAB.armed(state)&&!state.defeated)return 'Отыщи меч и щит. Уйти от Минотавра можно и без оружия.';
    if(LAB.sealCount(state)<5)return 'Открой тайники в пяти залах и забери печати.';
    if(!state.gear.legend)return 'Принеси три печати в гробницу Проводника и забери Клинок Нити.';
    if(!state.defeated)return 'Одолей Минотавра. Он бродит в катакомбах и появится у врат.';
    return 'Доберись до врат рассвета.';
  }
  function ledger(state,showKnown=false){
    const labels={sword:'Меч Эдрика',shield:'Щит Эдрика',legend:'Клинок Нити',mote:'Оберег хранителя'};
    const gear=['sword','shield','legend',...(state.gear.amulet?['mote']:[])].map(id=>{
      const have=state.gear[id]||id==='mote';
      return '<li class="'+(have?'have':'lack')+'">'+icon(id)+labels[id]+(have?' <span aria-label="найдено">✓</span>':'')+'</li>';
    });
    const known=state.discovered.filter(id=>id!=='center').map(id=>LAB.rooms[id]).filter(Boolean);
    return '<h2>Путевой журнал</h2><p class="run-line">'+groupName(state.players)+' · '+LAB.levels[state.level].name+
      '</p><p class="run-line"><span data-clock>'+formatTime(state.seconds)+'</span> &nbsp; / &nbsp; 50 мин</p>'+
      '<section><h3>Печати · '+LAB.sealCount(state)+' из 5</h3><div class="sigils">'+LAB.tasks.map(p=>
      '<span class="'+(state.done[p.id]?'have':'lack')+'" title="'+p.title+'">'+icon(p.seal)+'</span>').join('')+
      '</div></section><section><h3>Снаряжение</h3><ul>'+gear.join('')+'</ul></section>'+
      '<section><h3>Следующий шаг</h3><p class="objective">'+briefGoal(state)+'</p></section>'+
      (showKnown?'<section><h3>Найденные места</h3>'+(known.length?'<ul>'+known.map(p=>'<li>'+icon(p.seal||p.id)+' '+p.title+
      (LAB.objective(state,p)?' ✓':'')+'</li>').join('')+'</ul>':'<p>Пока открыт зал пробуждения.</p>')+'</section>':'');
  }
  function who(place){return place.id==='logic'||place.id==='archive'?'keeper':'edric'}
  function roleChips(work){
    if(work.players===1)return '';
    const p=work.puzzle;
    return '<div class="role-tray" aria-label="Очередь учеников">'+times(work.players).map(i=>
      '<span class="role-chip'+(p.parts&&i===work.part?' active':p.parts&&i<work.part?' done':'')+'">'+
      (p.parts&&i<work.part?'✓ ':'')+'Ученик '+role(work,i)+(p.parts?'':' · Надпись '+(i+1))+'</span>').join('')+'</div>';
  }
  function workHead(work){
    return '<span class="scene-cap">'+work.puzzle.title+' · Этап '+(work.stage+1)+' из '+RITES.stageCount(work.place.id)+'</span>'+roleChips(work);
  }
  function task(work){
    const p=work.puzzle, part=p.parts?.[work.part], input=work.mode==='input';
    const count=work.answer.filter(value=>value!==null).length, need=part?.answer.length??(p.type==='logic'?p.options.length:p.count);
    const actions=[];
    if(p.type==='fresco')actions.push(btn('reveal',input?'Снова осветить фреску':'Осветить фреску','quiet',null,work.mode==='shown'||work.complete));
    if(p.type==='echo'){
      actions.push(btn('play-echo',input?'Послушать снова':'Слушать цепочку','quiet',null,work.mode==='playing'||work.complete));
      if(input)actions.push(btn('sound-practice','Проверить тембры','quiet',null,work.complete));
      actions.push(btn('captions',work.captions?'Подписи включены':'Подписи к звукам','quiet',null,work.mode==='playing','aria-pressed="'+work.captions+'"'));
    }
    const waiting=work.mode==='shown'||work.mode==='playing';
    if(count&&input)actions.push(btn('clear','Очистить'));
    if(!waiting&&!work.complete)actions.push(btn('hint','Подсказка'));
    if(work.complete)actions.push(btn('task-next',work.stage+1<RITES.stageCount(work.place.id)?'Следующий этап':'Открыть тайник','gold'));
    else if(input)actions.push(btn('submit',part&&work.players>1?'Записать ответ':'Проверить','gold',null,count!==need));
    actions.push(btn('stop-work','В коридор'));
    let speak=p.clue;
    if(p.type==='fresco'){
      if(work.mode==='shown')speak='Смотри на освещённые участки стены.';
      else if(input)speak='Свет погас. Найди нужные плиты по памяти.';
    }
    if(p.type==='echo'){
      if(work.mode==='playing')speak=work.captions&&work.sequenceIndex>=0?RITES.signs[part.source[work.sequenceIndex]]:'Слушай цепочку.';
      else if(input)speak='Коснись инструментов в нужном порядке.';
    }
    if(p.type==='logic'&&work.selected)speak='Выбран знак «'+RITES.signs[work.selected]+'». Выбери гнездо.';
    const clue=work.clue==='rule'?[p.summary]:p.clues?.[work.clue];
    const clueLines=clue?'<ul class="engraving">'+clue.map(line=>'<li>'+line+'</li>').join('')+'</ul>':'';
    const echoLine=p.type==='echo'&&input?'<div class="answer-line" aria-label="Твой ответ">'+times(need).map(i=>
      '<span class="answer-pip" title="'+(work.answer[i]?RITES.signs[work.answer[i]]:'Свободно')+'">'+(work.answer[i]?icon(work.answer[i]):'·')+'</span>').join('')+'</div>':'';
    const feedback=work.feedback?'<p class="scene-feedback'+(work.bad?' bad':'')+'" role="status">'+work.feedback+'</p>':'';
    return say(who(work.place),'<p>'+p.summary+'</p><p class="low">'+speak+(input&&p.type!=='logic'?' Выбрано '+count+' из '+need+'.':'')+'</p>'+
      clueLines+echoLine+feedback,actions);
  }
  const cueLabel=cue=>({charge:'Натиск',swing:'Дуга',dust:'Пыль',beats:'Шагов '+cue.beats})[cue.kind];
  const cueIcon=cue=>({charge:'bolt',swing:'moon',dust:'dust',beats:'stone'})[cue.kind];
  function health(name,n,max,enemy=false){
    return '<div class="hp'+(enemy?' enemy':'')+'"><span>'+name+'</span><span>'+String(n).replace('.',',')+' / '+max+
      '</span><div class="hp-track" role="meter" aria-label="'+name+'" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="'+max+'"><i style="--value:'+
      (100*n/max)+'%"></i></div></div>';
  }
  function fightHead(session){
    const f=session.fight,phase=session.plan.phase;
    return '<div class="combat-hud">'+health('Эдрик',f.guard,f.maxGuard)+health('Минотавр',f.hp,f.maxHp,true)+'</div>'+
      '<span class="scene-cap">Фаза '+(phase+1)+' из 3 · '+RITES.fightPhases[phase]+
      (f.rage?' · Натиск усилен '+f.rage+' раз':'')+'</span>';
  }
  function fight(session,state){
    const f=session.fight,plan=session.plan,exposed=f.step>=plan.answer.length,moving=session.busy||session.showing;
    const phase=plan.phase,isVisible=!plan.memorize||session.showing,final=session.ending>0;
    const guard=f.shield?'Щит':'Боковой уход';
    const prompts=[
      guard+' от натиска, уворот от широкой дуги. Запомни порядок.',
      'Пропускай пыль. '+(plan.reverse?'Отвечай с конца, начиная справа.':'Отвечай слева направо.'),
      'Считай шаги в каждой группе. Чётное число — '+guard.toLowerCase()+', нечётное — уворот.'
    ];
    const roleText=state.players===3?
      (exposed?'Ученик 3 атакует.':session.ready?'Ученик 2 защищается.':'Ученик 1 наблюдает.'):
      state.players===2?(exposed?'Ученик 2 атакует.':'Ученик 1 следит за сигналами и защищается.'):'';
    const cues=isVisible?plan.cues.map((cue,i)=>'<span class="cue '+cue.kind+(session.cue===i?' charged':'')+'">'+
      icon(cueIcon(cue))+' <span>'+cueLabel(cue)+'</span></span>').join(''):
      times(plan.answer.length).map((_,i)=>'<span class="cue '+(i<f.step?'charged':'')+'">'+(i<f.step?'✓':'◇')+'</span>').join('');
    const controls=[];
    if(plan.memorize)controls.push(btn('boss-watch',phase===2?'Услышать шаги':'Смотреть знаки','quiet',null,moving||exposed||final));
    controls.push(btn('fight-move',icon(f.shield?'shield':'wave')+guard,'quiet','block',moving||!session.ready||exposed||final));
    controls.push(btn('fight-move',icon('moon')+'Уворот','quiet','dodge',moving||!session.ready||exposed||final));
    controls.push(btn('fight-move',icon(f.weapon==='fists'?'stone':'sword')+(f.weapon==='fists'?'Удар рукой':'Удар мечом'),'gold',
      'strike',moving||!exposed||final));
    if(f.weapon==='thread')controls.push(btn('fight-move',icon('legend')+'Свет Нити · '+f.charge+'/'+RITES.ultimateGoal,'quiet ultimate',
      'ultimate',moving||!exposed||f.charge<RITES.ultimateGoal||final));
    controls.push(btn('retreat','Отступить','quiet',null,moving||final));
    if(final)return say('foe','<p>Врата твои, рыцарь. Пусть Нить укажет дорогу.</p>');
    return '<div class="fight-controls"><p>'+(exposed?'Минотавр открыт для удара.':prompts[phase])+' '+roleText+'</p>'+
      '<div class="battle-cues" aria-label="Угрозы">'+cues+'</div>'+row(...controls)+
      (session.feedback?'<p class="scene-feedback'+(session.bad?' bad':'')+'" role="status">'+session.feedback+'</p>':'')+'</div>';
  }
  return {icon,btn,head,dialog,row,say,setupNotes,setup,ledger,briefGoal,formatTime,who,workHead,task,fightHead,fight};
})();
