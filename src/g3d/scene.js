// 3D 화면: 골퍼, 클럽, 연습장
import * as T from 'three';
const G=window.GOLFER,raw=Uint8Array.from(atob(G.data),c=>c.charCodeAt(0));
const AT={i2:Int16Array,i1:Int8Array,u2:Uint16Array,u1:Uint8Array},arr=([o,n,t])=>{const A=AT[t]||AT[t.slice(-2)];return new A(raw.buffer.slice(o,o+n*A.BYTES_PER_ELEMENT))};
export const geos={};
for(const p of G.parts){const g=new T.BufferGeometry(),ps=arr(p.pos),f=new Float32Array(ps.length);for(let i=0;i<ps.length;i++)f[i]=ps[i]/15000;
 g.setAttribute('position',new T.BufferAttribute(f,3));g.setAttribute('normal',new T.BufferAttribute(arr(p.nor),4,true));g.setAttribute('uv',new T.BufferAttribute(arr(p.uv),2,true));g.setAttribute('skinIndex',new T.BufferAttribute(arr(p.si),4));g.setAttribute('skinWeight',new T.BufferAttribute(arr(p.sw),4,true));g.setIndex(new T.BufferAttribute(arr(p.idx),1));
 const n4=g.attributes.normal,n3=new Float32Array(p.nv*3);for(let i=0;i<p.nv;i++){n3[i*3]=n4.getX(i);n3[i*3+1]=n4.getY(i);n3[i*3+2]=n4.getZ(i)}g.setAttribute('normal',new T.BufferAttribute(n3,3));geos[p.name]=g}
// 왼손 장갑: 왼손 뼈에 붙은 살을 흰색으로
{const g=geos.body,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,L=new Set(G.bones.map((b,i)=>/^(wrist|finger|metacarpal).*\.L$/.test(b.n)?i:-1)),c=new Float32Array(si.count*3);
 for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(L.has(si.getComponent(i,k)))w+=sw.getComponent(i,k);const u=w>.55?1:0;c[i*3]=u;c[i*3+1]=u;c[i*3+2]=u}g.setAttribute('glove',new T.BufferAttribute(c,3))}
// 파일 자리·버전은 앱이 정해 준다(window.G3D_BASE, G3D_V)
const BASE=window.G3D_BASE||'g3d/',Q='?v='+(window.G3D_V||'0');
const seen=()=>window.dispatchEvent(new Event('g3tex')),tl=new T.TextureLoader(),tx=(f,s)=>{const t=tl.load(BASE+f+Q,seen,undefined,seen);t.colorSpace=s?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=8;return t};
export const mats=()=>{const skin=new T.MeshPhysicalMaterial({map:tx('skin.jpg',1),roughness:.58,sheen:.25,sheenRoughness:.6,sheenColor:new T.Color('#ff9a7a')});
 skin.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 glove;varying float vGl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGl=glove.x;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vGl;').replace('#include <map_fragment>','#include <map_fragment>\nif(vGl>.5)diffuseColor.rgb=vec3(.86,.87,.88);')};
 const hr=new T.MeshStandardMaterial({map:tx('hair.png',1),color:'#4a3d36',alphaTest:.35,side:T.DoubleSide,roughness:.62}),hh=G.bones.find(b=>b.n==='head').h;
 hr.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <map_fragment>',`#include <map_fragment>\nif(vRest.y>${(hh[1]+.097).toFixed(4)}+.1*(vRest.z-${(hh[2]+.012).toFixed(4)})||(vRest.z>${(hh[2]+.075).toFixed(4)}))discard;`)};
 return{body:skin,shirt:new T.MeshStandardMaterial({map:tx('cloth.jpg',1),color:'#e3e6e7',normalMap:tx('cloth_n.jpg'),normalScale:new T.Vector2(1.5,1.5),roughness:.86,side:T.DoubleSide}),shoes:new T.MeshStandardMaterial({map:tx('shoes.jpg',1),roughness:.5}),
 hair:hr,brow:new T.MeshStandardMaterial({map:tx('brow.png',1),color:'#3a2c25',transparent:true,depthWrite:false}),eyes:new T.MeshStandardMaterial({map:tx('eye.png',1),roughness:.12,transparent:true,alphaTest:.05})}};
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77);
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
// 모자
const cap=()=>{const g=new T.Group(),m=new T.MeshStandardMaterial({color:'#1d6b78',roughness:.85,side:T.DoubleSide}),m2=m.clone();
 m2.color.set('#fff');m2.map=cv(1024,256,(x,w,h)=>{x.fillStyle='#1d6b78';x.fillRect(0,0,w,h);for(let i=0;i<9000;i++){x.fillStyle=`rgba(${i%2?255:0},${i%2?255:0},${i%2?255:0},.035)`;x.fillRect(rnd()*w,rnd()*h,2,2)}for(let i=0;i<6;i++){const a=(i+.5)*w/6;x.strokeStyle='rgba(6,40,46,.8)';x.lineWidth=2;x.beginPath();x.moveTo(a,0);x.lineTo(a,h);x.stroke();x.strokeStyle='rgba(255,255,255,.28)';x.setLineDash([5,4]);x.lineWidth=1.4;for(const o of[-6,6]){x.beginPath();x.moveTo(a+o,0);x.lineTo(a+o,h);x.stroke()}x.setLineDash([])}});
 const s=new T.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2),d=new T.Mesh(s,m2);d.scale.set(.0945,.101,.116);g.add(d);
 const b=new T.PlaneGeometry(1,1,24,10),p=b.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)*2,v=p.getY(i)+.5,a=u*1.02;const r0x=Math.sin(a)*.0945,r0z=Math.cos(a)*.116,ln=.078*Math.sqrt(Math.max(0,1-u*u*.93));p.setXYZ(i,r0x*(1+v*.06),.004-Math.abs(u)**2*.012*v-v*v*.016,r0z+ln*v)}b.computeVertexNormals();g.add(new T.Mesh(b,m));
 const t=new T.Mesh(new T.SphereGeometry(.006,12,8),m);t.position.y=.101;g.add(t);g.traverse(o=>{o.castShadow=true;o.receiveShadow=true});return g};
export const LEN=.86;
// '지금 자세' 겹침은 팔과 손만: 몸통까지 겹치면 고친 자세가 흐려 보인다
const armGeo=()=>{const g=geos.body,ok=new Set(G.bones.map((b,i)=>/^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(b.n)?i:-1)),si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ix=g.index.array,o=[],w=i=>{let s=0;for(let k=0;k<4;k++)if(ok.has(si.getComponent(i,k)))s+=sw.getComponent(i,k);return s};
 for(let i=0;i<ix.length;i+=3)if(w(ix[i])>.5&&w(ix[i+1])>.5&&w(ix[i+2])>.5)o.push(ix[i],ix[i+1],ix[i+2]);const h=new T.BufferGeometry();for(const k in g.attributes)h.setAttribute(k,g.attributes[k]);h.setIndex(o);return h};
const club=()=>{const g=new T.Group(),st=new T.MeshStandardMaterial({color:'#dfe5e8',metalness:1,roughness:.22}),rb=new T.MeshStandardMaterial({color:'#15181a',roughness:.9});
 const cyl=(a,b,y0,y1,m)=>{const x=new T.Mesh(new T.CylinderGeometry(a,b,Math.abs(y1-y0),18),m);x.position.y=(y0+y1)/2;g.add(x);return x};
 cyl(.0128,.0098,.065,-.19,rb);cyl(.0066,.0048,-.19,-LEN+.05,st);cyl(.0062,.0066,-LEN+.075,-LEN+.012,st);
 const s=new T.Shape();s.moveTo(-.006,.016);s.lineTo(.066,.050);s.quadraticCurveTo(.080,.052,.081,.036);s.quadraticCurveTo(.083,.004,.070,-.004);s.quadraticCurveTo(.03,-.012,-.004,-.004);s.closePath();
 const e=new T.ExtrudeGeometry(s,{depth:.009,bevelEnabled:true,bevelSize:.0018,bevelThickness:.0018,bevelSegments:2,curveSegments:14}),h=new T.Mesh(e,st),w=new T.Group();h.rotation.y=-Math.PI/2;h.position.set(.004,0,0);h.rotation.order='YXZ';w.add(h);
 w.rotation.x=.60;w.position.y=-LEN+.002;g.add(w);g.traverse(o=>{o.castShadow=true});return g};
export const person=(rig,ghost)=>{const root=new T.Group(),bones=G.bones.map(b=>{const x=new T.Bone();x.matrixAutoUpdate=true;return x});
 G.bones.forEach((b,i)=>{bones[i].position.set(...b.h);root.add(bones[i])});root.updateMatrixWorld(true);const sk=new T.Skeleton(bones),M=ghost?null:mats(),gm=ghost&&new T.MeshBasicMaterial({color:ghost,transparent:true,opacity:.62,depthWrite:true});
 for(const k in geos){if(ghost&&k!=='body')continue;const m=new T.SkinnedMesh(ghost?armGeo():geos[k],ghost?gm:M[k]);m.bind(sk,new T.Matrix4());m.frustumCulled=false;m.castShadow=!ghost;m.receiveShadow=!ghost;root.add(m)}
 const cl=club();root.add(cl);let cp=null;if(ghost){const cm=new T.MeshBasicMaterial({color:ghost,transparent:true,opacity:.8});cl.traverse(o=>{if(o.isMesh){o.material=cm;o.castShadow=false}})}else{cp=cap();root.add(cp)}
 const hi=rig.I.head,hh=new T.Vector3(...G.bones[hi].h);
 return{root,club:cl,cap:cp,set(s){bones.forEach((b,i)=>{b.position.copy(s.pos[i]);b.quaternion.copy(s.q[i])});
  const y=s.c.clone().negate(),z=new T.Vector3().crossVectors(s.n,y);cl.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(s.n,y,z));cl.position.copy(s.grip);
  if(cp){cp.position.set(0,.097,.012).applyQuaternion(s.q[hi]).add(s.pos[hi]);cp.quaternion.copy(s.q[hi]).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.10))}}}};
// 연습장: 잔디, 먼 나무, 하늘
export const world=sc=>{
 const grass=tx('grass.jpg',1);grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(70,70);
 const gd=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshStandardMaterial({map:grass,roughness:1}));gd.rotation.x=-Math.PI/2;gd.receiveShadow=true;sc.add(gd);
 const sky=tx('sky.jpg',1);sky.mapping=T.EquirectangularReflectionMapping;
 sc.background=sky;sc.backgroundBlurriness=.03;sc.environment=sky;sc.environmentIntensity=.55;sc.fog=new T.Fog('#8fae7c',14,75);
 const sun=new T.DirectionalLight('#fff1dc',2.7);sun.position.set(2.6,4.6,3.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const c=sun.shadow.camera;c.left=-2;c.right=2;c.top=2.4;c.bottom=-1.6;c.near=1;c.far=12;sun.shadow.bias=-.0004;sun.shadow.normalBias=.012;sun.shadow.radius=4;sc.add(sun);
 sc.add(new T.HemisphereLight('#cfe4f2','#5c7a45',.75));const rim=new T.DirectionalLight('#bfe0ff',.9);rim.position.set(-3,3,-3);sc.add(rim);
 const ball=new T.Mesh(new T.SphereGeometry(.0214,24,16),new T.MeshStandardMaterial({color:'#fff',roughness:.35}));ball.castShadow=true;sc.add(ball);return ball};
export{tx,cv};
