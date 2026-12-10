'use strict';

const LAB_ART=(()=>{
  const files=[
    'floor','floor-moss','wall','cap','archivist','e-down','e-down-a','e-down-b','e-up','e-up-a','e-up-b',
    'e-side','e-side-a','e-side-b','e-fight','e-guard','e-strike','e-dodge','e-dodge-armed','e-fist',
    'e-invoke','e-radiate','e-settle',
    'm-idle','m-step-a','m-step-b','m-lunge','m-swing','m-kneel',
    'prop-sarcophagus','prop-urns','prop-rubble','prop-pillar','prop-lift','prop-desk'
  ];
  const images=Object.fromEntries(files.map(name=>{
    const image=new Image();
    image.src='assets/'+name+'.webp';
    return [name,image];
  }));
  const symbols={eye:'◉',moon:'☾',star:'✦',sun:'☼',flame:'♨',leaf:'❧',wave:'≋',key:'⚿',echo:'♬',
    scale:'⚖',shield:'⬟',sword:'†',legend:'✧',urn:'♜',stone:'⬢',bolt:'ϟ',wood:'▥',drum:'◍',
    strings:'♯',mote:'✷',gate:'▥',dust:'∴'};
  const materials={bronze:'#cb9360',jade:'#99c8ac',silver:'#d3e2ea'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const glyph=(id,extra='')=>'<span class="glyph '+extra+'" aria-hidden="true">'+(symbols[id]||'◇')+'</span>';
  const hash=(x,y,n=0)=>((Math.imul(x+15,38747)^Math.imul(y+73,231397)^Math.imul(n+98,9137))>>>0)%997/997;
  const loaded=id=>images[id]?.complete&&images[id].naturalWidth>0;
  const bound=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  const ease=n=>{const t=bound(n);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const stride={hero:1.88,foe:1.96};
  const footfall=(type,distance)=>Math.floor(distance/stride[type]*2+.75);
  const gaitIndex=(type,distance,walking)=>walking&&!reduced?Math.floor(distance/stride[type]*4+.5)%4:0;
  const timing={
    strike:{duration:1080,impact:.47},
    block:{duration:1010,impact:.49},
    dodge:{duration:1040,impact:.49},
    hit:{duration:990,impact:.49},
    ultimate:{duration:2920,impact:.56}
  };
  const mounts={
    'e-down':{feet:[[.33,.994],[.72,.994]],grip:[.84,.56]},
    'e-down-a':{feet:[[.73,.994]],grip:[.92,.55]},
    'e-down-b':{feet:[[.34,.994]],grip:[.78,.53]},
    'e-up':{feet:[[.28,.990],[.73,.990]],grip:[.09,.55]},
    'e-up-a':{feet:[[.69,.994]],grip:[.07,.59]},
    'e-up-b':{feet:[[.29,.993]],grip:[.10,.49]},
    'e-side':{feet:[[.38,.992],[.77,.949]],grip:[.36,.55],farGrip:[.92,.53]},
    'e-side-a':{feet:[[.29,.939],[.75,.992]],grip:[.20,.56],farGrip:[.91,.48]},
    'e-side-b':{feet:[[.26,.937],[.84,.993]],grip:[.77,.44],farGrip:[.72,.51]},
    'e-fight':{feet:[[.34,.987],[.73,.946]]},
    'e-guard':{feet:[[.36,.989],[.78,.961]],pivot:.52},
    'e-strike':{feet:[[.15,.986],[.70,.985]],pivot:.39},
    'e-dodge':{feet:[[.13,.982],[.77,.929]],grip:[.57,.39],farGrip:[.81,.47]},
    'e-dodge-armed':{feet:[[.13,.985],[.77,.935]]},
    'e-fist':{feet:[[.13,.985],[.78,.986]]},
    'e-invoke':{feet:[[.28,.994],[.83,.991]],grip:[.91,.64],blade:[.309,.065],pivot:.55},
    'e-radiate':{feet:[[.36,.994],[.87,.986]],grip:[.91,.64],blade:[.75,.044],pivot:.615},
    'e-settle':{feet:[[.20,.993],[.89,.986]],grip:[.80,.51],blade:[.80,.87],pivot:.57},
    'm-idle':{feet:[[.41,.988],[.84,.915]]},
    'm-step-a':{feet:[[.44,.988]]},
    'm-step-b':{feet:[[.52,.988]]},
    'm-swing':{feet:[[.27,.988],[.85,.967]],pivot:.55},
    'm-lunge':{feet:[[.37,.988],[.88,.975]],pivot:.66},
    'm-kneel':{feet:[[.45,.988],[.84,.941]]}
  };
  const shieldViews={
    down:{face:'front',width:.94,angle:-.11,dx:.044},
    up:{face:'back',width:.78,angle:.11,dx:-.041},
    left:{face:'front',width:.70,angle:.20,dx:.039},
    right:{face:'back',width:.53,angle:-.14,dx:.061,behind:true},
    arena:{face:'front',width:.56,angle:-.15,dx:.021}
  };

  function setup(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
    if(w<=0||h<=0)return null;
    const px=Math.round(w*dpr),py=Math.round(h*dpr);
    if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx,w,h};
  }
  function fill(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function path(c,data){
    c.beginPath();
    data.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();
  }
  function shape(c,data,color,edge){
    path(c,data);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke()}
  }
  function line(c,x,y,xx,yy,color,width=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function texture(c,name,x,y,w,h,fallback){
    if(loaded(name))c.drawImage(images[name],x,y,w,h);
    else fill(c,fallback,x,y,w,h);
  }
  function glow(c,x,y,r,center){
    const g=c.createRadialGradient(x,y,0,x,y,Math.max(1,r));
    g.addColorStop(0,center);g.addColorStop(1,'#0000');
    fill(c,g,x-r,y-r,2*r,2*r);
  }
  function vignette(c,w,h,top='#0a111700'){
    const g=c.createRadialGradient(w*.49,h*.46,h*.13,w*.49,h*.46,Math.hypot(w*.53,h*.55));
    g.addColorStop(0,top);g.addColorStop(.51,'#07101500');g.addColorStop(1,'#04080dd6');fill(c,g,0,0,w,h);
  }
  function text(c,value,x,y,px,color='#efe0b7',align='center',face='Georgia, serif'){
    c.font='600 '+Math.max(8,px)+'px '+face;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    c.fillText(value,x,y);
  }
  const sigil=(c,id,x,y,size,color)=>text(c,symbols[id]||'◇',x,y,size,color);

  function project(view,w,h,time){
    const tile=Math.max(63,Math.min(96,w/10.25))*view.zoom, th=tile*.72;
    const force=reduced?0:view.shake||0;
    const dx=Math.cos(time*.077)*force,dy=Math.sin(time*.093)*force*.65;
    const point=(x,y,z=0)=>[w*.50+(x-view.camX)*tile+dx,h*.49+(y-view.camY)*th-z*tile+dy];
    return {tile,th,point,box:o=>{
      const [x,y]=point(o.x,o.y,o.z);
      return {x:x-o.w*tile/2,y:y-o.h*tile/2,w:o.w*tile,h:o.h*tile};
    }};
  }
  function flame(c,x,y,s,t,blue){
    const wave=reduced?0:Math.sin(x*.038+t*.009);
    c.save();c.translate(x,y);
    line(c,0,5*s,0,17*s,'#786145',3*s);line(c,-5*s,5*s,5*s,5*s,'#99815d',2*s);
    c.shadowColor=blue?'#65e3b4':'#ffaa58';c.shadowBlur=15*s;
    shape(c,[[-5*s,4*s],[-4*s,-1*s],[-1*s,(-15+wave*3)*s],[2*s,-6*s],[5*s,.5*s],[2*s,5*s]],
      blue?'#8aebd0':'#ffd78a');
    oval(c,0,.7*s,2.1*s,4.5*s,blue?'#e1fff1':'#fff0c1');
    c.restore();
  }
  function drawFloors(c,bounds,pr,view){
    const stratum=new Path2D(), cells=[];
    for(let y=bounds.top;y<=bounds.bottom;y++)for(let x=bounds.left;x<=bounds.right;x++){
      const id=LAB.key(x,y);
      const light=view.visible.get(id)||0;
      if(!LAB.walkable(x,y)||(!view.seen.has(id)&&!light))continue;
      const [cx,cy]=pr.point(x,y),left=cx-pr.tile*.5,top=cy-pr.th*.5;
      stratum.rect(left,top,pr.tile+.23,pr.th+.25);
      cells.push({x,y,left,top,cx,cy,light});
    }
    c.save();c.clip(stratum);
    const block=2.86, w=pr.tile*block,h=pr.th*block;
    for(let y=Math.floor(bounds.top/block)*block;y<bounds.bottom+block;y+=block)
      for(let x=Math.floor(bounds.left/block)*block;x<bounds.right+block;x+=block){
        const [px,py]=pr.point(x-.5,y-.5);
        texture(c,hash(Math.round(x),Math.round(y),5)>.74?'floor-moss':'floor',px,py,w+.6,h+.6,'#29353b');
      }
    for(const {x,y,left,top,cx,cy,light} of cells){
      const room=LAB.placeAt(x,y);
      const shade=view.focusRoom===room?.id?Math.max(light,.65):light;
      if(room?.id==='balance'&&x>=room.x+2&&y>=room.area[1]+1){
        fill(c,'#204648bd',left,top,pr.tile+.25,pr.th+.25);
        if(hash(x,y,3)>.32)line(c,left+4,cy,left+pr.tile*.77,cy+3,'#77c3b634',1.45);
      }else if(room&&['archive','legend','fresco'].includes(room.region)){
        fill(c,LAB_ROOMS.accent[room.region]+'16',left,top,pr.tile+.2,pr.th+.2);
      }
      const dark=shade?(.13+.44*(1-shade)):.80;
      fill(c,'rgba(6,11,15,'+dark+')',left,top,pr.tile+.2,pr.th+.2);
      if(shade>.32&&hash(x,y,2)>.78){
        const a=pr.tile*.48,b=pr.th*.39;
        line(c,cx-a,cy+b,cx-a*.42,cy+b*.86,'#131d2259',1.9);
        line(c,cx-a*.42,cy+b*.86,cx+a*.13,cy+b*1.03,'#1b252984',1.5);
        oval(c,cx+a*.61,cy-b*.70,pr.tile*.064,pr.th*.023,'#b09a6c45');
      }
    }
    for(const place of LAB.places){
      const [x,y]=pr.point(place.x,place.y+.25);
      if(!view.visible.has(LAB.key(place.x,place.y))&&view.focusRoom!==place.id)continue;
      const hue=LAB_ROOMS.accent[place.region]||'#b9aa89';
      c.strokeStyle=hue+'4e';c.lineWidth=1.2;
      if(['center','archive','legend','fresco'].includes(place.id)){
        c.beginPath();c.ellipse(x,y,pr.tile*1.10,pr.th*.67,0,0,Math.PI*2);c.stroke();
        c.beginPath();c.ellipse(x,y,pr.tile*.89,pr.th*.54,0,0,Math.PI*2);c.stroke();
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          sigil(c,i%2?'star':'sun',x+Math.cos(a)*pr.tile, y+Math.sin(a)*pr.th*.60,pr.tile*.14,hue+'90');
        }
      }
    }
    c.restore();
    return {cells,stratum};
  }
  function litWall(c,edge,pr,strength){
    const {x,y,side}=edge,t=pr.tile,h=pr.th;
    const light=strength?(.45+strength*.55):.31;
    if(side==='up'||side==='down'){
      const [px,py]=pr.point(x,y+(side==='up'?-.5:.5));
      const raised=side==='up'?t*.69:t*.24;
      const offset=side==='up'?-t*.116:t*.135;
      const alpha=light*(side==='down'?.67:1);
      const left=px-t*.501,right=px+t*.501;
      c.save();c.globalAlpha=alpha;
      if(side==='up'){
        texture(c,'wall',left,py-raised,t+1,raised,'#434744');
        fill(c,'#140f1386',left,py-6,t+1,6);
      }else fill(c,'#181f25',left,py-raised,t+1,raised*.75);
      shape(c,[[left,py-raised],[right,py-raised],[right,py-raised+offset],[left,py-raised+offset]],
        '#353b3b','#7e745a55');
      line(c,left,py-raised,right,py-raised,'#c7ab7053',1.1);
      c.restore();
    }else{
      const k=side==='left'?-1:1;
      const [x0,y0]=pr.point(x+k*.5,y-.5),[x1,y1]=pr.point(x+k*.5,y+.5);
      const thickness=t*.154, lift=t*.092;
      c.save();c.globalAlpha=light;
      const cap=[[x0,y0-t*.21],[x1,y1-t*.21],[x1+k*thickness,y1-t*.21-lift],[x0+k*thickness,y0-t*.21-lift]];
      shape(c,[[x0,y0],[x1,y1],[x1,y1-t*.21],[x0,y0-t*.21]],side==='left'?'#3a3b36':'#252d30','#161c1f');
      shape(c,cap,'#343c3e','#67706364');
      line(c,x0,y0-t*.21,x1,y1-t*.21,'#af987c58',.85);
      c.restore();
    }
  }
  function plaqueBack(c,room,pr){
    const [x,y]=pr.point(room.x,room.front+.055);
    const t=pr.tile,sw=room.id==='balance'?5.66:room.id==='echo'?6.09:6.16,bh=t*2.00;
    const hue=LAB_ROOMS.accent[room.region];
    c.save();
    const left=x-t*sw/2,top=y-bh,width=sw*t;
    texture(c,'wall',left,top,width,bh,'#383d3a');
    fill(c,'#1c191d78',left,top,width,bh);
    fill(c,hue+'17',left+2,top+2,width-4,bh-4);
    line(c,left,top,left+width,top,hue+'8a',3);
    line(c,left,top+7,left+width,top+7,'#171c1c',3);
    line(c,left,y-1,left+width,y-1,'#0e1114',5);
    for(const offset of [0,width]){
      fill(c,'#514c41',left+offset-4,top-5,8,bh+7);
      line(c,left+offset-5,top,left+offset-5,y,hue+'50',1.45);
    }
    if(['logic','archive'].includes(room.id)){
      const [sx,sy]=pr.point(room.x,room.front+.93,.69);
      texture(c,'cap',sx-width*.41,sy-t*.15,width*.82,t*.27,'#494741');
      line(c,sx-width*.41,sy-t*.15,sx+width*.41,sy-t*.15,hue+'88',1.5);
    }
    c.restore();
  }
  function plate(c,o,b,hue){
    const {x,y,w,h}=b;
    c.save();c.globalAlpha=o.dim?.54:1;
    texture(c,'cap',x,y,w,h,'#4d4a3e');
    fill(c,o.picked?'#d1ae6d54':'#160f2357',x,y,w,h);
    c.strokeStyle=o.picked?'#ffe5a7':hue+'77';c.lineWidth=o.picked?2.1:1;
    c.strokeRect(x+.6,y+.6,w-1.2,h-1.2);
    const txt=o.shown?materials[o.tile.tint]:'#887d71';
    if(o.shown) {
      sigil(c,o.tile.shape,x+w*.52,y+h*.47,Math.min(w,h)*.70,txt);
      if(o.face==='seals'){
        for(let i=0;i<o.tile.cuts;i++){
          const tx=x+w*.53+(i-(o.tile.cuts-1)/2)*w*.12;
          line(c,tx,y+h*.77,tx+2,y+h*.91,txt,1.9);
        }
      }
      if(o.order&&o.tile.order)text(c,o.tile.order,x+w*.87,y+h*.25,h*.28,'#f8e9ba');
      if(['fresco','seals'].includes(o.face))fill(c,txt,x+2,y+h-4,w-4,2);
    }else if(o.picked)sigil(c,'star',x+w*.50,y+h*.54,h*.38,'#ffe7a4');
    else line(c,x+w*.35,y+h*.56,x+w*.68,y+h*.56,'#b6ad814a',1);
    const row=Number(o.value)+1;
    text(c,row,x+w*.14,y+h*.24,Math.min(11,h*.24),'#c4b492');
    c.restore();
  }
  function instrument(c,o,b,time){
    const {x,y,w,h}=b,X=x+w*.5,Y=y+h*.58;
    const gold='#b28352',shine='#ebc689',dark='#4c372f',a=w*.37;
    c.save();c.translate(X,Y);
    if(o.live){
      c.rotate(Math.sin(time*.019)*.075);
      glow(c,0,0,w*.77,'#ffe0a350');
    }
    if(o.id==='echo'){
      line(c,0,-h*.49,0,-h*.29,'#7c6347',3.3);
      c.beginPath();c.moveTo(-a,h*.11);c.quadraticCurveTo(-a*.57,-h*.03,-a*.45,-h*.28);
      c.quadraticCurveTo(0,-h*.43,a*.45,-h*.28);c.quadraticCurveTo(a*.57,-h*.03,a,h*.11);c.closePath();
      const f=c.createLinearGradient(-a,0,a,0);f.addColorStop(0,'#705033');f.addColorStop(.46,shine);f.addColorStop(1,'#6c4a31');
      c.fillStyle=f;c.fill();c.strokeStyle='#e2b779';c.stroke();
      oval(c,0,h*.12,a,h*.073,'#47342a');oval(c,0,h*.16,w*.049,h*.07,gold);
    }else if(o.id==='drum'){
      const f=c.createLinearGradient(-a,0,a,0);
      f.addColorStop(0,'#602d2f');f.addColorStop(.51,'#9b514b');f.addColorStop(1,'#512729');
      fill(c,f,-a,-h*.17,2*a,h*.36);
      oval(c,0,-h*.17,a,h*.106,'#d7bc94');oval(c,0,h*.19,a,h*.080,gold);
      for(let i=0;i<5;i++){
        const sx=-a+(i+.3)*a*.43;
        line(c,sx,-h*.12,sx+a*.20,h*.17,'#dbc79d',1.25);
        line(c,sx+a*.20,h*.17,sx+a*.42,-h*.12,'#dbc79d',1.25);
      }
      line(c,-a*1.17,-h*.22,a*.24,-h*.32,'#a37f53',3.2);
      line(c,-a*.21,-h*.29,a*1.04,-h*.15,'#c09a66',2.5);
    }else if(o.id==='wood'){
      for(let i=0;i<3;i++){
        const shift=(i-1)*w*.18,H=h*(.26+i*.055);
        shape(c,[[shift-w*.077,-H],[shift+w*.063,-H-h*.05],[shift+w*.058,h*.16],[shift-w*.072,h*.22]],
          ['#80543e','#966743','#b68956'][i],'#d2a677');
        line(c,shift-w*.055,-H+h*.07,shift-w*.048,h*.16,'#50352b',1.2);
      }
      line(c,-a*1.15,h*.23,a,h*.23,dark,3.8);
    }else{
      c.beginPath();c.moveTo(-a*.77,-h*.31);c.bezierCurveTo(-a*1.24,-h*.01,-a*.55,h*.29,0,h*.29);
      c.bezierCurveTo(a*.55,h*.29,a*1.15,-h*.07,a*.81,-h*.34);
      c.strokeStyle=gold;c.lineWidth=w*.065;c.stroke();
      line(c,-a*.83,-h*.29,a*.84,-h*.29,shine,w*.055);
      for(let i=0;i<5;i++){
        const sx=(i-2)*w*.087;
        line(c,sx,-h*.28,sx*(1-Math.abs(i-2)*.07),h*(.23-Math.abs(i-2)*.029),'#ead3a2',1.35);
      }
    }
    c.restore();
    text(c,o.label,X,y+h*.95,Math.min(13,w*.15),'#e7d0ac');
  }
  function keyOrSlot(c,o,b,hue){
    const {x,y,w,h}=b;
    const color=o.picked?'#ffdead':hue;
    if(o.kind==='slot'){
      texture(c,'cap',x,y,w,h,'#4c4a41');
      fill(c,'#080e16a8',x+3,y+3,w-6,h-6);
      c.strokeStyle=color+'a6';c.lineWidth=1.1;c.strokeRect(x+.45,y+.45,w-.9,h-.9);
      text(c,Number(o.value)+1,x+w*.14,y+h*.23,Math.min(11,h*.26),'#c1af8f');
    }
    if(!o.sign||o.hidden)return;
    const X=x+w*.5,Y=y+h*.53;
    if(o.variant==='relief'){
      shape(c,[[X-w*.29,Y],[X,Y-h*.38],[X+w*.29,Y],[X,Y+h*.38]],'#5a7874',color);
      sigil(c,o.sign,X,Y,h*.53,'#e1e9c2');
    }else{
      oval(c,X-w*.13,Y,w*.196,h*.29,'#795738');oval(c,X-w*.13,Y,w*.155,h*.23,'#b28a58');
      line(c,X+w*.01,Y,X+w*.35,Y,color,Math.max(2,h*.11));
      line(c,X+w*.21,Y,X+w*.21,Y+h*.16,color,Math.max(2,h*.064));
      line(c,X+w*.33,Y,X+w*.33,Y+h*.18,color,Math.max(2,h*.064));
      sigil(c,o.sign,X-w*.13,Y,h*.36,'#fff0c1');
    }
  }
  function wrap(c,value,width,font){
    const words=value.split(' '),rows=[];let s='';
    c.font=font;
    for(const word of words){
      const a=s?s+' '+word:word;
      if(s&&c.measureText(a).width>width){rows.push(s);s=word}else s=a;
    }
    if(s)rows.push(s);
    return rows;
  }
  function carveClue(c,o,b,hue){
    const {x,y,w,h}=b;
    texture(c,'cap',x,y,w,h,'#4f4b39');
    fill(c,'#37332292',x,y,w,h);
    c.strokeStyle=o.picked?'#f7d99d':hue+'a2';c.lineWidth=o.picked?2:1;
    c.strokeRect(x+.5,y+.5,w-1,h-1);
    sigil(c,o.num,x+w*.5,y+h*.21,h*.21,hue);
    const fs=Math.min(12.5,h*.19),lines=wrap(c,o.lines[0],w-12,'600 '+fs+'px Georgia');
    lines.slice(0,3).forEach((line,i)=>text(c,line,x+w*.5,y+h*.43+(fs+1.6)*i,fs,'#e6d3ac'));
  }
  function weight(c,o,b){
    const {x,y,w,h}=b,X=x+w*.5,Y=y+h*.51;
    if(o.picked){oval(c,X,Y+h*.33,w*.43,h*.17,'#0e1b1f92');sigil(c,'star',X,Y,h*.45,'#ffd7a3');return}
    const color={stone:'#687573',urn:'#a97956',flame:'#7f6d4f'}[o.weight.shape];
    shape(c,[[X-w*.38,Y+h*.33],[X-w*.32,Y-h*.20],[X-w*.13,Y-h*.35],[X+w*.21,Y-h*.34],
      [X+w*.39,Y-h*.03],[X+w*.34,Y+h*.31]],color,'#bd9c69');
    sigil(c,o.weight.shape,X-w*.16,Y,h*.42,'#e4bc88');
    text(c,o.weight.weight,X+w*.16,Y+h*.07,h*.45,'#fff0c7');
  }

  function cache(c,o,b,hue,time,openAt=0){
    const {x,y,w,h}=b;
    const p=o.open?(openAt?ease((time-openAt)/1260):1):0;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    texture(c,'wall',x,y,w,h,'#414544');
    fill(c,'#11191e',x+w*.12,y+h*.10,w*.78,h*.83);
    fill(c,'#776650',x+w*.1,y+h*.90,w*.81,h*.07);
    if(o.open&&!o.taken&&p>.27){
      const offset=(1-p)*h*(o.dip?.52:.16);
      const pulse=reduced?0:Math.sin(time*.0051)*.04;
      glow(c,x+w*.51,y+h*.53+offset,w*.68,hue+'a8');
      oval(c,x+w*.51,y+h*.74+offset,w*.23,h*.079,'#94926252');
      sigil(c,o.seal,x+w*.51,y+h*.49+offset,w*(.48+pulse),hue);
      for(let i=0;i<6;i++)oval(c,x+w*(.26+.095*i),y+h*(.38+.12*Math.sin(i+time*.0033)),1.4,1.4,hue+'bb');
    }
    const slide=p*w*.87;
    texture(c,'cap',x+slide,y,w*.94,h,'#35433d');
    fill(c,'#29282726',x+slide,y,w*.94,h);
    line(c,x+slide+2,y,x+slide+2,y+h,'#b497766b',2);
    if(p<.65)sigil(c,o.seal,x+slide+w*.45,y+h*.50,w*.34,hue+'81');
    c.restore();
    c.strokeStyle=hue+'8b';c.lineWidth=1.2;c.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  function arch(c,x,y,w,h,open,hue){
    c.beginPath();
    c.moveTo(x,y+h);c.lineTo(x,y+h*.35);
    c.quadraticCurveTo(x,y+h*.12,x+w*.5,y);
    c.quadraticCurveTo(x+w,y+h*.12,x+w,y+h*.35);c.lineTo(x+w,y+h);c.closePath();
    c.fillStyle=open?'#757364':'#0b141a';c.fill();
    c.strokeStyle=hue+'98';c.lineWidth=3.0;c.stroke();
  }
  function portal(c,o,b,hue,time){
    const {x,y,w,h}=b;
    arch(c,x,y,w,h,o.open,hue);
    if(o.open||o.ready)glow(c,x+w*.49,y+h*.57,w*.60,o.open?'#eed99fb0':'#debb694f');
    const gaps=5;
    for(let i=0;i<gaps;i++){
      const at=x+w*(.18+i*.16);
      oval(c,at,y+h*.35,w*.056,h*.061,'#3c3b32');
      if(i<o.seals)sigil(c,'star',at,y+h*.35,w*.073,hue);
    }
    if(!o.open)line(c,x+w*.18,y+h*.69,x+w*.84,y+h*.69,hue+'79',2.0);
    if(o.ready)line(c,x+w*.44,y+h*.42,x+w*.44,y+h*.95,'#ffecb88e',2.4);
  }
  function sword(c,x,y,scale,angle,legend=false,stowed=false){
    c.save();c.translate(x,y);c.rotate(angle);
    const edge=legend?'#b8ffe6':'#e5e3d3',s=scale;
    if(legend&&!stowed){c.shadowColor='#65efbe';c.shadowBlur=11*s}
    if(stowed)shape(c,[[-4*s,0],[-4*s,32*s],[0,40*s],[4*s,31*s],[4*s,0]],'#513b2c','#a08054');
    else {
      shape(c,[[-2.8*s,-1*s],[-2.6*s,30*s],[0,41*s],[2.5*s,31*s],[3*s,-1*s]],edge,'#738581');
      line(c,0,0,0,36*s,legend?'#329c84':'#7a8a91',1.1*s);
    }
    c.shadowBlur=0;fill(c,'#bc9b61',-7*s,-4*s,14*s,3*s);
    fill(c,'#392820',-2*s,-12*s,4*s,9*s);oval(c,0,-12*s,3*s,2.7*s,'#b18e5e');
    c.restore();
  }
  function shield(c,x,y,s,tilt,strong=false,face='front',width=1){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(width,1);
    const rim=c.createLinearGradient(-13*s,-8*s,11*s,16*s);
    rim.addColorStop(0,'#e1ba7a');rim.addColorStop(.42,'#997346');rim.addColorStop(1,'#5a3e2d');
    shape(c,[[-12*s,-10*s],[0,-11*s],[12*s,-10*s],[11.3*s,7*s],[7.5*s,15*s],[0,21*s],[-7.5*s,15*s],[-11.3*s,7*s]],rim,'#bd9869');
    const inner=[[-9.5*s,-7.3*s],[0,-8*s],[9.6*s,-7.3*s],[8.8*s,6.6*s],[5.3*s,13*s],[0,17.8*s],[-5.6*s,12.6*s],[-8.8*s,6.6*s]];
    const enamel=c.createLinearGradient(-9*s,-4*s,9*s,12*s);
    enamel.addColorStop(0,face==='back'?'#777064':strong?'#ffebc5':'#e3cfaa');
    enamel.addColorStop(1,face==='back'?'#433823':'#968665');
    shape(c,inner,enamel,face==='back'?'#9d8760':'#e0c397');
    if(face==='back'){
      c.save();path(c,inner);c.clip();
      for(const plank of [-6.5,-2,2.4,6.6])line(c,plank*s,-8*s,plank*s*.68,18*s,'#7c634c',.85*s);
      line(c,-7.8*s,-1.7*s,7.8*s,4.2*s,'#312722',3.4*s);
      line(c,-5.7*s,8.2*s,6.7*s,11*s,'#342824',2.8*s);
      line(c,-8*s,-2.7*s,7.8*s,3.2*s,'#b59a72',.68*s);
      c.restore();
    }else{
      shape(c,[[-2*s,-5*s],[2*s,-5*s],[2*s,.5*s],[6.5*s,.5*s],[6.5*s,4*s],[2*s,4*s],[2*s,13.2*s],[-2*s,13.2*s],[-2*s,4*s],[-6.5*s,4*s],[-6.5*s,.5*s],[-2*s,.5*s]],'#8b352d');
      line(c,-7.8*s,-6*s,7.5*s,-6.3*s,'#f9deb67d',.8*s);
    }
    for(const [rx,ry] of [[-9.6,-8.2],[9.6,-8.2],[-9.2,6.8],[9.2,6.8],[0,18.7]])oval(c,rx*s,ry*s,.72*s,.72*s,'#e7c287');
    c.restore();
  }
  function altar(c,o,b,hue){
    const {x,y,w,h}=b,X=x+w*.5,Y=y+h*.56;
    texture(c,'wall',x+w*.06,y+h*.58,w*.88,h*.41,'#474840');
    shape(c,[[x,Y],[x+w*.11,Y-h*.18],[x+w*.89,Y-h*.18],[x+w,Y]],'#605a47',hue+'90');
    if(o.relic==='legend'){
      for(let i=-1;i<=1;i++){
        const px=X+i*w*.24;
        oval(c,px,Y-h*.085,w*.075,h*.042,i+1<o.seals?'#b8e4a6':'#23291f');
        if(i+1<o.seals)sigil(c,'star',px,Y-h*.085,w*.09,'#f2df9e');
      }
    }
    if(!o.taken){
      const height=o.relic==='legend'?.26:.27;
      glow(c,X,y+h*height,w*.48,hue+'6e');
      if(o.relic==='shield')shield(c,X,y+h*.24,h/64,-.10);
      else sword(c,X,y+h*.19,Math.min(h/68,1.78),-1.10,o.relic==='legend');
    }
  }
  function scale(c,room,puzzle,work,pr,hue){
    const [cx,cy]=pr.point(room.x+.09,room.front+1.02);
    const t=pr.tile,answer=work?.answer??[];
    const total=answer.reduce((n,id)=>n+puzzle.weights[id].weight,0);
    const tilt=bound((puzzle.target-total)/puzzle.target,-.65,.65);
    const w=t*.79,left=cx-w,right=cx+w,mid=cy-t*.84,leftY=mid-tilt*t*.29,rightY=mid+tilt*t*.29;
    oval(c,cx,cy+2,t*.34,t*.10,'#0008');
    shape(c,[[cx-7,cy],[cx-4,mid],[cx+4,mid],[cx+7,cy]],'#9d8053','#deb582');
    line(c,left,leftY,right,rightY,'#d7ad77',Math.max(3,t*.045));
    oval(c,cx,mid,t*.059,t*.058,'#e0c596');
    for(const [x,y,value] of [[left,leftY,total],[right,rightY,puzzle.formula]]){
      const bottom=y+t*.32;
      line(c,x,y,x-t*.19,bottom,'#d5a871',1.3);
      line(c,x,y,x+t*.19,bottom,'#d5a871',1.3);
      oval(c,x,bottom,t*.27,t*.066,'#dfba80');
      oval(c,x,bottom+t*.033,t*.243,t*.051,'#8b6847');
      text(c,value,x,bottom-t*.094,t*.145,'#ffedbc');
    }
    if(total===puzzle.target)glow(c,cx,mid,t*.55,hue+'5c');
  }

  function shadow(c,x,y,w,h,tint){
    c.save();c.translate(x,y);c.scale(1,h/w);
    glow(c,0,0,w,tint);
    c.restore();
  }
  function footprint(type,name,x,y,h,pose={}){
    const art=mounts[name]??{};
    const w=loaded(name)?images[name].naturalWidth/images[name].naturalHeight*h:h*.6;
    const pivot=art.pivot??(type==='foe'?.56:.50);
    const left=-w*pivot,top=-h*(art.ground??.989);
    const face=pose.facing??'down',turn=shieldViews[face];
    return {art,w,h,left,top,turn,x,y,flip:pose.flip??false,lean:pose.lean??0,raise:pose.raise??0};
  }
  function carriedShield(c,frame){
    const {art,w,h,left,top,turn,raise}=frame;
    const [x,y]=(turn.behind||turn===shieldViews.arena?art.farGrip??art.grip:art.grip)??[.84,.54];
    shield(c,left+w*x+h*(turn.dx+raise*.035),top+h*(y-.025-raise*.12),h/92,
      turn.angle-raise*.23,raise>.5,turn.face,mix(turn.width,.83,raise));
  }
  function actor(c,type,name,x,y,h,pose={}){
    const frame=footprint(type,name,x,y,h,pose);
    const {art,w,left,top,turn,flip,lean}=frame;
    const {lift=0,gear=null,facing='down',opacity=1}=pose;
    c.save();c.globalAlpha=opacity;c.translate(x,y);
    if(flip)c.scale(-1,1);
    if(type==='keeper')shadow(c,0,0,h*.22,h*.075,'#0007');
    else {
      shadow(c,h*.036,-h*.015,h*(type==='foe'?.35:.26),h*.089,'#0008');
      for(const [fx,fy] of art.feet??[])shadow(c,left+w*fx,top+h*fy+.7,h*.105,h*.036,'#020304d9');
    }
    if(lift)c.translate(0,-lift);
    if(lean)c.transform(1,0,lean,1,0,0);
    if(gear&&facing==='up'&&(gear.sword||gear.legend))sword(c,w*.19,-h*.42,h/113,-.20,gear.legend,true);
    if(gear?.shield&&turn.behind)carriedShield(c,frame);
    if(loaded(name))c.drawImage(images[name],left,top,w,h);
    else oval(c,0,-h*.50,h*.19,h*.43,'#a0a090');
    if(gear&&facing!=='up'&&facing!=='arena'&&(gear.sword||gear.legend)){
      const hip=facing==='down'?-.155:-.225;
      sword(c,w*hip,-h*.43,h/116,.18,gear.legend,true);
    }
    if(gear?.shield&&!turn.behind)carriedShield(c,frame);
    c.restore();
  }
  function mobs(c,view,state,pr,items){
    const scene=view.cinematic, hero=view.hero;
    const [x,y]=pr.point(hero.x,hero.y+.19);
    const type=hero.facing==='up'?'e-up':hero.facing==='down'?'e-down':'e-side';
    const walking=hero.moving&&scene?.kind!=='wake';
    const heroStep=gaitIndex('hero',hero.travel,walking);
    const name=heroStep===1?type+'-a':heroStep===3?type+'-b':type;
    items.push([hero.y+.31,()=>actor(c,'hero',name,x,y,pr.tile*1.14,
      {flip:hero.facing==='left',facing:hero.facing,gear:state.gear})]);
    const foe=view.foe;
    if(foe&&!state.defeated&&(scene?.kind==='arrival'||view.visible.has(LAB.key(LAB.cell(foe.x),LAB.cell(foe.y))))){
      const [fx,fy]=pr.point(foe.x,foe.y+.19);
      const step=gaitIndex('foe',foe.travel,foe.moving);
      const name=scene?.kind==='arrival'&&scene.progress>.84?'m-kneel':
        step===1?'m-step-a':step===3?'m-step-b':'m-idle';
      items.push([foe.y+.31,()=>actor(c,'foe',name,fx,fy,pr.tile*1.47,{flip:foe.facing==='right'})]);
    }
  }

  function maze(canvas,state,view,roomDisplays,time){
    const stage=setup(canvas);
    if(!stage)return null;
    const {ctx:c,w,h}=stage,pr=project(view,w,h,time);
    const bounds={
      left:Math.max(0,Math.floor(view.camX-w/(2*pr.tile)-3)),right:Math.min(LAB.width-1,Math.ceil(view.camX+w/(2*pr.tile)+3)),
      top:Math.max(0,Math.floor(view.camY-h/(2*pr.th)-3)),bottom:Math.min(LAB.height-1,Math.ceil(view.camY+h/(2*pr.th)+3))
    };
    fill(c,'#090e13',0,0,w,h);
    const {cells,stratum}=drawFloors(c,bounds,pr,view);
    const items=[];
    for(const edge of LAB.boundaries){
      if(edge.x<bounds.left||edge.x>bounds.right||edge.y<bounds.top||edge.y>bounds.bottom)continue;
      const visible=view.visible.get(edge.id)||0;
      if(!view.seen.has(edge.id)&&!visible)continue;
      const order=edge.y+(edge.side==='up'?-1.5:edge.side==='down'?.59:-.51);
      items.push([order,()=>litWall(c,edge,pr,visible)]);
    }
    const lightSources=[];
    for(const cell of cells){
      const {x,y,light}=cell;
      if(light>.23&&!LAB.placeAt(x,y)&&hash(x,y,13)>.978){
        const [px,py]=pr.point(x+.22,y+.18),asset=hash(x,y)>.51?'prop-rubble':'prop-urns';
        items.push([y+.15,()=>texture(c,asset,px-pr.tile*.21,py-pr.tile*.31,pr.tile*.40,pr.tile*.31,'#4e4b40')]);
      }
      if(light<.23||hash(x,y,17)<.956||LAB.placeAt(x,y)||LAB.walkable(x,y-1))continue;
      lightSources.push([x,y-.35,hash(x,y)>.62]);
    }
    for(const {place,puzzle,work,objects} of roomDisplays) {
      const room=place,[x0,y0,ww]=room.area;
      if(puzzle){
        items.push([room.front-.08,()=>plaqueBack(c,room,pr)]);
      }
      lightSources.push([x0+.2,y0+.26,room.region==='archive'||room.region==='balance'],
        [x0+ww-1.23,y0+.33,room.region==='legend'||room.region==='balance']);
      if(room.id==='archive'||room.id==='logic'){
        const [x,y]=pr.point(room.x-2.67,room.y-.15,.0);
        items.push([room.y-.14,()=>actor(c,'keeper','archivist',x,y,pr.tile*1.17,
          {opacity:.91,lift:7+(reduced?0:Math.sin(time*.0026)*3.2)})]);
      }
      if(puzzle?.type==='balance')items.push([room.front+.87,()=>scale(c,room,puzzle,work,pr,LAB_ROOMS.accent[room.region])]);
      for(const o of objects){
        const b=pr.box(o), hue=LAB_ROOMS.accent[room.region]||'#c5aa78';
        const fn={
          furniture:()=>{oval(c,b.x+b.w*.52,b.y+b.h*.97,b.w*.38,b.h*.055,'#04090d78');texture(c,o.asset,b.x,b.y,b.w,b.h,'#4c4b3b')},
          tile:()=>plate(c,o,b,hue),instrument:()=>instrument(c,o,b,time),slot:()=>keyOrSlot(c,o,b,hue),key:()=>keyOrSlot(c,o,b,hue),
          clue:()=>carveClue(c,o,b,hue),weight:()=>weight(c,o,b),cache:()=>cache(c,o,b,hue,time,view.cacheTimes[room.id]),
          gate:()=>portal(c,o,b,hue,time), altar:()=>altar(c,o,b,hue)
        }[o.kind];
        items.push([o.y+.09,fn]);
      }
    }
    for(const [x,y,blue] of lightSources){
      const [px,py]=pr.point(x,y,.72);
      items.push([y+.07,()=>flame(c,px,py,pr.tile/82,time,blue)]);
      c.save();c.clip(stratum);c.globalCompositeOperation='screen';
      glow(c,px,py+pr.tile*.28,pr.tile*(1.22+Math.sin(time*.004+x)*.06),blue?'#52b99b63':'#e89c5769');
      c.restore();
    }
    const [hx,hy]=pr.point(view.hero.x,view.hero.y,.23);
    c.save();c.clip(stratum);c.globalCompositeOperation='screen';glow(c,hx,hy,pr.tile*.82,'#ceb47f39');c.restore();
    mobs(c,view,state,pr,items);
    items.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
    vignette(c,w,h);
    if(view.cinematic?.kind==='wake'){
      const fade=1-ease(view.cinematic.progress/.64);
      if(!reduced&&fade>0)fill(c,'rgba(3,8,12,'+fade+')',0,0,w,h);
    }
    return {pr,w,h};
  }

  function minimap(canvas,state,seen,foe,visibility){
    const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
    const s=Math.min((w-10)/LAB.width,(h-10)/LAB.height);
    const x0=(w-LAB.width*s)/2,y0=(h-LAB.height*s)/2;
    fill(c,'#0d191b',0,0,w,h);
    c.strokeStyle='#4a554d';c.strokeRect(x0-1,y0-1,LAB.width*s+2,LAB.height*s+2);
    for(const id of seen){
      const [x,y]=LAB.coord(id);
      fill(c,visibility.has(id)?'#90a293':'#43554f',x0+x*s,y0+y*s,s-.16,s-.16);
    }
    for(const place of LAB.places){
      if(place.id==='center'||!state.discovered.includes(place.id))continue;
      oval(c,x0+(place.x+.5)*s,y0+(place.y+.5)*s,s*.63,s*.63,LAB.objective(state,place)?'#a6dcb7':place.id==='exit'?'#ffdf9a':'#d6a36d');
    }
    if(foe&&!state.defeated&&visibility.has(LAB.key(LAB.cell(foe.x),LAB.cell(foe.y))))
      oval(c,x0+(foe.x+.5)*s,y0+(foe.y+.5)*s,s*.83,s*.83,'#d56b50');
    oval(c,x0+(state.x+.5)*s,y0+(state.y+.5)*s,s*.85,s*.85,'#ffe1a3');
  }

  function arc(c,x,y,rx,ry,angle,t,color,width=4){
    c.beginPath();c.ellipse(x,y,rx,ry,angle,-Math.PI*.73,-Math.PI*.73+Math.PI*1.43*bound(t));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function sparks(c,x,y,r,t,color,count=14){
    c.save();c.globalAlpha=(1-t)*.92;
    for(let i=0;i<count;i++){
      const a=(i*.618034%1)*Math.PI*2,spread=r*t*(.28+hash(i,6)*.75);
      const xx=x+Math.sin(a)*spread,yy=y+Math.cos(a)*spread*.69+t*t*20;
      line(c,xx,yy,xx+Math.sin(a)*(5+7*t),yy+Math.cos(a)*(4+8*t),color,1.4);
    }
    c.restore();
  }
  const ramp=(t,from,to)=>ease((t-from)/(to-from));
  const pulse=(t,start,peak,hold,end)=>ramp(t,start,peak)*(1-ramp(t,hold,end));
  function arenaBackdrop(c,w,h,time){
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#142025');sky.addColorStop(.56,'#373b35');sky.addColorStop(1,'#111d25');
    fill(c,sky,0,0,w,h);
    const b=w/6;
    for(let i=0;i<6;i++)texture(c,'wall',b*i,0,b+.1,h*.61,'#2b3639');
    fill(c,'#090d1566',0,0,w,h*.61);
    for(let i=0;i<4;i++){
      const x=w*(.022+i*.252),ww=w*.193;
      arch(c,x,h*.09,ww,h*.54,false,'#997f60');
      glow(c,x+ww*.48,h*.46,ww*.81,i===2?'#7bceb14d':'#d0904848');
      for(const s of [-1,1])line(c,x+ww*.50+s*ww*.38,h*.61,x+ww*.50+s*ww*.35,h*.55,'#625752',2.2);
    }
    for(let j=0;j<4;j++){
      const y=h*.60+(h*.40)*(j/4)**1.43,dy=h*.60+h*.40*((j+1)/4)**1.43-y;
      const ww=w/(7-j);
      for(let i=-1;i<8-j;i++)texture(c,i%4===0?'floor-moss':'floor',i*ww+(j%2)*ww*.35,y,ww+.2,dy+.1,'#344142');
      fill(c,'#10151d6a',0,y,w,dy);
    }
    flame(c,w*.225,h*.40,1.16,time,false);flame(c,w*.773,h*.39,1.16,time,true);
  }
  function mountPoint(frame,point){
    const y=frame.top+frame.h*point[1];
    return [frame.x+(frame.flip?-1:1)*(frame.left+frame.w*point[0]+y*frame.lean),frame.y+y];
  }
  function swingTrail(c,x,y,size,t,sweep){
    const activity=pulse(t,.30,.445,.495,.65);
    if(!activity)return;
    c.save();c.globalAlpha=activity*.76;
    const trace=c.createLinearGradient(x-size*.17,y,x+size*.48,y-size*.18);
    trace.addColorStop(0,'#ffe7ae');trace.addColorStop(.52,'#d78955');trace.addColorStop(1,'#77473200');
    c.beginPath();c.moveTo(x+size*.63,y-size*(sweep?.5:.23));
    c.quadraticCurveTo(x+size*.35,y-size*.17,x,y);
    c.quadraticCurveTo(x+size*.41,y-size*.03,x+size*.64,y-size*(sweep?.46:.21));
    c.closePath();c.fillStyle=trace;c.fill();c.restore();
  }
  function ordinaryFight(c,session,t,fx,w,h,size,base,end){
    const {fight,effect}=session;
    const armed=fight.shield&&fight.weapon!=='fists';
    const attack=fx==='strike',defence=['block','dodge','hit'].includes(fx),blocked=fx==='block'&&fight.shield;
    const dodge=fx==='dodge'||fx==='block'&&!fight.shield,sweep=effect?.cue==='swing';
    const strike=attack?pulse(t,.18,.46,.54,.91):0;
    const approach=defence?pulse(t,.14,.48,.52,.94):0;
    const leanBack=defence&&fx==='hit'?pulse(t,.46,.59,.63,.94):0;
    const roll=dodge?pulse(t,.25,.44,.55,.88):0;
    const guard=blocked?pulse(t,.16,.41,.54,.84):0;
    const recoil=attack?ramp(t,.46,.62)*(1-ramp(t,.78,1)):0;
    const swordWindup=attack?pulse(t,0,.13,.16,.31):0;
    const axeWindup=defence?pulse(t,.01,.13,.18,.35):0;
    const heroStart=w*.27,foeStart=w*.73;
    const gap=foeStart-heroStart;
    const heroX=heroStart+strike*(gap-size*(fight.weapon==='fists'?.66:.79))-size*(roll*.39+leanBack*.25+guard*.065+swordWindup*.09);
    const retreat=ramp(end,.31,1);
    const foeX=foeStart-approach*(gap-size*.80)+size*(recoil*.29+retreat*.59+axeWindup*.16);
    const activeStrike=attack&&t>.30&&t<.70, duck=roll>.25, raised=guard>.30;
    const unarmedStrike=fight.shield?'e-side-b':fight.weapon==='fists'?'e-fist':'e-side-a';
    const heroName=duck?(armed?'e-dodge-armed':'e-dodge'):
      armed?(raised?'e-guard':activeStrike?'e-strike':'e-fight'):
      activeStrike?unarmedStrike:'e-side';
    const steps=Math.floor(retreat*6);
    const foeName=end>0?(end<.42?'m-kneel':steps%3===0?'m-idle':steps%3===1?'m-step-a':'m-step-b'):
      defence&&t>.08&&t<.31&&sweep?'m-swing':defence&&approach>.26?'m-lunge':recoil>.38?'m-kneel':'m-idle';
    const heroSize=size*(duck?.75:.99),heroY=base+(duck?2:0);
    const heroPose={lean:reduced?0:roll*.105+leanBack*.14-strike*.063+swordWindup*.07,gear:!armed&&fight.shield?{shield:true}:null,
      facing:'arena',raise:guard};
    actor(c,'hero',heroName,heroX,heroY,heroSize,heroPose);
    if(!armed&&fight.weapon!=='fists'){
      const frame=footprint('hero',heroName,heroX,heroY,heroSize,heroPose);
      const [x,y]=mountPoint(frame,frame.art.grip??[.35,.55]);
      sword(c,x+size*.025,y+size*.035,heroSize/132,duck?-1.28:mix(-.44,-1.62,strike),fight.weapon==='thread');
    }else if(armed&&fight.weapon==='thread'){
      glow(c,heroX+size*(activeStrike?.46:.19),heroY-size*(activeStrike?.51:.23),size*.25,'#72eec26c');
    }
    actor(c,'foe',foeName,foeX,base-retreat*h*.10,size*1.22*(1-retreat*.33),
      {lean:reduced?0:approach*.054-recoil*.08-axeWindup*.09,opacity:1-ramp(end,.63,1),flip:end>.48});
    const targetX=attack?foeX-size*.17:heroStart+size*(blocked?.19:.14);
    const targetY=base-size*(attack?.48:.45);
    if(defence&&!reduced)swingTrail(c,targetX,targetY,size,t,sweep);
    if((attack||blocked||fx==='hit')&&t>=timing[fx].impact&&t<.81){
      const p=bound((t-timing[fx].impact)/(.81-timing[fx].impact));
      const color=fx==='hit'?'#e49573':blocked?'#ffe9b6':'#f8cb85';
      c.save();c.globalAlpha=1-p;
      glow(c,targetX,targetY,size*(.31+p*.38),color+'6b');
      if(!reduced)sparks(c,targetX,targetY,size*(blocked?.48:.65),p,color,blocked?22:14);
      if(blocked){
        arc(c,targetX-size*.045,targetY,size*(.15+p*.22),size*.31,-.23,1,color,Math.max(1,3.8*(1-p)));
      }else if(attack&&fight.weapon!=='fists'){
        arc(c,targetX-size*.23,targetY,size*.61,size*.27,-.46,.32+p*3,color,Math.max(1,5*(1-p)));
      }
      c.restore();
    }
    if(roll>.24&&!reduced){
      c.save();c.globalAlpha=roll*.47;
      const age=bound((t-.21)/.57);
      sparks(c,heroX+size*.33,base-size*.028,size*.19,age,'#c9bb9a',8);
      c.restore();
    }
  }
  function invocationCircle(c,x,y,size,t,alpha){
    if(alpha<=0)return;
    c.save();c.translate(x,y);c.scale(1,.34);c.globalAlpha=alpha;
    const radius=size*(.35+.24*ramp(t,0,.40));
    glow(c,0,0,radius*1.36,'#6e75dc66');
    const rotation=reduced?0:t*1.41;
    for(const [scale,color,width] of [[1,'#f8c779',2.0],[.88,'#79f8dd',1.85],[.67,'#c5a5ff',1.4]]){
      c.beginPath();c.arc(0,0,radius*scale,0,2*Math.PI);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+rotation,xx=Math.cos(a)*radius*.79,yy=Math.sin(a)*radius*.79;
      c.save();c.translate(xx,yy);c.rotate(a+Math.PI*.50);
      shape(c,[[0,-7],[-4,1],[0,6],[4,1]],i%3===0?'#ffe6a2':'#9aece1');
      c.restore();
    }
    c.beginPath();
    for(let i=0;i<=6;i++){
      const a=rotation+Math.PI*.67*i,xx=Math.cos(a)*radius*.61,yy=Math.sin(a)*radius*.61;
      if(i===0)c.moveTo(xx,yy);else c.lineTo(xx,yy);
    }
    c.lineWidth=1.5;c.strokeStyle='#acb6ed';c.stroke();c.restore();
  }
  function magicRibbon(c,start,end,size,t,alpha){
    if(alpha<=0)return;
    const [x0,y0]=start,[x1,y1]=end;
    const reach=reduced?1:bound((t-.405)/.155),shrink=reduced?0:ramp(t,.61,.90);
    const colors=['#68edd9','#a893ff','#ffc882'];
    c.save();c.globalAlpha=alpha;c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<colors.length;i++){
      const hue=colors[i],base=size*(.087+i*.012)*(1-shrink*.7);
      c.beginPath();
      for(let j=0;j<=32;j++){
        const f=mix(shrink*.57,reach,j/32),x=mix(x0,x1,f);
        const y=mix(y0,y1,f)+Math.sin(f*Math.PI)*(
          -size*.22+Math.sin(f*12-(reduced?8:t*16)+i*2.09)*base);
        if(j===0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.strokeStyle=hue+'55';c.lineWidth=size*.063*(1-shrink*.64);c.stroke();
      c.strokeStyle=hue;c.lineWidth=size*.019*(1-shrink*.55);c.stroke();
      c.strokeStyle='#fff5de';c.lineWidth=Math.max(1,size*.0055);c.stroke();
    }
    c.restore();
  }
  function threadImpact(c,x,y,size,t,alpha){
    if(alpha<=0)return;
    c.save();c.globalAlpha=alpha;
    glow(c,x,y,size*(.55+t*.54),'#8682fda3');glow(c,x,y,size*.49,'#78f4db84');
    for(const [stretch,angle,color] of [[1,-.38,'#9effe1'],[.82,.46,'#c1a8ff'],[.61,-.94,'#ffcb78']]){
      arc(c,x,y,size*(.16+t*.57)*stretch,size*(.11+t*.40),angle,1,color,Math.max(1,4.2*(1-t)));
    }
    for(let i=0;i<(reduced?10:29);i++){
      const phase=(i*.618034%1)*Math.PI*2;
      const ray=size*(.12+t*(.46+hash(i,8)*.70));
      const xx=x+Math.sin(phase)*ray,yy=y+Math.cos(phase)*ray*.69+size*t*t*.14;
      const s=size*(.012+hash(i,5)*.021)*(1-t*.55);
      c.save();c.translate(xx,yy);c.rotate(phase+t*2);
      shape(c,[[0,-s*1.75],[-s,0],[0,s*1.75],[s,0]],['#fbe39c','#a0ffeb','#d2b7ff'][i%3]);
      c.restore();
    }
    c.restore();
  }
  function lightOfThread(c,session,t,w,h,size,base){
    const impact=timing.ultimate.impact;
    const buildup=pulse(t,0,.31,.52,.90);
    const heroX=w*.27+size*.095*ramp(t,.34,.47)*(1-ramp(t,.82,1));
    const knock=ramp(t,impact,.72)*(1-ramp(t,.85,1));
    const foeX=w*.73+size*.30*knock;
    const heroName=t<.36?'e-invoke':t<.66?'e-radiate':'e-settle';
    const pose={facing:'arena',gear:{shield:session.fight.shield}};
    const height=size*(heroName==='e-invoke'?1.31:heroName==='e-radiate'?1.28:.89);
    const frame=footprint('hero',heroName,heroX,base,height,pose);
    const blade=mountPoint(frame,frame.art.blade);
    const target=[foeX-size*.11,base-size*.60];
    fill(c,'rgba(9,8,26,'+buildup*.47+')',0,0,w,h);
    c.save();c.globalAlpha=buildup;
    glow(c,heroX,base-size*.49,size*1.54,'#7864da91');
    glow(c,heroX-size*.19,base-size*.29,size*.93,'#5edbc471');
    glow(c,foeX,base-size*.47,size*1.02,'#594eac78');
    c.restore();
    invocationCircle(c,heroX,base,size,t,buildup*.92);
    actor(c,'foe',knock>.26?'m-kneel':'m-idle',foeX,base,size*1.22,{lean:reduced?0:-knock*.16});
    actor(c,'hero',heroName,heroX,base,height,pose);
    const power=pulse(t,.03,.35,.47,.89);
    c.save();c.globalAlpha=power;
    glow(c,...blade,size*.35,'#9ceee5ae');glow(c,...blade,size*.14,'#fff2bbd4');
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+(reduced?0:t*6.2),r=size*(.57-i%4*.066)*(1-ramp(t,.15,.46)*.81);
      const xx=blade[0]+Math.cos(a)*r,yy=blade[1]+Math.sin(a)*r*.58;
      const s=size*(.008+i%3*.006);
      shape(c,[[xx,yy-s*1.6],[xx-s,yy],[xx,yy+s*1.6],[xx+s,yy]],i%3===0?'#ffe5a1':i%3===1?'#98fbe8':'#c6adff');
    }
    c.restore();
    if(t>.405&&t<.92){
      const release=heroName==='e-radiate'?frame:footprint('hero','e-radiate',heroX,base,size*1.28,pose);
      magicRibbon(c,mountPoint(release,release.art.blade),target,size,t,pulse(t,.405,.48,.60,.92));
    }
    if(t>=impact)threadImpact(c,...target,size,ramp(t,impact,.96),pulse(t,impact,impact+.029,impact+.105,.96));
  }
  function arena(canvas,session,time){
    const stage=setup(canvas);
    if(!stage)return;
    const {ctx:c,w,h}=stage;
    const size=Math.min(h*.60,w*.245),base=h*.91,effect=session.effect;
    const t=effect?bound((time-effect.start)/effect.duration):1;
    const fx=t<1?effect.kind:'';
    const end=session.ending>0?bound((time-session.ending)/2200):0;
    const impact=timing[fx]?.impact??1;
    const rumble=reduced?0:pulse(t,impact,impact+.029,impact+.042,impact+.14);
    const zoom=fx==='ultimate'&&!reduced?pulse(t,.02,.28,.65,.95)*.055:0;
    if(rumble)fill(c,'#101722',0,0,w,h);
    c.save();
    if(zoom||rumble){
      const amplitude=fx==='ultimate'?4:fx==='dodge'?1:2.6;
      c.translate(-w*zoom*.49+Math.sin(time*.071)*rumble*amplitude,-h*zoom*.40+Math.sin(time*.089)*rumble*amplitude*.6);
      c.scale(1+zoom,1+zoom);
    }
    arenaBackdrop(c,w,h,time);
    if(fx==='ultimate')lightOfThread(c,session,t,w,h,size,base);
    else ordinaryFight(c,session,t,fx,w,h,size,base,end);
    c.restore();
    vignette(c,w,h);
  }
  return {glyph,maze,minimap,arena,footfall,timing};
})();
