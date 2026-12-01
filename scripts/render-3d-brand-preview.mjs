import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

// Render a separate visual proposal. The demo sources and its production bundle are untouched.
const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'output/ui');
const sourcePath = path.join(root, 'apps/demo/src/venue-scene.ts');
const source = await readFile(sourcePath, 'utf8');
const sourceHash = createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex');
const logo = `data:image/png;base64,${(await readFile(path.join(root, 'apps/demo/src/assets/liverse-logo-reference.png'))).toString('base64')}`;

function replaceOnce(input, from, to) {
  assert.equal(input.split(from).length, 2, `Preview patch must match once: ${from.slice(0, 90)}`);
  return input.replace(from, to);
}
let scene = source;
const colors = {
  '#e9eee9': '#141619', '#bac8bf': '#44484e', '#334b42': '#22252b',
  '#8d9f93': '#5a5d63', '#d1dcd3': '#35383e', '#657b6d': '#8c9199',
  '#33443c': '#191c21', '#edc797': '#e7e5df', '#83958a': '#79808b',
  '#30493b': '#d6d8dd', '#f5e4c8': '#f5f6f7', '#789082': '#777b83',
  '#466352': '#ff5018', '#ef653e': '#ff5018',
};
for (const [from, to] of Object.entries(colors)) scene = scene.replaceAll(from, to);
scene = replaceOnce(scene, 'renderer.toneMappingExposure = 0.85;', 'renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;');
scene = replaceOnce(scene, '0xf6fff9, 0x6a746e, 0.7', '0xf4f5ff, 0x444854, 0.85');
scene = replaceOnce(scene, '0xfff3de, 0.85', '0xfff7f0, 1.6');
scene = replaceOnce(scene, 'key.position.set(-15, 30, 4);', `key.position.set(-15, 30, 4);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {left:-35,right:35,top:40,bottom:-35,near:0.5,far:100});
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05; key.shadow.radius = 3;`);
scene = replaceOnce(scene, '0xc9e1ff, 0.35', '0xe1e7ff, 0.65');
scene = replaceOnce(scene, 'roughness: 0.78, metalness: 0.05', 'roughness: 0.65, metalness: 0.12');
// Three r133 expects linear material colors; convert the sRGB design palette explicitly.
scene = replaceOnce(scene, '    materials.add(m);\n    return m;', '    m.color.convertSRGBToLinear(); m.emissive.convertSRGBToLinear();\n    materials.add(m);\n    return m;');
scene = replaceOnce(scene,
  'new THREE.Color(selected?.id === seat.id ? "#ff5018" : baseColor(seat))',
  'new THREE.Color(selected?.id === seat.id ? "#ff5018" : baseColor(seat)).convertSRGBToLinear()');
scene = replaceOnce(scene, 'function overviewDistance() { return Math.min(110, 66 / Math.min(1, camera.aspect)); }', 'function overviewDistance() { return Math.min(110, 71 / Math.min(1, camera.aspect)); }');
scene = replaceOnce(scene,
  'const baseColor = (s: ModelSeat) => s.obstructed ? "#63706a" : s.floor === "2F" ? "#c79152" : s.row <= 12 ? "#759681" : s.row <= 19 ? "#5c8b86" : "#81928b";',
  'const baseColor = (s: ModelSeat) => s.obstructed ? "#777d86" : s.floor === "2F" ? "#cc5b36" : "#e2e3e3";');
const screenStart = scene.indexOf('  const gradient = ctx.createLinearGradient');
const screenEnd = scene.indexOf('  const screenTexture =', screenStart);
assert.ok(screenStart > 0 && screenEnd > screenStart);
scene = scene.slice(0, screenStart) + `
  ctx.fillStyle = "#0b0d10"; ctx.fillRect(0, 0, 1024, 512);
  ctx.save(); ctx.strokeStyle = "#ff5018"; ctx.lineWidth = 2;
  for(let i=0;i<30;i++) {ctx.globalAlpha = 0.12+i*0.012; ctx.beginPath();ctx.moveTo(950,490);ctx.lineTo(420+i*24,-25);ctx.stroke();}
  ctx.restore();
  ctx.fillStyle = "#ff5018"; ctx.fillRect(70, 350, 885, 4);
  ctx.drawImage((window as any).__brandLogo, 170, 172, 680, 125);
  ctx.fillStyle = "#d2d5da"; ctx.textAlign = "center"; ctx.font = "500 22px sans-serif";
  ctx.fillText("S H A N G H A I   /   L I V E   I N   T H E   M O M E N T", 512, 398);
` + scene.slice(screenEnd);
scene = replaceOnce(scene, 'map: screenTexture, side: THREE.DoubleSide', 'map: screenTexture, side: THREE.DoubleSide, toneMapped: false');
// Narrow luminous trims emphasize the real stage outline and the existing curved balcony edge.
scene = replaceOnce(scene, '  const foh = venueParameters.foh;', `
  const accent = material("#ff5018", {emissive:"#ff5018", emissiveIntensity:0.65, roughness:0.4});
  function trim(points: THREE.Vector3[], radius = 0.035, parent: THREE.Object3D = shell) {
    const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.01);
    const g = own(new THREE.TubeGeometry(curve, Math.max(12, points.length*3), radius, 6, false));
    parent.add(new THREE.Mesh(g, accent));
  }
  trim([[-10,-0.01],[10,-0.01]].map(([x,z])=>new THREE.Vector3(x,1.52,z)));
  trim([[-10,-0.01],[10,-0.01]].map(([x,z])=>new THREE.Vector3(x,0.12,z)), 0.025);
  const foh = venueParameters.foh;`);
scene = replaceOnce(scene, '  line(upper, railPoints, "#ff5018");', '  trim(railPoints, 0.035, upper);');
scene = replaceOnce(scene, '  const requestRender =', `  scene.traverse((o) => {if(o instanceof THREE.Mesh){o.castShadow = true; o.receiveShadow = true;}});
  const requestRender =`);

const entry = `import {createVenueScene} from 'preview-scene';
  const logo = new Image(); logo.src = ${JSON.stringify(logo)};
  await logo.decode(); window.__brandLogo = logo;
  let state = {mode:'场馆总览', selected:{floor:'1F',row:15,number:16}, floor:'all',lens:1};
  const canvas = document.querySelector('canvas');
  const engine = createVenueScene(canvas, seat => {
    state = {...state,selected:{floor:seat.floor,row:seat.row,number:seat.number}};
    engine.update(state); document.querySelector('.location').textContent = '上海 LIVERSE · '+seat.floor+' · '+seat.row+'排'+seat.number+'号';
  }, () => { document.body.dataset.error='webgl-context-lost'; });
  engine.update(state);
  document.querySelectorAll('[data-floor]').forEach(button => button.onclick=()=>{
    state = {...state,floor:button.dataset.floor}; engine.update(state);
    document.querySelectorAll('[data-floor]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  });
  document.querySelector('[data-action=zoom-in]').onclick=()=>engine.zoom(0.85);
  document.querySelector('[data-action=zoom-out]').onclick=()=>engine.zoom(1.15);
  document.querySelector('[data-action=top]').onclick=()=>engine.topView();
  document.querySelector('[data-action=reset]').onclick=()=>engine.reset();
  window.__preview={engine,update:(value)=>{state={...state,...value};engine.update(state);}};
`;
const bundle = await build({
  stdin: { contents: entry, resolveDir: root, sourcefile: 'brand-preview.ts', loader: 'ts' },
  bundle: true, write: false, format: 'esm', minify: true, target: 'es2022',
  plugins: [{ name: 'preview-only-scene', setup(b) {
    b.onResolve({filter:/^preview-scene$/},()=>({path:'preview-scene',namespace:'brand-preview'}));
    b.onLoad({filter:/.*/,namespace:'brand-preview'},()=>({contents:scene,loader:'ts',resolveDir:path.join(root,'apps/demo/src')}));
  }}],
});
const script = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script');
const htmlRaw = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>LIVERSE · 3D 品牌材质效果图</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b0d10;color:#f5f6f7;font-family:'Microsoft YaHei','Segoe UI',sans-serif}main{width:1440px;margin:auto;padding:36px 44px 30px}.top{height:66px;display:flex;align-items:flex-start;justify-content:space-between}.logo{width:190px;height:auto}.top-right{text-align:right;font-size:12px;color:#8f949e;line-height:1.9;letter-spacing:1px}.top-right strong{color:#eceef1;font-weight:500;letter-spacing:2px}.view-bar{height:46px;display:flex;align-items:center;justify-content:space-between}.view-bar strong{font-size:17px}.badge{margin-left:14px;padding:5px 8px;font-size:10px;letter-spacing:1px;background:#ff50181c;color:#ff7447;border:1px solid #ff501833}.count{font-size:12px;color:#969ba4}.scene{position:relative;height:810px;border:1px solid #30333a;border-radius:8px;overflow:hidden;background:#141619}canvas{width:100%;height:100%;display:block;touch-action:none}.scene-head{position:absolute;left:28px;top:24px;pointer-events:none}.eyebrow{font-size:10px;letter-spacing:2px;color:#a6aab2;margin:0 0 14px}.scene-head h1{font-size:26px;margin:0 0 9px;font-weight:600;letter-spacing:1px}.scene-head p:last-child{font-size:12px;color:#9da1aa;margin:0}.layers{position:absolute;right:24px;top:26px;display:flex;background:#111317e6;padding:4px;border:1px solid #3c3f46;border-radius:5px;gap:4px}button{font:inherit;cursor:pointer;background:transparent;color:#9da1aa;border:0;border-radius:3px;padding:10px 15px;font-size:12px}button[aria-pressed=true]{background:#ff5018;color:#fff;font-weight:600}.location{position:absolute;bottom:22px;left:26px;background:#0b0d10db;border:1px solid #41454d;padding:12px 16px;font-size:12px;border-radius:4px;color:#d4d7dd}.location::before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#ff5018;margin-right:9px}.note{position:absolute;bottom:25px;right:26px;color:#858b95;font-size:10px;letter-spacing:1px}.toolbar{height:60px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#9298a3}.tools{display:flex;gap:6px}.tools button{border:1px solid #33373e;color:#b9bdc6;padding:6px;width:34px;height:34px;font-size:20px}.tools button:nth-child(3),.tools button:last-child{font-size:17px}.legend{display:flex;gap:24px;align-items:center}.legend span{display:flex;gap:7px;align-items:center}.legend i{width:7px;height:7px;display:inline-block;border-radius:2px}.direction{border-top:1px solid #2b2e35;padding-top:24px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:38px}.direction article{display:flex;gap:14px;align-items:flex-start}.swatch{flex:none;width:36px;height:36px;border-radius:4px;border:1px solid #ffffff20}.direction h2{margin:0 0 7px;font-size:12px;font-weight:500;letter-spacing:1px}.direction p{margin:0;font-size:11px;color:#888f9a;line-height:1.7}.footer{display:flex;justify-content:space-between;color:#69717e;font-size:10px;margin-top:24px;letter-spacing:1px}button:focus-visible,canvas:focus-visible{outline:2px solid #ff5018;outline-offset:-3px}@media(max-width:1440px){main{width:100%;padding:24px}.scene{height:min(68vw,810px);min-height:440px}.top{height:60px}.direction{gap:16px}}@media(max-width:650px){main{padding:16px}.logo{width:140px}.top-right{font-size:9px}.scene-head{left:16px;top:18px}.scene-head h1{font-size:20px}.layers{right:12px;top:108px}button{padding:8px 10px}.direction{grid-template-columns:1fr}.legend{gap:12px;font-size:10px}.toolbar>span{display:none}.scene{height:590px}.note{display:none}.location{left:16px;bottom:16px;font-size:10px}.footer{line-height:1.8;gap:12px}.badge{margin-left:6px;font-size:9px}.direction article{gap:12px}}
</style></head><body><main>
<header class="top"><img class="logo" src="${logo}" alt="LIVERSE 原版品牌标志"><div class="top-right"><strong>SHANGHAI / 3D VENUE</strong><br>品牌材质与灯光 · 效果预览 01</div></header>
<div class="view-bar"><div><strong>3D 视图</strong><span class="badge">品牌视觉提案</span></div><span class="count">全坐席 · 1208 座</span></div>
<section class="scene" aria-label="品牌材质场馆模型预览"><canvas tabindex="0" aria-label="上海 LIVERSE 三维场馆"></canvas><div class="scene-head"><p class="eyebrow">SHANGHAI / LIVERSE</p><h1>场馆总览</h1><p>1F 800 座 &nbsp;·&nbsp; 2F 408 座</p></div><div class="layers" aria-label="模型楼层显示"><button data-floor="all" aria-pressed="true">全馆</button><button data-floor="1F" aria-pressed="false">仅看 1F</button><button data-floor="2F" aria-pressed="false">仅看 2F</button></div><div class="location">上海 LIVERSE · 1F · 15排16号</div><span class="note">尺寸估算模型 · 材质效果示意</span></section>
<div class="toolbar"><span>拖动旋转 · 滚轮缩放 · 点击选座</span><div class="legend"><span><i style="background:#e2e3e3"></i>首层坐席</span><span><i style="background:#cc5b36"></i>二层坐席</span><span><i style="background:#ff5018"></i>当前选择</span></div><div class="tools"><button data-action="zoom-out" aria-label="缩小">−</button><button data-action="zoom-in" aria-label="放大">+</button><button data-action="top" aria-label="俯视">⌗</button><button data-action="reset" aria-label="复位">↺</button></div></div>
<div class="direction"><article><i class="swatch" style="background:#ff5018"></i><div><h2>品牌橙 · 视觉焦点</h2><p>沿用现有 Logo 橙色方向<br>用于屏幕、轮廓灯带与选中状态</p></div></article><article><i class="swatch" style="background:#22252b"></i><div><h2>石墨黑 · 舞台氛围</h2><p>哑光地台与深灰设备<br>柔和阴影呈现场馆空间层次</p></div></article><article><i class="swatch" style="background:#e2e3e3"></i><div><h2>雾白灰 · 清晰可读</h2><p>首层浅灰座席，二层橙色座席<br>兼顾品牌氛围与选座辨识度</p></div></article></div>
<div class="footer"><span>LIVERSE / MODEL MATERIAL STUDY</span><span>现有模型原生渲染 · 配色提案，待确认 · 2026.12.01</span></div>
</main><script type="module">${script}</script></body></html>`;
const html = htmlRaw.replace(/[\t ]+$/gm, '');
await mkdir(out, {recursive:true});
await writeFile(path.join(out,'liverse-3d-brand-preview.html'),html);
const server = createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser = await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport:{width:1440,height:1200},deviceScaleFactor:1.5});
  const errors = []; page.on('pageerror', e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const canvas = page.locator('canvas');
  await canvas.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.ready==='true');
  assert.equal(await canvas.getAttribute('data-seat-count'),'1208');
  assert.equal(await canvas.getAttribute('data-visible-seat-count'),'1208');
  for (const [floor,count] of [['1F','800'],['2F','408'],['all','1208']]) {
    await page.locator(`[data-floor="${floor}"]`).click();
    await page.waitForFunction(count=>document.querySelector('canvas').dataset.visibleSeatCount===count,count);
  }
  const initialCamera = await canvas.getAttribute('data-camera-position');
  await page.getByRole('button',{name:'放大',exact:true}).click();
  await page.waitForFunction(initial=>document.querySelector('canvas').dataset.cameraPosition!==initial,initialCamera);
  await page.getByRole('button',{name:'复位',exact:true}).click();
  await page.waitForFunction(initial=>document.querySelector('canvas').dataset.cameraPosition===initial,initialCamera);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('main').screenshot({path:path.join(out,'liverse-3d-brand-preview.png'),animations:'disabled'});
  await page.locator('.scene').screenshot({path:path.join(out,'liverse-3d-brand-model.png'),animations:'disabled'});
  // Verify a narrow viewport is also usable without horizontal page overflow.
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth);
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.ready==='true');
  assert.deepEqual(errors,[]);
  assert.equal(await readFile(sourcePath,'utf8'),source,'Demo scene must remain unchanged');
  const validation = {renderer:'Three.js native model, isolated in-memory material overrides',sourceHash,
    seatCount:1208,floorCounts:{'1F':800,'2F':408},checked:['WebGL render','floor switching','zoom and reset','mobile overflow','no browser errors','demo source unchanged'],
    palette:{brandAccent:'#ff5018',graphite:'#22252b',seats1F:'#e2e3e3',seats2F:'#cc5b36'},
    brandSource:'Existing original LIVERSE logo asset; palette proposal, not a certified VI specification'};
  await writeFile(path.join(out,'liverse-3d-brand-preview.validation.json'),JSON.stringify(validation,null,2)+'\n');
  console.log(JSON.stringify({output:'output/ui/liverse-3d-brand-preview.png',validation},null,2));
} finally {
  if(browser) await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
