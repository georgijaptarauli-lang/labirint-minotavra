'use strict';

const RITES = (() => {
  const signs = {
    eye:'Глаз', moon:'Луна', star:'Звезда', sun:'Солнце', flame:'Огонь', leaf:'Лист', wave:'Волна',
    key:'Ключ', echo:'Колокол', scale:'Весы', shield:'Щит', sword:'Меч', legend:'Клинок Нити',
    urn:'Амфора', stone:'Камень', bolt:'Гром', wood:'Дерево', drum:'Барабан', strings:'Лира',
    mote:'Оберег', gate:'Врата'
  };
  const shapes = ['moon','sun','flame','leaf','wave','star','eye','key'];
  const instruments = ['echo','drum','wood','strings'];
  const materials = {bronze:'бронза',jade:'нефрит',silver:'серебро'};
  const materialsText = {bronze:'из бронзы',jade:'из нефрита',silver:'из серебра'};
  const sections = {
    fresco:['Первая фреска','Зал красок','Знаки художника'],
    echo:['Первый отзвук','Второй свод','Последний сигнал'],
    logic:['Полка ключника','Тайный порядок','Ключ от склепа'],
    seals:['Плита привратника','Знаки мастеров','Печать рода'],
    balance:['Груз подъёмника','Две меры','Противовес'],
    archive:['Каменное небо','Созвездие Проводника']
  };
  const seedRandom = seed => {
    let n=seed|0;
    return () => {
      n=(n+0x6d2b79f5)|0;
      let t=Math.imul(n^(n>>>15),1|n);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  };
  const list = (n,callback) => Array.from({length:n},(_,i)=>callback(i));
  const pick = (items,rng) => items[Math.floor(rng()*items.length)];
  function shuffled(items,rng){
    const deck=[...items];
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  const split = (n,players) => list(players,i=>list(Math.floor((i+1)*n/players)-Math.floor(i*n/players), j=>Math.floor(i*n/players)+j));
  const deal = (items,players) => split(items.length,players).map(indices=>indices.map(i=>items[i]));
  const equals = (first,second) => first.length===second.length&&first.every((n,i)=>n===second[i]);
  const sameSet = (first,second) => equals([...first].sort(),[...second].sort());
  const cap = s => s[0].toUpperCase()+s.slice(1);
  const markText = (n) => n===1?'1 насечка':n<5?n+' насечки':n+' насечек';

  function fresco(level,stage,rng,players){
    const columns=level===2?5:level===0&&stage===0?3:4;
    const size=columns*(level===2?4:3);
    const numbered=level===2&&stage>0;
    const reverse=numbered&&stage===2;
    const mixed=level>0||stage>0;
    const mark=pick(shapes,rng), tint=pick(Object.keys(materials),rng);
    const alt=reverse?pick(shapes.filter(x=>x!==mark),rng):null;
    const targets=alt?[mark,alt]:[mark], misses=shapes.filter(x=>!targets.includes(x));
    const cells=list(size,()=>({shape:pick(misses,rng),tint:pick(Object.keys(materials),rng)}));
    const total=Math.max(players,Math.min(size-1,[3,4,5][stage]+level));
    const parts=split(size,players).map((indices,i)=>{
      const count=Math.floor((i+1)*total/players)-Math.floor(i*total/players);
      const shown=shuffled(indices,rng).slice(0,count);
      for(const [j,id] of shown.entries())cells[id]={shape:targets[j%targets.length],tint,order:numbered?j+1:0};
      if(mixed)for(const [j,id] of shuffled(indices.filter(n=>!shown.includes(n)),rng).entries()){
        if(j%2===0)cells[id]={shape:pick(targets,rng),tint:pick(Object.keys(materials).filter(t=>t!==tint),rng),order:numbered?j+count+1:0};
        else cells[id].tint=tint;
      }
      return {indices,answer:reverse?[...shown].reverse():shown};
    });
    const target=targets.map(id=>'«'+signs[id]+'»').join(' и ')+(mixed?' '+materialsText[tint]:'');
    const order=numbered?(reverse?' Нажми их от большего номера к меньшему.':' Нажми их от меньшего номера к большему.'):'';
    return {type:'fresco',columns,cells,parts,numbered,ordered:numbered,
      glimpse:[8500,7200,5900][level]+stage*390,
      summary:'Запомни плиты со '+(alt?'знаками ':'знаком ')+target+'.'+order,
      clue:'Когда рисунки погаснут, коснись нужных плит на стене.'};
  }

  function echo(level,stage,rng,players){
    const mode=level===0?['plain','plain','skip'][stage]:
      level===1?['plain','reverse','between'][stage]:['skipReverse','between','betweenReverse'][stage];
    const skip=mode==='skip'||mode==='skipReverse', reverse=['reverse','skipReverse','betweenReverse'].includes(mode);
    const between=mode==='between'||mode==='betweenReverse';
    const main=between?instruments.filter(s=>s!=='echo'):skip?instruments.filter(s=>s!=='wood'):instruments;
    const length=[4,5,6][level]+stage-(players>1?1:0);
    const parts=list(players,()=>{
      const answer=list(length,()=>pick(main,rng));
      const source=reverse?[...answer].reverse():[...answer];
      if(skip)for(let i=0;i<level+1;i++)source.splice(1+Math.floor(rng()*(source.length-1)),0,'wood');
      if(between)return {source:['drum','strings','echo',...source,'echo','wood','drum'],answer};
      return {source,answer};
    });
    const summaries={
      plain:'Повтори звуки в том же порядке.',
      skip:'Повтори звуки по порядку, пропуская удар по дереву.',
      reverse:'Повтори звуки с конца. Начни с того, который прозвучал последним.',
      skipReverse:'Убери из цепочки удары по дереву. Остальные звуки повтори с конца.',
      between:'Повтори только звуки между первым и вторым колоколом. Сами колокола пропусти.',
      betweenReverse:'Запомни звуки между двумя колоколами и повтори их с конца. Сами колокола пропусти.'
    };
    return {type:'echo',parts,mode,summary:summaries[mode],clue:'Коснись инструментов, чтобы узнать тембры. Затем прослушай цепочку.'};
  }

  function seals(level,stage,rng,players){
    const columns=level===2?5:4,n=level===2?20:12;
    const mark=pick(shapes,rng), other=pick(shapes.filter(x=>x!==mark),rng);
    const tint=pick(Object.keys(materials),rng), secondTint=pick(Object.keys(materials).filter(t=>t!==tint),rng);
    const cuts=1+Math.floor(rng()*4),otherCuts=1+cuts%4;
    const complex=level===2&&stage>0;
    const checkCuts=level>0||stage>0;
    const altSign=stage===2?other:mark;
    const matches=card=>(card.shape===mark&&card.tint===tint&&(!checkCuts||card.cuts===cuts))||
      (complex&&card.shape===altSign&&card.tint===secondTint&&card.cuts===otherCuts);
    const cells=[];
    const parts=split(n,players).map((indices,i)=>{
      const answer=[];
      indices.forEach((index,j)=>{
        const correct=j===i%indices.length||j===indices.length-1&&indices.length>=5||level===2&&j===3;
        const second=complex&&(j+i)%2===1;
        const card={shape:second?altSign:mark,tint:second?secondTint:tint,cuts:second?otherCuts:cuts};
        if(!correct){
          const chance=Math.floor(rng()*(checkCuts?3:2));
          if(chance===0)card.shape=pick(shapes.filter(x=>x!==mark&&x!==altSign),rng);
          if(chance===1)card.tint=Object.keys(materials).find(x=>x!==tint&&(!complex||x!==secondTint));
          if(chance===2)card.cuts=1+card.cuts%4;
        }
        cells[index]=card;
        if(matches(card))answer.push(index);
      });
      return {indices,answer};
    });
    const cutsText=x=>' · '+markText(x);
    const first='«'+signs[mark]+'» '+materialsText[tint]+(checkCuts?cutsText(cuts):'');
    const second='«'+signs[altSign]+'» '+materialsText[secondTint]+cutsText(otherCuts);
    return {type:'seals',columns,cells,parts,summary:'Отметь '+first+(complex?' или '+second:'')+'.',
      clue:complex?'У печати должны совпасть все признаки одного из двух вариантов.':'Сверь рисунок, материал и насечки каждого камня.'};
  }

  function constraint(rule,order){
    const [type,a,b,value]=rule, x=order.indexOf(a), y=order.indexOf(b);
    if(type==='place')return x===value;
    if(type==='next')return x+1===y;
    if(type==='before')return x<y;
    if(type==='apart')return Math.abs(x-y)===value;
    if(type==='parity')return (x+1)%2===value;
    return (x<y&&y<order.indexOf(value))||(x>y&&y>order.indexOf(value));
  }
  const name = key => '«'+signs[key]+'»';
  function ruleText([type,a,b,v]){
    if(type==='place')return name(a)+' занимает место '+(v+1)+'.';
    if(type==='next')return name(a)+' стоит сразу перед знаком '+name(b)+'.';
    if(type==='before')return name(a)+' стоит левее знака '+name(b)+'.';
    if(type==='apart')return 'Между знаками '+name(a)+' и '+name(b)+' '+(['','нет других знаков','ровно один знак','ровно два знака','ровно три знака','ровно четыре знака'][v])+'.';
    if(type==='parity')return name(a)+' стоит на '+(v?'нечётном':'чётном')+' месте.';
    return name(b)+' стоит между знаками '+name(a)+' и '+name(v)+'.';
  }
  function permutations(values){
    if(!values.length)return [[]];
    return values.flatMap((x,i)=>permutations(values.filter((_,k)=>k!==i)).map(rest=>[x,...rest]));
  }
  function logic(level,stage,rng,players,bonus=false){
    const size=bonus?[4,5,7][level]:Math.min(7,4+level+Number(stage>0));
    const solution=shuffled(shapes,rng).slice(0,size);
    const tests=solution.flatMap((a,i)=>{
      const next=solution[i+1], far=solution[i+2], distant=solution[i+3];
      if(level===0)return [['place',a,null,i],...(next?[['next',a,next]]:[])];
      return [['place',a,null,i],['parity',a,null,(i+1)%2],
        ...(next?[['before',a,next],['next',a,next]]:[]),
        ...(far?[['apart',a,far,2],['between',a,next,far]]:[]),
        ...(distant?[['apart',a,distant,3],['between',a,far,distant]]:[])];
    });
    const ordered=shuffled(tests,rng);
    if(level>0)ordered.sort((a,b)=>Number(a[0]==='place')-Number(b[0]==='place'));
    const rules=[];
    let options=permutations(solution);
    while(options.length>1){
      let best, valid=options;
      for(const rule of ordered){
        if(rules.includes(rule))continue;
        const matching=options.filter(candidate=>constraint(rule,candidate));
        const penalty=level===2&&rule[0]==='place'?Math.ceil(options.length*.52):0;
        const bestPenalty=best&&level===2&&best[0]==='place'?Math.ceil(options.length*.52):0;
        if(matching.length<options.length&&(!best||matching.length+penalty<valid.length+bestPenalty)){best=rule;valid=matching}
      }
      rules.push(best);
      options=valid;
    }
    for (const extra of ordered) {
      if(rules.length>=players||rules.includes(extra))continue;
      rules.push(extra);
    }
    return {type:'logic',options:shuffled(solution,rng),rules,answer:solution,
      clues:deal(rules.map(ruleText),players),bonus,
      summary:bonus?'Расставь знаки созвездия слева направо по надписям на рельефе.':'Размести ключи на полке слева направо с учётом всех записок.',
      clue:'Перетащи знак на любое место. Можно также выбрать знак, а затем коснуться нужного гнезда.'};
  }
  function balance(level,stage,rng,players){
    const size=[7,9,12][level], kinds=['stone','urn','flame'];
    const weights=list(size,i=>({number:i,weight:[1,3,7][level]+Math.floor(rng()*[7,15,24][level]),shape:kinds[i%3]}));
    const count=Math.min(size-2,[2,3,4][level]+Number(stage>0));
    const sample=shuffled(weights,rng).slice(0,count), target=sample.reduce((n,item)=>n+item.weight,0);
    const need=(level>0&&stage>0)?sample[0].shape:null;
    const amount=need?sample.filter(item=>item.shape===need).length:0;
    const secondKind=level===2&&stage===2?sample.find(item=>item.shape!==need)?.shape:null;
    const secondWeight=secondKind?sample.filter(item=>item.shape===secondKind).reduce((n,item)=>n+item.weight,0):0;
    const a=Math.floor(target/2), b=1+Math.floor(rng()*5), c=target-a;
    const factor=Math.max(2,Math.floor(target/6));
    const delta=target-factor*6;
    const formula=level===2?
      (stage===2?'('+a*2+' ÷ 2 + '+b+') × 2 − '+(2*(a+b)-target):factor+' × (4 + 2) + '+delta):
      stage===0?String(target):a+' + '+c;
    const requirements=['На подъёмнике должно лежать '+count+(count<=4?' груза.':' грузов.')];
    if(need)requirements.push(level===2?'Грузов со знаком '+name(need)+' ровно '+amount+'.':'Нужен хотя бы один груз со знаком '+name(need)+'.');
    if(secondKind)requirements.push('Вес грузов со знаком '+name(secondKind)+' в сумме '+secondWeight+' мер.');
    const brief=['Правая чаша весит '+formula+' мер.',...requirements];
    if(brief.length<players)brief.push('Один груз можно поставить только один раз.');
    return {type:'balance',weights,target,need,count,amount:level===2?amount:0,secondKind,secondWeight,formula,
      answer:sample.map(item=>item.number),clues:deal(brief,players),
      summary:'Уравновесь чаши и выполни условия подъёмника.',
      clue:'Коснись грузов, чтобы положить их на левую чашу. Повторное нажатие их снимает.'};
  }

  const generators={fresco,echo,logic,seals,balance,archive:(...args)=>logic(...args,true)};
  const stageCount=id=>sections[id].length;
  function task(id,level,stage,seed,players){
    const rng=seedRandom(seed+Object.keys(sections).indexOf(id)*3389+stage*157+level*9967);
    return {...generators[id](level,stage,rng,players), title:sections[id][stage]};
  }
  function success(puzzle,answer,part=0){
    if(puzzle.type==='balance'){
      const chosen=[...new Set(answer)].map(i=>puzzle.weights[i]);
      return chosen.length===puzzle.count&&chosen.every(Boolean)&&
        chosen.reduce((n,item)=>n+item.weight,0)===puzzle.target&&
        (!puzzle.need||(puzzle.amount?chosen.filter(item=>item.shape===puzzle.need).length===puzzle.amount:chosen.some(item=>item.shape===puzzle.need)))&&
        (!puzzle.secondKind||chosen.filter(item=>item.shape===puzzle.secondKind).reduce((n,item)=>n+item.weight,0)===puzzle.secondWeight);
    }
    if(puzzle.type==='logic')return answer.length===puzzle.options.length&&sameSet(answer,puzzle.options)&&puzzle.rules.every(rule=>constraint(rule,answer));
    const expected=puzzle.parts[part].answer;
    return puzzle.type==='echo'||puzzle.ordered?equals(answer,expected):sameSet(answer,expected);
  }

  const fightActions={block:'Щит',dodge:'Уворот',strike:'Меч',ultimate:'Свет Нити'};
  const fightPhases=['Каменный натиск','Ложные замахи','Топот в темноте'];
  const ultimateGoal=11;
  function phaseOf(fight){
    if(fight.hp<=Math.floor(fight.maxHp/3))return 2;
    if(fight.hp<=Math.floor(fight.maxHp*2/3))return 1;
    return 0;
  }
  function startFight(level,gear,seed,attempt){
    const maxHp=[10,14,17][level],maxGuard=[6,5,4][level]+Number(gear.amulet);
    return {level,weapon:gear.legend?'thread':gear.sword?'steel':'fists',shield:gear.shield,
      hp:maxHp,maxHp,guard:maxGuard,maxGuard,charge:0,rage:0,seed,attempt,turn:0,step:0};
  }
  function attackPlan(fight){
    const phase=phaseOf(fight),level=fight.level;
    const rng=seedRandom(fight.seed+fight.attempt*19207+fight.turn*129);
    const growth=Math.min(3,Math.floor(fight.rage/4));
    const size=(phase===0?[1,2,3][level]:phase===1?[2,3,4][level]:[2,3,4][level])+growth;
    const cues=list(size,()=>{
      if(phase===2){
        const beats=Math.floor(rng()*[3,4,5][level])+1;
        return {kind:'beats',beats,action:beats%2?'dodge':'block'};
      }
      const charge=rng()<.5;
      return {kind:charge?'charge':'swing',action:charge?'block':'dodge'};
    });
    if(phase===1)for(let i=0;i<level+1+Math.floor(growth/2);i++)
      cues.splice(Math.floor(rng()*(cues.length+1)),0,{kind:'dust'});
    const answer=cues.flatMap(cue=>cue.action?[cue.action]:[]);
    if(phase===1&&level===2)answer.reverse();
    return {phase,cues,answer,memorize:phase>0||fight.rage>0,reverse:phase===1&&level===2,
      watchMs:Math.round((2450+cues.length*680)*.982**fight.rage),
      beatSpacing:Math.max(145,Math.round(235*.984**fight.rage))};
  }
  function takeAction(fight,plan,action){
    const exposed=fight.step>=plan.answer.length,legend=fight.weapon==='thread';
    if(fight.guard<=0||fight.hp<=0)return {effect:'blocked'};
    if(action==='ultimate'&&(!legend||fight.charge<ultimateGoal||!exposed))return {effect:'blocked'};
    if(exposed&&(action==='strike'||action==='ultimate')){
      const damage=action==='ultimate'?5:legend?2:fight.weapon==='steel'?1:.5;
      const limit=plan.phase===0?Math.floor(fight.maxHp*2/3):plan.phase===1?Math.floor(fight.maxHp/3):0;
      const previous=fight.hp;
      fight.hp=Math.max(limit,fight.hp-damage);
      fight.charge=action==='ultimate'?0:Math.min(ultimateGoal,fight.charge+Number(legend));
      if(fight.weapon==='fists')fight.rage++;
      fight.step=0;fight.turn++;
      return {effect:action,damage:previous-fight.hp,won:fight.hp===0,phase:phaseOf(fight)!==plan.phase};
    }
    if(!exposed&&action===plan.answer[fight.step]){
      fight.step++;
      const open=fight.step===plan.answer.length;
      if(legend&&open)fight.charge=Math.min(ultimateGoal,fight.charge+1);
      return {effect:action,exposed:open};
    }
    fight.guard--;fight.step=0;fight.turn++;
    return {effect:'hit',lost:fight.guard===0};
  }

  return {signs,instruments,materials,markText,seedRandom,stageCount,task,success,fightActions,fightPhases,ultimateGoal,startFight,attackPlan,takeAction,phaseOf};
})();
if(typeof module!=='undefined')module.exports=RITES;
