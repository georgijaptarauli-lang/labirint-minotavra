'use strict';

const LAB = (() => {
  const width=53, height=43;
  const tiles=Array.from({length:height},()=>Array(width).fill(false));
  const places=[
    {id:'center',x:26,y:21,area:[23,18,7,7],title:'Зал пробуждения',region:'center'},
    {id:'shield',x:7,y:8,area:[4,5,7,6],title:'Караульная крипта',short:'Щит',region:'armory',
      intro:'Красный лев на щите. Мой герб. Ремни всё ещё держатся.'},
    {id:'fresco',x:22,y:7,area:[18,4,9,7],title:'Хранилище фресок',short:'Фрески',region:'fresco',skill:'Зрительная память',seal:'eye',
      intro:'Под копотью остались рисунки. Огонь пробегает по стене, и знаки оживают. Надо запомнить, где они.'},
    {id:'sword',x:38,y:8,area:[35,5,7,6],title:'Ниша оруженосца',short:'Меч',region:'armory',
      intro:'Моя рукоять. Кто-то положил меч у подножия саркофага.'},
    {id:'exit',x:47,y:5,area:[44,2,7,8],title:'Врата рассвета',short:'Выход',region:'exit'},
    {id:'logic',x:9,y:20,area:[5,17,9,7],title:'Палата ключника',short:'Ключник',region:'logic',skill:'Логика',seal:'key',
      intro:'Ключи когда-то лежали на полке. Прочти мои зарубки и верни каждому ключу его место.'},
    {id:'seals',x:43,y:20,area:[39,17,9,7],title:'Усыпальница печатей',short:'Печати',region:'seals',skill:'Внимание',seal:'sun',
      intro:'У каждой каменной печати свои приметы. Сдвину только те, что указаны на стене.'},
    {id:'archive',x:7,y:34,area:[3,31,9,7],title:'Звёздный архив',short:'Архив',region:'archive',skill:'Дополнительное задание',seal:'star',
      intro:'Один древний рельеф уцелел. Восстанови созвездие по надписям, и забери оберег со стенной полки.'},
    {id:'echo',x:19,y:33,area:[15,30,9,7],title:'Зал отзвуков',short:'Отзвуки',region:'echo',skill:'Слуховая память',seal:'echo',
      intro:'Четыре инструмента, а засов открывается только на правильную цепочку. Сначала послушаю каждый из них.'},
    {id:'balance',x:33,y:35,area:[29,32,9,7],title:'Весы у подземной реки',short:'Весы',region:'balance',skill:'Счёт',seal:'scale',
      intro:'Канат подъёмника натянут. Если уравновесить чаши, корзина вынырнет из воды.'},
    {id:'legend',x:45,y:34,area:[41,31,9,7],title:'Гробница Проводника',short:'Клинок Нити',region:'legend',
      intro:'Звёздное железо ещё светится. Три печати в углублениях снимают каменный засов.'}
  ];

  const dirs={up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]};
  const edges=Object.values(dirs);
  const key=(x,y)=>y*width+x;
  const coord=id=>[id%width,Math.floor(id/width)];
  const walkable=(x,y)=>tiles[y]?.[x]===true;
  const cell=n=>Math.floor(n+.5);
  const distance=(x,y,xx,yy)=>Math.abs(x-xx)+Math.abs(y-yy);
  const gap=(x,y,xx,yy)=>Math.hypot(x-xx,y-yy);
  let seed=211592;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const dig=(x,y)=>{tiles[y][x]=true};
  function digMaze(){
    const stack=[[25,21]];
    dig(25,21);
    while(stack.length){
      const [x,y]=stack.at(-1);
      const options=edges.map(([dx,dy])=>[x+2*dx,y+2*dy,dx,dy]).filter(([a,b])=>
        a>0&&a<width-1&&b>0&&b<height-1&&!walkable(a,b));
      if(!options.length){stack.pop();continue}
      const [xx,yy,dx,dy]=options[Math.floor(random()*options.length)];
      dig(x+dx,y+dy);dig(xx,yy);stack.push([xx,yy]);
    }
    for(let y=2;y<height-2;y++)for(let x=2;x<width-2;x++){
      if(walkable(x,y)||random()>.126)continue;
      const horiz=walkable(x-1,y)&&walkable(x+1,y),vert=walkable(x,y-1)&&walkable(x,y+1);
      if(horiz!==vert)dig(x,y);
    }
    for(const {area:[x,y,w,h]} of places)
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dig(i,j);
  }
  digMaze();

  for(const place of places){
    const [x,y,w]=place.area;
    place.front=y-.48;
    place.focus={x:place.x,y:y+1.14};
    place.loot={x:x+w-1.12,y:y+.05};
    place.station={x:place.x,y:place.y};
  }
  const tasks=places.filter(p=>p.skill&&p.id!=='archive');
  const rooms=Object.fromEntries(places.map(p=>[p.id,p]));
  const keys=['eye','echo','key','sun','scale'];
  const levels={
    easy:{name:'Лёгкий',grades:'1–4 классы',weight:0,guard:6,boss:10,note:'Небольшие наборы знаков, простые суммы и короткие сигналы.'},
    medium:{name:'Средний',grades:'5–7 классы',weight:1,guard:5,boss:14,note:'Цепочки с лишними звуками, несколько условий и взаимосвязанные подсказки.'},
    hard:{name:'Сложный',grades:'8–11 классы',weight:2,guard:4,boss:17,note:'Составные фильтры, обратные сигналы, ограничения на порядок и расчёты в несколько действий.'}
  };
  const placeAt=(x,y)=>places.find(({area:[a,b,w,h]})=>x>=a-.5&&x<a+w-.5&&y>=b-.5&&y<b+h-.5);
  const nearby=(x,y)=>places.find(p=>p.id!=='center'&&gap(x,y,p.x,p.y)<1.50);
  const neighbors=(x,y)=>edges.map(([dx,dy])=>[x+dx,y+dy]).filter(([a,b])=>walkable(a,b));

  function path(ax,ay,bx,by){
    if(!walkable(ax,ay)||!walkable(bx,by))return [];
    const from=key(ax,ay),to=key(bx,by);
    const queue=[from],parent=new Int32Array(width*height).fill(-2);
    parent[from]=-1;
    for(let i=0;i<queue.length;i++){
      const n=queue[i];
      if(n===to){
        const result=[];
        for(let curr=n;curr!==-1;curr=parent[curr])result.push(coord(curr));
        return result.reverse();
      }
      for(const [x,y] of neighbors(...coord(n))){
        const child=key(x,y);
        if(parent[child]!==-2)continue;
        parent[child]=n;
        queue.push(child);
      }
    }
    return [];
  }
  // Sample the continuous ray so adjacent corners block sight consistently with movement.
  function ray(ax,ay,bx,by){
    const steps=Math.ceil(gap(ax,ay,bx,by)*6);
    for(let i=1;i<steps;i++){
      if(!walkable(cell(ax+(bx-ax)*i/steps),cell(ay+(by-ay)*i/steps)))return false;
    }
    return true;
  }
  function sight(x,y,radius=5.1){
    const light=new Map(),cx=cell(x),cy=cell(y);
    for(let yy=Math.max(0,cy-6);yy<=Math.min(height-1,cy+6);yy++)
      for(let xx=Math.max(0,cx-7);xx<=Math.min(width-1,cx+7);xx++){
        const d=Math.hypot((xx-x)*.87,(yy-y)*1.02);
        if(d>radius||!walkable(xx,yy)||!ray(x,y,xx,yy))continue;
        light.set(key(xx,yy),Math.max(.18,1-d/(radius*1.14)));
      }
    return light;
  }

  const collisionOffsets=[[1,0],[0,1],[-1,0],[0,-1],[.71,.71],[-.71,.71],[.71,-.71],[-.71,-.71]];
  const fits=(x,y,r=.24)=>walkable(cell(x),cell(y))&&collisionOffsets.every(([dx,dy])=>walkable(cell(x+dx*r),cell(y+dy*r)));
  function move(x,y,dx,dy,r=.24){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.115));
    const sx=dx/steps,sy=dy/steps;
    for(let i=0;i<steps;i++){
      if(fits(x+sx,y+sy,r)){x+=sx;y+=sy}
      else{
        if(fits(x+sx,y,r))x+=sx;
        if(fits(x,y+sy,r))y+=sy;
      }
    }
    return [x,y];
  }
  function steer(x,y,dx,dy,axis,r=.24){
    const direct=move(x,y,dx,dy,r);
    if(!axis)return direct;
    const along=axis==='x'?0:1,across=1-along;
    const position=[x,y],delta=[dx,dy],stride=delta[along];
    if(Math.abs(stride)<.015||Math.abs(direct[along]-position[along])>Math.abs(stride)*.35)return direct;
    const offset=Math.round(direct[across])-direct[across];
    if(Math.abs(offset)<.025||Math.abs(offset)>.55)return direct;
    const entrance=[...direct];
    entrance[across]+=offset;
    if(!fits(...entrance,r))return direct;
    entrance[along]+=Math.sign(stride)*.37;
    if(!fits(...entrance,r))return direct;
    const correction=[0,0];
    correction[across]=Math.sign(offset)*Math.min(Math.abs(offset),Math.abs(stride)*.94);
    return move(...direct,...correction,r);
  }
  const checkpoint=[rooms.center.x,rooms.center.y];
  const patrolStops=[rooms.fresco,rooms.sword,rooms.seals,rooms.legend,rooms.balance,rooms.echo,rooms.archive,rooms.logic,rooms.shield,rooms.center,rooms.fresco];
  const patrol=patrolStops.slice(1).flatMap((point,i)=>path(patrolStops[i].x,patrolStops[i].y,point.x,point.y).slice(0,-1));
  const walkCount=tiles.flat().filter(Boolean).length;
  const roomKey=id=>places.findIndex(p=>p.id===id);
  const floorIds=tiles.flatMap((row,y)=>row.flatMap((walk,x)=>walk?[key(x,y)]:[]));
  const boundaries=floorIds.flatMap(id=>{
    const [x,y]=coord(id);
    return Object.entries(dirs).flatMap(([side,[dx,dy]])=>walkable(x+dx,y+dy)?[]:[{x,y,side,id}]);
  });

  function newRun(level,players,seed){
    return {version:2,level,players,seed,x:checkpoint[0],y:checkpoint[1],facing:'down',seen:[],discovered:[],
      gear:{shield:false,sword:false,legend:false,amulet:false},done:{},opened:{},rounds:{},
      defeated:false,encounter:0,gateAlert:false,intro:false,finished:false,seconds:0,errors:0};
  }
  function migrate(data){
    if(!data||!levels[data.level]||![1,2,3].includes(data.players))return null;
    const base=newRun(data.level,data.players,data.seed);
    if(data.version===2&&fits(data.x,data.y))return {...base,...data,gear:{...base.gear,...data.gear}};
    if(data.version!==1)return null;
    return {...base,gear:{...base.gear,...data.gear},done:data.done||{},rounds:data.rounds||{},defeated:!!data.defeated,
      seconds:data.seconds||0,errors:data.errors||0,finished:!!data.finished};
  }
  function objective(state,place){
    if(['shield','sword','legend'].includes(place.id))return !!state.gear[place.id];
    if(place.id==='exit')return state.finished;
    return !!state.done[place.id];
  }
  const sealCount=state=>tasks.filter(p=>state.done[p.id]).length;
  const armed=state=>!!(state.gear.sword||state.gear.legend);
  const canLeave=state=>state.defeated&&sealCount(state)===tasks.length&&state.gear.legend;
  const weapon=gear=>gear.legend?'thread':gear.sword?'steel':'fists';

  return {width,height,tiles,places,rooms,tasks,keys,levels,dirs,key,coord,cell,walkable,neighbors,distance,gap,roomKey,placeAt,nearby,
    path,ray,sight,move,steer,fits,patrol,floorIds,boundaries,checkpoint,totalWalkable:walkCount,newRun,migrate,objective,sealCount,armed,canLeave,weapon};
})();
if(typeof module!=='undefined')module.exports=LAB;
