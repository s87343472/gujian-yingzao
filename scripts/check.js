// npm run check —— 跑 spec.md 里已实现部分的验收检查
import { generate, defaultParams } from '../src/generator/dayanta.js';
import { estimate, calendar } from '../src/generator/estimate.js';
import * as Jiulou from '../src/generator/jiulou.js';
import * as Pavilion from '../src/generator/example-pavilion.js';
import { TEMPLATES } from '../src/generator/registry.js';
import { readFileSync, existsSync } from 'node:fs';

const EPS = 1e-4;
let failed = 0;
const ok = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!cond) failed++;
};

const overlap1 = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);

// 唯一允许的穿插：木梁梁头砌入出檐砖层（梁头入墙）
// 允许的穿插由各模板在 META.overlapAllowed 里声明，例如大雁塔“木梁梁头砌入出檐砖层”
const allowedBy = meta => (a, b) => (meta?.overlapAllowed || []).some(([A, B]) =>
  (A.includes(a.type) && B.includes(b.type)) || (A.includes(b.type) && B.includes(a.type)));
function findIntersections(comps, meta) {
  const embedded = allowedBy(meta);
  const bad = [];
  for (let i = 0; i < comps.length; i++) {
    const a = comps[i];
    for (let j = i + 1; j < comps.length; j++) {
      const b = comps[j];
      if (overlap1(a.min[0], a.max[0], b.min[0], b.max[0]) > EPS &&
          overlap1(a.min[1], a.max[1], b.min[1], b.max[1]) > EPS &&
          overlap1(a.min[2], a.max[2], b.min[2], b.max[2]) > EPS && !embedded(a, b)) bad.push([a, b]);
    }
  }
  return bad;
}

// 悬空：底面不在地上，就必须压在一个“更早或同步施工”的构件顶面上
function findFloating(comps) {
  const bad = [];
  for (const c of comps) {
    const bottom = c.rest ?? c.min[1]; // 斜檐、屋顶落在 rest 高度（橑檐枋顶）
    if (bottom < EPS) continue;
    const supported = comps.some(o => o !== c &&
      o.step <= c.step &&
      Math.abs(o.max[1] - bottom) < 1e-3 &&
      overlap1(c.min[0], c.max[0], o.min[0], o.max[0]) > EPS &&
      overlap1(c.min[2], c.max[2], o.min[2], o.max[2]) > EPS);
    if (!supported) bad.push(c);
  }
  return bad;
}

function sizeOk(comps) {
  return comps.every(c => [0, 1, 2].every(k => c.max[k] - c.min[k] > EPS));
}

function c1(result, tag) {
  const { components } = result;
  const inter = findIntersections(components, result.meta);
  const floating = findFloating(components);
  const desc = inter.length ? `穿插 ${inter.length} 处，例：${inter[0][0].type}#${inter[0][0].id} × ${inter[0][1].type}#${inter[0][1].id}`
    : floating.length ? `悬空 ${floating.length} 个，例：${floating[0].type}#${floating[0].id}` : `${components.length} 个构件`;
  return { pass: components.length > 0 && sizeOk(components) && !inter.length && !floating.length, desc: `${tag} ${desc}` };
}

// C1
const base = generate(defaultParams());
const r1 = c1(base, '默认参数');
ok('C1 默认大雁塔：有构件、无穿插、无悬空', r1.pass, r1.desc);
ok('C1 默认通高与实测 64.517 米相差不到 0.1 米', Math.abs(base.stats.totalHeight - 64.517) < 0.1, `总高 ${base.stats.totalHeight.toFixed(2)} 米`);

// C2
let prevH = 0, c2pass = true, c2msg = '';
for (let n = 1; n <= 13; n++) {
  const r = generate({ ...defaultParams(), floors: n, bodyHeight: 55.7 * n / 7 });
  const c = c1(r, `${n}层`);
  if (!c.pass) { c2pass = false; c2msg = c.desc; break; }
  if (r.stats.totalHeight <= prevH) { c2pass = false; c2msg = `${n}层总高没有增加`; break; }
  prevH = r.stats.totalHeight;
}
ok('C2 层数 1–13 逐一生成，都满足 C1，且越来越高', c2pass, c2msg);

// C2 补充：极端参数组合
const extremes = [
  { taper: 0.4, eaveOut: 2.5, eaveCourses: 10 },
  { taper: 1, eaveOut: 0.4, eaveCourses: 3, baseWidth: 10 },
  { baseWidth: 40, bodyHeight: 20, floors: 13 },
  { baseWidth: 10, bodyHeight: 90, floors: 1 },
  { baseWidth: 40, bodyHeight: 5, floors: 13 },
  { baseWidth: 10, bodyHeight: 120, floors: 13, finialHeight: 10, plinthHeight: 8 },
];
for (const e of extremes) {
  const c = c1(generate({ ...defaultParams(), ...e }), JSON.stringify(e));
  ok('C2 极端参数仍满足 C1', c.pass, c.desc);
}

// 超出范围的参数被夹回并提示（规则 2）
const clamped = generate({ ...defaultParams(), floors: 30 });
ok('规则 2 层数 30 按 13 处理并提示', clamped.params.floors === 13 && clamped.warnings.length === 1, clamped.warnings.join('；'));

// C3
const steps = base.steps;
const allHaveStep = base.components.every(c => Number.isInteger(c.step) && c.step >= 0 && c.step < steps.length);
const usedSteps = new Set(base.components.map(c => c.step));
ok('C3 每个构件都属于一个施工步骤，且每步都有构件', allHaveStep && usedSteps.size === steps.length);
const titles = steps.map(s => s.title);
const expected = ['夯筑台基', '砌南面踏道'];
for (let L = 1; L <= 7; L++) {
  expected.push(`立第${L}层木构架`, `砌第${L}层塔身`, ...(L === 7 ? [`第${L}层出檐与攒尖收顶`] : [`第${L}层叠涩出檐、包砌梁头`, `第${L}层安木梯`]));
}
expected.push('安装塔刹');
ok('C3 施工顺序：台基 → 每层先立木构架、再砌塔身、出檐、安梯，从下往上 → 塔刹', JSON.stringify(titles) === JSON.stringify(expected), titles.length + ' 步');

// C3b 分皮砌筑、从下往上
{
  let pass = true, msg = '';
  for (let L = 1; L <= 7 && pass; L++) {
    const si = titles.indexOf(`砌第${L}层塔身`);
    const walls = base.components.filter(c => c.step === si && (c.type === 'wall' || c.type === 'wallTop'));
    const courses = new Set(walls.map(c => c.min[1].toFixed(3))).size;
    if (courses < 4) { pass = false; msg = `第${L}层墙只有 ${courses} 皮`; }
  }
  const T = base.timing.items;
  for (let si = 0; si < steps.length && pass; si++) {
    const list = base.components.filter(c => c.step === si);
    for (const a of list) for (const b of list) {
      if (a.min[1] < b.min[1] - 1e-6 && T[a.id].t0 > T[b.id].t0 + 1e-9) { pass = false; msg = `${steps[si].title}：#${a.id} 比上方的 #${b.id} 晚出现`; break; }
    }
  }
  // 步骤之间不交叠
  for (let si = 1; si < steps.length && pass; si++) {
    if (base.timing.steps[si].start < base.timing.steps[si - 1].end - 1e-9) { pass = false; msg = '步骤时间交叠'; }
  }
  ok('C3b 每层墙至少 4 皮；同一步内从下往上出现', pass, msg);
}
// C3c 时长
ok('C3c 默认速度全程 150–240 秒', base.timing.total >= 150 && base.timing.total <= 240, `${base.timing.total.toFixed(0)} 秒`);

// 坐标约定：+z 北、+x 西（右手系）。从南面朝北看，西碑应在左手边
// 圣教序碑：两通，立在南门东西两侧、台基面上，不与任何构件穿插
{
  const S = base.plaque.steles;
  let msg = '';
  const ph = defaultParams().plinthHeight;
  const ok2 = S.length === 2 && S.every(st => {
    const box = { min: [st.cx - st.w / 2, st.cy - st.h / 2, st.cz - st.d / 2], max: [st.cx + st.w / 2, st.cy + st.h / 2, st.cz + st.d / 2] };
    const hit = base.components.find(c => [0, 1, 2].every(k => Math.min(c.max[k], box.max[k]) - Math.max(c.min[k], box.min[k]) > 1e-4));
    if (hit) msg = `${st.title} 与 ${hit.type}#${hit.id} 相交`;
    return !hit && Math.abs(box.min[1] - ph) < 1e-6 && st.cz < 0;
  }) && S[0].side === 'west' && S[0].cx > 0 && S[1].cx < 0 && S[0].title.includes('聖教序') && S[1].title.includes('記');
  ok('圣教序碑：西《序》东《记》，立于南门两侧台基上，不穿插', ok2, msg);
}

// 不凭空封顶：除顶层收顶外，出檐砖层都是回字形，塔心室上方只有木梁、木板
{
  let pass = true, msg = '';
  const brickTypes = ['floorCourse', 'eaveOut', 'eaveIn'];
  for (const c of base.components) {
    if (!brickTypes.includes(c.type)) continue;
    if (base.steps[c.step].title.includes('收顶')) continue;
    if (c.min[0] < -0.5 && c.max[0] > 0.5 && c.min[2] < -0.5 && c.max[2] > 0.5) { pass = false; msg = `${c.type}#${c.id} 盖住了塔心室`; break; }
  }
  const floors = new Set(base.components.filter(c => c.type === 'plank').map(c => c.max[1].toFixed(2))).size;
  ok('出檐只沿墙一圈；每层之间有木梁木板楼面', pass && floors === 7, msg || `${floors} 道楼面/天花`);
}

// 木梯：每层（顶层除外）一跑，从本层地面到上层楼面；上层楼板在梯口处留洞
{
  let pass = true, msg = '';
  const stairs = base.components.filter(c => c.type === 'stairWood');
  const runs = new Set(stairs.map(c => c.step));
  if (runs.size !== 6) { pass = false; msg = `只有 ${runs.size} 跑楼梯`; }
  for (const si of runs) {
    const list = stairs.filter(c => c.step === si);
    const top = Math.max(...list.map(c => c.max[1]));
    const planksAtTop = base.components.filter(c => c.type === 'plank' && Math.abs(c.max[1] - top) < 1e-6);
    if (!planksAtTop.length) { pass = false; msg = `${base.steps[si].title} 顶端没接到楼面`; break; }
    // 梯口：最上一级正上方 2 米内不能有楼板、木梁
    const last = list.reduce((a, b) => (a.max[1] > b.max[1] ? a : b));
    const block = base.components.find(o => ['plank', 'beam'].includes(o.type) &&
      o.min[1] < last.max[1] + 2 && o.max[1] > last.max[1] + 1e-6 &&
      Math.min(o.max[0], last.max[0]) - Math.max(o.min[0], last.min[0]) > 1e-4 &&
      Math.min(o.max[2], last.max[2]) - Math.max(o.min[2], last.min[2]) > 1e-4);
    if (block) { pass = false; msg = `${base.steps[si].title} 梯口被 ${block.type} 挡住`; break; }
  }
  ok('木梯：6 跑，每跑接到上层楼面，梯口留洞', pass, msg);
  ok('木梯合计 248 阶（与资料一致）', stairs.length === 248, `${stairs.length} 阶`);
}

// 实测层高：7 层时各层层高与测绘值一致
{
  const MEAS = [10.36, 7.37, 7.15, 6.65, 6.7, 6.4];
  const bases = [];
  for (let L = 1; L <= 7; L++) {
    const si = base.steps.findIndex(s => s.title === `砌第${L}层塔身`);
    bases.push(Math.min(...base.components.filter(c => c.step === si && c.type === 'floorCourse').map(c => c.min[1])));
  }
  const diffs = MEAS.map((h, i) => Math.abs((bases[i + 1] - bases[i]) - h));
  ok('一至六层层高与测绘值相差不到 5 厘米', Math.max(...diffs) < 0.05, diffs.map(d => d.toFixed(3)).join(' '));
  const room = base.components.filter(c => c.type === 'floorCourse' && c.min[1] < 4.3);
  const inner = Math.min(...room.filter(c => c.min[2] > 0).map(c => c.min[2]));
  ok('底层塔心室约 6.8 米见方', Math.abs(inner * 2 - 6.8) < 0.05, `${(inner * 2).toFixed(2)} 米`);
}

// 木构架先行：每层木柱、木梁都在砌墙之前立好
{
  let pass = true, msg = '';
  for (let L = 1; L <= 7 && pass; L++) {
    const f = base.steps.findIndex(s => s.title === `立第${L}层木构架`), w = base.steps.findIndex(s => s.title === `砌第${L}层塔身`);
    const types = new Set(base.components.filter(c => c.step === f).map(c => c.type));
    if (!(f >= 0 && f < w && types.has('post') && types.has('beam'))) { pass = false; msg = `第${L}层`; }
  }
  ok('每层木构架（柱、梁）先于砖墙', pass, msg);
  ok('塔刹有四根铁链拉到塔顶四角', base.chains.length === 4 && base.chains.every(c => c.to[1] < c.from[1]));
}

// 用料与工期
{
  const e = estimate(base);
  const cal = calendar(e.total.labor);
  const allPos = ['brick', 'mortar', 'earth', 'wood', 'nails', 'labor'].every(k => e.total[k] > 0);
  ok('用料：砖、灰浆、夯土、木料、铁钉、人工都大于 0', allPos, `砖 ${(e.total.brick / 1e4).toFixed(0)} 万块，${Math.round(e.total.labor)} 工日`);
  ok('工期在 1–4 年之间（史载初建历时约两年）', cal.day > 365 && cal.day < 1460, `第 ${cal.day} 日`);
  const higher = estimate(generate({ ...defaultParams(), floors: 9, bodyHeight: 55.7 * 9 / 7 }));
  ok('层数越多用砖越多', higher.total.brick > e.total.brick);
  ok('立碑用料单列：石碑 2 通、石料、红绸、人工', e.plaque.steles === 2 && e.plaque.stone > 0 && e.plaque.silk === 2 && e.plaque.labor > 0);
}

// ===== 汴京酒楼 =====
{
  const J = Jiulou.generate(Jiulou.defaultParams());
  const r = c1(J, '酒楼默认');
  ok('J1 默认酒楼 6 层：有构件、无穿插、无悬空', r.pass && J.params.floors === 6, r.desc);
  let pass = true, msg = '', prevH = 0;
  for (let n = 2; n <= 8 && pass; n++) {
    const g = Jiulou.generate({ ...Jiulou.defaultParams(), floors: n });
    const c = c1(g, `${n}层`);
    if (!c.pass) { pass = false; msg = c.desc; }
    else if (g.stats.totalHeight <= prevH) { pass = false; msg = `${n}层没有更高`; }
    prevH = g.stats.totalHeight;
  }
  ok('J2 层数 2–8 都满足 J1，越来越高', pass, msg);
  for (const e of [{ baysX: 3, baysZ: 2, bay: 3, setback: 0 }, { baysX: 7, baysZ: 5, bay: 5.5, setback: 0.8, eaveOut: 2.5, plinthHeight: 2.5 }, { floors: 3, upperH: 5, groundH: 6 }]) {
    const c = c1(Jiulou.generate({ ...Jiulou.defaultParams(), ...e }), JSON.stringify(e));
    ok('J2 极端参数仍满足 J1', c.pass, c.desc);
  }
  const t = J.steps.map(s => s.title);
  const order = ['立第1层柱', '第1层普拍枋与铺作', '第1层梁栿与楼板', '第1层腰檐', '第1层槅扇', '第2层平座勾栏', '第1层楼梯', '立第2层柱'];
  ok('J3 施工顺序：立柱 → 普拍枋铺作 → 梁板 → 腰檐 → 槅扇 → 平座 → 楼梯 → 上层；最后盖顶、扎彩楼、立望竿',
    order.every((x, i) => i === 0 || t.indexOf(x) > t.indexOf(order[i - 1])) && t.indexOf('盖顶') < t.indexOf('扎彩楼欢门') && t[t.length - 1] === '立望竿', t.length + ' 步');
  ok('J3c 默认速度全程 150–240 秒', J.timing.total >= 150 && J.timing.total <= 240, `${J.timing.total.toFixed(0)} 秒`);
  const stairs = new Set(J.components.filter(c => c.type === 'stairWood').map(c => c.step));
  ok('J4 楼梯 5 跑（顶层除外）', stairs.size === 5);
  const items = J.plaque.items || [];
  let hit = '';
  for (const it of items) {
    const box = { min: [it.cx - it.w / 2, it.cy - it.h / 2, it.cz - it.d / 2], max: [it.cx + it.w / 2, it.cy + it.h / 2, it.cz + it.d / 2] };
    const h = J.components.find(c => [0, 1, 2].every(k => Math.min(c.max[k], box.max[k]) - Math.max(c.min[k], box.min[k]) > 1e-4));
    if (h) hit = `${it.title} 与 ${h.type}#${h.id} 相交`;
  }
  ok('J5 开张：“正店”“香醪”灯箱 + “酒”旗，不与构件穿插', items.map(i => i.title).join() === '正店,香醪,酒' && !hit, hit);
  const e = estimate(J);
  ok('J6 酒楼用料：木料、瓦、人工大于 0', e.total.wood > 0 && (e.total.tile || 0) > 0 && e.total.labor > 0,
    `木 ${e.total.wood.toFixed(0)} 方，瓦 ${Math.round(e.total.tile || 0)} 片`);
  ok('J7 酒楼生成器是纯函数', JSON.stringify(Jiulou.generate(Jiulou.defaultParams())) === JSON.stringify(J));
}

// ===== 每个建筑模板都要过的通用检查（新贡献的建筑自动适用）=====
const BUILTIN = ['dayanta', 'jiulou']; // 这两个的英文工序说明写在界面里，新模板要在 step 里写 titleEn
function generic(mod, { starter = false } = {}) {
  const M = mod.META || {};
  const tag = `[${M.id || '?'}]`;
  const pair = v => Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'string' && x.trim());
  const need = ['name', 'short', 'kind', 'slip', 'era', 'color', 'reset', 'note', 'filmNote'];
  const missing = need.filter(k => !pair(M[k]));
  if (!(typeof M.filmTitle === 'string' && M.filmTitle.length >= 1 && [...M.filmTitle].length <= 6)) missing.push('filmTitle');
  ok(`G1 ${tag} META 齐全：id 为小写字母数字，中英文名称、说明、题签齐全`, /^[a-z][a-z0-9]*$/.test(M.id || '') && !missing.length, missing.join(', '));
  ok(`G1 ${tag} 导出 PARAM_DEFS、defaultParams、generate`, typeof mod.generate === 'function' && typeof mod.defaultParams === 'function' && mod.PARAM_DEFS);
  let badDef = '';
  for (const [k, d] of Object.entries(mod.PARAM_DEFS || {})) {
    if (!(d.label && d.min < d.max && d.def >= d.min && d.def <= d.max && d.step > 0)) badDef = k;
    if (!BUILTIN.includes(M.id) && !d.labelEn) badDef = `${k} 缺 labelEn`;
  }
  ok(`G2 ${tag} 参数定义合法（有名称、min<max、默认值在范围内）`, !badDef, badDef);

  const R = mod.generate(mod.defaultParams());
  const r = c1(R, '默认');
  ok(`G3 ${tag} 默认参数：有构件、无穿插、无悬空`, r.pass, r.desc);
  const ids = R.components.every((c, i) => c.id === i);
  const used = new Set(R.components.map(c => c.step));
  ok(`G3 ${tag} 构件编号连续，每个构件属于一道工序，每道工序都有构件`, ids && used.size === R.steps.length && R.components.every(c => c.step >= 0 && c.step < R.steps.length));
  if (M.materials) {
    const unknown = [...new Set(R.components.map(c => c.type))].filter(t => !M.materials[t]);
    ok(`G3 ${tag} 每种构件都在 META.materials 里有材质`, !unknown.length, unknown.join(', '));
  } else ok(`G3 ${tag} 新模板必须提供 META.materials`, BUILTIN.includes(M.id));
  const noEn = R.steps.filter(st => !st.title || !st.desc || (!BUILTIN.includes(M.id) && !st.titleEn));
  ok(`G3 ${tag} 每道工序有中文标题、说明和英文标题`, !noEn.length, noEn[0] ? noEn[0].title : '');
  ok(`G3 ${tag} stats 有通高、台基宽深`, R.stats && R.stats.totalHeight > 0 && R.stats.plinthW > 0 && R.stats.plinthD > 0);

  // 每个参数取最小、最大值（其余默认）都要满足无穿插、无悬空
  let sweep = '';
  for (const [k, d] of Object.entries(mod.PARAM_DEFS)) {
    for (const v of [d.min, d.max]) {
      const c = c1(mod.generate({ ...mod.defaultParams(), [k]: v }), `${k}=${v}`);
      if (!c.pass && !sweep) sweep = c.desc;
    }
  }
  ok(`G4 ${tag} 每个参数取最小、最大值都无穿插、无悬空`, !sweep, sweep);

  // 同一道工序里从下往上出现；工序不交叠；全程不超过 240 秒
  let order = '';
  const T = R.timing;
  for (let si = 0; si < R.steps.length && !order; si++) {
    const list = R.components.filter(c => c.step === si);
    for (const a of list) for (const b of list) if (!order && a.min[1] < b.min[1] - 1e-6 && T.items[a.id].t0 > T.items[b.id].t0 + 1e-9) order = `${R.steps[si].title}：#${a.id} 比上方的 #${b.id} 晚出现`;
    if (si && T.steps[si].start < T.steps[si - 1].end - 1e-9) order = '工序时间交叠';
  }
  ok(`G5 ${tag} 施工从下往上、工序不交叠、全程不超过 240 秒`, !order && T.total > 0 && T.total <= 240, order || `${T.total.toFixed(0)} 秒`);

  if (R.plaque && R.plaque.items) {
    let hit = '';
    for (const it of R.plaque.items) {
      const box = { min: [it.cx - it.w / 2, it.cy - it.h / 2, it.cz - it.d / 2], max: [it.cx + it.w / 2, it.cy + it.h / 2, it.cz + it.d / 2] };
      const h = R.components.find(c => [0, 1, 2].every(k => Math.min(c.max[k], box.max[k]) - Math.max(c.min[k], box.min[k]) > 1e-4));
      if (h) hit = `${it.title} 与 ${h.type}#${h.id} 相交`;
    }
    ok(`G6 ${tag} 落成仪式的物件不与构件穿插`, !hit, hit);
  }
  if (R.plaque) ok(`G6 ${tag} 有落成仪式就要有仪式文字`, ['cer', 'cerBtn', 'cerDone'].every(k => pair(M[k])) && Array.isArray(M.cerFilm));

  ok(`G7 ${tag} 生成器是纯函数（同参数结果一致）`, JSON.stringify(mod.generate(mod.defaultParams())) === JSON.stringify(R));

  // 生成器源码只能是纯计算：不碰网络、页面、随机数、时间，不动态执行代码
  const file = new URL(`../src/generator/${starter ? 'example-pavilion' : M.id}.js`, import.meta.url);
  const src = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const banned = [/\bfetch\s*\(/, /XMLHttpRequest/, /\bdocument\./, /\bwindow\./, /\beval\s*\(/, /new\s+Function/, /Math\.random/, /Date\.now|new Date/, /import\s*\(/, /\bimport\s[^;]*from\s*['"](?!\.\/)/, /localStorage|indexedDB|WebSocket|navigator\./];
  const hitBan = banned.find(re => re.test(src));
  ok(`G8 ${tag} 生成器文件是 src/generator/${starter ? 'example-pavilion' : M.id}.js，只做纯计算（无网络、页面、随机、时间、动态代码）`, !!src && !hitBan, hitBan ? `命中 ${hitBan}` : '');

  if (!starter) {
    const doc = new URL(`../data/${M.id}.md`, import.meta.url);
    const text = existsSync(doc) ? readFileSync(doc, 'utf8') : '';
    const srcPart = text.split(/^##\s*来源/m)[1] || '';
    ok(`G9 ${tag} data/${M.id}.md 存在，写了“有出处的”“推测的”和“## 来源”（至少一条）`, /推测/.test(text) && /^\s*-\s+\S/m.test(srcPart), text ? '' : '缺文件');
  }
}
const seen = new Set();
for (const mod of TEMPLATES) {
  ok(`G0 [${mod.META?.id}] 模板 id 不重复`, !seen.has(mod.META?.id)); seen.add(mod.META?.id);
  generic(mod);
}
generic(Pavilion, { starter: true });
{
  const e = estimate(Pavilion.generate(Pavilion.defaultParams()));
  ok('G10 [pavilion] 示例模板的通用用料估算：木料、瓦、人工大于 0', e.total.wood > 0 && e.total.tile > 0 && e.total.labor > 0);
}

// 纯函数：同样参数两次结果一致
ok('生成器是纯函数（同参数结果一致）', JSON.stringify(generate(defaultParams())) === JSON.stringify(base));

console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
