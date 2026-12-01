const glyphs = {
  A:'8,100 31,8 55,100|16,70 47,64', B:'10,103 14,12 43,19 53,35 38,50 13,55 44,58 58,76 44,94 10,103',
  C:'57,20 38,10 17,25 8,57 20,86 40,99 58,83', D:'10,104 14,11 39,20 55,49 50,78 34,95 10,104',
  E:'57,13 13,22 10,100 57,91|12,56 48,49', F:'9,104 15,21 57,10|13,58 49,49',
  G:'57,19 36,10 15,28 8,58 21,88 42,98 55,80 55,58 36,63', H:'10,101 15,11|54,100 58,10|12,59 56,48',
  I:'12,18 55,10|33,15 30,98|9,103 53,94', J:'17,20 57,9|47,12 45,76 34,96 17,101 5,82',
  K:'10,104 15,11|57,14 13,61 58,101', L:'16,9 9,102 57,89', M:'7,102 12,12 33,57 56,11 59,101',
  N:'9,103 14,11 53,97 57,9', O:'33,9 53,23 59,54 49,83 30,101 12,85 7,54 16,26 33,9',
  P:'9,103 15,11 44,17 57,37 43,56 12,63', Q:'33,9 53,23 59,54 49,83 30,101 12,85 7,54 16,26 33,9|37,72 60,108',
  R:'9,103 15,11 44,17 57,37 43,56 12,63|32,57 58,101', S:'58,20 40,9 17,21 11,40 24,52 47,61 56,78 40,96 20,101 8,88',
  T:'4,25 61,10|34,18 29,104', U:'13,10 8,68 19,93 36,101 54,81 58,9', V:'7,11 28,101 59,10',
  W:'5,11 14,101 33,56 47,101 61,10', X:'8,12 58,101|57,9 7,103', Y:'7,14 32,56 60,9|32,56 28,103',
  Z:'7,23 58,11 8,102 59,89',
};
const palettes = {
  Amethyst:['#150f22','#f7ddff','#b68cff','#ed83cb'],
  'Bone ink':['#e6ddcd','#291e30','#694673','#9b414d'],
  'Blue hour':['#0d192e','#cef3ff','#61a3fd','#83f4db'],
  Ember:['#241314','#ffe0c9','#e46759','#ffb46f'],
  Lichen:['#121d17','#e5f5c5','#91ba71','#d9ac71'],
  Silver:['#18191f','#fafaff','#a0a9c5','#d5d9e8'],
  Acid:['#1b1031','#ffef66','#ba60ff','#64ffba'],
  Moonmilk:['#201d45','#fff0ff','#b8a7ff','#f9acd6'],
  Oxblood:['#240d17','#fff1d9','#c74d65','#e6a1a0'],
  Goldleaf:['#181714','#ffe58c','#e49f46','#eee8d5'],

};
const aesthetics = {
  Cybersigilism:{font:null,palette:'Amethyst',effects:['Thorns','Vines','Blades','Blood drops','Broken glass','Black roses']},
  Trippy:{font:'Modak',palette:'Acid',effects:['Liquid swirl','Optical flower','Double cup']},
  Dreamy:{font:'Playfair Display',palette:'Moonmilk',effects:['Pearl moon','Stardust','Cloud bank']},
  Vampire:{font:'Pirata One',palette:'Oxblood',effects:['Fangs','Bat silhouette','Black roses','Gothic arch','Blood drops']},
  'Hip-Hop':{font:'Permanent Marker',palette:'Goldleaf',effects:['Paint tag','Cassette','Boombox']},
};
const settings = Object.fromEntries(Object.entries(aesthetics).map(([name,style])=>
  [name,Object.fromEntries(style.effects.map(effect=>[effect,true]))]));
let aesthetic = 'Cybersigilism';
let ornaments = settings[aesthetic];
let layers = {...ornaments};
const glyphScale = 2.05;
const minimumWidth = 1080;
const fontSize = 175;
const loadedFonts = new Set();
let previousText = '';
let previousLetters = [];
const editDuration = 330;
let changedAt = -1000;
let lastFrame = 0;
let lastScene = '';
const motions = { Still:3, Drift:6, Reveal:6 };
const element = id => document.getElementById(id);
const art = element('art');
const viewport = element('art-scroll');
const ctx = art.getContext('2d');
const words = element('words');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'live';
const drafts = {live:'THORN',poster:'NIGHT BLOOM'};
const placements = {live:new Map(),poster:new Map()};
let placementRevision=0;
let editSelection;
let selectedSpot;
let palette = 'Amethyst';
let motion = 'Still';
let seed = 12;
let start = performance.now() - 1500;
let videoBusy = false;
const limit = 60;
const sanitize = value => value.replace(/[^A-Za-z0-9 .,!?'&-]/g, '').slice(0, limit);
const escapeXML = value => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[char]);
const ease = t => {
  const x = Math.max(0,Math.min(1,t));
  return x*x*(3-2*x);
};
function randomFor(value) {
  let state = value >>> 0;
  return () => {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function letterWidth(char, style) {
  if (!style.font || !loadedFonts.has(style.font)) return (char===' '?41:72)*glyphScale;
  return ctx.measureText(char).width + 7;
}

function wordWidth(text, style) {
  if (style.font) ctx.font = fontSize+'px "'+style.font+'"';
  return [...text].reduce((width,char)=>width+letterWidth(char,style),0);
}

function letterLayout(text,style,transition){
  let x=-wordWidth(text,style)/2;
  const previous=new Map((transition?.letters||[]).map(letter=>[letter.key,letter]));
  const mix=transition ? ease(transition.progress) : 1;
  const letters=[...text].map((char,index)=>{
    const key=index+':'+char;
    const old=previous.get(key);
    previous.delete(key);
    const letter={key,char,x:old ? old.x+(x-old.x)*mix : x,
      y:(old?.y ?? 7)*(1-mix),opacity:(old?.opacity ?? 0)*(1-mix)+mix};
    x+=letterWidth(char,style);
    return letter;
  });
  const removed=[...previous.values()].map(letter=>({...letter,
    y:letter.y-6*mix,opacity:letter.opacity*(1-mix)})).filter(letter=>letter.opacity>.005);
  return [...removed,...letters];
}

function resizeArtwork(followText=false) {
  const height = mode==='poster'?1080:800;
  const contentWidth = Math.max(wordWidth(drafts[mode],aesthetics[aesthetic]),
    mode==='live' && performance.now()-changedAt<editDuration ? wordWidth(previousText,aesthetics[aesthetic]) : 0);
  const width = Math.max(minimumWidth,Math.ceil((contentWidth+340)/2)*2);
  if (art.width!==width) art.width=width;
  if (art.height!==height) art.height=height;
  const zoom = Math.min(viewport.clientWidth/minimumWidth,(viewport.getBoundingClientRect().height-16)/height);
  art.style.width=width*zoom+'px';
  art.style.height=height*zoom+'px';
  if(followText) viewport.scrollLeft=viewport.scrollWidth;
  element('format').textContent=width+' \u00d7 '+height;
}

for(const [name,source] of Object.entries(artworkFonts)){
  const face=new FontFace(name,'url('+source+')');
  face.load().then(font=>{
    document.fonts.add(font);
    loadedFonts.add(name);
    if(aesthetics[aesthetic].font===name) resizeArtwork();
  }).catch(()=>{});
}
new ResizeObserver(()=>resizeArtwork()).observe(viewport);

// Read each font contour once. Roots sit inside a solid run of glyph ink.
const contourCache=new Map();
const probe=document.createElement('canvas');
probe.width=320;
probe.height=320;
const probeContext=probe.getContext('2d',{willReadFrequently:true});

function strokeRoots(char,style){
  const key=(style.font || 'Thorn')+char+loadedFonts.has(style.font);
  if(contourCache.has(key)) return contourCache.get(key);
  let roots;
  const skeleton=!style.font && glyphs[char.toUpperCase()];
  if(skeleton){
    const points=skeleton.split(/[| ]/).map(pair=>pair.split(',').map(n=>Number(n)*glyphScale));
    points.sort((a,b)=>a[1]-b[1]);
    roots={upper:points[0],lower:points.at(-1),thickness:15,skeleton};
  }else{
    const c=probeContext;
    c.clearRect(0,0,320,320);
    c.font=style.font ? fontSize+'px "'+style.font+'"' : (82*glyphScale)+'px Georgia';
    const dx=style.font?3:12*glyphScale;
    c.fillText(char,48+dx,216);
    const pixels=c.getImageData(0,0,320,320).data;
    const runs=[];
    for(let row=0;row<320;row++){
      let left=-1;
      for(let col=0;col<320;col++){
        const solid=pixels[(row*320+col)*4+3]>160;
        if(solid && left<0) left=col;
        if(!solid && left>=0){
          if(col-left>=2) runs.push({x:(left+col)/2,y:row,width:col-left});
          left=-1;
        }
      }
    }
    const pick=upper=>{
      if(!runs.length) return {x:51,y:216,width:8};
      const edge=upper?runs[0].y:runs.at(-1).y;
      const near=runs.filter(run=>Math.abs(edge-run.y)<14);
      return near.reduce((best,run)=>run.width-1.25*Math.abs(run.y-edge)>best.width-1.25*Math.abs(best.y-edge)?run:best);
    };
    const convert=run=>[run.x-48,run.y-216+91*glyphScale];
    const bottom=pick(false);
    roots={upper:convert(pick(true)),lower:convert(bottom),thickness:bottom.width,
      runs:runs.map(run=>[...convert(run),run.width/2-1])};
  }
  contourCache.set(key,roots);
  return roots;
}

function attachGrowth(items,{char,index,x,y,style,variant,colors,effects,opacity,growth,wind,spots}){
  if(growth<.008) return;
  const [,ink,vine,bloom]=colors;
  const tones={ink,vine,bloom,shadow:vine,blood:'#af2948'};
  const roots=strokeRoots(char,style);
  const isVampire=style===aesthetics.Vampire;
  const cycle=isVampire ? ['Fangs','Black roses','Fangs','Bat silhouette','Gothic arch'] : style.effects;
  // Regrow varies curvature and size; edits keep the attachment identity of earlier letters.
  const motif=cycle[index%cycle.length];
  const up=['Thorns','Blades','Vines','Broken glass','Pearl moon','Stardust','Optical flower','Bat silhouette','Gothic arch','Black roses'].includes(motif);
  const root=up?roots.upper:roots.lower;
  const rng=randomFor(variant*13007+index*337+char.charCodeAt(0)*541);
  const scale=.9+rng()*.46;
  const direction=index%3===1?-1:1;
  function grow(name,anchor,sx,sy,strength=effects[name],spread=0){
    if(!strength) return;
    const transform={x:x+anchor[0],y:y+anchor[1],sx,sy,lean:(wind+spread)*sy};
    for(const [d,fill,stroke='none',weight=1] of growthArt[name]){
      items.push({d,fill:tones[fill]||fill,stroke:tones[stroke]||stroke,
        size:weight,opacity:opacity*strength,transform});
    }
  }
  const sy=(up?-1:1)*scale*growth;
  const sx=motif==='Fangs'?Math.min(1.05,Math.max(.32,roots.thickness/30)):scale;
  if (/[a-z0-9]/i.test(char)) {
    grow(motif,root,sx*direction,sy);
    if(isVampire && (motif==='Fangs' || index%5===3)){
      const fang=motif==='Fangs'?effects.Fangs:0;
      const tip=[roots.lower[0]+(15*sx*direction+78*wind*sy)*fang,roots.lower[1]+78*sy*fang];
      grow('Blood drops',tip,.35,.48*growth);
    }
    if(isVampire && index===0 && motif==='Fangs'){
      grow('Gothic arch',roots.upper,.60,-.65*growth);
    }
  }
  for(const spot of spots || []){
    const spreadCenter=(spot.names.length-1)/2;
    spot.names.forEach((name,order)=>{
      const width=name==='Fangs'?.70:.90;
      grow(name,[spot.x,spot.y],width*direction,spot.side*growth*.92,1,(order-spreadCenter)*.30);
    });
  }
}

function compose(text, width, height, seconds, colors, layout, variant, chosenMotion, effects = layers, transition = null, still = false, aestheticName = aesthetic, localSpots = placements[layout].get(aestheticName)) {
  const [background, ink] = colors;
  const style = aesthetics[aestheticName];
  const items = [];
  const path = (d, fill, stroke = 'none', size = 1, opacity = 1) =>
    items.push({d, fill, stroke, size, opacity});
  const centerX = width / 2;
  const centerY = height / 2;
  path('M0 0H'+width+'V'+height+'H0Z',background);
  const animated = layout==='poster' && !still;
  const phase = animated ? ((seconds/motions[chosenMotion])%1+1)%1 : 0;
  const letters = letterLayout(text,style,transition);
  const letterPhase = animated && chosenMotion==='Reveal'
    ? .34+.66*ease((phase-.04)/.27)*(1-ease((phase-.77)/.22)) : 1;
  for (const letter of letters) {
    const {char,opacity:letterOpacity}=letter;
    const x=centerX+letter.x, y=centerY-55*glyphScale+letter.y, size=glyphScale;
    const opacity=letterOpacity*letterPhase;
    if (char===' ' || opacity<.005) continue;
    const index=Number(letter.key.split(':')[0]);
    const spots=char===text[index] ? localSpots?.get(index) : undefined;
    if(/[a-z0-9]/i.test(char) || spots){
      const reveal=animated && chosenMotion==='Reveal' ? ease(phase/.28)*(1-ease((phase-.76)/.24)) : 1;
      const wind=animated && chosenMotion==='Drift' ? Math.sin(phase*Math.PI*2+index*.8)*.07 : 0;
      const growth=still ? 1 : Math.min(layout==='live'?ease(seconds/.62):1,letterOpacity)*reveal;
      attachGrowth(items,{char,index,x,y,style,variant,colors,effects,opacity,growth,wind,spots});
    }
    if(style.font){
      items.push({text:char,x:x+3,y:y+91*size,font:fontSize,family:style.font,fill:ink,opacity});
      continue;
    }
    const point=(a,b)=>(x+a*size).toFixed(2)+' '+(y+b*size).toFixed(2);
    const drawing = glyphs[char.toUpperCase()];
    if (!drawing) {
      items.push({text:char,x:x+12*size,y:y+91*size,font:82*size,fill:ink,opacity});
      continue;
    }
    for (const stroke of drawing.split('|')) {
      const points = stroke.split(' ').map(pair=>pair.split(',').map(Number));
      for (let i=1;i<points.length;i++) {
        const [a,b]=points[i-1], [c,d]=points[i];
        const dx=c-a, dy=d-b, length=Math.hypot(dx,dy);
        const nx=-dy/length, ny=dx/length;
        const blade=i%2?4.8:6.5;
        path('M'+point(a-dx*.13,b-dy*.13)+'C'+point(a+dx*.22+nx*blade,b+dy*.22+ny*blade)+' '+point(a+dx*.65-nx*blade*.4,b+dy*.65-ny*blade*.4)+' '+point(c+dx*.16,d+dy*.16)+'C'+point(a+dx*.71-nx*blade*1.42,b+dy*.71-ny*blade*1.42)+' '+point(a+dx*.38-nx*blade*.68,b+dy*.38-ny*blade*.68)+' '+point(a-dx*.13,b-dy*.13)+'Z',ink,'none',1,opacity);
        if(length>28) {
          for (const side of [-1,1]) {
            const k=side===1?.36:.7;
            const mx=a+dx*k,my=b+dy*k, horn=side*(11+length*.18);
            path('M'+point(mx-dx*.15,my-dy*.15)+'C'+point(mx+nx*horn*.42,my+ny*horn*.42)+' '+point(mx+nx*horn-dx*.16,my+ny*horn-dy*.16)+' '+point(mx+nx*horn-dx*.38,my+ny*horn-dy*.38)+'Q'+point(mx+nx*horn*.51,my+ny*horn*.51)+' '+point(mx+dx*.18,my+dy*.18)+'Z',ink,'none',1,opacity*.94);
            path('M'+point(mx+nx*horn*.6-dx*.18,my+ny*horn*.6-dy*.18)+'Q'+point(mx+nx*horn*.59+dx*.17,my+ny*horn*.59+dy*.17)+' '+point(mx+nx*horn*.89+dx*.28,my+ny*horn*.89+dy*.28),'none',ink,size*.44,opacity*.68);
          }
        }
      }
    }
  }
  return items;
}

const ornamentPaths = new Map();
function paint(context, items) {
  for (const item of items) {
    context.globalAlpha = item.opacity;
    context.fillStyle = item.fill;
    if (item.text) {
      context.font = item.font + 'px '+(item.family ? '"'+item.family+'"' : 'Georgia');
      context.fillText(item.text,item.x,item.y);
      continue;
    }
    let shape;
    if(item.transform){
      const {x,y,sx,sy,lean}=item.transform;
      context.save();
      context.transform(sx,0,lean,sy,x,y);
      if(!ornamentPaths.has(item.d)) ornamentPaths.set(item.d,new Path2D(item.d));
      shape=ornamentPaths.get(item.d);
    } else {
      shape=new Path2D(item.d);
    }
    if (item.fill !== 'none') context.fill(shape);
    if (item.stroke !== 'none') {
      context.strokeStyle=item.stroke;
      context.lineWidth=item.size;
      context.stroke(shape);
    }
    if(item.transform) context.restore();
  }
  context.globalAlpha=1;
}
function editTransition(now) {
  const progress=(now-changedAt)/editDuration;
  return mode==='live' && progress<1 && !reduced.matches
    ? {letters:previousLetters,progress} : null;
}
function updatePlacementIndices(oldText,newText,selection){
  if(!placements[mode].size) return;
  let start=0, oldEnd=oldText.length, newEnd=newText.length;
  if(selection){
    const deleting=newText.length<oldText.length && selection.start===selection.end;
    const backward=deleting && selection.type.endsWith('Backward');
    const forward=deleting && selection.type.endsWith('Forward');
    const difference=oldText.length-newText.length;
    const from=Math.max(0,selection.start-(backward?difference:0));
    const to=Math.min(oldEnd,selection.end+(forward?difference:0));
    const insertedEnd=to-difference;
    if(insertedEnd>=from && oldText.slice(0,from)===newText.slice(0,from) &&
      oldText.slice(to)===newText.slice(insertedEnd)){
      start=from;
      oldEnd=to;
      newEnd=insertedEnd;
    }
  }
  while(start<oldEnd && start<newEnd && oldText[start]===newText[start]) start++;
  while(oldEnd>start && newEnd>start && oldText[oldEnd-1]===newText[newEnd-1]){
    oldEnd--;
    newEnd--;
  }
  for(const [name,spots] of placements[mode]){
    const updated=new Map();
    for(const [index,anchors] of spots){
      if(index<start) updated.set(index,anchors);
      if(index>=oldEnd) updated.set(index+newEnd-oldEnd,anchors);
    }
    placements[mode].set(name,updated);
  }
}

function closestInk(roots,x,y){
  let best;
  const consider=(px,py)=>{
    const distance=Math.hypot(x-px,y-py);
    if(!best || distance<best.distance) best={x:px,y:py,distance};
  };
  if(roots.runs?.length){
    for(const [center,row,radius] of roots.runs){
      consider(Math.max(center-radius,Math.min(center+radius,x)),row);
    }
  }else if(roots.skeleton){
    for(const line of roots.skeleton.split('|')){
      const points=line.split(' ').map(pair=>pair.split(',').map(value=>Number(value)*glyphScale));
      for(let i=1;i<points.length;i++){
        const [ax,ay]=points[i-1], [bx,by]=points[i];
        const dx=bx-ax, dy=by-ay;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
        consider(ax+dx*t,ay+dy*t);
      }
    }
  }else{
    consider(...roots.lower);
  }
  return best;
}

function visibleLetters(now=performance.now()){
  const style=aesthetics[aesthetic], text=drafts[mode];
  const baseline=art.height/2-55*glyphScale;
  return letterLayout(text,style,editTransition(now)).flatMap(letter=>{
    const index=Number(letter.key.split(':')[0]);
    if(letter.char===' ' || letter.char!==text[index]) return [];
    return [{index,char:letter.char,x:art.width/2+letter.x,y:baseline+letter.y,
      roots:strokeRoots(letter.char,style)}];
  });
}

function hitLetter(clientX,clientY){
  const rect=art.getBoundingClientRect();
  const scale=rect.width/art.width;
  const canvasX=(clientX-rect.left)/scale, canvasY=(clientY-rect.top)/scale;
  let best;
  for(const letter of visibleLetters()){
    const root=closestInk(letter.roots,canvasX-letter.x,canvasY-letter.y);
    if(root.distance*scale>13 || (best && root.distance>=best.distance)) continue;
    const side=Number(root.y >= (letter.roots.upper[1]+letter.roots.lower[1])/2)*2-1;
    best={index:letter.index,x:root.x,y:root.y,side,distance:root.distance};
  }
  if(!best) return null;
  const existing=placements[mode].get(aesthetic)?.get(best.index)?.find(spot=>
    Math.hypot(spot.x-best.x,spot.y-best.y)*scale<=9);
  return existing ? {index:best.index,...existing} : best;
}

function namesAtSelectedSpot(){
  return placements[mode].get(aesthetic)?.get(selectedSpot.index)?.find(spot=>
    spot.x===selectedSpot.x && spot.y===selectedSpot.y)?.names || [];
}
function spotOptions(){
  const names=namesAtSelectedSpot();
  return aesthetics[aesthetic].effects.map(name=>({name,enabled:names.includes(name)}));
}
function saveSpot(names){
  const byLetter=placements[mode].get(aesthetic) || new Map();
  const {index,x,y,side}=selectedSpot;
  const anchors=(byLetter.get(index) || []).filter(spot=>spot.x!==x || spot.y!==y);
  if(names.length) anchors.push({x,y,side,names});
  if(anchors.length) byLetter.set(index,anchors);
  else byLetter.delete(index);
  placements[mode].set(aesthetic,byLetter);
  placementRevision++;
  letterMenu.update(spotOptions());
}

const spotMarker=element('letter-menu-anchor');
const letterMenu=createLetterMenu({
  onToggle(name){
    const names=namesAtSelectedSpot();
    saveSpot(names.includes(name)?names.filter(current=>current!==name):[...names,name]);
  },
  onReset(){saveSpot([]);},
  onClose(){spotMarker.hidden=true;},
});
function clearSelectedSpot(){
  letterMenu.close({restoreFocus:false});
  selectedSpot=null;
  spotMarker.hidden=true;
}
function showSpotMarker(){
  if(!selectedSpot){spotMarker.hidden=true;return null;}
  const letter=visibleLetters().find(candidate=>candidate.index===selectedSpot.index);
  if(!letter){spotMarker.hidden=true;return null;}
  const rect=art.getBoundingClientRect();
  const x=rect.left+(letter.x+selectedSpot.x)*rect.width/art.width;
  const y=rect.top+(letter.y+selectedSpot.y)*rect.height/art.height;
  const bounds=viewport.getBoundingClientRect();
  spotMarker.hidden=x<bounds.left || x>bounds.right || y<bounds.top || y>bounds.bottom;
  spotMarker.style.left=x+'px';
  spotMarker.style.top=y+'px';
  return {x,y};
}

function selectLetter(step=0){
  const letters=visibleLetters();
  if(!letters.length) return;
  const found=letters.findIndex(letter=>letter.index===selectedSpot?.index);
  if(step===0 && found>=0) return;
  const target=found<0 ? (step<0?letters.length-1:0) : Math.max(0,Math.min(letters.length-1,found+step));
  const {index,x,roots}=letters[target];
  const [offsetX,y]=roots.lower;
  selectedSpot={index,x:offsetX,y,side:1};
  const scale=art.getBoundingClientRect().width/art.width;
  const artOffset=art.getBoundingClientRect().left-viewport.getBoundingClientRect().left;
  const screenX=artOffset+(x+offsetX)*scale;
  if(screenX<18 || screenX>viewport.clientWidth-18) viewport.scrollLeft+=screenX-viewport.clientWidth/2;
  showSpotMarker();
}
function openSelectedSpot(returnFocus,point=showSpotMarker()){
  if(!point || !selectedSpot) return;
  showSpotMarker();
  letterMenu.open({clientX:point.x,clientY:point.y,
    title:'Add to “'+drafts[mode][selectedSpot.index]+'”',options:spotOptions(),returnFocus});
}
art.addEventListener('contextmenu',event=>{
  const spot=hitLetter(event.clientX,event.clientY);
  if(!spot) return;
  event.preventDefault();
  selectedSpot=spot;
  openSelectedSpot(viewport,{x:event.clientX,y:event.clientY});
});
viewport.addEventListener('keydown',event=>{
  if(event.key==='ArrowRight' || event.key==='ArrowLeft'){
    event.preventDefault();
    selectLetter(event.key==='ArrowRight'?1:-1);
  }
  if(event.key==='ContextMenu' || (event.shiftKey && event.key==='F10')){
    event.preventDefault();
    selectLetter();
    openSelectedSpot(viewport);
  }
});
viewport.addEventListener('scroll',()=>{
  if(!spotMarker.hidden || letterMenu.isOpen()) showSpotMarker();
},{passive:true});
viewport.addEventListener('blur',()=>{
  if(!letterMenu.isOpen()) spotMarker.hidden=true;
});
element('edit-letter').addEventListener('click',event=>{
  selectLetter();
  openSelectedSpot(event.currentTarget);
});

function currentScene(now, effects=layers) {
  const transition=editTransition(now);
  return compose(drafts[mode],art.width,art.height,(now-start)/1000,palettes[palette],
    mode,seed,motion,effects,transition,reduced.matches);
}
function frame(now) {
  const delta=Math.min(50,now-lastFrame);
  lastFrame=now;
  for(const name of Object.keys(ornaments)){
    const target=Number(ornaments[name]);
    const current=layers[name];
    layers[name]=reduced.matches || Math.abs(target-current)<.005 ? target :
      current+(target-current)*(1-Math.exp(-delta/95));
  }
  if (mode==='live' && now-changedAt>=editDuration && previousText) {
    previousText='';
    previousLetters=[];
    resizeArtwork();
  }
  const moving=!reduced.matches && (mode==='poster' ? motion!=='Still' : now-start<1100 || now-changedAt<editDuration);
  const scene=[drafts[mode],mode,aesthetic,palette,motion,seed,art.width,art.height,
    loadedFonts.size,placementRevision,...Object.values(layers),moving?now:0].join('|');
  if(scene!==lastScene){
    paint(ctx,currentScene(now));
    lastScene=scene;
  }
  requestAnimationFrame(frame);
}

function sync() {
  words.value = drafts[mode];
  element('count').textContent = words.value.length + ' / ' + limit;
  art.setAttribute('aria-label',words.value ? aesthetic+' lettering for '+words.value : 'Empty garden');
}
function changeText(value) {
  const old = drafts[mode];
  const next = sanitize(value);
  if(next!==old){
    updatePlacementIndices(old,next,editSelection);
    clearSelectedSpot();
  }
  editSelection=undefined;
  if (next !== old && mode === 'live') {
    const now=performance.now();
    const progress=(now-changedAt)/editDuration;
    const active=progress<1 ? {letters:previousLetters,progress} : null;
    previousLetters=letterLayout(old,aesthetics[aesthetic],active);
    previousText=old;
    changedAt=now;
  }
  drafts[mode]=next;
  if(next!==old) resizeArtwork(next.length>old.length);
  if (words.value !== next) words.value=next;
  sync();
}
function chooseMode(next) {
  clearSelectedSpot();
  mode=next;
  const poster=mode==='poster';
  document.body.classList.toggle('poster',poster);
  for(const name of ['live','poster']) element(name).setAttribute('aria-pressed',String(name===mode));
  element('heading').textContent=poster?'Make a poster.':'Grow a sigil.';
  element('description').textContent=poster?'Choose a still or animated composition.':'Type a word and watch its thorns grow.';
  element('motion').hidden=!poster;
  element('video').hidden=!poster;
  element('shortcuts').hidden=poster;
  element('status').textContent='';
  changedAt=-1000;
  previousText='';
  previousLetters=[];
  resizeArtwork();
  viewport.scrollLeft=0;
  start=performance.now()-1000;
  sync();
}
function options(id, values, active, select) {
  const holder = element(id);
  for (const name of Object.keys(values)) {
    const button=document.createElement('button');
    button.setAttribute('aria-pressed',String(name===active));
    button.dataset.name=name;
    if (id==='palettes') {
      const dot=document.createElement('span');
      dot.className='swatch';
      dot.style.background='linear-gradient(135deg,'+values[name][2]+' 50%,'+values[name][3]+' 50%)';
      button.append(dot);
    }
    button.append(name);
    button.addEventListener('click',()=>{
      for(const sibling of holder.children) sibling.setAttribute('aria-pressed',String(sibling===button));
      select(name);
    });
    holder.append(button);
  }
}
function download(blob, extension) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download='thornform.'+extension;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function exportSVG() {
  const items=currentScene(performance.now(),ornaments);
  const body=items.map(item=>item.text
    ? '<text x="'+item.x+'" y="'+item.y+'" font-family="'+(item.family || 'Georgia')+'" font-size="'+item.font+'" fill="'+item.fill+'" opacity="'+item.opacity+'">'+escapeXML(item.text)+'</text>'
    : '<path'+(item.transform ? ' transform="matrix('+[item.transform.sx,0,item.transform.lean,item.transform.sy,item.transform.x,item.transform.y].join(' ')+')"' : '')+' d="'+item.d+'" fill="'+item.fill+'" stroke="'+item.stroke+'" stroke-width="'+item.size+'" opacity="'+item.opacity+'"/>').join('');
  const family=aesthetics[aesthetic].font;
  const fontCSS=family ? '<style>@font-face{font-family:"'+family+'";src:url('+artworkFonts[family]+') format("woff2");}</style>' : '';
  download(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="'+art.width+'" height="'+art.height+'" viewBox="0 0 '+art.width+' '+art.height+'"><title>'+escapeXML(drafts[mode])+'</title>'+fontCSS+body+'</svg>'],{type:'image/svg+xml'}),'svg');
}
function exportVideo() {
  if (videoBusy) return;
  const status=element('status');
  if (!window.MediaRecorder || !art.captureStream) {
    status.textContent='Video export is unavailable in this browser.';
    return;
  }
  const canvas=document.createElement('canvas');
  const {width,height}=art;
  const ratio=Math.min(1,3840/width);
  canvas.width=Math.floor(width*ratio/2)*2;
  canvas.height=Math.floor(height*ratio/2)*2;
  const context=canvas.getContext('2d');
  context.scale(canvas.width/width,canvas.height/height);
  const snapshot={text:drafts.poster,colors:palettes[palette],seed,motion,effects:{...ornaments},aesthetic,
    spots:new Map(placements.poster.get(aesthetic))};
  const render=seconds=>paint(context,compose(snapshot.text,width,height,seconds,snapshot.colors,'poster',snapshot.seed,snapshot.motion,snapshot.effects,null,false,snapshot.aesthetic,snapshot.spots));
  const duration=motions[snapshot.motion];
  let stream, recorder;
  try {
    stream=canvas.captureStream(30);
    const type=['video/mp4','video/webm;codecs=vp9','video/webm'].find(value=>MediaRecorder.isTypeSupported(value));
    recorder=new MediaRecorder(stream,type?{mimeType:type,videoBitsPerSecond:8000000}:undefined);
  } catch {
    stream?.getTracks().forEach(track=>track.stop());
    status.textContent='Video export could not start.';
    return;
  }
  const chunks=[];
  let failed=false;
  const finish=()=>{
    stream.getTracks().forEach(track=>track.stop());
    videoBusy=false;
    element('video').disabled=false;
  };
  recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
  recorder.onerror=()=>{failed=true;finish();status.textContent='Video export failed.';};
  recorder.onstop=()=>{
    finish();
    if (failed || !chunks.length) {status.textContent='Video export failed.';return;}
    download(new Blob(chunks,{type:recorder.mimeType}),recorder.mimeType.includes('mp4')?'mp4':'webm');
    status.textContent='Loop exported.';
  };
  render(0);
  try {recorder.start();} catch {finish();status.textContent='Video export could not start.';return;}
  videoBusy=true;
  element('video').disabled=true;
  status.textContent='Rendering '+duration+' seconds…';
  let tick=0;
  const timer=setInterval(()=>{
    if (recorder.state!=='recording') {clearInterval(timer);return;}
    tick++;
    if (tick >= duration*30) {clearInterval(timer);recorder.stop();return;}
    render(tick/30);
  },1000/30);
}

function showOrnaments(){
  element('ornaments').replaceChildren();
  for (const name of Object.keys(ornaments)) {
    const button=document.createElement('button');
    const dot=document.createElement('span');
    dot.className='effect-dot';
    dot.setAttribute('aria-hidden','true');
    button.append(dot,name);
    button.setAttribute('aria-pressed',String(ornaments[name]));
    button.addEventListener('click',()=>{
      ornaments[name]=!ornaments[name];
      button.setAttribute('aria-pressed',String(ornaments[name]));
    });
    element('ornaments').append(button);
  }
}
for(const name of Object.keys(aesthetics)) element('aesthetic').add(new Option(name,name));
element('aesthetic').addEventListener('change',event=>{
  clearSelectedSpot();
  aesthetic=event.target.value;
  ornaments=settings[aesthetic];
  layers={...ornaments};
  previousText='';
  previousLetters=[];
  changedAt=-1000;
  element('palettes').querySelector('[data-name="'+aesthetics[aesthetic].palette+'"]').click();
  showOrnaments();
  resizeArtwork();
  sync();
});
showOrnaments();
options('palettes',palettes,palette,value=>{palette=value;});
options('motions',motions,motion,value=>{motion=value;start=performance.now();});
for (const name of ['live','poster']) element(name).addEventListener('click',()=>chooseMode(name));
words.addEventListener('beforeinput',event=>{
  editSelection={start:words.selectionStart,end:words.selectionEnd,type:event.inputType};
});
words.addEventListener('input',()=>{document.body.dataset.edited='true';changeText(words.value);});
words.addEventListener('keydown',event=>{
  if (event.key==='Enter' && mode==='live') {event.preventDefault();changeText('');}
});
document.addEventListener('keydown',event=>{
  if (event.target!==document.body || mode!=='live' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (event.key==='Enter') changeText('');
  else if (event.key==='Backspace') changeText(drafts.live.slice(0,-1));
  else if (event.key.length===1 && sanitize(event.key)) {
    const next=words.value=== 'THORN' && !document.body.dataset.edited ? '' : drafts.live;
    changeText(next+event.key);
  } else return;
  event.preventDefault();
  document.body.dataset.edited='true';
});
art.addEventListener('click',event=>{
  if(event.pointerType==='touch'){
    selectedSpot=hitLetter(event.clientX,event.clientY);
    showSpotMarker();
    if(selectedSpot) return;
  }
  words.focus();
  words.select();
});
element('regrow').addEventListener('click',()=>{seed++;start=performance.now();});
element('png').addEventListener('click',()=>{
  const canvas=document.createElement('canvas');
  canvas.width=art.width;
  canvas.height=art.height;
  paint(canvas.getContext('2d'),currentScene(performance.now(),ornaments));
  canvas.toBlob(blob=>{if(blob)download(blob,'png');},'image/png');
});
element('svg').addEventListener('click',exportSVG);
element('video').addEventListener('click',exportVideo);
chooseMode('live');
requestAnimationFrame(frame);
