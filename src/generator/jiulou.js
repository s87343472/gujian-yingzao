// 汴京酒楼生成器（宋式木构楼阁）：参数 → 构件清单。纯函数，不依赖 three.js。
// 坐标与大雁塔相同：y 向上，+z 北，+x 西（右手系）。正门朝南（-z）。单位：米。
// 史料：樊楼宣和间“三层相高，五楼相向，各有飞桥栏槛”；门面“彩画欢门、红绿杈子”；
// 孙羊正店门前立“孙羊”“正店”“香醪”灯箱招牌。层数做成参数，默认 6 层是演绎，史载三层。
import { schedule } from './dayanta.js';

export const PARAM_DEFS = {
  floors:      { label: '层数',     min: 2,   max: 8,   step: 1,    def: 6, hint: '史载樊楼为三层，6 层为演绎' },
  baysX:       { label: '面阔间数', min: 3,   max: 7,   step: 2,    def: 5 },
  baysZ:       { label: '进深间数', min: 2,   max: 5,   step: 1,    def: 4 },
  bay:         { label: '间广',     min: 3,   max: 5.5, step: 0.1,  def: 4.2, unit: '米' },
  groundH:     { label: '首层柱高', min: 3.5, max: 6,   step: 0.1,  def: 4.6, unit: '米' },
  upperH:      { label: '上层柱高', min: 2.8, max: 5,   step: 0.1,  def: 3.4, unit: '米' },
  setback:     { label: '逐层收进', min: 0,   max: 0.8, step: 0.05, def: 0.3, unit: '米' },
  eaveOut:     { label: '出檐',     min: 0.8, max: 2.5, step: 0.05, def: 1.6, unit: '米' },
  plinthHeight:{ label: '台基高',   min: 0.4, max: 2.5, step: 0.1,  def: 1.2, unit: '米' },
};

export function defaultParams() {
  const p = {};
  for (const [k, d] of Object.entries(PARAM_DEFS)) p[k] = d.def;
  p.brickColor = '#a8321f'; // 这里用作柱子朱漆色
  return p;
}

export function clampParams(input) {
  const params = { ...defaultParams(), ...input };
  const warnings = [];
  for (const [k, d] of Object.entries(PARAM_DEFS)) {
    let v = Number(params[k]);
    if (!Number.isFinite(v)) { v = d.def; warnings.push(`${d.label}不是有效数字，已恢复默认 ${d.def}`); }
    if (d.step === 1 || d.step === 2) v = Math.round(v);
    if (k === 'baysX' && v % 2 === 0) v += 1; // 面阔取奇数间，明间居中
    if (v < d.min) { warnings.push(`${d.label}最小是 ${d.min}，已按 ${d.min} 处理`); v = d.min; }
    if (v > d.max) { warnings.push(`${d.label}最大是 ${d.max}，已按 ${d.max} 处理`); v = d.max; }
    params[k] = v;
  }
  return { params, warnings };
}

// 模板说明：界面文字、材质、允许的穿插都写在这里，界面和检查都从这里读
export const META = {
  id: 'jiulou',
  name: ['汴京酒楼', 'Bianjing Restaurant Tower'], short: ['汴京酒楼', 'Bianjing Tower'], kind: ['宋 · 木构楼阁', 'Song timber tower'],
  slip: ['汴京酒楼图样', '东京 · 宋宣和年间'], filmTitle: '汴京酒楼', era: ['宣和', 'Xuanhe'], color: ['柱色', 'Column color'],
  reset: ['恢复默认形制', 'Reset to default'],
  note: ['史载樊楼宣和间“三层相高，五楼相向”，这里默认 6 层是演绎，可调回 3 层。柱网、铺作、腰檐、平座按宋式做法示意；门面彩楼欢门、“正店”“香醪”灯箱招牌依《东京梦华录》与《清明上河图》。',
    'The real Fan Tower was three storeys after its Xuanhe rebuild — six is artistic licence (set it back to 3 if you like). Columns, brackets, skirt roofs and balconies follow Song building practice loosely; the decorated gateway and lightbox signs come from the Dongjing Menghua Lu and the Qingming scroll.'],
  cer: ['开张', 'Grand opening'], cerBtn: ['举行开张仪式', 'Open for business'],
  cerDone: ['<b>开张大吉</b><span>彩楼欢门扎起，“正店”“香醪”灯箱亮起，酒旗高挂。</span>', '<b>Open for business</b><span>The gateway is dressed, the “Licensed house” and “Fine wine” signs are lit, and the banner flies.</span>'],
  cerFilm: ['开张', '正店香醪', 'Grand opening, Bianjing'],
  endLine: ['通高 {h} 米 · {floors} 层', 'A Song restaurant tower · {h} m · {floors} floors'],
  filmNote: ['分镜：宣纸图样 → 墨线化为工地 → 营造延时（夜里槅扇透灯）→ 落成环绕 → 开张（立招牌、升酒旗、放爆竹）→ 题字盖印落款。', 'Shots: ink drawing → becomes the site → time-lapse build (lamps glow at night) → orbit → opening (signs, banner, firecrackers) → seal and title.'],
  frontSouth: true,
  // 材质：color 为 'paint' 时跟随“柱色”；map 可选 brick / tile / stripe / lattice / rail；kind 用于估算用料
  materials: {
    column: { color: 'paint', kind: 'wood' }, innerColumn: { color: 'paint', kind: 'wood' }, rail: { color: 'paint', k: 0.9, map: 'rail', kind: 'wood', fill: 0.35 },
    gateBeam: { color: 'paint', kind: 'wood' }, gatePole: { color: '#6e2a1c', kind: 'wood' },
    plate: { color: '#5e2a1e', kind: 'wood' }, ring: { color: '#5e2a1e', kind: 'wood' }, beam: { color: '#5a3520', kind: 'wood' },
    plank: { color: '#8a6440', kind: 'wood' }, stairWood: { color: '#7d5535', kind: 'wood' },
    ludou: { color: '#2f6a62', kind: 'wood' }, huagong: { color: '#3f7d5c', kind: 'wood' }, linggong: { color: '#2c5a78', kind: 'wood' },
    panel: { color: '#ffffff', map: 'lattice', glow: true, kind: 'wood', fill: 0.35 },
    platform: { color: '#a39d92', map: 'brick', kind: 'stone' }, step: { color: '#958f84', map: 'brick', kind: 'stone' },
    eaveRoof: { color: '#ffffff', map: 'tile', rough: 0.8, kind: 'tile' }, roof: { color: '#ffffff', map: 'tile', rough: 0.8, kind: 'tile' },
    ridge: { color: '#3b3e43', kind: 'tile' }, chiwen: { color: '#3b3e43', kind: 'tile' },
    gateDeco: { color: '#ffffff', map: 'stripe', kind: 'wood', fill: 0.2 }, chazi: { color: '#ffffff', map: 'stripe', kind: 'wood', fill: 0.3 },
  },
  // 允许的穿插：斜檐、屋顶的包围盒会罩住下面的铺作、橑檐枋、梁头，实际不相交
  overlapAllowed: [[['eaveRoof', 'roof'], ['ludou', 'huagong', 'linggong', 'ring', 'beam', 'innerColumn']]],
};

export function generate(input) {
  const { params: P, warnings } = clampParams(input);
  const comps = [];
  const steps = [];
  let id = 0;
  const addStep = (title, desc) => { steps.push({ id: steps.length, title, desc }); return steps.length - 1; };
  const add = (step, type, x0, x1, y0, y1, z0, z1, shape = 'box', extra = {}) => {
    comps.push({ id: id++, step, type, shape, min: [x0, y0, z0], max: [x1, y1, z1], ...extra });
  };
  const n = P.floors;

  // 柱网：面阔明间稍宽，其余等宽
  const gridX = W => {
    const bx = P.baysX, mid = Math.floor(bx / 2);
    const widths = Array.from({ length: bx }, (_, k) => (k === mid ? 1.15 : 1));
    const s = W / widths.reduce((a, b) => a + b, 0);
    const xs = [-W / 2];
    widths.forEach(w => xs.push(xs[xs.length - 1] + w * s));
    return xs;
  };
  const gridZ = D => Array.from({ length: P.baysZ + 1 }, (_, k) => -D / 2 + (k * D) / P.baysZ);

  const W0 = P.bay * P.baysX * 1.03, D0 = P.bay * P.baysZ;
  const margin = 4.5;
  const PW = W0 + 2 * (P.eaveOut + margin), PD = D0 + 2 * (P.eaveOut + margin) + 3;
  const ph = P.plinthHeight;

  // 台基（夯土包石）+ 南面踏道
  let st = addStep('筑台基', '夯土筑台，外包条石。楼的柱子都立在台基上。');
  const lifts = Math.max(2, Math.round(ph / 0.4));
  for (let k = 0; k < lifts; k++) add(st, 'platform', -PW / 2, PW / 2, ph * k / lifts, ph * (k + 1) / lifts, -PD / 2, PD / 2);
  st = addStep('砌南面踏道', '台基南面砌石阶，正对正门。');
  const nS = Math.max(2, Math.round(ph / 0.18)), sw = Math.min(8, W0 * 0.4);
  for (let k = 0; k < nS; k++) add(st, 'step', -sw / 2, sw / 2, 0, ph - k * ph / nS, -PD / 2 - (k + 1) * 0.32, -PD / 2 - k * 0.32);

  // 构件尺寸（示意，按宋式比例）
  const r = 0.24;          // 柱半径
  const pp = 0.22;         // 普拍枋高
  const pbw = 0.42;        // 普拍枋宽
  const lud = 0.36, hg = 0.22, lg = 0.22, ring = 0.26; // 栌斗、华拱、令拱、橑檐枋高
  const bh = 0.34, pt = 0.08; // 梁高、楼板厚
  const ext = Math.max(0.2, r + 0.32 - P.setback); // 平座楼板挑出柱网外的宽度：收进少时多挑一些，留出走道
  const bw = 0.3;

  let y = ph;
  let W = W0, D = D0;
  let prev = null;
  let ceremony = null, gate = null, roofInfo = null;
  for (let i = 0; i < n; i++) {
    const L = i + 1, last = i === n - 1;
    const colH = i === 0 ? P.groundH : P.upperH;
    const xs = gridX(W), zs = gridZ(D);
    const fl = y;
    const colTop = fl + colH;
    const ppTop = colTop + pp;
    const brTop = ppTop + lud + hg + lg;        // 铺作顶
    const ringTop = brTop + ring;               // 橑檐枋顶 = 梁底
    const beamTop = ringTop + bh;
    const boardTop = beamTop + pt;              // 上层楼面

    // 楼梯规划（东端一间，南起向北），楼板在梯口处留洞
    let stair = null;
    if (!last) {
      const x0 = xs[xs.length - 2] + 0.34, x1 = W / 2 - Math.max(P.setback + r + 0.12, 0.85); // 让开上层檐柱和山面铺作的华拱
      const H = boardTop - fl, avail = D - 1.2;
      let nst = Math.max(6, Math.round(H / 0.19)), tr = 0.27;
      // 进深不够就做陡一些（宋式胡梯本来就陡）
      if (nst * tr > avail) { tr = Math.max(0.18, avail / nst); if (nst * tr > avail) nst = Math.floor(avail / tr); }
      const rs = H / nst;
      const zStart = -D / 2 + 0.45;
      const slots = Array.from({ length: nst }, (_, k) => [x0, x1, zStart + (k - 1) * tr, zStart + (k + 1) * tr]);
      slots[0][2] = zStart;
      const head = slots.filter((_, k) => fl + (k + 1) * rs > boardTop - pt - 2.1);
      stair = { slots, rs, nst, head, x0, x1 };
    }

    // ① 立柱：檐柱一圈 + 内柱（金柱）
    st = addStep(`立第${L}层柱`, L === 1
      ? `在台基上按柱网立柱：面阔 ${P.baysX} 间、进深 ${P.baysZ} 间。外圈是檐柱，里面一圈内柱稍高，用来托楼面大梁。`
      : `第${L}层柱子立在下层的平座楼面上，四面比下层各收进 ${P.setback} 米（叉柱造）。`);
    for (const x of xs) for (const z of [zs[0], zs[zs.length - 1]]) add(st, 'column', x - r, x + r, fl, colTop, z - r, z + r, 'cyl');
    for (let k = 1; k < zs.length - 1; k++) for (const x of [xs[0], xs[xs.length - 1]]) add(st, 'column', x - r, x + r, fl, colTop, zs[k] - r, zs[k] + r, 'cyl');
    if (zs.length > 2) for (let k = 1; k < xs.length - 1; k++) for (const z of new Set([zs[1], zs[zs.length - 2]])) add(st, 'innerColumn', xs[k] - r, xs[k] + r, fl, ringTop, z - r, z + r, 'cyl');

    // ② 普拍枋 + 铺作（斗拱）+ 橑檐枋
    st = addStep(`第${L}层普拍枋与铺作`, '柱头上平放普拍枋连成一圈，枋上安铺作（斗拱）：栌斗、华拱向内外挑出、令拱横承，最上架橑檐枋。斗拱把屋檐和楼面的重量分散到柱上。');
    const plate = (y0, h, half) => {
      add(st, 'plate', -W / 2 - half, W / 2 + half, y0, y0 + h, D / 2 - half, D / 2 + half);
      add(st, 'plate', -W / 2 - half, W / 2 + half, y0, y0 + h, -D / 2 - half, -D / 2 + half);
      add(st, 'plate', W / 2 - half, W / 2 + half, y0, y0 + h, -D / 2 + half, D / 2 - half);
      add(st, 'plate', -W / 2 - half, -W / 2 + half, y0, y0 + h, -D / 2 + half, D / 2 - half);
    };
    plate(colTop, pp, pbw / 2);
    // 柱头铺作 + 补间铺作：位置
    const sets = [];
    // 正面、背面：每根柱头一朵，柱间一朵补间；山面：两端已有转角铺作，只补中间
    const addSide = (arr, cst, along, skipEnds) => {
      for (let k = 0; k < arr.length; k++) {
        const end = k === 0 || k === arr.length - 1;
        if (!(skipEnds && end)) sets.push({ x: along === 'x' ? arr[k] : cst, z: along === 'x' ? cst : arr[k], along, corner: end && !skipEnds });
        if (k < arr.length - 1) { const m = (arr[k] + arr[k + 1]) / 2; sets.push({ x: along === 'x' ? m : cst, z: along === 'x' ? cst : m, along, corner: false }); }
      }
    };
    addSide(xs, -D / 2, 'x', false); addSide(xs, D / 2, 'x', false);
    addSide(zs, -W / 2, 'z', true); addSide(zs, W / 2, 'z', true);
    const gaps = [...xs.slice(1).map((x, k) => x - xs[k]), ...zs.slice(1).map((z, k) => z - zs[k])];
    const out = 0.75, tw = 0.16, lgLen = Math.min(1.3, Math.min(...gaps) / 2 * 0.85); // 令拱不能和相邻一朵碰上
    for (const s2 of sets) {
      const y1 = ppTop, y2 = y1 + lud, y3 = y2 + hg, y4 = y3 + lg;
      add(st, 'ludou', s2.x - 0.25, s2.x + 0.25, y1, y2, s2.z - 0.25, s2.z + 0.25);
      if (s2.corner) {
        // 转角铺作：两向华拱分两层，不相交
        const sx = Math.sign(s2.x), sz = Math.sign(s2.z);
        add(st, 'huagong', s2.x - tw / 2, s2.x + tw / 2, y2, y3, Math.min(s2.z, s2.z + sz * out) - (sz < 0 ? 0 : out * 0) , Math.max(s2.z, s2.z + sz * out));
        add(st, 'huagong', Math.min(s2.x, s2.x + sx * out), Math.max(s2.x, s2.x + sx * out), y3, y4, s2.z - tw / 2, s2.z + tw / 2);
      } else if (s2.along === 'x') {
        add(st, 'huagong', s2.x - tw / 2, s2.x + tw / 2, y2, y3, s2.z - out, s2.z + out);
        add(st, 'linggong', s2.x - lgLen / 2, s2.x + lgLen / 2, y3, y4, s2.z - tw / 2, s2.z + tw / 2);
      } else {
        add(st, 'huagong', s2.x - out, s2.x + out, y2, y3, s2.z - tw / 2, s2.z + tw / 2);
        add(st, 'linggong', s2.x - tw / 2, s2.x + tw / 2, y3, y4, s2.z - lgLen / 2, s2.z + lgLen / 2);
      }
    }
    // 橑檐枋：一圈，压在令拱上
    add(st, 'ring', -W / 2 - 0.2, W / 2 + 0.2, brTop, ringTop, D / 2 - 0.2, D / 2 + 0.2);
    add(st, 'ring', -W / 2 - 0.2, W / 2 + 0.2, brTop, ringTop, -D / 2 - 0.2, -D / 2 + 0.2);
    add(st, 'ring', W / 2 - 0.2, W / 2 + 0.2, brTop, ringTop, -D / 2 + 0.2, D / 2 - 0.2);
    add(st, 'ring', -W / 2 - 0.2, -W / 2 + 0.2, brTop, ringTop, -D / 2 + 0.2, D / 2 - 0.2);

    // ③ 梁栿 + 楼板（顶层为天花梁）
    st = addStep(last ? `第${L}层梁架` : `第${L}层梁栿与楼板`, last
      ? '顶层架梁，梁上立屋架，准备盖顶。'
      : '南北向架大梁，两端压在橑檐枋上，中间由内柱托住；梁上满铺楼板，就是上一层的地面，也是外面一圈的平座。');
    for (const x of xs) {
      const xc = Math.max(-W / 2 + bw / 2, Math.min(W / 2 - bw / 2, x));
      add(st, 'beam', xc - bw / 2, xc + bw / 2, ringTop, beamTop, -D / 2 - 0.2, D / 2 + 0.2);
    }
    if (!last) {
      const zb = [];
      const nB = Math.max(4, Math.round((D + 2 * ext) / 0.9));
      for (let k = 0; k <= nB; k++) zb.push(-D / 2 - ext + (k * (D + 2 * ext)) / nB);
      for (let k = 0; k < nB; k++) {
        const z0 = zb[k], z1 = zb[k + 1];
        let pieces = [[-W / 2 - ext, W / 2 + ext]];
        for (const f of stair.head) {
          if (!(f[3] > z0 + 1e-6 && f[2] < z1 - 1e-6)) continue;
          pieces = pieces.flatMap(([a, b]) => (f[1] <= a || f[0] >= b ? [[a, b]]
            : [[a, Math.max(a, f[0] - 0.05)], [Math.min(b, f[1] + 0.05), b]].filter(([u, v]) => v - u > 0.05)));
        }
        for (const [a, b] of pieces) add(st, 'plank', a, b, beamTop, boardTop, z0, z1);
      }
    }

    // ④ 腰檐（非顶层）：椽望瓦一圈，压在铺作和橑檐枋上
    if (!last) {
      st = addStep(`第${L}层腰檐`, '铺作外挑承托檐椽，椽上铺望板、盖瓦，围成一圈腰檐。檐口压低、往外挑，给下层挡雨遮阳。');
      const o = P.eaveOut, e = 0.2, drop = 0.9;
      const lo = ringTop - drop, hi = beamTop;
      const restY = ringTop;
      add(st, 'eaveRoof', -W / 2 - o, W / 2 + o, lo, hi, -D / 2 - o, -D / 2 + e, 'slope', { slope: '-z', rest: restY });
      add(st, 'eaveRoof', -W / 2 - o, W / 2 + o, lo, hi, D / 2 - e, D / 2 + o, 'slope', { slope: '+z', rest: restY });
      add(st, 'eaveRoof', W / 2 - e, W / 2 + o, lo, hi, -D / 2 + e, D / 2 - e, 'slope', { slope: '+x', rest: restY });
      add(st, 'eaveRoof', -W / 2 - o, -W / 2 + e, lo, hi, -D / 2 + e, D / 2 - e, 'slope', { slope: '-x', rest: restY });
    }

    // ⑤ 槅扇门窗（每层外圈柱间）；首层南面明间开门
    st = addStep(`第${L}层槅扇`, L === 1 ? '柱间装槅扇门窗，糊纸透光；南面明间敞开作正门，挂绯绿帘幕。' : `第${L}层四面装槅扇，夜里点灯，“灯烛晃耀”。`);
    const pT = 0.08, pTop = colTop - 0.02;
    const mid = Math.floor((xs.length - 1) / 2);
    for (const zc of [-D / 2, D / 2]) for (let k = 0; k < xs.length - 1; k++) {
      if (i === 0 && zc < 0 && k === mid) continue;
      add(st, 'panel', xs[k] + r + 0.02, xs[k + 1] - r - 0.02, fl, pTop, zc - pT / 2, zc + pT / 2);
    }
    for (const xc of [-W / 2, W / 2]) for (let k = 0; k < zs.length - 1; k++) {
      add(st, 'panel', xc - pT / 2, xc + pT / 2, fl, pTop, zs[k] + r + 0.02, zs[k + 1] - r - 0.02);
    }

    // ⑥ 平座勾栏（在楼板外圈，即下一层收进后露出的回廊）
    if (!last) {
      st = addStep(`第${L + 1}层平座勾栏`, '楼板外圈留作平座回廊，沿边立勾栏，酒客可以凭栏远眺。');
      const rh = 1.0, rt = 0.12, e = W / 2 + ext, f = D / 2 + ext;
      add(st, 'rail', -e, e, boardTop, boardTop + rh, -f, -f + rt);
      add(st, 'rail', -e, e, boardTop, boardTop + rh, f - rt, f);
      add(st, 'rail', e - rt, e, boardTop, boardTop + rh, -f + rt, f - rt);
      add(st, 'rail', -e, -e + rt, boardTop, boardTop + rh, -f + rt, f - rt);
    }

    // ⑦ 楼梯
    if (stair) {
      st = addStep(`第${L}层楼梯`, `东侧一间架木楼梯，由南向北登上，共 ${stair.nst} 级；上层楼板在梯口留洞。`);
      stair.slots.forEach((f, k) => add(st, 'stairWood', f[0], f[1], fl + k * stair.rs, fl + (k + 1) * stair.rs, f[2], f[3]));
    }

    // ⑧ 顶层屋顶：四坡顶 + 正脊 + 鸱吻
    if (last) {
      st = addStep('盖顶', '顶层梁架上架椽、铺望板、盖筒瓦，做成四坡屋顶；正脊两端安鸱吻。');
      const o = P.eaveOut + 0.2, drop = 1.0;
      const lo = ringTop - drop, rh2 = Math.max(3, D * 0.42), hi = beamTop + rh2;
      const ridgeHalf = Math.max(0.5, (W - D) / 2 + 0.6);
      add(st, 'roof', -W / 2 - o, W / 2 + o, lo, hi, -D / 2 - o, D / 2 + o, 'hip', { rest: ringTop, ridgeHalf });
      add(st, 'ridge', -ridgeHalf - 0.2, ridgeHalf + 0.2, hi, hi + 0.5, -0.25, 0.25);
      for (const sx of [-1, 1]) { const a = sx * (ridgeHalf - 0.4), b = sx * (ridgeHalf + 0.2); add(st, 'chiwen', Math.min(a, b), Math.max(a, b), hi + 0.5, hi + 1.6, -0.22, 0.22); }
      roofInfo = { top: hi + 1.6, lo };
      y = hi + 1.6;
    } else {
      y = boardTop;
    }
    if (i === 0) {
      // 记下首层门面位置，供彩楼欢门、招牌、望竿使用
      gate = { zFront: -D / 2 - P.eaveOut - 0.6, doorL: xs[mid], doorR: xs[mid + 1], fl, colTop };
    }
    prev = { W, D };
    W -= 2 * P.setback; D -= 2 * P.setback;
  }

  // 彩楼欢门：门前用杆子扎起的彩楼（红绿杈子、彩画）
  st = addStep('扎彩楼欢门', '正门前用木杆扎起彩楼欢门，挂红绿杈子、绯绿帘幕——汴京酒店的门面招牌。');
  const gx0 = gate.doorL - 0.8, gx1 = gate.doorR + 0.8, gz = gate.zFront, gH = Math.min(gate.colTop - gate.fl + 1.2, 6.5);
  const pole = 0.16;
  for (const x of [gx0, gx1]) for (const z of [gz, gz - 1.2]) add(st, 'gatePole', x - pole / 2, x + pole / 2, ph, ph + gH, z - pole / 2, z + pole / 2);
  add(st, 'gateBeam', gx0 - 0.3, gx1 + 0.3, ph + gH, ph + gH + 0.18, gz - 1.2 - 0.12, gz + 0.12);
  // 彩楼：横梁上层层扎起的三角彩架
  for (let k = 0; k < 3; k++) {
    const w2 = (gx1 - gx0) * (1 - k * 0.28), y0 = ph + gH + 0.18 + k * 0.55;
    add(st, 'gateDeco', -w2 / 2 + (gx0 + gx1) / 2, w2 / 2 + (gx0 + gx1) / 2, y0, y0 + 0.55, gz - 1.0 + k * 0.15, gz - 0.2 - k * 0.15);
  }
  // 红绿杈子：门前两排拒马式栏子
  for (const x of [gx0 - 1.6, gx1 + 0.4]) add(st, 'chazi', x, x + 1.2, ph, ph + 0.9, gz - 2.4, gz - 2.2);

  // 望竿：门东侧竖高竿，开张时升起酒旗
  st = addStep('立望竿', '门东侧竖一根高竿，开张时把酒旗（望子）升上去，远远就能看见。');
  const poleX = gx0 - 2.4, poleZ = gz - 1.6, poleH = Math.min(14, gH + 7);
  add(st, 'gatePole', poleX - 0.11, poleX + 0.11, ph, ph + poleH, poleZ - 0.11, poleZ + 0.11);

  // 开张：两块灯箱招牌“正店”“香醪”立在门前，酒旗升上望竿
  const signW = 0.8, signH = 2.4, signD = 0.6;
  ceremony = {
    kind: 'opening',
    items: [
      { kind: 'sign', title: '正店', cx: gx1 + 1.6, cy: ph + signH / 2, cz: gz - 2.9, w: signW, h: signH, d: signD, from: [0, 0, -3] },
      { kind: 'sign', title: '香醪', cx: gx1 + 2.8, cy: ph + signH / 2, cz: gz - 2.9, w: signW, h: signH, d: signD, from: [0, 0, -3] },
      { kind: 'banner', title: '酒', cx: poleX - 0.11 - 0.9, cy: ph + poleH - 2.4, cz: poleZ, w: 1.6, h: 3.6, d: 0.04, from: [0, -(poleH - 4), 0] },
    ],
    anchorY: ph + gH + 2,
    center: [(gx0 + gx1) / 2, ph, gz - 2],
    poleTop: ph + poleH,
  };

  const timing = schedule(comps, steps);
  return {
    meta: META,
    params: P,
    timing,
    plaque: ceremony,
    chains: [],
    finialStep: steps.length - 1,
    warnings,
    steps,
    components: comps,
    stats: { totalHeight: y, count: comps.length, plinthW: PW, plinthD: PD, halfX: W0 / 2 + P.eaveOut, halfZ: D0 / 2 + P.eaveOut },
  };
}
