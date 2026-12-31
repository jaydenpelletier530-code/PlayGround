(() => {
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
  const mini = document.querySelector('#minimap'), mctx = mini.getContext('2d');
  const $ = id => document.getElementById(id);
  const WORLD = 180, TAU = Math.PI * 2;
  const palettes = [
    {body:'#44c886',light:'#a1ffc0',dark:'#176b50',eye:'#fff4bb'},
    {body:'#fb776f',light:'#ffc0a5',dark:'#963d4b',eye:'#fff3ae'},
    {body:'#9c83ff',light:'#d7c7ff',dark:'#55439b',eye:'#fff'},
    {body:'#f3b84e',light:'#ffe5a0',dark:'#9b612e',eye:'#fff5c3'},
    {body:'#44c4df',light:'#a9f6f2',dark:'#216c89',eye:'#fff'},
    {body:'#ef70b5',light:'#ffc3df',dark:'#843c75',eye:'#fff'}
  ];
  let W=innerWidth,H=innerHeight,DPR=1, camera={x:0,y:0,z:0,dx:0,dy:0,dz:1,rx:1,rz:0,ux:0,uy:1,uz:0,f:500}, state='intro', last=0, elapsed=0, score=0, energy=100, toastTimer=0, soundOn=false, pointer={x:innerWidth/2,y:innerHeight/2,active:false}, keys={};
  const rand=(a,b)=>a+Math.random()*(b-a), clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  let player, snakes=[], foods=[], decor=[], particles=[], best=0;
  try { best=Number(localStorage.getItem('wild-best')||0); } catch {}
  function resize(){W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,1.65);canvas.width=Math.floor(W*DPR);canvas.height=Math.floor(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0)}
  addEventListener('resize',resize); resize();
  function makeSnake(name,palette,x,z,heading,ai=true){
    const s={name,palette,x,z,heading,speed:ai?rand(4.0,5.25):7.4,turn:ai?rand(1.0,1.55):2.5,ai,alive:true,length:ai?Math.floor(rand(9,18)):11,trail:[],phase:rand(0,20),wander:rand(-1,1),change:rand(1.2,3.8),lastX:x,lastZ:z,blink:0};
    for(let i=0;i<130;i++)s.trail.push({x:x-Math.sin(heading)*i*.25,z:z-Math.cos(heading)*i*.25});
    return s;
  }
  function reset(){
    score=0;energy=100;elapsed=0;foods=[];particles=[];snakes=[];
    player=makeSnake('TOI',palettes[0],0,0,0,false);player.length=11;
    const names=['Vega','Moka','Pixel','Nova','Rex','Luna','Turbo','Kiwi','Ziggy','Cobra','Mimi','Echo'];
    for(let i=0;i<names.length;i++){const a=rand(0,TAU),r=rand(22,76);snakes.push(makeSnake(names[i],palettes[(i%5)+1],Math.cos(a)*r,Math.sin(a)*r,rand(0,TAU),true))}
    for(let i=0;i<245;i++)spawnFood(rand(-WORLD*.48,WORLD*.48),rand(-WORLD*.48,WORLD*.48),Math.random()<.09?'gold':'normal');
    decor=[];for(let i=0;i<160;i++){const a=rand(0,TAU),r=rand(76,106);decor.push({x:Math.cos(a)*r,z:Math.sin(a)*r,r:rand(.35,1.2),h:rand(1,3.8),type:Math.random()<.7?'reed':'crystal'})}
    updateHud();
  }
  function spawnFood(x,z,type='normal',value){foods.push({x,z,type,value:value||(type==='gold'?3:1),phase:rand(0,TAU),size:type==='gold'?.34:.22})}
  function showToast(text){const t=$('toast');t.textContent=text;t.classList.add('show');toastTimer=2.1}
  function start(){reset();state='playing';$('start-screen').classList.remove('visible');$('dead-screen').classList.remove('visible');$('bottom-hint').style.opacity='1';last=performance.now()}
  $('play-button').addEventListener('click',start);$('again-button').addEventListener('click',start);
  $('sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;$('sound-toggle').innerHTML=(soundOn?'♫':'♩')+' <span>'+(soundOn?'ON':'OFF')+'</span>';if(soundOn)beep(580,.07)});
  function beep(freq,duration){if(!soundOn)return;try{const ac=new(window.AudioContext||window.webkitAudioContext)(),o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.055,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+duration);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+duration)}catch{}}
  addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=true});
  addEventListener('pointerdown',e=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.active=true;if(e.pointerType==='touch')keys.boost=true});
  addEventListener('pointerup',e=>{if(e.pointerType==='touch')keys.boost=false});
  addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Enter'&&(state==='intro'||state==='dead'))start()});
  addEventListener('keyup',e=>keys[e.code]=false);
  function cameraUpdate(){
    const fx=Math.sin(player.heading),fz=Math.cos(player.heading),camX=player.x-fx*16,camZ=player.z-fz*16,camY=21;
    const tx=player.x+fx*7,ty=0,tz=player.z+fz*7,dx=tx-camX,dy=ty-camY,dz=tz-camZ,len=Math.hypot(dx,dy,dz);
    camera={x:camX,y:camY,z:camZ,dx:dx/len,dy:dy/len,dz:dz/len,f:H*.92};
    const rl=Math.hypot(camera.dz,camera.dx);camera.rx=camera.dz/rl;camera.rz=-camera.dx/rl;
    camera.ux=-camera.dy*camera.rz;camera.uy=camera.dz*camera.rx-camera.dx*camera.rz;camera.uz=-camera.dy*camera.rx;
  }
  function project(x,y,z){const ax=x-camera.x,ay=y-camera.y,az=z-camera.z,d= ax*camera.dx+ay*camera.dy+az*camera.dz;if(d<.2)return null;const k=camera.f/d;return{x:W*.5+(ax*camera.rx+ay*0+az*camera.rz)*k,y:H*.47-(ax*camera.ux+ay*camera.uy+az*camera.uz)*k,d,k}}
  function updateSnake(s,dt){
    if(!s.alive)return;
    if(s.ai){s.change-=dt;if(s.change<=0){s.change=rand(1.1,3.5);s.wander=rand(-1.1,1.1)}let target=s.heading+s.wander*.6;const nearest=foods.reduce((best,f)=>{const d=Math.hypot(f.x-s.x,f.z-s.z);return d<best.d?{d,a:Math.atan2(f.x-s.x,f.z-s.z)}:best},{d:18,a:target});if(nearest.d<17)target=s.heading+angleDiff(s.heading,nearest.a)*.22;
      if(Math.abs(s.x)>WORLD*.46||Math.abs(s.z)>WORLD*.46){target=Math.atan2(-s.x,-s.z)}
      s.heading+=clamp(angleDiff(s.heading,target),-s.turn*dt,s.turn*dt);
    }else{
      let turn=0;if(keys.ArrowLeft||keys.KeyA)turn-=1;if(keys.ArrowRight||keys.KeyD)turn+=1;
      if(turn) s.heading+=turn*s.turn*dt;
      else if(pointer.active){const dx=pointer.x-W*.5,dy=H*.49-pointer.y;if(Math.hypot(dx,dy)>20){const desired=s.heading+Math.atan2(dx,-dy);s.heading+=clamp(angleDiff(s.heading,desired),-s.turn*dt,s.turn*dt)}}
    }
    let boosting=!s.ai&&(keys.Space||keys.boost)&&energy>0;
    let speed=s.speed*(boosting?1.62:1);s.x+=Math.sin(s.heading)*speed*dt;s.z+=Math.cos(s.heading)*speed*dt;
    if(!s.ai){if(boosting){energy=Math.max(0,energy-27*dt);if(Math.random()<dt*2.7&&s.length>7){s.length--;spawnFood(s.x-Math.sin(s.heading)*s.length*.57,s.z-Math.cos(s.heading)*s.length*.57)}}else energy=Math.min(100,energy+14*dt)}
    if(Math.hypot(s.x-s.lastX,s.z-s.lastZ)>.3){s.trail.unshift({x:s.x,z:s.z});s.lastX=s.x;s.lastZ=s.z;const max=s.length*4+28;if(s.trail.length>max)s.trail.length=max}
    if(Math.abs(s.x)>WORLD*.5||Math.abs(s.z)>WORLD*.5){if(!s.ai)die('Tu as quitté le territoire.');else killSnake(s)}
  }
  function bodyPoints(s){const out=[];let d=0,need=0,spacing=.75;for(let i=0;i<s.trail.length-1&&out.length<s.length;i++){const a=s.trail[i],b=s.trail[i+1],seg=Math.hypot(b.x-a.x,b.z-a.z);while(need<=d+seg&&out.length<s.length){const t=seg?(need-d)/seg:0;out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,idx:out.length});need+=spacing}d+=seg}return out}
  function killSnake(s){if(!s.alive)return;s.alive=false;const pts=bodyPoints(s);for(let i=0;i<pts.length;i+=2)spawnFood(pts[i].x,pts[i].z,'gold',2);for(let i=0;i<16;i++)particles.push({x:s.x,z:s.z,y:rand(.2,2),vx:rand(-5,5),vz:rand(-5,5),life:rand(.45,1.3),color:s.palette.light});if(s===player)die('Un serpent t’a coupé la route.');else if(state==='playing'){showToast(`${s.name.toUpperCase()} ÉLIMINÉ · RÉCUPÈRE SA NOURRITURE`);beep(720,.13)}}
  function die(message){if(state!=='playing')return;state='dead';$('death-message').textContent=message;$('final-score').textContent=String(score).padStart(3,'0');$('final-rank').textContent='#'+Math.max(1,1+snakes.filter(s=>s.alive&&s.length>player.length).length);$('dead-screen').classList.add('visible');$('bottom-hint').style.opacity='0';beep(180,.4);if(score>best){best=score;try{localStorage.setItem('wild-best',best)}catch{}}}
  function collectAndCollide(){
    for(let i=foods.length-1;i>=0;i--){const f=foods[i];if(Math.hypot(f.x-player.x,f.z-player.z)<.85){foods.splice(i,1);score+=f.value;player.length+=f.value;for(let p=0;p<4;p++)particles.push({x:f.x,z:f.z,y:.5,vx:rand(-2,2),vz:rand(-2,2),life:.5,color:f.type==='gold'?'#ffd27a':'#8bf0ad'});beep(f.type==='gold'?810:610,.06)}}
    for(const s of snakes){if(!s.alive)continue;const bp=bodyPoints(s);for(let i=3;i<bp.length;i+=2){if(Math.hypot(player.x-bp[i].x,player.z-bp[i].z)<.72){die('Tu as foncé dans la queue de '+s.name+'.');return}}
      if(Math.hypot(s.x-player.x,s.z-player.z)<.9){if(player.length>s.length+2){killSnake(s);player.length+=Math.max(2,Math.floor(s.length*.35));score+=s.length;showToast(`${s.name.toUpperCase()} DÉVORÉ · +${s.length}`)}else{die(s.name+' t’a foncé dessus.');return}}
      const pbody=bodyPoints(player);for(let i=3;i<pbody.length;i+=2){if(Math.hypot(s.x-pbody[i].x,s.z-pbody[i].z)<.65){killSnake(s);break}}
      if(s.alive){const other=snakes.find(o=>o!==s&&o.alive&&Math.hypot(s.x-o.x,s.z-o.z)<.7);if(other){if(s.length>other.length+2)killSnake(other);else if(other.length>s.length+2)killSnake(s)}}
    }
  }
  function updateHud(){
    $('score').textContent=String(score).padStart(3,'0');const rank=1+snakes.filter(s=>s.alive&&s.length>player.length).length;$('rank').textContent='#'+String(rank).padStart(2,'0');$('population').textContent=snakes.filter(s=>s.alive).length+1;
    const leaders=[{name:'TOI',length:player.length,you:true},...snakes.filter(s=>s.alive).map(s=>({name:s.name,length:s.length,you:false}))].sort((a,b)=>b.length-a.length).slice(0,4);$('leader-list').innerHTML=leaders.map((p,i)=>`<div class="leader ${p.you?'you':''}"><span>${String(i+1).padStart(2,'0')} &nbsp;${p.name}</span><b>${p.length}</b></div>`).join('');
    $('boost-bar').style.width=energy+'%';$('boost-label').textContent=energy>75?'PLEINE':energy>20?'RECHARGE':'FAIBLE';$('coords').textContent=`${Math.round(player.x)} · ${Math.round(player.z)}`;
  }
  function render(){
    cameraUpdate();ctx.clearRect(0,0,W,H);
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#0b1c21');sky.addColorStop(.45,'#102322');sky.addColorStop(1,'#071512');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    drawGround();drawDecor();
    const objects=[];for(const f of foods){const p=project(f.x,.2+Math.sin(elapsed*2.7+f.phase)*.12,f.z);if(p&&p.d<125)objects.push({kind:'food',item:f,p})}
    for(const s of snakes){if(!s.alive)continue;const pts=bodyPoints(s);for(let i=pts.length-1;i>=0;i--){const pt=pts[i],p=project(pt.x,.38,pt.z);if(p&&p.d<125)objects.push({kind:'body',item:s,pt,p,head:i===0})}}
    const pp=project(player.x,.43,player.z);if(pp)objects.push({kind:'body',item:player,pt:{x:player.x,z:player.z,idx:0},p:pp,head:true});
    objects.sort((a,b)=>b.p.d-a.p.d);for(const o of objects){if(o.kind==='food')drawFood(o.item,o.p);else drawSegment(o.item,o.pt,o.p,o.head)}
    drawParticles();drawMinimap();
  }
  function drawGround(){
    const center=project(player.x,0,player.z),horizon=H*.36;
    const grad=ctx.createLinearGradient(0,horizon,0,H);grad.addColorStop(0,'#17372d');grad.addColorStop(.45,'#17342a');grad.addColorStop(1,'#0b211c');ctx.fillStyle=grad;ctx.fillRect(0,horizon,W,H-horizon);
    // distant canopy silhouettes
    for(let i=0;i<28;i++){const x=((i*193+elapsed*2)% (W+160))-80,y=horizon+((i*37)%35)-20,r=16+(i*17%27);ctx.fillStyle=i%2?'#0c241f':'#102b23';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
    ctx.lineWidth=1;
    const minX=Math.floor((player.x-115)/10)*10,maxX=Math.ceil((player.x+115)/10)*10,minZ=Math.floor((player.z-115)/10)*10,maxZ=Math.ceil((player.z+115)/10)*10;
    for(let x=minX;x<=maxX;x+=10){const a=project(x,0,player.z-120),b=project(x,0,player.z+120);if(!a||!b)continue;ctx.strokeStyle=x%50===0?'rgba(130,206,157,.15)':'rgba(121,177,142,.07)';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
    for(let z=minZ;z<=maxZ;z+=10){const a=project(player.x-120,0,z),b=project(player.x+120,0,z);if(!a||!b)continue;ctx.strokeStyle=z%50===0?'rgba(130,206,157,.15)':'rgba(121,177,142,.07)';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
    // arena boundary
    const corners=[[-WORLD/2,-WORLD/2],[WORLD/2,-WORLD/2],[WORLD/2,WORLD/2],[-WORLD/2,WORLD/2],[-WORLD/2,-WORLD/2]].map(c=>project(c[0],.1,c[1]));ctx.beginPath();corners.forEach((p,i)=>{if(!p)return;if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.strokeStyle='rgba(114,232,159,.75)';ctx.lineWidth=2;ctx.shadowColor='#69eca5';ctx.shadowBlur=15;ctx.stroke();ctx.shadowBlur=0;
    for(let i=0;i<4;i++){const c=corners[i];if(!c)continue;ctx.fillStyle='#a5ffc1';ctx.shadowColor='#78f5a9';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(c.x,c.y,3,0,TAU);ctx.fill();ctx.shadowBlur=0}
  }
  function drawDecor(){for(const d of decor){const p=project(d.x,0,d.z);if(!p||p.d>95)continue;const scale=clamp(p.k*.018,.3,1.4);ctx.globalAlpha=clamp(1-p.d/120,.15,.8);ctx.fillStyle=d.type==='reed'?'#4c8659':'#6aa89a';ctx.beginPath();ctx.ellipse(p.x,p.y,2.4*scale,d.h*4*scale,-.25,0,TAU);ctx.fill();ctx.fillStyle='#99d7aa';ctx.beginPath();ctx.ellipse(p.x-1*scale,p.y-d.h*2*scale,1.3*scale,2.6*scale,-.3,0,TAU);ctx.fill()}ctx.globalAlpha=1}
  function drawFood(f,p){const r=clamp(f.size*p.k,2,13),pulse=1+Math.sin(elapsed*4+f.phase)*.13;ctx.globalAlpha=clamp(1-p.d/130,.25,1);ctx.fillStyle=f.type==='gold'?'#ffc967':'#79eaa4';ctx.shadowColor=f.type==='gold'?'#ffc15e':'#64f8a0';ctx.shadowBlur=12*pulse;ctx.beginPath();ctx.ellipse(p.x,p.y,r*1.6,r*.48,0,0,TAU);ctx.fill();ctx.fillStyle=f.type==='gold'?'#ffe4a3':'#baffca';ctx.beginPath();ctx.arc(p.x,p.y-r*.35,r*.66,0,TAU);ctx.fill();ctx.shadowBlur=0;ctx.globalAlpha=1}
  function drawSegment(s,pt,p,head){const pal=s.palette,idx=pt.idx,base=clamp((head?.54:.49)*(1-idx/(s.length*2.5)),.13,.58),r=clamp(base*p.k,2,21);if(r<1)return;
    // soft ground shadow
    ctx.globalAlpha=.25;ctx.fillStyle='#020c0a';ctx.beginPath();ctx.ellipse(p.x+r*.15,p.y+r*.48,r*1.08,r*.4,0,0,TAU);ctx.fill();ctx.globalAlpha=1;
    const g=ctx.createRadialGradient(p.x-r*.36,p.y-r*.5,r*.08,p.x,p.y,r*1.3);g.addColorStop(0,pal.light);g.addColorStop(.35,pal.body);g.addColorStop(1,pal.dark);ctx.fillStyle=g;ctx.shadowColor=idx<4?pal.body:'transparent';ctx.shadowBlur=idx<4?Math.min(r*.75,11):0;ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*.79,0,0,TAU);ctx.fill();ctx.shadowBlur=0;
    if(idx%3===1&&!head){ctx.strokeStyle='rgba(245,255,235,.18)';ctx.lineWidth=Math.max(.5,r*.1);ctx.beginPath();ctx.arc(p.x,p.y,r*.65,-.7,.65);ctx.stroke()}
    if(head){const dir=s.heading,side={x:Math.cos(dir),z:-Math.sin(dir)};for(const sign of [-1,1]){const e=project(s.x+Math.sin(dir)*.12+side.x*sign*.25,.64,s.z+Math.cos(dir)*.12+side.z*sign*.25);if(!e)continue;const er=clamp(r*.2,1.7,4.2);ctx.fillStyle='#f7ffdf';ctx.beginPath();ctx.arc(e.x,e.y,er,0,TAU);ctx.fill();ctx.fillStyle='#17251d';ctx.beginPath();ctx.arc(e.x+er*.13,e.y+er*.15,er*.52,0,TAU);ctx.fill()}}
  }
  function drawParticles(){for(let i=particles.length-1;i>=0;i--){const a=particles[i];const p=project(a.x,a.y,a.z);if(!p)continue;ctx.globalAlpha=clamp(a.life,0,1);ctx.fillStyle=a.color;ctx.shadowColor=a.color;ctx.shadowBlur=9;ctx.beginPath();ctx.arc(p.x,p.y,clamp(p.k*.12,1,4),0,TAU);ctx.fill();ctx.shadowBlur=0}ctx.globalAlpha=1}
  function drawMinimap(){const mw=mini.width,mh=mini.height,r=92,sx=mw/(r*2),sz=mh/(r*2);mctx.clearRect(0,0,mw,mh);mctx.fillStyle='#0b211d';mctx.fillRect(0,0,mw,mh);mctx.strokeStyle='rgba(114,197,143,.12)';mctx.lineWidth=1;for(let i=0;i<=4;i++){const x=i*mw/4,y=i*mh/4;mctx.beginPath();mctx.moveTo(x,0);mctx.lineTo(x,mh);mctx.stroke();mctx.beginPath();mctx.moveTo(0,y);mctx.lineTo(mw,y);mctx.stroke()}
    mctx.strokeStyle='rgba(132,234,167,.52)';mctx.strokeRect(mw/2+( -WORLD/2-player.x)*sx,mh/2+(-WORLD/2-player.z)*sz,WORLD*sx,WORLD*sz);
    for(const f of foods){const x=mw/2+(f.x-player.x)*sx,y=mh/2+(f.z-player.z)*sz;if(x<0||y<0||x>mw||y>mh)continue;mctx.fillStyle=f.type==='gold'?'#ffcd72':'#67c990';mctx.globalAlpha=.72;mctx.fillRect(x-1,y-1,2,2)}mctx.globalAlpha=1;
    for(const s of snakes){if(!s.alive)continue;const x=mw/2+(s.x-player.x)*sx,y=mh/2+(s.z-player.z)*sz;if(x<0||y<0||x>mw||y>mh)continue;mctx.fillStyle=s.palette.body;mctx.shadowColor=s.palette.light;mctx.shadowBlur=5;mctx.beginPath();mctx.arc(x,y,2.4,0,TAU);mctx.fill()}mctx.shadowBlur=0;
    const px=mw/2,py=mh/2;mctx.fillStyle='#bdffd0';mctx.shadowColor='#88ffb6';mctx.shadowBlur=9;mctx.beginPath();mctx.arc(px,py,3.8,0,TAU);mctx.fill();mctx.shadowBlur=0;
  }
  function update(dt){elapsed+=dt;if(state!=='playing')return;
    updateSnake(player,dt);for(const s of snakes)updateSnake(s,dt);collectAndCollide();
    // Keep the arena lively without flooding the screen with enemies.
    if(snakes.filter(s=>s.alive).length<9&&Math.random()<dt*.23){const a=rand(0,TAU),r=rand(58,82);snakes.push(makeSnake(['Vega','Moka','Pixel','Nova','Rex','Luna','Turbo','Kiwi'][Math.floor(rand(0,8))],palettes[Math.floor(rand(1,palettes.length))],player.x+Math.cos(a)*r,player.z+Math.sin(a)*r,rand(0,TAU),true))}
    if(foods.length<245&&Math.random()<dt*7)spawnFood(rand(-WORLD*.48,WORLD*.48),rand(-WORLD*.48,WORLD*.48),Math.random()<.08?'gold':'normal');
    for(const a of particles){a.life-=dt;a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=dt*1.1}particles=particles.filter(a=>a.life>0);
    if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show')}
    updateHud();
  }
  function frame(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;update(dt);render();requestAnimationFrame(frame)}
  reset();state='intro';requestAnimationFrame(t=>{last=t;frame(t)});
})();
