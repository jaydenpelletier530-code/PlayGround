import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas=document.querySelector('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.72;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x090711);scene.fog=new THREE.FogExp2(0x090711,.035);
const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100);camera.position.set(7,5.4,10);camera.lookAt(0,1.7,0);
scene.add(new THREE.HemisphereLight(0x9f86bd,0x120815,1.2));
const key=new THREE.DirectionalLight(0xffc0dc,3.5);key.position.set(-4,8,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);

// room
const floor=new THREE.Mesh(new THREE.CircleGeometry(8,64),new THREE.MeshStandardMaterial({color:0x17101d,roughness:.78,metalness:.12}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const rug=new THREE.Mesh(new THREE.CircleGeometry(4.2,48),new THREE.MeshStandardMaterial({color:0x3d1737,roughness:.9}));rug.position.y=.012;rug.rotation.x=-Math.PI/2;rug.receiveShadow=true;scene.add(rug);

function wallArc(){const ring=new THREE.Group();for(let i=0;i<24;i++){const a=i/24*Math.PI*2;const x=Math.cos(a)*7.6,z=Math.sin(a)*7.6;const p=new THREE.Mesh(new THREE.BoxGeometry(.08,5,.22),new THREE.MeshStandardMaterial({color:0x24182c,roughness:.8}));p.position.set(x,2.5,z);p.lookAt(0,2.5,0);ring.add(p)}return ring}scene.add(wallArc());

function neon(x,y,z,color,w=2){const g=new THREE.PointLight(color,2,6);g.position.set(x,y,z);scene.add(g);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,.025),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));m.position.set(x,y,z);scene.add(m)}
neon(-3,4,-5,0xff70b8,2.5);neon(3,3.7,-5,0x9d73ff,2);neon(0,5,-6,0xffb3cf,1.4);

// furniture
const table=new THREE.Mesh(new THREE.CylinderGeometry(1.25,.95,.12,48),new THREE.MeshStandardMaterial({color:0x201527,roughness:.3,metalness:.4}));table.position.y=.85;table.castShadow=true;scene.add(table);
const stem=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,1,24),new THREE.MeshStandardMaterial({color:0x4a3a54,metalness:.7}));stem.position.y=.4;scene.add(stem);
const sofa=new THREE.Mesh(new THREE.BoxGeometry(4.1,1,.85),new THREE.MeshStandardMaterial({color:0x4a1d43,roughness:.65}));sofa.position.set(0,.65,-3);sofa.castShadow=true;scene.add(sofa);const back=sofa.clone();back.scale.set(1,1.7,.35);back.position.set(0,1.45,-3.35);scene.add(back);

function person(x,z,shirt,skin,hair,pose=0){const g=new THREE.Group();g.position.set(x,0,z);const mat=new THREE.MeshStandardMaterial({color:shirt,roughness:.75});const sm=new THREE.MeshStandardMaterial({color:skin,roughness:.65});
 const legL=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.95,6,12),mat);legL.position.set(-.28,.75,0);legL.rotation.z=.03;legL.castShadow=true;g.add(legL);const legR=legL.clone();legR.position.x=.28;legR.rotation.z=-.03;g.add(legR);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.15,8,16),mat);torso.position.y=2.05;torso.scale.set(1,.88,.65);torso.castShadow=true;g.add(torso);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(.16,.18,.28,16),sm);neck.position.y=2.78;g.add(neck);const head=new THREE.Mesh(new THREE.SphereGeometry(.42,24,18),sm);head.position.y=3.25;head.scale.set(.88,1.05,.85);head.castShadow=true;g.add(head);
 const hairMesh=new THREE.Mesh(new THREE.SphereGeometry(.44,20,14,0,Math.PI*2,0,Math.PI*.58),new THREE.MeshStandardMaterial({color:hair,roughness:.9}));hairMesh.position.set(0,3.38,.02);hairMesh.scale.set(.92,1,.88);g.add(hairMesh);
 const armL=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.95,6,10),sm);armL.position.set(-.7,2.05,.05);armL.rotation.z=.18+pose*.12;g.add(armL);const armR=armL.clone();armR.position.x=.7;armR.rotation.z=-.18-pose*.12;g.add(armR);return g}
const alex=person(-1.25,-.15,0x18131f,0x7e4c3a,0x171015,.15);scene.add(alex);
const maya=person(1.15,-.25,0x6e214f,0x9a6250,0x241016,-.15);maya.rotation.y=-.12;scene.add(maya);

// glasses and wine
function glass(x,z){const g=new THREE.Group();const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.13,.1,.25,20,1,true),new THREE.MeshPhysicalMaterial({color:0xffdde9,transparent:true,opacity:.28,side:THREE.DoubleSide,roughness:.1}));bowl.position.y=1.08;g.add(bowl);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.32,12),new THREE.MeshStandardMaterial({color:0xddd2db,roughness:.2,metalness:.4}));stem.position.y=.77;g.add(stem);g.position.set(x,.85,z);scene.add(g)}glass(-.45,.05);glass(.45,.05);

let mood=32;const val=document.querySelector('#val'),fill=document.querySelector('#fill'),toast=document.querySelector('#toast'),title=document.querySelector('#title'),story=document.querySelector('#story');
function notify(text){toast.textContent=text;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1400)}
function boost(amount,text){mood=Math.min(100,mood+amount);val.textContent=mood+'%';fill.style.width=mood+'%';notify(text)}
document.querySelector('#b1').onclick=()=>{title.textContent='Conversation intime';story.textContent='Alex vous demande votre plus beau souvenir. Écouter avec attention crée du lien.';boost(18,'Connivence +18')};
document.querySelector('#b2').onclick=()=>{title.textContent='Une danse douce';story.textContent='Le tempo ralentit. Vous vous laissez guider, proches, dans un moment consentement partagé.';boost(14,'Proximité +14');notify('Moment partagé')};

const clock=new THREE.Clock();let mouseX=0,mouseY=0;addEventListener('pointermove',e=>{mouseX=(e.clientX/innerWidth-.5);mouseY=(e.clientY/innerHeight-.5)});addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();alex.position.y=Math.sin(t*1.2)*.018;maya.position.y=Math.sin(t*1.2+1)*.018;alex.rotation.y=-.12+Math.sin(t*.7)*.04;maya.rotation.y=-.12-Math.sin(t*.7)*.04;camera.position.x+=((7+mouseX*1.2)-camera.position.x)*.025;camera.position.y+=((5.4-mouseY*.5)-camera.position.y)*.025;camera.lookAt(0,1.65,0);renderer.render(scene,camera)}animate();
