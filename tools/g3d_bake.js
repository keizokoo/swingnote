// 3D 골퍼 배경 그림 다시 만들기: node tools/g3d_bake.js → g3d/sky.jpg, g3d/grass.jpg
const{chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.setContent('<body></body>');await p.addScriptTag({content:fs.readFileSync(path.join(__dirname,'../src/g3d/bake.js'),'utf8')});
for(const[k,q]of[['sky',.82],['grass',.72]]){const d=await p.evaluate(([k,q])=>window[k].toDataURL('image/jpeg',q),[k,q]);fs.writeFileSync(path.join(__dirname,'../g3d/'+k+'.jpg'),Buffer.from(d.split(',')[1],'base64'))}await b.close()})();
