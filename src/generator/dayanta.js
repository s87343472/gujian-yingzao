// 大雁塔生成器：参数 → 构件清单。纯函数，不依赖 three.js。
// 坐标：y 向上，+z 为北，+x 为西（右手系：面朝北时东在右手边 = -x）。单位：米。

export const META = {
  id: 'dayanta',
  name: ['大雁塔', 'Giant Wild Goose Pagoda'], short: ['大雁塔', 'Wild Goose Pagoda'], kind: ['唐 · 砖塔', 'Tang brick pagoda'],
  slip: ['大雁塔图样', '慈恩寺 · 唐永徽三年'], filmTitle: '大雁塔', era: ['永徽', 'Yonghui'], color: ['砖色', 'Brick color'],
  reset: ['恢复实测体量', 'Reset to measured size'],
  note: ['体量（层数、底边、塔基、塔刹、通高）取自实测；各层高度、顶层宽、墙厚、开间等细部为推测。', 'Overall size and floor heights come from surveys; some details (upper core rooms, post count, stele size) are estimates — see data/dayanta.md.'],
  cer: ['立碑', 'Raising the steles'], cerBtn: ['举行立碑仪式', 'Raise the steles'],
  cerDone: ['<b>礼成</b><span>两通圣教序碑已立于南门东西两龛。</span>', '<b>Done</b><span>The two Preface steles stand in the niches either side of the south gate.</span>'],
  cerFilm: ['立碑', '雁塔圣教序', 'Raising the Tang steles, 653'],
  endLine: ['通高 {h} 米 · {floors} 层 · 248 阶', 'Giant Wild Goose Pagoda · {h} m · {floors} floors · 248 steps'],
  filmNote: ['分镜：宣纸图样 → 墨线化为工地 → 营造延时（含日升日落、工期与高度）→ 落成环绕 → 立碑 → 题字盖印落款。', 'Shots: ink drawing → becomes the site → time-lapse build (day and night, schedule, height) → orbit → steles → seal and title.'],
  frontSouth: false,
  // 大雁塔的砖、木材质由界面内置（砖色可调），这里不另列
  overlapAllowed: [[['beam'], ['eaveIn', 'eaveOut']]],
};

export const PARAM_DEFS = {
  floors:       { label: '层数',       min: 1,   max: 13,  step: 1,    def: 7 },
  baseWidth:    { label: '底层边长',   min: 10,  max: 40,  step: 0.5,  def: 25.5, unit: '米' },
  taper:        { label: '收分',       min: 0.4, max: 1,   step: 0.01, def: 0.7,  hint: '顶层边长 ÷ 底层边长' },
  bodyHeight:   { label: '塔身高',     min: 5,   max: 120,  step: 0.5,  def: 55.45, unit: '米', hint: '台基以上到攒尖顶（不含塔刹）' },
  eaveOut:      { label: '出檐',       min: 0.4, max: 2.5, step: 0.05, def: 1.2,  unit: '米' },
  eaveCourses:  { label: '叠涩层数',   min: 3,   max: 10,  step: 1,    def: 6 },
  plinthHeight: { label: '台基高',     min: 1,   max: 8,   step: 0.1,  def: 4.2,  unit: '米' },
  finialHeight: { label: '塔刹高',     min: 2,   max: 10,  step: 0.1,  def: 4.87, unit: '米' },
};

export function defaultParams() {
  const p = {};
  for (const [k, d] of Object.entries(PARAM_DEFS)) p[k] = d.def;
  p.brickColor = '#c2b49a';
  return p;
}

// 规则 2：超出范围按边界处理，并返回提示
export function clampParams(input) {
  const params = { ...defaultParams(), ...input };
  const warnings = [];
  for (const [k, d] of Object.entries(PARAM_DEFS)) {
    let v = Number(params[k]);
    if (!Number.isFinite(v)) { v = d.def; warnings.push(`${d.label}不是有效数字，已恢复默认 ${d.def}`); }
    if (d.step === 1) v = Math.round(v);
    if (v < d.min) { warnings.push(`${d.label}最小是 ${d.min}，已按 ${d.min} 处理`); v = d.min; }
    if (v > d.max) { warnings.push(`${d.label}最大是 ${d.max}，已按 ${d.max} 处理`); v = d.max; }
    params[k] = v;
  }
  return { params, warnings };
}

function bays(i, n) {
  // 一、二层九间，三、四层七间，五层以上五间（按层数比例推广）
  const f = n <= 1 ? 0 : i / (n - 1);
  if (f < 0.25) return 9;
  if (f < 0.55) return 7;
  return 5;
}

export function generate(input) {
  const { params: P, warnings } = clampParams(input);
  const comps = [];
  const steps = [];
  let id = 0;

  const addStep = (title, desc) => { steps.push({ id: steps.length, title, desc }); return steps.length - 1; };
  // 用最小/最大坐标添加一个构件
  const add = (step, type, x0, x1, y0, y1, z0, z1, shape = 'box') => {
    comps.push({
      id: id++, step, type, shape,
      min: [x0, y0, z0], max: [x1, y1, z1],
    });
  };

  // 回字形一圈：外半宽 o、内半宽 i（i≈0 时为实心）
  const ring = (step, type, o, i, y0, y1) => {
    if (i <= 0.01) return add(step, type, -o, o, y0, y1, -o, o);
    add(step, type, -o, o, y0, y1, i, o);
    add(step, type, -o, o, y0, y1, -o, -i);
    add(step, type, i, o, y0, y1, -i, i);
    add(step, type, -o, -i, y0, y1, -i, i);
  };
  const n = P.floors;
  const s = P.baseWidth / 25.5; // 尺度系数
  if (P.bodyHeight < n * 3.5) {
    warnings.push(`${n} 层至少需要 ${n * 3.5} 米塔身高，已按 ${n * 3.5} 米处理`);
    P.bodyHeight = n * 3.5;
  }

  // 台基
  const plinthW = Math.max(P.baseWidth * 1.79, P.baseWidth + 6); // 东西 45.7 / 25.5 ≈ 1.79
  const plinthD = Math.max(P.baseWidth * 1.91, P.baseWidth + 6); // 南北 48.7 / 25.5 ≈ 1.91
  const ph = P.plinthHeight;
  let st = addStep('夯筑台基', '分层夯筑方形台基，夯实一层再筑上一层，外面包砖。整座塔都立在它上面。');
  const plinthLifts = Math.max(2, Math.round(ph / 0.7));
  for (let k = 0; k < plinthLifts; k++) {
    add(st, 'plinth', -plinthW / 2, plinthW / 2, ph * k / plinthLifts, ph * (k + 1) / plinthLifts, -plinthD / 2, plinthD / 2);
  }

  // 南面踏道
  st = addStep('砌南面踏道', '在台基南侧砌出台阶，供人登台入塔。');
  const rise = 0.3;
  const nSteps = Math.max(2, Math.round(ph / rise));
  const realRise = ph / nSteps;
  const tread = 0.4;
  const stairW = Math.min(8 * s, plinthW * 0.3);
  for (let k = 0; k < nSteps; k++) {
    // k=0 紧贴台基、最高；越往外越矮。每级从地面砌起
    const h = ph - k * realRise;
    const z1 = -plinthD / 2 - k * tread;
    add(st, 'stair', -stairW / 2, stairW / 2, 0, h, z1 - tread, z1);
  }

  // 各层高度：7 层时按实测层高（王南《规矩方圆 浮图万千》：10.36/7.37/7.15/6.65/6.7/6.4/5.2 米），
  // 塔顶平砖攒尖取 通高 64.517 − 台基 4.2 − 七层合计 49.83 − 塔刹 4.87 ≈ 5.62 米
  const MEASURED = [10.36, 7.37, 7.15, 6.65, 6.7, 6.4, 5.2], ROOF = 5.62;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const weights = n === 7 ? MEASURED.slice()
    : Array.from({ length: n }, (_, i) => i === 0 ? 10.36 : 7.37 - (7.37 - 5.2) * (n <= 2 ? 0 : (i - 1) / (n - 2)));
  const roofH = P.bodyHeight * ROOF / (sum(MEASURED) + ROOF);
  const floorH = weights.map(w => (P.bodyHeight - roofH) * w / sum(weights));
  const kOut = P.eaveCourses;
  const kIn = Math.max(2, Math.ceil(kOut * 0.6));
  const minH = Math.min(...floorH);
  const c = Math.min(0.3 * s, (minH * 0.3) / (kOut + kIn + 1)); // 每层砖叠涩厚度

  // 木梯级数：7 层时六跑合计 248 阶（维基百科），按各层层高分配；其他层数按每级约 0.18 米
  const climbs = floorH.slice(0, n - 1);
  let stairN;
  if (n === 7) {
    const riser = sum(climbs) / 248;
    const raw = climbs.map(h => h / riser);
    stairN = raw.map(Math.floor);
    let rest = 248 - sum(stairN);
    raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => stairN[i]++);
  } else stairN = climbs.map(h => Math.max(4, Math.round(h / 0.18)));

  const widthAt = i => P.baseWidth * (1 - (1 - P.taper) * (n <= 1 ? 0 : i / (n - 1)));

  let y = ph;
  let lastTopWidth = 0;
  let plaque = null;
  let prevHead = [];
  let roofBase = null;
  for (let i = 0; i < n; i++) {
    const w = widthAt(i);
    const ws = w / 25.5;
    const p = Math.max(0.12, 0.28 * ws);       // 壁柱、阑额外凸
    const pw = Math.max(0.25, 0.55 * ws);      // 壁柱宽
    const bandH = Math.max(0.2, 0.45 * ws);    // 阑额高
    // 塔心室：底层边长约 6.8 米（伯施曼测绘），上层按边长等比收小；其余是厚墙
    const r = Math.max(1.6, Math.min(3.4 * ws, w / 2 - 1));
    const t = w / 2 - r;
    const b = bays(i, n);
    const last = i === n - 1;
    const eaveH = last ? (kOut + 2) * c : (kOut + kIn) * c;
    const wallH = floorH[i] - eaveH - c;
    const doorW = Math.min(1.8 * ws, 0.75 * (w - pw) / b);  // 券洞宽约 1.8 米
    const doorH = Math.min(wallH * 0.6, 5 * ws + 1);
    const L = i + 1;

    const fl = y; // 本层室内地面：底层是台基面，其上各层是下层楼板面
    const inner = r;
    const yt0 = fl + c + wallH;
    const pt = Math.min(0.08, c * 0.4);
    const bear = Math.min(t * 0.5, 1.2);
    const Y = last ? yt0 + (kOut + 2) * c : yt0 + (kOut + kIn) * c; // 本层天花板面（= 上层楼面）
    const sw = Math.min(0.9, r * 0.3), q = r - sw, pw3 = Math.min(0.36, q * 0.25), bw = pw3;
    let stair = null;
    if (!last) {
      const nst = stairN[i], H = Y - fl, rs = H / nst;
      const m = Math.max(2, Math.floor(2 * q / 0.26)), tr = 2 * q / m;
      const loop = [];
      const seg = (axis, start, dir, band) => { for (let j = 0; j < m; j++) {
        const a = start + dir * (j - 1) * tr, b2 = start + dir * (j + 2) * tr;
        loop.push(axis === 'z' ? [band[0], band[1], Math.min(a, b2), Math.max(a, b2)] : [Math.min(a, b2), Math.max(a, b2), band[0], band[1]]);
      } };
      seg('z', -q, 1, [-r, -q]); loop.push([-r, -q, q, r]);
      seg('x', -q, 1, [q, r]);  loop.push([q, r, q, r]);
      seg('z', q, -1, [q, r]);  loop.push([q, r, -r, -q]);
      seg('x', q, -1, [-r, -q]); loop.push([-r, -q, -r, -q]);
      const Lp = loop.length;
      const build = end => Array.from({ length: nst }, (_, k) => loop[(((end - (nst - 1) + k) % Lp) + Lp) % Lp]);
      const hit = (f, g) => Math.min(f[1], g[1]) - Math.max(f[0], g[0]) > 1e-4 && Math.min(f[3], g[3]) - Math.max(f[2], g[2]) > 1e-4;
      let slots = build(m - 1);
      if (prevHead.some(g => hit(slots[0], g))) {
        const alt = build(3 * m + 1);
        if (!prevHead.some(g => hit(alt[0], g))) slots = alt;
      }
      const head = slots.map((f, k) => fl + (k + 1) * rs > Y - pt - 2.2 ? f : null).filter(Boolean);
      stair = { nst, rs, slots, head };
      prevHead = head;
    }
    // 先立木构架：塔心室里立木柱、架木梁、铺楼板。木构架当骨架，也当脚手架，砖墙随后把它包进去
    st = addStep(`立第${L}层木构架`, L === 1
      ? '先在塔心室里立起木柱，柱顶架木梁、铺楼板。木构架既是塔的骨架，也是砌墙时的脚手架，随后砖墙会把它包在里面。'
      : `接着往上立第${L}层木柱、架梁、铺板，木构架始终比砖墙先行一步。`);
    FRAME(Y - 2 * c);
    st = addStep(`砌第${L}层塔身`, L === 1
      ? '先铺平座砖，再一皮一皮往上砌墙。墙极厚，只在正中留出约 6.8 米见方的塔心室，四面各开一条约 1.8 米宽的券洞通向外面。壁柱和墙同时砌出。'
      : `第${L}层边长收小，照样一皮一皮往上砌，四面留券洞，壁柱把每面分成 ${b} 间。`);
    ring(st, 'floorCourse', w / 2 + p, inner, y, y + c);
    const yb = y + c;
    const yt = yb + wallH; // = yt0
    const yd = yb + doorH;
    const pilTop = yt - bandH;
    const nl = Math.max(4, Math.round(wallH / 1.5));
    const cuts = [];
    for (let k = 1; k < nl; k++) cuts.push(yb + wallH * k / nl);
    const split = (type, x0, x1, y0, y1, z0, z1, shape = 'box') => {
      const ys = [y0, ...cuts.filter(v => v > y0 + 1e-6 && v < y1 - 1e-6), y1];
      for (let k = 0; k < ys.length - 1; k++) add(st, type, x0, x1, ys[k], ys[k + 1], z0, z1, shape);
    };
    for (const sgn of [1, -1]) {
      const za = sgn > 0 ? w / 2 - t : -w / 2;
      const zb = sgn > 0 ? w / 2 : -w / 2 + t;
      split('wall', -w / 2, -doorW / 2, yb, yd, za, zb);
      split('wall', doorW / 2, w / 2, yb, yd, za, zb);
      split('wallTop', -w / 2, w / 2, yd, yt, za, zb);
    }
    for (const sgn of [1, -1]) {
      const xa = sgn > 0 ? w / 2 - t : -w / 2;
      const xb = sgn > 0 ? w / 2 : -w / 2 + t;
      split('wall', xa, xb, yb, yd, -w / 2 + t, -doorW / 2);
      split('wall', xa, xb, yb, yd, doorW / 2, w / 2 - t);
      split('wallTop', xa, xb, yd, yt, -w / 2 + t, w / 2 - t);
    }
    for (let k = 0; k <= b; k++) {
      const pos = -w / 2 + pw / 2 + k * (w - pw) / b;
      for (const sgn of [1, -1]) {
        const za = sgn > 0 ? w / 2 : -w / 2 - p;
        split('pilaster', pos - pw / 2, pos + pw / 2, yb, pilTop, za, za + p);
      }
      if (k > 0 && k < b) {
        for (const sgn of [1, -1]) {
          const xa = sgn > 0 ? w / 2 : -w / 2 - p;
          split('pilaster', xa, xa + p, yb, pilTop, pos - pw / 2, pos + pw / 2);
        }
      }
    }
    if (i === 0) {
      // 南门东西两侧碑龛：西龛《大唐三藏圣教序》，东龛《述三藏圣教序记》（永徽四年褚遂良书）
      // 碑的尺寸没有查到测量值，按约 1 米宽、3.2 米高、0.3 米厚估计
      const sw2 = Math.min(1.0 * ws + 0.1, 1.1), sh = Math.min(3.2 * ws + 0.2, doorH * 0.9), sd = 0.3;
      const z = -w / 2 - p - 0.1 - sd / 2;
      const gap = doorW / 2 + 0.9 * ws + sw2 / 2;
      plaque = { steles: [
        { side: 'west', title: '大唐三藏聖教序', cx: gap, cy: fl + sh / 2, cz: z, w: sw2, h: sh, d: sd },
        { side: 'east', title: '述三藏聖教序記', cx: -gap, cy: fl + sh / 2, cz: z, w: sw2, h: sh, d: sd },
      ], anchorY: yd + 0.5 };
    }
    for (const sgn of [1, -1]) {
      const za = sgn > 0 ? w / 2 : -w / 2 - p;
      add(st, 'band', -w / 2, w / 2, pilTop, yt, za, za + p);
      const xa = sgn > 0 ? w / 2 : -w / 2 - p;
      add(st, 'band', xa, xa + p, pilTop, yt, -w / 2, w / 2);
    }

    // ---- 出檐、木构 ----
    st = addStep(last ? `第${L}层出檐与攒尖收顶` : `第${L}层叠涩出檐、包砌梁头`, last
      ? '出檐后把天花梁头砌进墙里，再用平砖一层层往里收，攒尖封顶。'
      : '砖叠涩沿墙一圈层层外挑成檐，再层层收回；木梁的梁头同时被砌进砖里，木构架和砖墙从此连成一体。');
    let yy = yt;
    const wMax = w + 2 * p + 2 * P.eaveOut;
    for (let j = 1; j <= kOut; j++) {
      const ww = w + 2 * p + 2 * P.eaveOut * (j / kOut);
      ring(st, 'eaveOut', ww / 2, inner, yy, yy + c);
      yy += c;
    }
    const target = last ? w * 0.45 : widthAt(i + 1) + 2 * Math.max(0.12, 0.28 * widthAt(i + 1) / 25.5);
    const inW = j => wMax - (wMax - target) * j / (kIn + 1);
    function FRAME(yb0) {
      // 木梁位置：南北向，两根靠塔心中间区的边，中间按 1.6 米左右再加
      const xs = [-q, q - bw];
      const nMid = Math.max(0, Math.round((2 * q - 2 * bw) / 1.6) - 1);
      for (let k = 1; k <= nMid; k++) xs.push(-q + bw + k * (2 * q - 3 * bw) / (nMid + 1));
      // 木柱：每根梁两端各一根，立在中间区南北两边，梯道在柱子外圈绕行
      for (const x of xs) for (const z0 of [-q, q - pw3]) add(st, 'post', x, x + pw3, fl, yb0, z0, z0 + pw3);
      // 木梁：南北向，两根压在柱上，中间按 1.6 米左右再加；梁头砌进南北墙
      for (const x of xs) add(st, 'beam', x, x + bw, yb0, yb0 + 2 * c - pt, -inner - bear, inner + bear);
      // 木楼板：东西向板条；梯口处（净空不足 2.2 米的梯段上方）留洞
      // 板条按“南梯带 / 中间 / 北梯带”分开铺，梯口只截梯带上的板，不影响中间托柱的楼面
      const ns = Math.max(1, Math.round(2 * q / 1.0));
      const zs2 = [-inner, ...Array.from({ length: ns + 1 }, (_, k) => -q + k * 2 * q / ns), inner];
      for (let k = 0; k < zs2.length - 1; k++) {
        const z0 = zs2[k], z1 = zs2[k + 1];
        if (z1 - z0 < 1e-6) continue;
        let pieces = [[-inner, inner]];
        for (const f of (stair ? stair.head : [])) {
          if (!(f[3] > z0 + 1e-6 && f[2] < z1 - 1e-6)) continue;
          pieces = pieces.flatMap(([a, b2]) => {
            if (f[1] <= a || f[0] >= b2) return [[a, b2]];
            return [[a, Math.max(a, f[0])], [Math.min(b2, f[1]), b2]].filter(([u, v]) => v - u > 0.05);
          });
        }
        for (const [a, b2] of pieces) {
          if (!xs.some(x => x < b2 - 1e-6 && x + bw > a + 1e-6)) continue; // 没有梁托着的碎板不铺
          add(st, 'plank', a, b2, yb0 + 2 * c - pt, yb0 + 2 * c, z0, z1);
        }
      }
    }
    if (!last) {
      for (let j = 1; j <= kIn; j++) {
        ring(st, 'eaveIn', inW(j) / 2, inner, yy, yy + c);
        yy += c;
      }
    } else {
      for (let j = 1; j <= 2; j++) { ring(st, 'eaveIn', inW(j) / 2, inner, yy, yy + c); yy += c; }
      // 平砖攒尖：实心砖层逐层收小，压在天花板和砖圈上
      const W0 = inW(2), W1 = Math.max(1.2, Math.min(3.2 * s + 0.6, W0 * 0.3));
      roofBase = { y: yy, half: W0 / 2 };
      const nr = Math.max(3, Math.round(roofH / c)), hc = roofH / nr;
      for (let j = 1; j <= nr; j++) {
        const ww = W0 - (W0 - W1) * j / nr;
        add(st, 'roof', -ww / 2, ww / 2, yy, yy + hc, -ww / 2, ww / 2);
        yy += hc;
      }
      lastTopWidth = W1;
    }
    if (stair) {
      st = addStep(`第${L}层安木梯`, `沿塔心室四壁架直角木梯，绕着中间木柱盘旋而上，本层 ${stair.nst} 阶；楼板在梯口处留洞。`);
      stair.slots.forEach((f, k) => add(st, 'stairWood', f[0], f[1], fl + k * stair.rs, fl + (k + 1) * stair.rs, f[2], f[3]));
    }
    y = yy;
  }

  // 塔刹
  st = addStep('安装塔刹', '塔顶安放釉陶宝葫芦塔刹，再从刹身拉四根铁链到塔顶四角稳住。');
  const F = P.finialHeight;
  const fw = Math.min(lastTopWidth, 0.45 * P.finialHeight);
  // 釉陶宝葫芦塔刹：刹座、两节葫芦、宝珠刹尖
  const parts = [
    ['finialBase', 0.16, 1.0, 'box'],
    ['finialBowl', 0.30, 0.62, 'sphere'],
    ['finialRing', 0.06, 0.3, 'cyl'],
    ['finialBowl', 0.22, 0.48, 'sphere'],
    ['finialRing', 0.06, 0.22, 'cyl'],
    ['finialPearl', 0.20, 0.3, 'sphere'],
  ];
  let chainTop = 0;
  parts.forEach(([type, hf, wf, shape], k) => {
    const hh = F * hf, ww = fw * wf;
    add(st, type, -ww / 2, ww / 2, y, y + hh, -ww / 2, ww / 2, shape);
    y += hh;
    if (k === 2) chainTop = y; // 铁链系在两节葫芦之间
  });
  // 四根铁链：从刹身拉到塔顶四角（只做显示，不算承重构件）
  const chains = roofBase ? [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sz]) => ({
    from: [0, chainTop, 0], to: [sx * roofBase.half * 0.97, roofBase.y + 0.05, sz * roofBase.half * 0.97],
  })) : [];

  const timing = schedule(comps, steps);
  return {
    meta: META,
    params: P,
    timing,
    plaque,
    chains,
    finialStep: steps.length - 1,
    warnings,
    steps,
    components: comps,
    stats: { totalHeight: y, count: comps.length, plinthW, plinthD },
  };
}

// 施工时间表（秒，1 倍速）。同一步内按高度分“批”，每批绕塔一圈依次出现。
export function schedule(comps, steps) {
  const LEVEL_SEC = 1.4;   // 每一批（同一高度）用时
  const STEP_GAP = 0.4;    // 步与步之间的停顿
  const byStep = steps.map(() => []);
  for (const c of comps) byStep[c.step].push(c);
  const items = new Array(comps.length);
  const stepTimes = [];
  let t = 0;
  for (let si = 0; si < steps.length; si++) {
    const list = byStep[si];
    const levels = [...new Set(list.map(c => +c.min[1].toFixed(4)))].sort((a, b) => a - b);
    const start = t;
    const LS = Math.min(LEVEL_SEC, 8 / levels.length); // 每道工序最多 8 秒左右
    levels.forEach((ly, li) => {
      const group = list.filter(c => +c.min[1].toFixed(4) === ly);
      // 同一皮里先砌墙身，再贴壁柱，避免壁柱先冒出墙顶
      group.sort((a, b) => ORDER(a) - ORDER(b) || ang(a) - ang(b));
      group.forEach((c, k) => {
        const t0 = start + li * LS + (k / group.length) * LS * 0.7;
        items[c.id] = { t0, t1: t0 + Math.max(0.25, LS * 0.45) };
      });
    });
    t = start + levels.length * LS + STEP_GAP;
    stepTimes.push({ start, end: t });
  }
  return { items, steps: stepTimes, total: t };
}
const ORDER = c => c.type === 'post' ? -1 : c.type === 'beam' ? 0 : c.type === 'pilaster' ? 2 : 1; // 先架梁再砌砖包住梁头；壁柱最后贴
const ang = c => Math.atan2((c.min[2] + c.max[2]) / 2, (c.min[0] + c.max[0]) / 2);
