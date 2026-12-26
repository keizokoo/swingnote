// 골프 스윙 자세 계산: 단계별 몸 방향과 클럽 방향 → 뼈마다의 위치·회전. 단위 미터, +x = 목표 방향, +z = 카메라 쪽
import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z),D=Math.PI/180,X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const ax=(a,d)=>new T.Quaternion().setFromAxisAngle(a,d*D);
const basis=(d,n)=>{const a=d.clone().normalize(),c=n.clone().addScaledVector(a,-n.dot(a)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,new T.Vector3().crossVectors(c,a),c))};
const turn=(d0,n0,d1,n1)=>basis(d1,n1).multiply(basis(d0,n0).invert());
export const BALL=V(.03,.021,.86);
export const NAMES=['어드레스','테이크백','백스윙 중간','톱','다운스윙 시작','P6','임팩트','임팩트 직후','팔로스루','피니시'];
// px,py,pz 골반 이동 · yp 골반 회전 · yc 가슴 회전 · tp,tc 앞숙임 · sd 옆기울기 · arm 왼팔 방향 · ext 왼팔 폄 · c 클럽 방향 · n 클럽 면 방향 · hl 오른발 뒤꿈치 · hy 머리 회전
export const GOOD=[
 {px:0,py:-.055,pz:-.10,yp:0,yc:0,tp:20,tc:36,sd:3,arm:[-.27,-.88,.38],ext:.985,c:0,n:[1,0,0],hl:0,hy:0},
 {px:-.01,py:-.055,pz:-.10,yp:-16,yc:-38,tp:20,tc:36,sd:1,arm:[-.66,-.68,.34],ext:.99,c:[-.98,.04,.12],n:[.12,.25,.96],hl:0,hy:-3},
 {px:-.02,py:-.05,pz:-.10,yp:-32,yc:-68,tp:19,tc:35,sd:-2,arm:[-.97,-.02,.12],ext:.985,c:[-.05,.93,-.36],n:[-.1,.33,.93],hl:0,hy:-6},
 {px:-.015,py:-.045,pz:-.095,yp:-42,yc:-88,tp:18,tc:34,sd:-3,arm:[-.80,.56,-.10],ext:.975,c:[.86,.36,-.36],n:[-.02,.72,.69],hl:0,hy:-8},
 {px:.045,py:-.065,pz:-.085,yp:-8,yc:-52,tp:20,tc:35,sd:4,arm:[-.97,-.05,.14],ext:.985,c:[.42,.80,-.42],n:[-.1,.5,.86],hl:0,hy:-4},
 {px:.065,py:-.06,pz:-.075,yp:18,yc:-18,tp:19,tc:34,sd:10,arm:[-.33,-.90,.26],ext:.99,c:[-.97,.02,-.10],n:[.05,.22,.97],hl:4,hy:0},
 {px:.09,py:-.085,pz:-.07,yp:38,yc:16,tp:17,tc:42,sd:13,arm:[-.04,-.94,.41],ext:.995,c:0,n:[1,0,0],hl:14,hy:2},
 {px:.10,py:-.03,pz:-.045,yp:55,yc:42,tp:11,tc:28,sd:14,arm:[.30,-.86,.36],ext:.97,c:[.93,-.28,.22],n:[.05,.35,-.93],hl:26,hy:8},
 {px:.12,py:-.02,pz:-.03,yp:74,yc:72,tp:6,tc:20,sd:12,arm:[.52,.10,.38],ext:.86,c:[.30,.93,-.12],n:[-.15,-.1,-.98],hl:46,hy:30},
 {px:.15,py:-.005,pz:-.02,yp:92,yc:112,tp:0,tc:2,sd:8,arm:[.02,.72,-.02],ext:.62,c:[-.62,-.10,-.75],n:[.35,.85,-.40],hl:72,hy:72}];
// 자주 나오는 잘못 세 가지: 바뀌는 단계만 적는다
const fix=o=>GOOD.map((k,i)=>({...k,...(o[i]||{})}));
export const CASES=[
 {n:'손목이 일찍 풀림',at:5,mark:'hand',bad:fix({4:{c:[-.30,.90,-.30],n:[0,.35,.93],yp:-16},5:{arm:[-.88,-.42,.22],c:[-.985,.0,.10],yp:4,yc:-30,px:.04,sd:5,hl:0},6:{arm:[-.20,-.92,.33],yp:22,yc:8,px:.06,hl:5}}),say:['손은 아직 높은데 클럽이 벌써 펴졌어요','손을 바지 주머니 앞까지 먼저 내리세요','손이 먼저 내려오고 클럽은 나중에 풀립니다'],drill:'오늘 연습: 이 자세에서 멈추기 10번'},
 {n:'톱에서 덜 꺾음',at:3,mark:'club',bad:fix({2:{c:[-.50,.82,-.28],n:[-.1,.27,.95]},3:{c:[-.10,.96,-.26],n:[-.05,.25,.97]},4:{c:[-.30,.90,-.30],n:[0,.35,.93]}}),say:['톱에서 손목이 거의 꺾이지 않았어요','왼손목을 꺾어 클럽을 머리 쪽으로 눕히세요','꺾은 각을 그대로 데리고 내려옵니다'],drill:'오늘 연습: L자 꺾기 8번'},
 {n:'임팩트에서 튕김',at:6,mark:'hand',bad:fix({6:{arm:[-.36,-.88,.31],yp:16,yc:2,px:.04,sd:17,hl:4},7:{arm:[.12,-.90,.38],c:[.72,.60,.20],n:[-.1,.35,-.93],yp:34,yc:22,ext:.93,hl:12}}),say:['맞는 순간 손이 공보다 뒤에 남았어요','손을 왼쪽 허벅지 앞까지 먼저 보내세요','손이 앞서고 클럽이 뒤따라 맞습니다'],drill:'오늘 연습: 하프스윙 10번'}];
export const mix=(a,b,w)=>{const o={};for(const k in a){const x=a[k]||null,y=b[k]||null;o[k]=Array.isArray(a[k])||Array.isArray(b[k])?(x&&y?x.map((v,i)=>v+(y[i]-v)*w):(w<.5?a[k]:b[k])):a[k]+(b[k]-a[k])*w}return o};
export const make=G=>{
 const B=G.bones,I={};B.forEach((b,i)=>{I[b.n]=i;b.H=V(...b.h);b.E=V(...b.t)});
 const H=n=>B[I[n]].H,seg=(a,b)=>H(b).clone().sub(H(a));
 const side=s=>{const S='.'+s,f=H('finger3-1'+S).clone().sub(H('wrist'+S)).normalize(),raw=H('finger5-1'+S).clone().sub(H('finger2-1'+S)),a=raw.addScaledVector(f,-raw.dot(f)).normalize();
  const p=new T.Vector3().crossVectors(f,a).multiplyScalar(s==='L'?-1:1),u=seg('upperarm01'+S,'lowerarm01'+S),w=seg('lowerarm01'+S,'wrist'+S);
  return{f,a,p,u,w,lu:u.length(),lw:w.length(),n:new T.Vector3().crossVectors(u,w).normalize(),g:H('finger3-1'+S).clone().sub(H('wrist'+S)).multiplyScalar(1.10).addScaledVector(p,.0245),curl:new T.Vector3().crossVectors(f,p).normalize(),
   ul:seg('upperleg01'+S,'lowerleg01'+S),ll:seg('lowerleg01'+S,'foot'+S),toe:H('toe1-1'+S).clone().sub(H('foot'+S))}};
 const K={L:side('L'),R:side('R')};
 const kids=B.map((b,i)=>B.map((x,j)=>x.p===i?j:-1).filter(j=>j>=0));
 // 결과: pos/quat = 뼈마다 월드 위치·회전(쉬는 자세 기준)
 const solve=(P)=>{
  const pos=B.map(()=>V(0,0,0)),q=B.map(()=>new T.Quaternion()),R=(n,x)=>q[I[n]].copy(x);
  const place=n=>{const b=B[I[n]],p=B[b.p];pos[I[n]].copy(b.H).sub(p.H).applyQuaternion(q[b.p]).add(pos[b.p])};
  const tors=(y,t,s)=>ax(Z,s).multiply(ax(X,t)).multiply(ax(Y,y));
  const Rp=tors(P.yp,P.tp,P.sd*.35),Rc=tors(P.yc,P.tc,P.sd);
  pos[0].copy(B[0].H).add(V(P.px,P.py,P.pz));R('root',Rp);
  ['spine05','spine04','spine03','spine02','spine01'].forEach((n,i)=>{place(n);R(n,Rp.clone().slerp(Rc,[.12,.32,.55,.8,1][i]))});
  const Rh=ax(Z,P.sd*.6).multiply(ax(Y,P.hy)).multiply(ax(X,Math.max(6,P.tc*.72)));
  ['neck01','neck02','neck03','head'].forEach((n,i)=>{place(n);R(n,Rc.clone().slerp(Rh,[.3,.55,.8,1][i]))});
  // 왼팔이 그립 위치를 정한다
  const sh0=s=>H('upperarm01.'+s).clone().sub(H('spine01')).applyQuaternion(Rc).add(pos[I.spine01]);
  const reach=K.L.lu+K.L.lw+.085,ad=V(...P.arm).normalize(),grip=sh0('L').addScaledVector(ad,reach*P.ext);
  const c=P.c?V(...P.c).normalize():V(P.bx==null?BALL.x:P.bx,BALL.y,BALL.z).add(V(0,.012,-.028)).sub(grip).normalize();
  const n=V(...P.n);n.addScaledVector(c,-n.dot(c)).normalize();
  const arm=(s,at,pole,fr)=>{const k=K[s],e='.'+s,sg=s==='L'?1:-1;
   const palm=n.clone().multiplyScalar(-sg),a0=c.clone().negate(),f0=s==='L'?new T.Vector3().crossVectors(palm,a0):new T.Vector3().crossVectors(a0,palm),dl=(s==='L'?40:34)*D;
   const f=fr?V(...fr.f).normalize():f0.clone().multiplyScalar(Math.cos(dl)).addScaledVector(c,Math.sin(dl)),cu=fr?fr.cu:1,hand=turn(k.f,k.p,f,fr?V(...fr.m).normalize():palm);
   const wrist=at.clone().sub(k.g.clone().applyQuaternion(hand));
   // 어깨뼈가 팔을 따라 조금 움직임
   ['clavicle','shoulder01'].forEach((nm,i)=>{const nn=nm+e;place(nn);const rest=seg(nn,'upperarm01'+e).normalize().applyQuaternion(Rc),want=wrist.clone().sub(pos[I[nn]]).normalize();const lift=new T.Quaternion().setFromUnitVectors(rest,want),ang=2*Math.acos(Math.min(1,Math.abs(lift.w)))/D;R(nn,new T.Quaternion().slerp(lift,Math.min([.20,.34][i],[16,34][i]/Math.max(ang,1))).multiply(Rc))});
   place('upperarm01'+e);const S=pos[I['upperarm01'+e]],to=wrist.clone().sub(S);let d=to.length();const mx=(k.lu+k.lw)*.9985;const over=Math.max(0,d-mx);d=Math.min(d,mx);const al=to.normalize();
   const pp=pole.clone().addScaledVector(al,-pole.dot(al)).normalize(),ca=(k.lu*k.lu+d*d-k.lw*k.lw)/(2*k.lu*d),h=k.lu*Math.sqrt(Math.max(0,1-ca*ca));
   const El=S.clone().addScaledVector(al,k.lu*ca).addScaledVector(pp,h),Wr=S.clone().addScaledVector(al,d),nn=new T.Vector3().crossVectors(pp,al).normalize();
   const qu=turn(k.u,k.n,El.clone().sub(S),nn),qf=turn(k.w,k.n,Wr.clone().sub(El),nn);
   // 손목 비틀림을 아래팔에 나눠 줌
   const rel=qf.clone().invert().multiply(hand),axf=k.w.clone().normalize(),pr=axf.x*rel.x+axf.y*rel.y+axf.z*rel.z;let tw=2*Math.atan2(pr,rel.w);if(tw>Math.PI)tw-=2*Math.PI;if(tw<-Math.PI)tw+=2*Math.PI;const tq=w=>qf.clone().multiply(new T.Quaternion().setFromAxisAngle(axf,tw*w));
   const ur=k.u.clone().normalize(),q0=new T.Quaternion().setFromUnitVectors(ur.clone().applyQuaternion(q[I['shoulder01'+e]]),El.clone().sub(S).normalize()).multiply(q[I['shoulder01'+e]]),r2=q0.clone().invert().multiply(qu);let ut=2*Math.atan2(ur.x*r2.x+ur.y*r2.y+ur.z*r2.z,r2.w);if(ut>Math.PI)ut-=2*Math.PI;if(ut<-Math.PI)ut+=2*Math.PI;const uq=w=>q0.clone().multiply(new T.Quaternion().setFromAxisAngle(ur,ut*w));
   R('upperarm01'+e,uq(.3));place('upperarm02'+e);R('upperarm02'+e,uq(.75));place('lowerarm01'+e);R('lowerarm01'+e,tq(.25));place('lowerarm02'+e);R('lowerarm02'+e,tq(.7));place('wrist'+e);R('wrist'+e,hand);
   const curl=(i,w)=>{for(const j of kids[i]){const nm=B[j].n;q[j].copy(q[i]);place(nm);const m=/finger(\d)-(\d)/.exec(nm);if(m){if(m[1]==='1'){if(cu>.5)q[j].multiply(new T.Quaternion().setFromUnitVectors(B[j].E.clone().sub(B[j].H).normalize(),k.a.clone().multiplyScalar(-.48).addScaledVector(k.f,.80).addScaledVector(k.p,[.34,.40,.42][m[2]-1]).normalize()))}else q[j].multiply(new T.Quaternion().setFromAxisAngle(k.curl,[48,92,66][m[2]-1]*cu*D))}curl(j)}};curl(I['wrist'+e]);
   return{over,al,Wr,hand,El,S}};
  const gL=grip.clone(),fh=(p,f,m,cu)=>p&&{f,m,cu:cu==null?.35:cu},pl=P.pl?V(...P.pl):V(.5,-1,-.35).applyQuaternion(ax(Y,P.yc*.4));const L=arm('L',P.lp?V(...P.lp):gL,pl,fh(P.lp,P.lf,P.lm,P.lc));if(!P.lp&&L.over)gL.addScaledVector(L.al,-L.over);
  const RR=arm('R',P.rp?V(...P.rp):gL.clone().addScaledVector(c,.082),P.pr?V(...P.pr):V(-.55,-1,-.35).applyQuaternion(ax(Y,P.yc*.35)),fh(P.rp,P.rf,P.rm,P.rc));
  // 다리
  const leg=(s,fx,yaw,hl,up)=>{fx*=P.st==null?1:P.st;const k=K[s],e='.'+s;place('pelvis'+e);R('pelvis'+e,Rp);place('upperleg01'+e);const S=pos[I['upperleg01'+e]],fr=ax(Y,yaw+hl*.75*(s==='R'?1:0));
   const toeW=V(fx,B[I['toe1-1'+e]].H.y,.135).add(V(hl/90*.05,up||0,0)),fq=fr.clone().multiply(ax(X,hl*.86)),an=toeW.clone().sub(k.toe.clone().applyQuaternion(fq));
   const to=an.clone().sub(S);let d=Math.min(to.length(),(k.ul.length()+k.ll.length())*.999);const al=to.normalize(),lu=k.ul.length(),lw=k.ll.length(),pole=V(0,0,1).applyQuaternion(fr).add(V(s==='R'?hl/90*.5:.12,0,0)).applyQuaternion(ax(Y,P.yp*.25)),pp=pole.addScaledVector(al,-pole.dot(al)).normalize(),ca=(lu*lu+d*d-lw*lw)/(2*lu*d),h=lu*Math.sqrt(Math.max(0,1-ca*ca));
   const Kn=S.clone().addScaledVector(al,lu*ca).addScaledVector(pp,h),An=S.clone().addScaledVector(al,d),r0=V(0,0,1);
   const qa=turn(k.ul,r0,Kn.clone().sub(S),pp),qb=turn(k.ll,r0,An.clone().sub(Kn),pp);
   R('upperleg01'+e,Rp.clone().slerp(qa,.6));R('upperleg01'+e,qa);place('upperleg02'+e);R('upperleg02'+e,qa);place('lowerleg01'+e);R('lowerleg01'+e,qb);place('lowerleg02'+e);R('lowerleg02'+e,qb);place('foot'+e);R('foot'+e,fq);place('toe1-1'+e);R('toe1-1'+e,fr.clone().multiply(ax(X,hl*.12)))};
  leg('L',.235,16,0,P.fl);leg('R',-.205,-6,P.hl);
  return{pos,q,grip:gL,c,n,hands:gL.clone().addScaledVector(c,.04),elL:L.El,shL:L.S,elR:RR.El,shR:RR.S,hdL:L.Wr,hdR:RR.Wr}};
 // 단계 사이를 부드럽게 잇기
 const herm=(a,b,c,d,w)=>{const m0=(c-a)/2,m1=(d-b)/2,w2=w*w,w3=w2*w;return(2*w3-3*w2+1)*b+(w3-2*w2+w)*m0+(-2*w3+3*w2)*c+(w3-w2)*m1};
 const track=keys=>{const N=keys.length,Q=[],full=keys.map(k=>{const s=solve(k);const m=new T.Matrix4().makeBasis(s.n,s.c.clone().negate(),new T.Vector3().crossVectors(s.n,s.c.clone().negate()));const qq=new T.Quaternion().setFromRotationMatrix(m);if(Q.length&&Q[Q.length-1].dot(qq)<0)qq.set(-qq.x,-qq.y,-qq.z,-qq.w);Q.push(qq);return{...k,c:s.c.toArray(),n:s.n.toArray()}});
  return v=>{v=Math.max(0,Math.min(N-1,v));const i=Math.min(N-2,Math.floor(v)),w=v-i,g=j=>full[Math.max(0,Math.min(N-1,j))],P={};
   for(const k in full[0]){if(k==='c'||k==='n')continue;if([-1,0,1,2].some(d=>g(i+d)[k]==null)){P[k]=g(w<.5?i:i+1)[k];continue}P[k]=Array.isArray(full[0][k])?[0,1,2].map(x=>herm(g(i-1)[k][x],g(i)[k][x],g(i+1)[k][x],g(i+2)[k][x],w)):herm(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],w)}
   const qg=j=>Q[Math.max(0,Math.min(N-1,j))],o=['x','y','z','w'].map(k=>herm(qg(i-1)[k],qg(i)[k],qg(i+1)[k],qg(i+2)[k],w)),qq=new T.Quaternion(...o).normalize();
   P.c=V(0,-1,0).applyQuaternion(qq).toArray();P.n=V(1,0,0).applyQuaternion(qq).toArray();return P}};
 return{solve,track,I}};
