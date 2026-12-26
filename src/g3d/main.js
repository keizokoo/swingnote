// 3D 골퍼 엔진: 화면 하나(WebGL)를 여러 그림이 같이 쓴다. G3D.draw(캔버스, 옵션) → 캔버스에 그리고, 겹쳐 그릴 관절 위치(0~100)를 돌려준다
import*as T from'three';
import'./golfer.js';
import{make,mix,GOOD,BALL}from'./swing.js';
import{person,world,LEN,tx}from'./scene.js';
import{POSES,BAD,norm}from'./poses.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),FOV=27,TAN=Math.tan(FOV/2*Math.PI/180);
let r=null,sc,cam,rig,man,gho,ball,props={},tracks=new Map(),need=0,got=0,lost=false;
const listeners=[];
const total=9; // 그림 파일 수(골퍼 7 + 하늘·잔디)
addEventListener('g3tex',()=>{got++;if(got>=total)listeners.splice(0).forEach(f=>f())});
export const ready=new Promise(res=>listeners.push(res));
export const isLost=()=>lost;
// 드릴 도구
const mkProps=()=>{const cloth=(c)=>new T.MeshStandardMaterial({color:c,roughness:.95,side:T.DoubleSide}),add=(k,o)=>{o.traverse(x=>{x.castShadow=x.receiveShadow=true});o.visible=false;sc.add(o);props[k]=o;return o};
 const wavy=(w,h,sx,sy,f)=>{const g=new T.PlaneGeometry(w,h,sx,sy),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,f(p.getX(i),p.getY(i)));g.computeVertexNormals();return g};
 // 공 뒤 바닥 수건
 const t=new T.Mesh(wavy(.13,.34,10,18,(x,y)=>.012+.004*Math.sin(x*60)+.004*Math.sin(y*38+x*20)),cloth('#e8743b'));t.rotation.x=-Math.PI/2;t.position.set(BALL.x-.10-.065-.02,0,BALL.z);add('towel',t);
 // 헤드커버(공 바깥 뒤쪽)
 const hc=new T.Group(),m1=new T.MeshStandardMaterial({color:'#c8402f',roughness:.9}),m2=new T.MeshStandardMaterial({color:'#f3f0e6',roughness:.9});const a=new T.Mesh(new T.CapsuleGeometry(.045,.09,8,20),m1);a.rotation.z=Math.PI/2;a.position.y=.046;hc.add(a);const n=new T.Mesh(new T.CylinderGeometry(.027,.024,.10,18),m2);n.rotation.z=Math.PI/2;n.position.set(-.13,.036,0);hc.add(n);hc.position.set(BALL.x-.20,0,BALL.z+.135);add('cover',hc);
 // 두 번째 공(바깥 2cm)
 const b2=new T.Mesh(new T.SphereGeometry(.0214,24,16),new T.MeshStandardMaterial({color:'#ffb12e',roughness:.4}));b2.position.set(BALL.x,BALL.y,BALL.z+.0428+.02);add('ball2',b2);
 // 엉덩이 뒤 벽
 const w=new T.Group(),wm=new T.MeshStandardMaterial({color:'#d9cdb8',roughness:.95,transparent:true,opacity:.92});const pl=new T.Mesh(new T.BoxGeometry(1.5,1.25,.05),wm);pl.position.set(0,.625,0);w.add(pl);const cp=new T.Mesh(new T.BoxGeometry(1.54,.05,.08),new T.MeshStandardMaterial({color:'#8d7a5e',roughness:.8}));cp.position.y=1.26;w.add(cp);w.position.set(.02,0,-.335);add('wall',w);
 // 오른발 뒤꿈치 밑 공
 const hb=new T.Mesh(new T.SphereGeometry(.0214,24,16),new T.MeshStandardMaterial({color:'#ffb12e',roughness:.4}));add('heelball',hb);
 // 그립 끝에 겹쳐 잡은 스틱
 const st=new T.Mesh(new T.CylinderGeometry(.0045,.0045,.98,12),new T.MeshStandardMaterial({color:'#ff7a1a',roughness:.45}));add('stick',st);
 // 왼 겨드랑이 수건
 const at=new T.Mesh(wavy(.15,.20,10,14,(x,y)=>.012*Math.sin(x*34)*(.4-y*2)),cloth('#e8743b'));add('armtowel',at);
 // 드라이버용 티
 const te=new T.Mesh(new T.CylinderGeometry(.006,.003,.05,10),new T.MeshStandardMaterial({color:'#f3f0e6'}));add('tee',te)};
export const init=()=>{if(r)return true;try{r=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'})}catch(e){r=null;return false}
 r.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});r.domElement.addEventListener('webglcontextrestored',()=>{lost=false;dispatchEvent(new Event('g3back'))});
 r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.ACESFilmicToneMapping;
 sc=new T.Scene();ball=world(sc);rig=make(window.GOLFER);man=person(rig);gho=person(rig,'#ff3b2f');sc.add(man.root,gho.root);mkProps();cam=new T.PerspectiveCamera(FOV,1,.05,300);return true};
const pose=p=>typeof p==='string'?POSES[p]:p;
// 두 자세 사이: 스윙 차례(v)가 있으면 중간 단계를 거쳐 실제 길로, 없으면 바로 잇는다
const VIA=GOOD.map((k,i)=>({...norm(k),v:i}));
export const between=(a,b,w,mod)=>{const A=pose(a),B=pose(b);if(A===B||w>=1)return m(B,mod);if(w<=0)return m(A,mod);const id=typeof a==='string'&&typeof b==='string'?a+'>'+b:null;let t=id&&tracks.get(id);
 if(!t){const keys=[A];if(A.v!=null&&B.v!=null){const lo=Math.min(A.v,B.v),hi=Math.max(A.v,B.v),mid=VIA.filter(k=>k.v>lo+.45&&k.v<hi-.45).map(k=>({...k,st:A.st,bx:A.bx}));keys.push(...(A.v<B.v?mid:mid.reverse()))}keys.push(B);
  // 시간 배분: 다운스윙은 빠르게
  t={f:rig.track(keys.map(({v,...k})=>k)),n:keys.length-1};if(id)tracks.set(id,t)}
 return m({...norm({}),...t.f(w*t.n)},mod)};
const m=(P,mod)=>{if(!mod)return P;const o={...P};if(mod.hl)o.hl=Math.max(o.hl||0,mod.hl);for(const k in mod)if(k!=='hl')o[k]=mod[k];return o};
// 잘못된 자세(원인별) → k: 0 = 정상, 1 = 예시, 그 사이·바깥 = 내 각도에 맞춤
export const badPose=(id,v,k)=>{const C=BAD[id];let tr=tracks.get('bad'+id);if(!tr){tr=rig.track(C.bad.map(norm));tracks.set('bad'+id,tr)}let g=tracks.get('good');if(!g){g=rig.track(GOOD.map(norm));tracks.set('good',g)}
 const G=g(v);return k===0?G:k===1||k==null?tr(v):norm(mix(G,tr(v),k))};
export const blend=(a,b,w)=>norm(mix(a,b,w));
const head=s=>s.grip.clone().addScaledVector(s.c,LEN-.01);
// 정면에서 본 팔–샤프트 각(앱 2탭과 같은 정의)
export const ang=P=>{const s=rig.solve(P),a=s.shL.clone().sub(s.grip),x=Math.atan2(a.y,a.x)-Math.atan2(s.c.y,s.c.x);let d=Math.abs(x*180/Math.PI)%360;return d>180?360-d:d};
export const info=P=>{const s=rig.solve(P),hip=s.pos[0],sh=s.pos[rig.I.spine01];return{hx:s.hands.x,hy:s.hands.y,shY:(s.shL.y+s.shR.y)/2,hipY:(s.pos[rig.I['upperleg01.L']].y+s.pos[rig.I['upperleg01.R']].y)/2,ballX:BALL.x}};
// 화면 맞춤: 드릴에 나오는 자세가 모두 들어가게
const fitKey=new Map();
const pts=(P,nc)=>{const s=rig.solve(P),I=rig.I,a=[s.pos[I.head].clone().add(V(0,.21,0)),V(-.26*(P.st||1),0,.18),V(.28*(P.st||1),0,.18),s.hands.clone(),s.elL.clone(),s.elR.clone(),s.pos[0].clone().add(V(0,0,-.2)),V(P.bx==null?BALL.x:P.bx,-.13,BALL.z)];if(!nc)a.push(head(s));return a};
export const fit=(list,o)=>{const id=JSON.stringify([list,o.nc,o.mod]);let f=typeof list[0]==='string'&&fitKey.get(id);if(!f){f=[];list.forEach(p=>f.push(...pts(m(pose(p),o.mod),o.nc)));if(o.extra)o.extra.forEach(e=>f.push(V(...e)));if(typeof list[0]==='string')fitKey.set(id,f)}return f};
const setProps=(s,o)=>{const on=new Set(o.props||[]);for(const k in props)props[k].visible=on.has(k);const I=rig.I;
 if(on.has('heelball')){const f=s.pos[I['foot.R']],t=s.pos[I['toe1-1.R']],d=f.clone().sub(t);d.y=0;d.normalize();props.heelball.position.copy(f).addScaledVector(d,.028);props.heelball.position.y=.0214}
 if(on.has('stick')){props.stick.position.copy(s.grip).addScaledVector(s.c,-.30).addScaledVector(s.n,.012);props.stick.quaternion.setFromUnitVectors(V(0,1,0),s.c)}
 if(on.has('armtowel')){const q=s.q[I.spine01],p=s.shL.clone().lerp(s.elL,.30).add(V(-.045,-.10,.055).applyQuaternion(q));props.armtowel.position.copy(p);props.armtowel.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),.35))}
};
// 크게 볼 곳·표시할 곳
const spot=(s,k)=>{const I=rig.I,p=s.pos;return k==='head'?head(s):k==='lfoot'?p[I['toe1-1.L']].clone().lerp(p[I['foot.L']],.5):k==='rheel'?p[I['foot.R']].clone().add(V(0,-.02,-.03)):k==='arm'?s.shL.clone().add(V(-.03,-.14,.05)):k==='hip'?p[0].clone().add(V(0,-.02,-.13)):k==='ball'?V(BALL.x-.05,.05,BALL.z):k==='rhand'?s.hdR.clone().add(V(0,-.03,.05)):s.hands.clone()};
/* draw(cv, {P, ghost, view:'f'|'s', yaw, zoom 크게(zf 볼 곳, zr 반지름 m), fit:[자세…], nc 클럽 숨김, noBall, ballV 공 날아감(0~), props, mod, focus:[x,y,z]}) */
export const draw=(cv,o)=>{if(!r||lost)return null;const P=pose(o.P),s=rig.solve(P),w=cv.width,h=cv.height,as=w/h;man.set(s);man.club.visible=!o.nc;
 gho.root.visible=!!o.ghost;if(o.ghost)gho.set(rig.solve(o.ghost));
 ball.visible=!o.noBall;ball.position.set(P.bx==null?BALL.x:P.bx,BALL.y,BALL.z);if(o.ballV>0)ball.position.add(V(o.ballV*9,o.ballV*3.4,0));setProps(s,o);
 const yaw=(o.view==='s'?-Math.PI/2:0)+(o.yaw||0),el=o.el==null?.16/4.7*4.7:o.el,right=V(Math.cos(yaw),0,-Math.sin(yaw)),back=V(Math.sin(yaw),0,Math.cos(yaw));
 let c,d;
 if(o.zoom){c=o.focus?V(...o.focus):spot(s,o.zf||'hand');d=(o.zr||.36)/TAN/Math.min(1,as)}
 else{const F=o.fit;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,zz=-1e9;for(const p of F){const x=p.dot(right);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);zz=Math.max(zz,p.dot(back))}
  const zc=.12*back.z;c=right.clone().multiplyScalar((x0+x1)/2).addScaledVector(back,zc);c.y=(y0+y1)/2;d=Math.max((y1-y0)/2/TAN,(x1-x0)/2/TAN/as)*(o.pad||1.13)+Math.max(0,zz-zc)*.55}
 cam.aspect=as;cam.position.copy(c).addScaledVector(back,d);cam.position.y+=.045*d;cam.lookAt(c);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 const cw=r.domElement.width,ch=r.domElement.height;if(cw!==w||ch!==h)r.setSize(w,h,false);r.render(sc,cam);
 const x=cv.getContext('2d');x.save();if(o.lefty){x.translate(w,0);x.scale(-1,1)}x.drawImage(r.domElement,0,0,w,h);x.restore();
 const pj=p=>{const q=p.clone().project(cam),a=(q.x+1)*50;return[o.lefty?100-a:a,(1-q.y)*50]},I=rig.I,out=(S)=>({sL:pj(S.shL),sT:pj(S.shR),h:pj(S.grip),hands:pj(S.hands),c:pj(head(S)),pL:pj(S.pos[I['upperleg01.L']]),pT:pj(S.pos[I['upperleg01.R']]),fL:pj(S.pos[I['toe1-1.L']]),fT:pj(S.pos[I['toe1-1.R']]),hT:pj(S.pos[I['foot.R']]),hd:pj(S.pos[I.head].clone().add(V(0,.09,0))),hdL:pj(S.hdL),hdR:pj(S.hdR),wL:pj(S.elL),at:Object.fromEntries(['hand','head','lfoot','rheel','arm','hip','ball','rhand'].map(k=>[k,pj(spot(S,k))])),R:Math.abs(pj(S.hands)[1]-pj(S.hands.clone().add(V(0,.1,0)))[1])});
 const res=out(s);res.ball=pj(ball.position);if(o.ghost)res.gh=out(rig.solve(o.ghost));res.a0=pj(rig.solve(POSES.address).hands);return res};
export{POSES,GOOD,BAD};
// 점검용: 헤드 끝과 공 사이(cm: 목표쪽, 위, 바깥)
export const gap=L=>L.map(k=>{const P=pose(k),s=rig.solve(P),h=head(s),b=V(P.bx==null?BALL.x:P.bx,BALL.y,BALL.z);return h.sub(b).toArray().map(v=>+(v*100).toFixed(1))});
