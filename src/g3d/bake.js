// 배경 그림(하늘·나무, 잔디)을 한 번 그려 g3d/sky.jpg, g3d/grass.jpg로 저장할 때만 쓴다(앱에는 안 들어감). 실행: tools/g3d_bake.js
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77);
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
window.grass=cv(1024,1024,(x,w,h)=>{x.fillStyle='#4c7f37';x.fillRect(0,0,w,h);for(let i=0;i<52000;i++){const a=rnd()*w,b=rnd()*h,l=4+rnd()*11,g=rnd();x.strokeStyle=`hsla(${88+g*24},${38+rnd()*22}%,${20+rnd()*27}%,.75)`;x.lineWidth=.8+rnd()*1.2;x.beginPath();x.moveTo(a,b);x.lineTo(a+(rnd()-.5)*7,b-l);x.stroke()}});
window.sky=cv(2048,1024,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h*.52);g.addColorStop(0,'#4f8fc6');g.addColorStop(.7,'#a9cde3');g.addColorStop(1,'#e6eff0');x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let c=0;c<16;c++){const a=rnd()*w,b=h*(.14+rnd()*.24),s=30+rnd()*60;for(let i=0;i<34;i++){const r=s*(.3+rnd()*.7),px=a+(rnd()-.5)*s*6,py=b+(rnd()-.5)*s*.7;const q=x.createRadialGradient(px,py,0,px,py,r);q.addColorStop(0,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(px-r,py-r,2*r,2*r)}}
  for(let l=0;l<3;l++)for(let i=0;i<110;i++){const a=rnd()*w,r=(15+rnd()*15)*(1.15-l*.2),cy=h*.505-r*1.25,hu=84+rnd()*34,li=34-l*5+rnd()*8;for(let k=0;k<150;k++){const t=rnd()*6.28,q=Math.sqrt(rnd()),px=a+Math.cos(t)*q*r*.85,py=cy+Math.sin(t)*q*r*1.3,up=(cy-py)/r;x.fillStyle=`hsla(${hu+rnd()*10},${26+l*6}%,${li+up*9+rnd()*9}%,.55)`;x.beginPath();x.ellipse(px,py,1.6+rnd()*2.6,1.2+rnd()*2,rnd()*3,0,7);x.fill()}}
  x.fillStyle='#5d8a48';x.fillRect(0,h*.512,w,h)});
