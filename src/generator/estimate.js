// 用料与人工估算：构件清单 → 每个构件的用料、工日；以及匾额用料。纯函数。
// 所有系数都是估算假设，集中写在这里，方便以后按资料校正。

export const ASSUME = {
  brick: [0.37, 0.18, 0.065],  // 青砖尺寸（米），按常见古砖估
  mortarRatio: 0.15,           // 砌体中灰浆所占体积
  plinthFacing: 0.6,           // 台基外包砖厚度（米），其余为夯土
  wallBrickFrac: 0.64,         // 塔墙中青砖所占比例：内外两层砖平均约 6 米厚，底层墙约 9.35 米，其余为土塈
  laborMasonry: 2.5,           // 每立方米砌体工日（含运砖、和灰、砌筑）
  laborEarth: 1.0,             // 每立方米夯土工日
  laborWood: 8,                // 每立方米梁、板木作工日
  plankNailsPerM2: 16,         // 楼板每平方米铁钉
  scaffoldPerFloor: 120,       // 每层脚手架杉篙（根，周转使用，绳索绑扎）
  laborFinial: 30,             // 塔刹安装工日（不含砖砌刹座）
  crew: 100,                   // 工匠、民夫人数
  workDaysPerYear: 290,        // 一年可施工日（去掉雨雪、寒冬、节令）
  startYear: 3, startMonth: 3, // 永徽三年三月开工（史载此年三月奏准建塔）
};

const BRICK_TYPES = new Set(['stair', 'floorCourse', 'wall', 'wallTop', 'pilaster', 'band', 'eaveOut', 'eaveIn', 'roof', 'finialBase']);
const vol = c => (c.max[0] - c.min[0]) * (c.max[1] - c.min[1]) * (c.max[2] - c.min[2]);

export function estimate(model, A = ASSUME) {
  const brickVol = A.brick[0] * A.brick[1] * A.brick[2];
  const { plinthW, plinthD } = model.stats;
  const per = model.components.map(c => {
    const r = { brick: 0, mortar: 0, earth: 0, wood: 0, nails: 0, poles: 0, labor: 0 };
    const V = vol(c);
    if (c.type === 'plinth') {
      const h = c.max[1] - c.min[1];
      const core = Math.max(0, plinthW - 2 * A.plinthFacing) * Math.max(0, plinthD - 2 * A.plinthFacing) * h;
      const shell = V - core;
      r.earth = core;
      r.brick = shell * (1 - A.mortarRatio) / brickVol;
      r.mortar = shell * A.mortarRatio;
      r.labor = core * A.laborEarth + shell * A.laborMasonry;
    } else if (c.type === 'stairWood') {
      r.wood = V; r.nails = 8; r.labor = V * A.laborWood * 1.5;
    } else if (c.type === 'wall' || c.type === 'wallTop') {
      const bv = V * A.wallBrickFrac;
      r.brick = bv * (1 - A.mortarRatio) / brickVol;
      r.mortar = bv * A.mortarRatio;
      r.earth = V - bv;
      r.labor = bv * A.laborMasonry + (V - bv) * A.laborEarth;
    } else if (c.type === 'beam' || c.type === 'plank' || c.type === 'post') {
      r.wood = V;
      r.labor = V * A.laborWood;
      if (c.type === 'plank') r.nails = (c.max[0] - c.min[0]) * (c.max[2] - c.min[2]) * A.plankNailsPerM2;
    } else if (BRICK_TYPES.has(c.type)) {
      r.brick = V * (1 - A.mortarRatio) / brickVol;
      r.mortar = V * A.mortarRatio;
      r.labor = V * A.laborMasonry;
    }
    return r;
  });

  // 按工序摊入：每层塔身工序加木梯、脚手架；塔刹工序加安装人工
  model.steps.forEach((s, si) => {
    const idx = model.components.filter(c => c.step === si).map(c => c.id);
    let extra = null;
    if (/^砌第\d+层塔身$/.test(s.title)) extra = { poles: A.scaffoldPerFloor };
    if (s.title === '安装塔刹') extra = { labor: A.laborFinial };
    if (!extra) return;
    for (const id of idx) for (const k in extra) per[id][k] += extra[k] / idx.length;
  });

  const total = sumAll(per);
  // 立碑：两通石碑（石料按碑身体积），红绸两匹，绞车、绳索，人工含刻石
  const S = model.plaque ? model.plaque.steles : [];
  const stone = S.reduce((v, st) => v + st.w * st.h * st.d, 0);
  const plaque = { stone, steles: S.length, silk: S.length, labor: 400, days: 1, wood: 0, nails: 0 };
  return { per, total, plaque, assume: A };
}

function sumAll(list) {
  const t = { brick: 0, mortar: 0, earth: 0, wood: 0, nails: 0, poles: 0, labor: 0 };
  for (const r of list) for (const k in t) t[k] += r[k];
  return t;
}

// 工日 → 历日（第几天、年月）
export function calendar(laborDone, A = ASSUME) {
  const workDays = laborDone / A.crew;
  const day = Math.floor(workDays * 365 / A.workDaysPerYear); // 换算成日历天
  const monthIdx = A.startMonth - 1 + Math.floor(day / 30);
  const year = A.startYear + Math.floor(monthIdx / 12);
  const month = (monthIdx % 12) + 1;
  return { day: day + 1, year, month, workDays };
}
