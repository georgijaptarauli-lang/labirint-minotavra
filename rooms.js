'use strict';

const LAB_ROOMS=(()=>{
  const propsByRoom={
    center:[[-2.2,-1.7,'pillar'],[2.2,-1.7,'pillar'],[-2.44,1.35,'urns'],[2.62,1.36,'rubble']],
    shield:[[-2.1,-1.52,'sarcophagus'],[2.3,.8,'urns'],[1.69,-1.7,'pillar']],
    sword:[[-1.88,-1.30,'sarcophagus'],[1.75,-1.40,'pillar'],[2.44,.85,'rubble']],
    fresco:[[-3.14,-1.8,'pillar'],[3.24,-1.9,'pillar'],[-2.6,.7,'urns'],[2.5,1.8,'rubble']],
    seals:[[-3.24,-1.08,'sarcophagus'],[3.12,.72,'sarcophagus'],[-2.9,1.53,'urns']],
    echo:[[-3.19,-1.41,'pillar'],[3.26,-1.38,'pillar'],[-2.64,.70,'desk'],[2.5,1.26,'rubble']],
    logic:[[-3.25,-1.11,'desk'],[2.98,.65,'urns'],[3.31,-1.56,'pillar']],
    archive:[[-3.1,-1.52,'desk'],[2.93,1.29,'rubble'],[3.17,-1.53,'pillar']],
    balance:[[-2.96,1.43,'urns'],[2.46,.11,'lift'],[-3.19,-1.6,'pillar']],
    legend:[[-2.39,-1.71,'sarcophagus'],[2.48,-1.66,'pillar'],[2.55,1.1,'urns']],
    exit:[[-2.51,-1.73,'pillar'],[2.06,-1.72,'pillar'],[1.89,1.96,'rubble']]
  };
  const accent={
    center:'#b7ab7c',fresco:'#e4ad85',seals:'#d3abc9',echo:'#e6c690',logic:'#8ec9c5',
    balance:'#92dac5',archive:'#a5dbdc',exit:'#ffdb9c',legend:'#a5ead4',armory:'#d5b37b'
  };
  const gearTitles={sword:'Меч Эдрика',shield:'Щит Эдрика',legend:'Клинок Нити'};
  const card=(kind,id,x,y,z,w,h,extra={})=>({kind,id,x,y,z,w,h,...extra});
  function furniture(place){
    return (propsByRoom[place.id]||[]).map(([dx,dy,name],i)=>{
      const size={pillar:[.66,1.46],urns:[.94,.69],sarcophagus:[1.51,.91],rubble:[1.03,.43],lift:[1.5,1.54],desk:[1.33,.81]}[name];
      return card('furniture',place.id+'-prop-'+i,place.x+dx,place.y+dy,size[1]/2,...size,{asset:'prop-'+name});
    });
  }
  function board(place,puzzle,work){
    const type=puzzle.type,z=place.front+.16;
    const active=!!work, part=puzzle.parts?.[work?.part??0];
    const turn=work?.mode??(type==='seals'?'input':'ready');
    const chosen=work?.answer??[];
    const nodes=[];
    if(type==='fresco'||type==='seals'){
      const rows=Math.ceil(puzzle.cells.length/puzzle.columns);
      const spacing=puzzle.columns===5?.96:1.04;
      for(const [i,tile] of puzzle.cells.entries()){
        const col=i%puzzle.columns,row=Math.floor(i/puzzle.columns);
        const x=place.x+(col-(puzzle.columns-1)/2)*spacing;
        const show=type==='seals'||turn==='shown'&&part.indices.includes(i);
        const here=place.front+.12;
        nodes.push(card('tile','plate-'+i,x,here,1.67-(row-(3-rows)*.5)*.49,spacing-.06,.43,{
          active:active&&turn==='input'&&part.indices.includes(i),action:'pick',value:i,shown:show,tile,face:type,
          picked:chosen.includes(i),dim:active&&!part.indices.includes(i),order:puzzle.numbered,
          label:'Плита '+(i+1)+(show?', '+RITES.signs[tile.shape]+', '+RITES.materials[tile.tint]+
            (type==='seals'?', '+RITES.markText(tile.cuts):''):'')
        }));
      }
      if(type==='seals')nodes.push(card('clue','stone-rule',place.x-3.23,z,1.04,1.34,.73,
        {action:'read-clue',value:'rule',active,label:'Надпись у входа',lines:[puzzle.summary],num:'✦'}));
    }
    if(type==='echo'){
      const sound=puzzle.parts[work?.part??0].source[work?.sequenceIndex??-1];
      for(const [i,id] of RITES.instruments.entries()){
        nodes.push(card('instrument',id,place.x+(i-1.5)*1.31,z+.19,.95,1.10,1.07,
          {action:turn==='input'?'pick':'sound-test',value:id,active:active&&turn!=='playing'&&!work.complete,
            label:RITES.signs[id],live:turn==='playing'&&work.captions&&id===sound||work?.instrument===id}));
      }
    }
    if(type==='logic'){
      const n=puzzle.options.length, spacing=n===7?.75:.85;
      for(const [i,id] of puzzle.options.entries()){
        const x=place.x+(i-(n-1)/2)*spacing;
        const value=chosen[i];
        nodes.push(card('slot','slot-'+i,x,z+.81,.80,spacing-.07,.44,
          {action:'slot',value:i,active:active&&turn==='input',label:'Гнездо '+(i+1)+(value?' · '+RITES.signs[value]:''),
            sign:value,variant:puzzle.bonus?'relief':'lock',pull:value,picked:work?.selected===value&&!!value}));
        nodes.push(card('key','key-'+id,x,z+1.23,.37,spacing-.09,.37,
          {action:'select-key',value:id,active:active&&turn==='input'&&!chosen.includes(id),label:RITES.signs[id],
            sign:id,hidden:chosen.includes(id),pull:id,picked:work?.selected===id,variant:puzzle.bonus?'relief':'lock'}));
      }
    }
    if(type==='balance'){
      const columns=puzzle.weights.length>9?6:Math.ceil(puzzle.weights.length/2);
      for(const [i,weight] of puzzle.weights.entries()){
        const x=place.x+(i%columns-(columns-1)/2)*.74-.49;
        const y=z+2.04+Math.floor(i/columns)*.55;
        nodes.push(card('weight','weight-'+i,x,y,.25,.58,.45,{action:'pick',value:i,
          active:active&&turn==='input',picked:chosen.includes(i),weight,label:RITES.signs[weight.shape]+' · '+weight.weight+' мер'}));
      }
    }
    if(puzzle.clues){
      const ids=['I','II','III'];
      for(const [i,lines] of puzzle.clues.entries()){
        const x=place.x+(i-(puzzle.clues.length-1)/2)*(puzzle.clues.length===1?0:1.68);
        nodes.push(card('clue','clue-'+i,x,z,type==='logic'?1.67:1.58,puzzle.clues.length===1?2.54:1.56,.63,
          {action:'read-clue',value:i,active,label:puzzle.clues.length===1?'Надпись на рельефе':'Надпись '+ids[i],
            lines,num:ids[i],picked:work?.clue===i}));
      }
    }
    return nodes;
  }
  function layout(place,puzzle,work,state){
    const nodes=furniture(place);
    if(place.skill&&puzzle){
      nodes.push(...board(place,puzzle,work));
      const open=!!state.opened[place.id]||!!state.done[place.id];
      nodes.push(card('cache','cache-'+place.id,place.loot.x,place.loot.y,.79,1.08,1.10,
        {open,taken:!!state.done[place.id],seal:place.id==='archive'?'mote':place.seal,dip:place.id==='balance',
          action:'loot',value:place.id,active:open&&!state.done[place.id],label:place.id==='archive'?'Забрать оберег':'Забрать светящуюся печать'}));
    }
    if(['shield','sword','legend'].includes(place.id)){
      const legend=place.id==='legend';
      nodes.push(card('altar','altar-'+place.id,place.x,place.y-.17,.59,legend?2.12:1.16,1.00,
        {relic:place.id,taken:state.gear[place.id],seals:LAB.sealCount(state),
          action:'find',value:place.id,active:!state.gear[place.id],label:gearTitles[place.id]}));
    }
    if(place.id==='exit')nodes.push(card('gate','stone-gate',place.x,place.front+.06,1.02,2.1,2.15,{
      action:'interact',active:true,label:'Врата рассвета',value:'exit',open:state.finished,ready:LAB.canLeave(state),seals:LAB.sealCount(state)
    }));
    return nodes;
  }
  return {layout,accent,gearTitles};
})();
