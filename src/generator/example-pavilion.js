// 入门示例：四角亭。新增建筑时复制这个文件改起，结构最简单，检查全部能过。
// 它没有登记到 registry.js，所以界面里看不到；npm run check 会照样检查它，保证示例一直能用。
//
// 一个建筑模板要导出四样东西：META、PARAM_DEFS、defaultParams()、generate(params)。
// generate 是纯函数：同样的参数永远得到同样的构件清单，不能用随机数、时间、网络、DOM。
//
// 坐标：y 向上，+z 北，+x 西（右手系），单位米。正门朝南（-z）。
// 每个构件是一个包围盒：{ id, step, type, shape, min:[x,y,z], max:[x,y,z] }。
//   shape：box（默认）、cyl（圆柱，按 x 宽度取直径）、sphere、slope（单坡檐，需 slope: '-z'|'+z'|'+x'|'-x'）、hip（四坡顶，需 ridgeHalf）
//   斜檐、屋顶的包围盒底面低于它真正落脚的位置，用 rest 写明落脚高度（检查“悬空”时按 rest 算）。
import { schedule } from './dayanta.js';

export const META = {
  id: 'pavilion',                                   // 只用小写字母和数字；也是网址 #pavilion
  name: ['四角亭', 'Square Pavilion'],               // [中文, English]
  short: ['四角亭', 'Pavilion'],                     // 按钮上的短名
  kind: ['示例 · 木构亭', 'Example timber pavilion'],
  slip: ['四角亭图样', '示例'],                      // 图纸右上角竖排题签（只用中文）
  filmTitle: '四角亭',                               // 短片默认题名，最多 6 个字
  era: ['某', 'Year'], start: [1, 3],                // 工期显示用的年号与开工年月（演绎即可，写进 data 文档）
  color: ['柱色', 'Column color'],                   // 可调颜色的名字；materials 里 color: 'paint' 的构件跟着它变
  reset: ['恢复默认形制', 'Reset to default'],
  note: ['示例模板，尺寸按常见做法估。', 'Example template; sizes are typical guesses.'],
  filmNote: ['分镜：宣纸图样 → 营造延时 → 落成环绕 → 题字落款。', 'Shots: ink drawing → time-lapse build → orbit → title.'],
  endLine: ['通高 {h} 米', '{h} m tall'],
  frontSouth: true,
  // 每种构件的材质与用料类别。kind：wood / stone / brick / tile / earth / platform（夯土包石台基）
  materials: {
    platform: { color: '#a39d92', map: 'brick', kind: 'platform' },
    column: { color: 'paint', kind: 'wood' },
    beam: { color: '#5e2a1e', kind: 'wood' },
    roof: { color: '#ffffff', map: 'tile', kind: 'tile' },
    finial: { color: '#3b3e43', kind: 'tile' },
  },
  // 允许的穿插（包围盒相交但实际不相交）：[[这些类型], [和这些类型]]
  overlapAllowed: [[['roof'], ['beam', 'column']]],
};

export const PARAM_DEFS = {
  size:         { label: '面阔', labelEn: 'Width', min: 3, max: 8, step: 0.1, def: 4.5, unit: '米' },
  columnH:      { label: '柱高', labelEn: 'Column height', min: 2.5, max: 4.5, step: 0.1, def: 3.2, unit: '米' },
  roofH:        { label: '屋顶高', labelEn: 'Roof height', min: 1.5, max: 4, step: 0.1, def: 2.6, unit: '米' },
  eaveOut:      { label: '出檐', labelEn: 'Eave overhang', min: 0.6, max: 1.8, step: 0.05, def: 1.0, unit: '米' },
  plinthHeight: { label: '台基高', labelEn: 'Platform height', min: 0.3, max: 1.2, step: 0.1, def: 0.6, unit: '米' },
};

export function defaultParams() {
  const p = {};
  for (const [k, d] of Object.entries(PARAM_DEFS)) p[k] = d.def;
  p.brickColor = '#a8321f';
  return p;
}

export function clampParams(input) {
  const params = { ...defaultParams(), ...input };
  const warnings = [];
  for (const [k, d] of Object.entries(PARAM_DEFS)) {
    let v = Number(params[k]);
    if (!Number.isFinite(v)) { v = d.def; warnings.push(`${d.label}不是有效数字，已恢复默认 ${d.def}`); }
    if (v < d.min) { warnings.push(`${d.label}最小是 ${d.min}，已按 ${d.min} 处理`); v = d.min; }
    if (v > d.max) { warnings.push(`${d.label}最大是 ${d.max}，已按 ${d.max} 处理`); v = d.max; }
    params[k] = v;
  }
  return { params, warnings };
}

export function generate(input) {
  const { params: P, warnings } = clampParams(input);
  const comps = [], steps = [];
  let id = 0;
  // 每道工序写中英文标题和说明，界面和短片字幕直接用
  const addStep = (title, desc, titleEn, descEn) => { steps.push({ id: steps.length, title, desc, titleEn, descEn }); return steps.length - 1; };
  const add = (step, type, x0, x1, y0, y1, z0, z1, shape = 'box', extra = {}) =>
    comps.push({ id: id++, step, type, shape, min: [x0, y0, z0], max: [x1, y1, z1], ...extra });

  const h = P.size / 2, ph = P.plinthHeight, r = 0.16, bw = 0.24, bh = 0.3;
  const pw = h + P.eaveOut + 0.8;

  let st = addStep('筑台基', '夯土筑台，外包条石。', 'Build the platform', 'Rammed earth faced with stone.');
  add(st, 'platform', -pw, pw, 0, ph, -pw, pw);

  st = addStep('立柱', '四角各立一根柱。', 'Raise the columns', 'One column at each corner.');
  const top = ph + P.columnH;
  for (const x of [-h, h]) for (const z of [-h, h]) add(st, 'column', x - r, x + r, ph, top, z - r, z + r, 'cyl');

  st = addStep('架梁', '柱头架一圈梁，四面相交不重叠。', 'Lay the beams', 'A ring of beams ties the column tops together.');
  const e = h + bw / 2;
  add(st, 'beam', -e, e, top, top + bh, -h - bw / 2, -h + bw / 2);
  add(st, 'beam', -e, e, top, top + bh, h - bw / 2, h + bw / 2);
  add(st, 'beam', -h - bw / 2, -h + bw / 2, top, top + bh, -h + bw / 2, h - bw / 2);
  add(st, 'beam', h - bw / 2, h + bw / 2, top, top + bh, -h + bw / 2, h - bw / 2);

  st = addStep('盖顶', '架椽铺瓦，做成四角攒尖顶。', 'Roof', 'Rafters and tiles make a pyramidal roof.');
  const o = h + P.eaveOut, lo = top + bh - 0.45, hi = top + bh + P.roofH;
  add(st, 'roof', -o, o, lo, hi, -o, o, 'hip', { rest: top + bh, ridgeHalf: 0.05 });

  st = addStep('安宝顶', '顶尖安宝顶。', 'Set the finial', 'A finial caps the roof.');
  add(st, 'finial', -0.2, 0.2, hi, hi + 0.7, -0.2, 0.2, 'cyl');

  return {
    meta: META, params: P, timing: schedule(comps, steps), steps, components: comps, warnings,
    plaque: null,               // 没有落成仪式就写 null；有的话参考 jiulou.js 的开张（kind: 'opening'）
    chains: [], finialStep: steps.length - 1,
    stats: { totalHeight: hi + 0.7, count: comps.length, plinthW: 2 * pw, plinthD: 2 * pw, halfX: o, halfZ: o },
  };
}
