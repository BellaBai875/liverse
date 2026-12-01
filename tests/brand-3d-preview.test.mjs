import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const load = name => readFile(new URL(name, root));

test('brand preview keeps the demo model unchanged and verifies real floor visibility and navigation', async () => {
  const validation = JSON.parse(await load('output/ui/liverse-3d-brand-preview.validation.json'));
  const source = (await load('apps/demo/src/venue-scene.ts')).toString().replace(/\r\n/g, '\n');
  assert.equal(createHash('sha256').update(source).digest('hex'), validation.sourceHash);
  assert.equal(validation.seatCount, 1208);
  assert.deepEqual(validation.floorCounts, {'1F':800,'2F':408});
  for(const check of ['WebGL render','floor switching','zoom and reset','mobile overflow','no browser errors','demo source unchanged']) {
    assert.ok(validation.checked.includes(check), `Missing browser verification: ${check}`);
  }
});

test('preview is self-contained and uses the original logo without external services', async () => {
  const html = (await load('output/ui/liverse-3d-brand-preview.html')).toString();
  const logo = (await load('apps/demo/src/assets/liverse-logo-reference.png')).toString('base64');
  assert.ok(html.includes(`data:image/png;base64,${logo}`));
  assert.ok(html.includes('type="module"'));
  assert.ok(!/<(?:script|img)[^>]+src=["']https?:/i.test(html));
  assert.ok(!/<link[^>]+href=["']https?:/i.test(html));
});

test('rendered model contains visible orange accents, light seats and a dark architectural base', async () => {
  const png = await load('output/ui/liverse-3d-brand-model.png');
  const {data, info} = await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.ok(info.width >= 1500 && info.height >= 900);
  let orange=0,light=0,dark=0;
  // Sample the central model area, excluding overlay controls and nearly black background.
  for(let y=Math.floor(info.height*0.25);y<info.height*0.90;y++) {
    for(let x=Math.floor(info.width*0.2);x<info.width*0.8;x++) {
      const i=(y*info.width+x)*info.channels, r=data[i],g=data[i+1],b=data[i+2];
      if(r>115 && r>g*1.65 && g>b*1.35) orange++;
      if(r>165 && g>165 && b>165 && Math.max(r,g,b)-Math.min(r,g,b)<35) light++;
      if(r>=25 && r<110 && g>=25 && g<110 && b>=25 && b<120 && Math.max(r,g,b)-Math.min(r,g,b)<30) dark++;
    }
  }
  assert.ok(orange>3000, `Orange accents not visible enough: ${orange}`);
  assert.ok(light>3000, `Light seating not visible enough: ${light}`);
  assert.ok(dark>10000, `Dark model surfaces not visible enough: ${dark}`);
});
