const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const games=[
 {id:'iv',title:'Grand Liberty IV',sub:'Action • Aventure',cls:'iv'},
 {id:'v',title:'Grand Theft V',sub:'Action • Monde ouvert',cls:'v'},
 {id:'vi',title:'Vice Legacy VI',sub:'Action • En ligne',cls:'vi'}
];
function card(g){return `<article class="game-card" data-game="${g.id}"><div class="cover ${g.cls}"></div><div class="meta"><b>${g.title}</b><span>${g.sub}</span></div><button aria-label="Jouer">▶</button></article>`}
$('#gameRail').innerHTML=games.map(card).join(''); $('#libraryGrid').innerHTML=games.map(card).join('');
function show(id){$$('.screen').forEach(s=>s.classList.toggle('active',s.id===id)); $$('.nav-btn').forEach(n=>n.classList.toggle('active',n.dataset.target===id)); if(id==='home'||id==='library')stopGame();}
$$('[data-target]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.target))); $$('[data-back]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.back)));
$('#libraryBtn').onclick=()=>show('library'); $('#navPlay').onclick=startGame; $('#playHero').onclick=startGame;
document.addEventListener('click',e=>{const c=e.target.closest('.game-card');if(c&&c.querySelector('button'))startGame(c.dataset.game)});
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2200)}
$('#settingsBtn').onclick=()=>toast('Paramètres disponibles dans le mode jeu');
$('#isoInput').onchange=e=>{const fs=[...e.target.files];if(!fs.length)return;fs.forEach(f=>{const card={id:'import-'+Date.now(),title:f.name.replace(/\.[^.]+$/,''),sub:`${(f.size/1048576).toFixed(1)} Mo • Importé`,cls:'iv'};games.push(card)});$('#libraryGrid').innerHTML=games.map(card).join('');toast(`${fs.length} fichier(s) ajouté(s) à la bibliothèque`) };

const canvas=$('#gameCanvas'),ctx=canvas.getContext('2d');let raf,active=false,left=false,right=false,player,traffic=[],score=0,last=0,speed=280;
function resize(){const dpr=Math.min(devicePixelRatio||1,2);canvas.width=canvas.clientWidth*dpr;canvas.height=canvas.clientHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
window.addEventListener('resize',resize);
function startGame(){show('gameScreen');resize();active=true;score=0;speed=280;last=0;player={x:canvas.clientWidth/2-22,y:canvas.clientHeight-125,w:44,h:78};traffic=[];$('#gameOver').classList.add('hidden');cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
function stopGame(){active=false;cancelAnimationFrame(raf)}
function laneX(i){const w=canvas.clientWidth,roadW=Math.min(w*.82,360),left=(w-roadW)/2;return left+roadW*(i+.5)/3-20}
function loop(t){if(!active)return;const dt=Math.min((t-last)/1000||0,.035);last=t;score+=dt*100;speed+=dt*3;$('#score').textContent='$'+Math.floor(score);draw(dt);raf=requestAnimationFrame(loop)}
function draw(dt){const w=canvas.clientWidth,h=canvas.clientHeight;ctx.fillStyle='#2a352d';ctx.fillRect(0,0,w,h);const rw=Math.min(w*.82,360),rx=(w-rw)/2;ctx.fillStyle='#191d22';ctx.fillRect(rx,0,rw,h);ctx.fillStyle='#4a4f54';ctx.fillRect(rx-4,0,4,h);ctx.fillRect(rx+rw,0,4,h);ctx.strokeStyle='#cfd3a7';ctx.lineWidth=3;ctx.setLineDash([26,28]);ctx.lineDashOffset=-score*2%54;for(let i=1;i<3;i++){ctx.beginPath();ctx.moveTo(rx+rw*i/3,0);ctx.lineTo(rx+rw*i/3,h);ctx.stroke()}ctx.setLineDash([]);
 if(left)player.x-=260*dt;if(right)player.x+=260*dt;player.x=Math.max(rx+8,Math.min(rx+rw-player.w-8,player.x));
 if(!traffic.length||traffic[traffic.length-1].y>145){if(Math.random()<.025){traffic.push({lane:Math.floor(Math.random()*3),y:-100,color:['#db4f48','#4ea2c7','#d6bd54'][Math.floor(Math.random()*3)],w:42,h:72})}}traffic.forEach(c=>{c.y+=speed*dt;const x=laneX(c.lane);ctx.fillStyle='#07090b';ctx.fillRect(x+5,c.y+10,c.w-10,c.h);ctx.fillStyle=c.color;ctx.beginPath();ctx.roundRect(x,c.y,c.w,c.h,7);ctx.fill();ctx.fillStyle='#9dd0df';ctx.fillRect(x+7,c.y+13,c.w-14,20);ctx.fillStyle='#111';ctx.fillRect(x+5,c.y+45,c.w-10,18);if(Math.abs(player.x-x)<38&&player.y<c.y+c.h&&player.y+player.h>c.y)endGame(false)});traffic=traffic.filter(c=>c.y<h+100);
 ctx.fillStyle='#080b0d';ctx.fillRect(player.x+5,player.y+10,player.w-10,player.h);ctx.fillStyle='#b9ed55';ctx.beginPath();ctx.roundRect(player.x,player.y,player.w,player.h,8);ctx.fill();ctx.fillStyle='#18262b';ctx.fillRect(player.x+7,player.y+14,player.w-14,20);ctx.fillStyle='#111';ctx.fillRect(player.x+5,player.y+48,player.w-10,20)}
function endGame(){if(!active)return;active=false;cancelAnimationFrame(raf);$('#finalScore').textContent='$'+Math.floor(score);$('#gameReason').textContent='Vous avez été intercepté par la circulation.';$('#gameOver').classList.remove('hidden')}
function bindHold(id,key){const el=$('#'+id);const on=e=>{e.preventPreventDefault?.();key===0?left=true:right=true};const off=()=>{key===0?left=false:right=false};el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointerleave',off);el.addEventListener('pointercancel',off)}
bindHold('leftBtn',0);bindHold('rightBtn',1);$('#retryBtn').onclick=startGame;
window.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='a')left=true;if(e.key==='ArrowRight'||e.key==='d')right=true});window.addEventListener('keyup',e=>{if(e.key==='ArrowLeft'||e.key==='a')left=false;if(e.key==='ArrowRight'||e.key==='d')right=false});
