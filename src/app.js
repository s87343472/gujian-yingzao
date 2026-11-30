import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as Dayanta from './generator/dayanta.js';
import * as Jiulou from './generator/jiulou.js';
import { estimate, calendar, ASSUME } from './generator/estimate.js';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

{
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const view = $('#view');

  // ---------- 建筑模板 ----------
  const TPL = {
    dayanta: {
      id: 'dayanta', gen: Dayanta, name: ['大雁塔', 'Giant Wild Goose Pagoda'], short: ['大雁塔', 'Wild Goose Pagoda'], kind: ['唐 · 砖塔', 'Tang brick pagoda'],
      slip: ['大雁塔图样', '慈恩寺 · 唐永徽三年'], filmTitle: '大雁塔', era: ['永徽', 'Yonghui'], color: ['砖色', 'Brick color'],
      reset: ['恢复实测体量', 'Reset to measured size'],
      note: ['体量（层数、底边、塔基、塔刹、通高）取自实测；各层高度、顶层宽、墙厚、开间等细部为推测。', 'Overall size and floor heights come from surveys; some details (upper core rooms, post count, stele size) are estimates — see data/dayanta.md.'],
      cer: ['立碑', 'Raising the steles'], cerBtn: ['举行立碑仪式', 'Raise the steles'],
      filmNote: ['分镜：宣纸图样 → 墨线化为工地 → 营造延时（含日升日落、工期与高度）→ 落成环绕 → 立碑 → 题字盖印落款。', 'Shots: ink drawing → becomes the site → time-lapse build (day and night, schedule, height) → orbit → steles → seal and title.'],
    },
    jiulou: {
      id: 'jiulou', gen: Jiulou, name: ['汴京酒楼', 'Bianjing Restaurant Tower'], short: ['汴京酒楼', 'Bianjing Tower'], kind: ['宋 · 木构楼阁', 'Song timber tower'],
      slip: ['汴京酒楼图样', '东京 · 宋宣和年间'], filmTitle: '汴京酒楼', era: ['宣和', 'Xuanhe'], color: ['柱色', 'Column color'],
      reset: ['恢复默认形制', 'Reset to default'],
      note: ['史载樊楼宣和间“三层相高，五楼相向”，这里默认 6 层是演绎，可调回 3 层。柱网、铺作、腰檐、平座按宋式做法示意；门面彩楼欢门、“正店”“香醪”灯箱招牌依《东京梦华录》与《清明上河图》。',
        'The real Fan Tower was three storeys after its Xuanhe rebuild — six is artistic licence (set it back to 3 if you like). Columns, brackets, skirt roofs and balconies follow Song building practice loosely; the decorated gateway and lightbox signs come from the Dongjing Menghua Lu and the Qingming scroll.'],
      cer: ['开张', 'Grand opening'], cerBtn: ['举行开张仪式', 'Open for business'],
      filmNote: ['分镜：宣纸图样 → 墨线化为工地 → 营造延时（夜里槅扇透灯）→ 落成环绕 → 开张（立招牌、升酒旗、放爆竹）→ 题字盖印落款。', 'Shots: ink drawing → becomes the site → time-lapse build (lamps glow at night) → orbit → opening (signs, banner, firecrackers) → seal and title.'],
    },
  };
  const hashTokens = () => location.hash.slice(1).split(/[&,+\-]/);
  let tpl = TPL[hashTokens().find(k => TPL[k])] || TPL.dayanta;

  // ---------- 中英文 ----------
  let lang = 'zh';
  try { lang = localStorage.getItem('yingzao-lang') || ''; } catch {}
  { const h = hashTokens().find(k => k === 'en' || k === 'zh'); if (h) lang = h; }
  if (lang !== 'zh' && lang !== 'en') lang = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
  const L = (zh, en) => (lang === 'en' ? en : zh);
  const STATIC_EN = {
    '在图纸上推敲形制，满意了再定稿开工': 'Work out the form on paper, then finalize and start building',
    '营造': 'Yingzao', '大雁塔': 'Giant Wild Goose Pagoda',
    '一': '1', '二': '2', '三': '3', '四': '4',
    '图纸': 'Drawing', '装修': 'Interior', '出片': 'Film', '收起': 'Hide',
    '视图': 'View', '透视': 'Perspective', '正立面': 'Front', '侧立面': 'Side', '平面': 'Plan',
    '形制': 'Form', '已定稿。要修改请回到图纸，施工进度会清零。': 'Finalized. To change it, go back to the drawing (build progress resets).',
    '恢复实测体量': 'Reset to measured size',
    '体量（层数、底边、塔基、塔刹、通高）取自实测；各层高度、顶层宽、墙厚、开间等细部为推测。': 'Overall size and floor heights come from surveys; some details (upper core rooms, post count, stele size) are estimates — see data/dayanta.md.',
    '剖切': 'Section', '不剖切': 'No cut', '东西向剖开（看南北剖面）': 'Cut east–west', '南北向剖开（看东西剖面）': 'Cut north–south',
    '水平剖开（平剖）': 'Horizontal cut (plan)', '任意角度': 'Any angle', '剖切位置': 'Cut position', '剖切角度': 'Cut angle',
    '定稿开工': 'Finalize & build', '画幅': 'Format', '竖屏 9:16': 'Portrait 9:16', '横屏 16:9': 'Landscape 16:9',
    '时长': 'Length', '15 秒': '15 s', '30 秒': '30 s', '60 秒': '60 s', '题字': 'Title',
    '片头、落款的题名（最多 6 字）': 'Title for the opening and end card (up to 6 characters)',
    '分镜：宣纸图样 → 墨线化为工地 → 营造延时（含日升日落、工期与高度）→ 落成环绕 → 立碑 → 题字盖印落款。': 'Shots: ink drawing → becomes the site → time-lapse build (day and night, schedule, height) → orbit → steles → seal and title.',
    '预览': 'Preview', '导出 MP4': 'Export MP4', '逐帧渲染再编码，不会因为电脑卡而掉帧；30 秒竖屏大约需要一两分钟。': 'Rendered frame by frame, so no dropped frames on slow machines. A 30 s portrait video takes a minute or two.',
    '保存视频': 'Save video', '天色': 'Sky', '施工时日升日落': 'Day–night cycle while building', '白天': 'Day', '黄昏': 'Dusk', '夜景': 'Night',
    '施工速度': 'Speed', '慢': 'Slow', '正常': 'Normal', '快': 'Fast', '极快': 'Very fast',
    '镜头跟随施工': 'Camera follows the build', '显示高度标尺': 'Show height staff', '回到图纸': 'Back to drawing',
    '左键旋转 · 右键平移 · 滚轮朝光标缩放 · 双击设为中心': 'Drag to rotate · Right-drag to pan · Scroll zooms to cursor · Double-click to recenter',
    '直接落成': 'Skip to end', '用料 · 工期': 'Materials · Schedule', '按 100 名工匠、一年约 290 个可施工日估算': 'Estimated with 100 workers and about 290 working days a year',
    '下一步做': 'Coming next', '建筑': 'Building', '剖切方式': 'Section mode', '施工进度': 'Build progress',
  };
  const ART = '#title-slip, #seal';
  const origText = new WeakMap(), origAttr = new WeakMap();
  function applyLangStatic() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      if (n.parentElement.closest(ART + ', script, #caption, #hud-rows, #hud-day, #stats, #params, #toast, #film-status, #play, #clock, #tpl-name, #tpl-note, #reset, #film-note, #tpl-seg')) continue;
      if (!origText.has(n)) origText.set(n, n.nodeValue);
      const zh = origText.get(n), key = zh.trim();
      if (!key) continue;
      const en = n.parentElement.closest('.stage-tab') && key === '营造' ? 'Build' : STATIC_EN[key];
      n.nodeValue = lang === 'en' && en ? zh.replace(key, en) : zh;
    }
    for (const el of document.querySelectorAll('[title], [aria-label]')) {
      for (const at of ['title', 'aria-label']) {
        if (!el.hasAttribute(at)) continue;
        const m = origAttr.get(el) || {}; if (!(at in m)) m[at] = el.getAttribute(at); origAttr.set(el, m);
        el.setAttribute(at, lang === 'en' && STATIC_EN[m[at]] ? STATIC_EN[m[at]] : m[at]);
      }
    }
    const btn = document.querySelector('#lang'); if (btn) btn.textContent = lang === 'en' ? '中文' : 'EN';
    applyTplText();
  }
  function applyTplText() {
    const T = (a) => L(a[0], a[1]);
    $('#tpl-name').textContent = T(tpl.name);
    $('#title-slip').innerHTML = `${tpl.slip[0]}<small>${tpl.slip[1]}</small>`;
    $('#reset').textContent = T(tpl.reset);
    $('#tpl-note').textContent = T(tpl.note);
    $('#film-note').textContent = T(tpl.filmNote);
    $$('[data-tpl]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tpl === tpl.id); const t = TPL[b.dataset.tpl]; b.innerHTML = `${T(t.short)}<small>${T(t.kind)}</small>`; });
    document.title = L(`营造 · ${tpl.name[0]}`, `Yingzao · ${tpl.name[1]}`);
  }
  // 工序名称和说明的英文（按中文标题的模式对应）
  function stepEn(st) {
    let m;
    const t = st.title, d = st.desc;
    if (t === '夯筑台基') return ['Ram the earth platform', 'The square platform is rammed layer by layer and faced with brick. The whole pagoda stands on it.'];
    if (t === '砌南面踏道') return ['Lay the south stairway', 'Steps on the south side lead up onto the platform.'];
    if ((m = t.match(/^立第(\d+)层木构架$/))) return [`Floor ${m[1]}: raise the timber frame`, m[1] === '1'
      ? 'Posts go up in the core chamber, topped by beams and floorboards. The frame is the skeleton of the pagoda and the scaffold for the masonry, which is built around it next.'
      : `Posts, beams and boards for floor ${m[1]} go up — the timber frame stays one step ahead of the brick.`];
    if ((m = t.match(/^砌第(\d+)层塔身$/))) { const b = (d.match(/(\d+) 间/) || [])[1]; return [`Floor ${m[1]}: build the walls`, m[1] === '1'
      ? 'Brick courses rise one at a time. The walls are massive, leaving a core chamber about 6.8 m square with a 1.8 m arched passage on each side. Pilasters rise with the wall.'
      : `Floor ${m[1]} is narrower. The walls rise course by course, with an arched opening on each face and pilasters dividing it into ${b || 'several'} bays.`]; }
    if ((m = t.match(/^第(\d+)层叠涩出檐、包砌梁头$/))) return [`Floor ${m[1]}: corbelled eaves`, 'Brick courses step out to form the eave, then step back in. The beam ends are bricked into the masonry, locking the timber frame and the walls together.'];
    if ((m = t.match(/^第(\d+)层出檐与攒尖收顶$/))) return [`Floor ${m[1]}: eaves and pyramidal roof`, 'After the eaves, the ceiling beam ends are bricked in, then flat bricks step inward course by course to close the pyramidal roof.'];
    if ((m = t.match(/^第(\d+)层安木梯$/))) { const k = (d.match(/本层 (\d+) 阶/) || [])[1]; return [`Floor ${m[1]}: wooden stairs`, `Right-angle stairs climb around the timber posts along the chamber walls — ${k} steps on this floor. The floor above is left open at the stairwell.`]; }
    if (t === '筑台基') return ['Build the platform', 'Rammed earth faced with dressed stone. Every column stands on it.'];
    if ((m = t.match(/^立第(\d+)层柱$/))) return [`Floor ${m[1]}: raise the columns`, m[1] === '1'
      ? 'Columns go up on the grid: an outer ring of eave columns, and taller inner columns that will carry the floor beams.'
      : `Floor ${m[1]}'s columns stand on the floor below, stepped in a little on every side.`];
    if ((m = t.match(/^第(\d+)层普拍枋与铺作$/))) return [`Floor ${m[1]}: plates and bracket sets`, 'A flat plate ties the column tops together. Bracket sets (dougong) sit on it — a bearing block, arms reaching in and out, a cross-arm — and spread the weight of the eaves and floor onto the columns.'];
    if ((m = t.match(/^第(\d+)层梁栿与楼板$/))) return [`Floor ${m[1]}: beams and floorboards`, 'Beams span north–south, resting on the eave purlins and the inner columns. Boards on top become the next floor and the balcony around it.'];
    if ((m = t.match(/^第(\d+)层梁架$/))) return [`Floor ${m[1]}: roof beams`, 'Beams for the roof frame go up on the top floor.'];
    if ((m = t.match(/^第(\d+)层腰檐$/))) return [`Floor ${m[1]}: skirt roof`, 'Rafters rest on the brackets, boards on the rafters, then tiles — a ring of skirt roof that sheds rain and shades the floor below.'];
    if ((m = t.match(/^第(\d+)层槅扇$/))) return [`Floor ${m[1]}: lattice doors`, m[1] === '1' ? 'Paper-backed lattice doors fill the bays; the middle bay on the south stays open as the entrance.' : 'Lattice doors on all four sides. At night the lamps glow through the paper.'];
    if ((m = t.match(/^第(\d+)层平座勾栏$/))) return [`Floor ${m[1]}: balcony railing`, 'The edge of the floor becomes a balcony, with a railing for guests to lean on and look out over the city.'];
    if ((m = t.match(/^第(\d+)层楼梯$/))) { const k = (d.match(/共 (\d+) 级/) || [])[1]; return [`Floor ${m[1]}: stairs`, `A wooden stair climbs from south to north in the east bay — ${k} steps. The floor above is left open at the top.`]; }
    if (t === '盖顶') return ['Roof', 'Rafters, boards and tiles make a hipped roof; ornaments (chiwen) cap both ends of the ridge.'];
    if (t === '扎彩楼欢门') return ['Decorated gateway', 'A gateway of poles and coloured cloth goes up in front of the door, with red-and-green barriers — the shopfront of a Bianjing wine house.'];
    if (t === '立望竿') return ['Banner pole', 'A tall pole beside the door. At the opening the wine banner goes up it, visible from far away.'];
    if (t === '安装塔刹') return ['Set the finial', 'A glazed gourd-shaped finial is set on top and steadied by four iron chains to the roof corners.'];
    return [t, d];
  }
  const stepTitle = st => (lang === 'en' ? stepEn(st)[0] : st.title);
  const stepDesc = st => (lang === 'en' ? stepEn(st)[1] : st.desc);
  const PARAM_EN = { baysX: 'Front bays', baysZ: 'Depth bays', bay: 'Bay width', groundH: 'Ground column height', upperH: 'Upper column height', setback: 'Setback per floor', floors: 'Floors', baseWidth: 'Base width', taper: 'Taper', bodyHeight: 'Body height', eaveOut: 'Eave overhang', eaveCourses: 'Corbel courses', plinthHeight: 'Platform height', finialHeight: 'Finial height' };
  const PARAM_HINT_EN = { 'jiulou.floors': 'Historically three storeys; six is artistic licence', taper: 'Top floor width ÷ base width', bodyHeight: 'Above the platform up to the roof (finial excluded)' };
  const unit = u => (u === '米' ? L('米', 'm') : u);

  // ---------- 渲染器、相机 ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  const clip = []; // 剖切面：只作用在建筑上，不切地面
  view.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const persp = new THREE.PerspectiveCamera(38, 1, 0.1, 3000);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 3000);
  let camera = persp;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.zoomToCursor = true;       // 朝鼠标所指的位置缩放
  controls.screenSpacePanning = true; // 右键平移
  controls.minDistance = 0.5;
  controls.maxPolarAngle = Math.PI * 0.98; // 允许仰视；高度另外限制在地面以上

  const hemi = new THREE.HemisphereLight(0xffffff, 0x6b5a45, 0.6);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);

  // ---------- 纹理 ----------
  const brickTex = canvasTex(512, 256, g => {
    g.fillStyle = '#b9b0a2'; g.fillRect(0, 0, 512, 256);
    const rows = 6, cols = 3, bh = 256 / rows, bw = 512 / cols;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k <= cols; k++) {
        const v = 222 + rnd() * 26;
        g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
        g.fillRect(k * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
  });
  const groundTex = canvasTex(256, 256, g => {
    g.fillStyle = '#8c8270'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) {
      const v = 110 + Math.random() * 50;
      g.fillStyle = `rgba(${v},${v - 8},${v - 22},0.5)`;
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }, 60);
  // 宣纸：纤维 + 淡墨方格
  const paperTex = canvasTex(512, 512, g => {
    g.fillStyle = '#efe6d3'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(150,130,100,${0.04 + Math.random() * 0.06})`;
      g.lineWidth = 0.6;
      const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28, l = 6 + Math.random() * 22;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + 3, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.strokeStyle = 'rgba(120,40,30,0.16)'; g.lineWidth = 1.2;
    for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  }, 40);
  // 筒瓦屋面：一垄垄筒瓦压在板瓦缝上。UV 以米计，一张图 = 1.6 米宽
  const tileTex = canvasTex(256, 256, g => {
    g.fillStyle = '#4c4f55'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, 256, 3); }
    for (let x = 0; x < 256; x += 51.2) {
      const gr = g.createLinearGradient(x, 0, x + 22, 0);
      gr.addColorStop(0, '#3a3c41'); gr.addColorStop(0.45, '#7b7f86'); gr.addColorStop(1, '#34363b');
      g.fillStyle = gr; g.fillRect(x, 0, 22, 256);
      for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 22, 2); }
    }
  });
  // 槅扇：上部方格眼糊纸，下部裙板；夜里纸面透光
  const latticeTex = canvasTex(128, 256, g => {
    g.fillStyle = '#efe0bd'; g.fillRect(0, 0, 128, 256);
    g.strokeStyle = '#6b2418'; g.lineWidth = 3;
    for (let x = 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 170); g.stroke(); }
    for (let y = 10; y < 170; y += 16) { g.beginPath(); g.moveTo(6, y); g.lineTo(122, y); g.stroke(); }
    g.fillStyle = '#7d2a1c'; g.fillRect(0, 172, 128, 84); g.fillRect(0, 0, 128, 8); g.fillRect(0, 0, 6, 256); g.fillRect(122, 0, 6, 256);
    g.strokeStyle = '#c99a3a'; g.lineWidth = 2; g.strokeRect(16, 190, 96, 50);
  });
  const latticeGlow = canvasTex(128, 256, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#fff'; g.fillRect(8, 10, 112, 160);
    g.strokeStyle = '#000'; g.lineWidth = 3;
    for (let x = 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 170); g.stroke(); }
    for (let y = 10; y < 170; y += 16) { g.beginPath(); g.moveTo(6, y); g.lineTo(122, y); g.stroke(); }
  });
  latticeGlow.colorSpace = THREE.NoColorSpace;
  // 勾栏：寻杖、盆唇、地栿三道横木，望柱，盆唇下华板；其余镂空
  const railTex = canvasTex(256, 128, g => {
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 256, 12); g.fillRect(0, 56, 256, 12); g.fillRect(0, 110, 256, 18);
    g.fillRect(0, 0, 18, 128); g.fillRect(238, 0, 18, 128);
    for (const x of [64, 128, 192]) g.fillRect(x - 5, 12, 10, 44);
    g.fillStyle = '#e8d9a8'; g.fillRect(18, 68, 220, 42);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(40, 76, 176, 26);
  });
  railTex.wrapT = THREE.ClampToEdgeWrapping;
  // 彩楼：红绿彩帛相间
  const stripeTex = canvasTex(128, 128, g => {
    const cols = ['#b8281e', '#2f7a4a', '#e2b84a', '#b8281e', '#2a5f8a', '#e2b84a'];
    cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 128 / cols.length, 128, 128 / cols.length); });
  });
  function canvasTex(w, h, draw, repeat = 1) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  const ground = new THREE.Mesh(new THREE.CircleGeometry(600, 64), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ map: paperTex, toneMapped: false }));
  paper.rotation.x = -Math.PI / 2; paper.position.y = -0.02;
  scene.add(ground, paper);

  function boxGeometry(sx, sy, sz) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const uv = geo.attributes.uv;
    const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / 1.2, uv.getY(i) * dims[f][1] / 0.6);
    }
    geo.translate(0, sy / 2, 0); // 原点放在底面，方便“从下往上长”
    return geo;
  }

  // 斜檐：一圈腰檐中的一面，四角 45° 斜接，角上微微起翘
  function slopeGeometry(c) {
    const [x0, lo, z0] = c.min, [x1, hi, z1] = c.max;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lift = 0.3, lip = 0.22, th = 0.3;
    let iA, iB, oA, oB; // 内沿两端、外沿两端（x, z）
    const dir = c.slope;
    if (dir === '-z' || dir === '+z') {
      const m = z1 - z0, zi = dir === '-z' ? z1 : z0, zo = dir === '-z' ? z0 : z1;
      iA = [x0 + m, zi]; iB = [x1 - m, zi]; oA = [x0, zo]; oB = [x1, zo];
    } else {
      const m = x1 - x0, xi = dir === '+x' ? x0 : x1, xo = dir === '+x' ? x1 : x0;
      iA = [xi, z0]; iB = [xi, z1]; oA = [xo, z0 - m]; oB = [xo, z1 + m];
    }
    const P = (xz, y) => [xz[0] - cx, y - lo, xz[1] - cz];
    const T = [P(iA, hi), P(iB, hi), P(oB, lo + lip + lift), P(oA, lo + lip + lift)];
    const B = [P(iA, hi - th), P(iB, hi - th), P(oB, lo + lift), P(oA, lo + lift)];
    const along = dir === '-z' || dir === '+z' ? 0 : 2;
    const slopeLen = Math.hypot(oA[along === 0 ? 1 : 0] - iA[along === 0 ? 1 : 0], hi - lo);
    const uvTop = [[iA[along === 0 ? 0 : 1], slopeLen], [iB[along === 0 ? 0 : 1], slopeLen], [oB[along === 0 ? 0 : 1], 0], [oA[along === 0 ? 0 : 1], 0]].map(([u, v]) => [u / 1.6, v / 1.6]);
    return quadsGeometry([[T, uvTop], [[B[3], B[2], B[1], B[0]]], [[T[3], T[2], B[2], B[3]]], [[T[0], T[1], B[1], B[0]]], [[T[0], T[3], B[3], B[0]]], [[T[1], T[2], B[2], B[1]]]]);
  }
  // 四坡顶（庑殿）：正脊两端收为垂脊，四角起翘
  function hipGeometry(c) {
    const [x0, lo, z0] = c.min, [x1, hi] = [c.max[0], c.max[1]], z1 = c.max[2];
    const rh = c.ridgeHalf, lift = 0.55, lip = 0.3;
    const p = (x, y, z) => [x, y - lo, z];
    const E = [p(x0, lo + lip + lift, z0), p(0, lo + lip, z0), p(x1, lo + lip + lift, z0), p(x1, lo + lip, 0), p(x1, lo + lip + lift, z1), p(0, lo + lip, z1), p(x0, lo + lip + lift, z1), p(x0, lo + lip, 0)];
    const Bt = E.map(v => [v[0], v[1] - lip, v[2]]);
    const R1 = p(-rh, hi, 0), R2 = p(rh, hi, 0);
    const sl = (v, axis) => [(axis === 0 ? v[0] : v[2]) / 1.6, Math.hypot(axis === 0 ? v[2] - (v[2] < 0 ? z0 : z1) : v[0] - (v[0] < 0 ? x0 : x1), v[1] - lip) / 1.6];
    const tri = (a, b, d, axis) => [[a, b, d], [a, b, d].map(v => sl(v, axis))];
    const faces = [
      tri(E[0], E[1], R1, 0), tri(E[1], R2, R1, 0), tri(E[1], E[2], R2, 0),
      tri(E[4], E[5], R2, 0), tri(E[5], R1, R2, 0), tri(E[5], E[6], R1, 0),
      tri(E[2], E[3], R2, 2), tri(E[3], E[4], R2, 2),
      tri(E[6], E[7], R1, 2), tri(E[7], E[0], R1, 2),
    ];
    const ctr = p(0, lo, 0);
    for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; faces.push([[Bt[n], Bt[k], ctr]], [[E[k], E[n], Bt[n], Bt[k]]]); }
    return quadsGeometry(faces);
  }
  // 多边形（三角形或四边形）→ 非索引几何体
  function quadsGeometry(faces) {
    const pos = [], uv = [];
    for (const [poly, uvs] of faces) {
      const tris = poly.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];
      for (const t of tris) for (const i of t) { pos.push(...poly[i]); uv.push(...(uvs ? uvs[i] : [poly[i][0] / 1.6, poly[i][1] / 1.6])); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  }
  // 槅扇：每扇约 0.9 米宽，贴图按扇数重复
  function panelGeometry(sx, sy, sz, leaf = 0.9) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    const uv = geo.attributes.uv, leaves = Math.max(1, Math.round(Math.max(sx, sz) / leaf));
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * leaves);
    geo.translate(0, sy / 2, 0);
    return geo;
  }

  const TYPE_TINT = {
    plinth: 0.92, stair: 0.88, floorCourse: 1.02, wall: 1, wallTop: 1,
    pilaster: 1.08, band: 1.1, eaveOut: 1.06, eaveIn: 1.0, roofCap: 0.95, roof: 0.97,
    finialBase: 0.9, finialBowl: 0.85, finialRing: 0.8, finialPearl: 0.75,
  };
  const realMats = {};
  const glowMats = [];
  const JL_MAT = {
    column: { col: 'paint' }, innerColumn: { col: 'paint' }, rail: { col: 'paint', k: 0.9 }, gateBeam: { col: 'paint' }, gatePole: { col: 0x6e2a1c },
    plate: { col: 0x5e2a1e }, ring: { col: 0x5e2a1e }, beam: { col: 0x5a3520 }, plank: { col: 0x8a6440 }, stairWood: { col: 0x7d5535 },
    ludou: { col: 0x2f6a62 }, huagong: { col: 0x3f7d5c }, linggong: { col: 0x2c5a78 },
    platform: { col: 0xa39d92, map: 'brick' }, step: { col: 0x958f84, map: 'brick' },
    eaveRoof: { col: 0xffffff, map: 'tile', rough: 0.8 }, roof: { col: 0xffffff, map: 'tile', rough: 0.8 }, ridge: { col: 0x3b3e43 }, chiwen: { col: 0x3b3e43 },
    gateDeco: { col: 0xffffff, map: 'stripe' }, chazi: { col: 0xffffff, map: 'stripe' },
  };
  function jlMat(type) {
    if (type === 'panel') {
      const m = new THREE.MeshStandardMaterial({ map: latticeTex, emissive: 0xffb45a, emissiveMap: latticeGlow, emissiveIntensity: 0, roughness: 0.85, side: THREE.DoubleSide, clippingPlanes: clip });
      glowMats.push(m); return m;
    }
    if (type === 'rail') return new THREE.MeshStandardMaterial({ color: new THREE.Color(params.brickColor).multiplyScalar(0.9), map: railTex, alphaTest: 0.5, roughness: 0.75, side: THREE.DoubleSide, clippingPlanes: clip });
    const d = JL_MAT[type] || { col: 0x8a7a6a };
    const color = d.col === 'paint' ? new THREE.Color(params.brickColor).multiplyScalar(d.k ?? 1) : new THREE.Color(d.col);
    const map = d.map === 'tile' ? tileTex : d.map === 'stripe' ? stripeTex : d.map === 'brick' ? brickTex : null;
    return new THREE.MeshStandardMaterial({ color, map, roughness: d.rough ?? 0.75, side: THREE.DoubleSide, clippingPlanes: clip });
  }
  function realMat(type) {
    if (!realMats[type] && tpl.id === 'jiulou') realMats[type] = jlMat(type);
    if (!realMats[type]) {
      if (type === 'beam' || type === 'plank' || type === 'stairWood' || type === 'post') {
        realMats[type] = new THREE.MeshStandardMaterial({ color: type === 'beam' || type === 'post' ? 0x6e4a2c : type === 'stairWood' ? 0x7d5535 : 0x8a6440, roughness: 0.75, side: THREE.DoubleSide, clippingPlanes: clip });
        return realMats[type];
      }
      const fin = type.startsWith('finial');
      realMats[type] = new THREE.MeshStandardMaterial({
        color: fin ? new THREE.Color(0x8a7a5c).multiplyScalar(TYPE_TINT[type]) : new THREE.Color(params.brickColor).multiplyScalar(TYPE_TINT[type] ?? 1),
        map: fin ? null : brickTex, roughness: fin ? 0.55 : 0.92, metalness: fin ? 0.35 : 0, side: THREE.DoubleSide, clippingPlanes: clip,
      });
    }
    return realMats[type];
  }
  const paperMat = new THREE.MeshBasicMaterial({ color: 0xf5efe2, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: clip });
  const inkMat = new THREE.LineBasicMaterial({ color: 0x2b2520, toneMapped: false, clippingPlanes: clip });
  const blueMat = new THREE.LineBasicMaterial({ color: 0x4a6b8a, transparent: true, opacity: 0.5, clippingPlanes: clip });

  // ---------- 状态 ----------
  let params = tpl.gen.defaultParams();
  let chainMeshes = [];
  let lastBuildTop = 0;
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.6, clippingPlanes: clip });
  const chainInk = new THREE.MeshBasicMaterial({ color: 0x2b2520, toneMapped: false, clippingPlanes: clip });
  let model = null, group = null, items = [];
  let stage = 'paper';          // paper 图纸 | build 营造
  let time = 0, playing = false, speed = 1;
  let follow = true, showRuler = true;
  let viewMode = 'persp';

  function build() {
    model = tpl.gen.generate(params);
    params = { ...model.params, brickColor: params.brickColor };
    if (model.warnings.length) toast(L(model.warnings.join('；'), 'Some values were out of range and have been adjusted.'));
    if (group) { group.traverse(o => o.geometry?.dispose()); scene.remove(group); }
    group = new THREE.Group();
    items = [];
    for (const c of model.components) {
      const sx = c.max[0] - c.min[0], sy = c.max[1] - c.min[1], sz = c.max[2] - c.min[2];
      let geo;
      if (c.shape === 'cyl') { geo = new THREE.CylinderGeometry(sx / 2, sx / 2, sy, 32); geo.translate(0, sy / 2, 0); }
      else if (c.shape === 'sphere') { geo = new THREE.SphereGeometry(0.5, 32, 16); geo.scale(sx, sy, sz); geo.translate(0, sy / 2, 0); }
      else if (c.shape === 'slope') geo = slopeGeometry(c);
      else if (c.shape === 'hip') geo = hipGeometry(c);
      else if (c.type === 'panel') geo = panelGeometry(sx, sy, sz);
      else if (c.type === 'rail') geo = panelGeometry(sx, sy, sz, 1.4);
      else geo = boxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, realMat(c.type));
      mesh.position.set((c.max[0] + c.min[0]) / 2, c.min[1], (c.max[2] + c.min[2]) / 2);
      mesh.castShadow = mesh.receiveShadow = true;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), inkMat);
      edges.position.copy(mesh.position);
      group.add(mesh, edges);
      const tm = model.timing.items[c.id];
      items.push({ mesh, edges, comp: c, t0: tm.t0, t1: tm.t1, top: c.max[1] });
    }
    makePlaque();
    makeRuler();
    // 塔刹铁链：微微下垂
    chainMeshes = model.chains.map(ch => {
      const A = new THREE.Vector3(...ch.from), B = new THREE.Vector3(...ch.to);
      const M = A.clone().lerp(B, 0.5); M.y -= A.distanceTo(B) * 0.06;
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, M, B), 24, 0.06, 6), chainMat);
      group.add(mesh);
      return mesh;
    });
    est = estimate(model);
    scene.add(group);
    $('#stats').textContent = L(`通高 ${model.stats.totalHeight.toFixed(1)} 米 · ${model.components.length} 个构件 · ${model.steps.length} 道工序`, `${model.stats.totalHeight.toFixed(1)} m tall · ${model.components.length} components · ${model.steps.length} steps`);
    updateSectionRange();
    render();
  }

  // ---------- 阶段 ----------
  // quiet：出片时只切换画面，不切换界面
  function setStage(s, quiet = false) {
    const stage0 = stage;
    stage = s;
    if (!quiet) document.body.dataset.stage = s;
    playing = false;
    if (s === 'paper') {
      scene.background = new THREE.Color(0xefe6d3);
      dome.visible = false;
      scene.fog = null;
      renderer.shadowMap.enabled = false;
      ground.visible = false; paper.visible = true;
      hemi.visible = sun.visible = false;
    } else {
      if (s === 'build' || stage0 === 'paper') time = 0;
      if (s === 'film') { time = model.timing.total; plaqueHung = true; }
      ground.visible = true; paper.visible = false;
      hemi.visible = sun.visible = true;
      renderer.shadowMap.enabled = true;
      setView('persp');
      scene.background = null;
      dome.visible = true;
      setupShadowCam();
      applySky(skyPhase);
    }
    if (!quiet) {
      $$('.stage-tab').forEach(b => b.setAttribute('aria-current', b.dataset.stage === s ? 'step' : 'false'));
      $$('#params input').forEach(i => i.disabled = s !== 'paper');
    }
    // 材质整体切换：重建所有材质引用
    renderer.shadowMap.needsUpdate = true;
    render();
  }

  function render() {
    const paperMode = stage === 'paper';
    let curStep = -1, buildTop = 0;
    for (const it of items) {
      if (paperMode) {
        if (plaque) plaque.visible = false;
        steles.forEach(s2 => (s2.frame.visible = false));
        if (ruler) ruler.g.visible = false;
        it.mesh.visible = true;
        it.mesh.scale.y = 1;
        it.mesh.material = paperMat;
        it.edges.material = inkMat;
        it.edges.visible = true;
        continue;
      }
      it.mesh.material = realMat(it.comp.type);
      let f = (time - it.t0) / (it.t1 - it.t0);
      f = Math.max(0, Math.min(1, f));
      const e = 1 - Math.pow(1 - f, 3);
      it.mesh.visible = f > 0;
      it.mesh.scale.y = Math.max(0.001, e);
      it.edges.material = blueMat;
      it.edges.visible = false; // 营造阶段不显示线框，未建部分就是空的
      if (f > 0) buildTop = Math.max(buildTop, it.comp.min[1] + (it.top - it.comp.min[1]) * e);
      lastBuildTop = buildTop;
      it.mesh.visible = f > 0;
    }
    const chainsOn = paperMode || time >= model.timing.steps[model.finialStep].end - 0.01;
    for (const m of chainMeshes) { m.visible = chainsOn; m.material = paperMode ? chainInk : chainMat; }
    // 两个阶段共用：如果正在建造，跟随高度
    if (!paperMode) {
      const T = model.timing;
      curStep = T.steps.findIndex(s => time < s.end);
      if (curStep < 0) curStep = T.steps.length - 1;
      const cap = $('#caption');
      if (time <= 0) cap.innerHTML = L(`<b>工地已备好</b><span>按「开工」，从夯筑台基开始。</span>`, `<b>The site is ready</b><span>Press Build to start with the rammed-earth platform.</span>`);
      else if (time >= T.total) {
        if (ceremony) cap.innerHTML = `<b>${L(tpl.cer[0], tpl.cer[1])}</b><span>${ceremony.say}</span>`;
        else if (plaqueHung) cap.innerHTML = tpl.id === 'jiulou'
          ? L(`<b>开张大吉</b><span>彩楼欢门扎起，“正店”“香醪”灯箱亮起，酒旗高挂。</span>`, `<b>Open for business</b><span>The gateway is dressed, the “Licensed house” and “Fine wine” signs are lit, and the banner flies.</span>`)
          : L(`<b>礼成</b><span>两通圣教序碑已立于南门东西两龛。</span>`, `<b>Done</b><span>The two Preface steles stand in the niches either side of the south gate.</span>`);
        else cap.innerHTML = L(`<b>落成</b><span>${model.steps.length} 道工序、${model.components.length} 个构件，全部完工。</span><button id="hang" class="primary">${tpl.cerBtn[0]}</button>`,
          `<b>Complete</b><span>${model.steps.length} steps, ${model.components.length} components.</span><button id="hang" class="primary">${tpl.cerBtn[1]}</button>`);
      }
      else {
        const s = model.steps[curStep];
        cap.innerHTML = L(`<b>第 ${curStep + 1}/${model.steps.length} 道 · ${s.title}</b><span>${s.desc}</span>`, `<b>Step ${curStep + 1}/${model.steps.length} · ${stepTitle(s)}</b><span>${stepDesc(s)}</span>`);
      }
      if (autoSky && time > 0) applySky(0.2 + time / VIS_DAY);
      updateRuler(buildTop);
      updateHUD();
      if (time < T.total && (plaqueHung || ceremony)) { plaqueHung = false; endCeremony(); }
      plaque.visible = plaqueHung || !!ceremony;
      const wall1 = model.steps.findIndex(s2 => s2.title === '砌第1层塔身');
      if (wall1 >= 0) steles.forEach(s2 => (s2.frame.visible = time >= model.timing.steps[wall1].end));
      $('#timeline').value = Math.round(time / T.total * 1000);
      $('#play').textContent = playing ? L('暂停', 'Pause') : time >= T.total ? L('重新营造', 'Rebuild') : time > 0 ? L('继续', 'Resume') : L('开工', 'Build');
      $('#clock').textContent = `${fmt(time / speed)} / ${fmt(T.total / speed)}`;
      if (playing && follow && buildTop > 0) {
        const ty = Math.max(model.stats.totalHeight * 0.15, buildTop);
        const dy = (ty - controls.target.y) * 0.04;
        controls.target.y += dy; camera.position.y += dy;
      }
    }
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // ---------- 视图 ----------
  function setView(v) {
    viewMode = v;
    const H = model.stats.totalHeight;
    const R = Math.max(model.stats.plinthW, model.stats.plinthD, H);
    const tgt = new THREE.Vector3(0, H * 0.45, 0);
    if (v === 'persp') {
      camera = persp;
      const dist = (H * 1.9 + 20) * (persp.aspect < 0.8 ? 1.55 : 1);
      persp.position.set(dist * 0.62, H * 0.5, dist * 0.78 * (tpl.id === 'jiulou' ? -1 : 1)); // 酒楼正门朝南，从东南看
      controls.enableRotate = true;
    } else {
      camera = ortho;
      const pos = { front: [0, H * 0.45, -R * 3], side: [R * 3, H * 0.45, 0], plan: [0, R * 3, 0.001] }[v];
      if (v === 'plan') tgt.set(0, 0, 0);
      ortho.position.set(...pos);
      ortho.zoom = 1;
      controls.enableRotate = false;
    }
    controls.object = camera;
    controls.target.copy(tgt);
    camera.lookAt(tgt);
    resize();
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  }

  // 双击：把点到的位置设为新的旋转、缩放中心
  renderer.domElement.addEventListener('dblclick', e => {
    const r = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([group, stage === 'paper' ? paper : ground], true)
      .filter(h => h.object.isMesh && h.object.visible && (!section.plane || section.plane.distanceToPoint(h.point) >= 0));
    if (!hits.length) return;
    flyTarget = hits[0].point.clone();
    follow = false; $('#follow').checked = false;
  });
  let flyTarget = null;

  // ---------- 剖切 ----------
  const section = { mode: 'none', pos: 0.5, angle: 30, plane: null };
  function updateSectionRange() { applySection(); }
  function applySection() {
    if (!model || section.mode === 'none') { section.plane = null; clip.length = 0; $('#sec-pos-row').hidden = true; $('#sec-ang-row').hidden = true; return; }
    $('#sec-pos-row').hidden = false;
    $('#sec-ang-row').hidden = section.mode !== 'free';
    $('#sec-pos-row output').textContent = section.mode === 'h'
      ? L(`离地 ${(model.stats.totalHeight * section.pos).toFixed(1)} 米`, `${(model.stats.totalHeight * section.pos).toFixed(1)} m up`)
      : `${Math.round(section.pos * 100)}%`;
    const H = model.stats.totalHeight, W = Math.max(model.stats.plinthW, model.stats.plinthD) / 2;
    let n, c;
    if (section.mode === 'h') { n = new THREE.Vector3(0, -1, 0); c = H * section.pos; }
    else {
      const a = section.mode === 'ew' ? 0 : section.mode === 'ns' ? 90 : section.angle;
      const r = THREE.MathUtils.degToRad(a);
      n = new THREE.Vector3(-Math.sin(r), 0, -Math.cos(r)); // 保留朝向观察者的一半之外的部分
      c = W * (section.pos * 2 - 1);
    }
    section.plane = new THREE.Plane(n, c);
    clip.length = 0; clip.push(section.plane);
  }

  // ---------- 天色：日升日落 ----------
  let timeOfDay = 'day', autoSky = true, skyPhase = 0.22;
  const VIS_DAY = 12; // 画面里一个昼夜用 12 秒（1 倍速），真实工期见右下角
  const SKY = {
    dawn:  { top: '#45507e', bottom: '#f0b08a', sunColor: '#ffb98a', sunI: 1.4, hemi: 0.45, fog: '#c9a08a', exp: 1.05 },
    day:   { top: '#7fa6c9', bottom: '#e9e2d2', sunColor: '#fff1dc', sunI: 2.4, hemi: 0.7, fog: '#ddd6c6', exp: 1.0 },
    dusk:  { top: '#3c3f6b', bottom: '#eeb07a', sunColor: '#ffb070', sunI: 1.8, hemi: 0.5, fog: '#c99a78', exp: 1.0 },
    night: { top: '#070b1a', bottom: '#27324f', sunColor: '#9fb4ff', sunI: 0.5, hemi: 0.2, fog: '#1b2238', exp: 1.3 },
  };
  const KEYS = [[0, 'dawn'], [0.07, 'day'], [0.43, 'day'], [0.5, 'dusk'], [0.57, 'night'], [0.93, 'night'], [1, 'dawn']];
  const PRESET_PHASE = { day: 0.25, dusk: 0.5, night: 0.75 };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = smoothstep(-0.02, 0.55, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
  }));
  dome.visible = false;
  scene.add(dome);
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  function skyAt(ph) {
    let k = 0;
    while (k < KEYS.length - 2 && ph > KEYS[k + 1][0]) k++;
    const [p0, a] = KEYS[k], [p1, b] = KEYS[k + 1];
    const t = p1 > p0 ? (ph - p0) / (p1 - p0) : 0;
    const A = SKY[a], B = SKY[b];
    const col = key => new THREE.Color(A[key]).lerp(tmpB.set(B[key]), t);
    const num = key => A[key] + (B[key] - A[key]) * t;
    return { top: col('top'), bottom: col('bottom'), sunColor: col('sunColor'), fog: col('fog'), sunI: num('sunI'), hemi: num('hemi'), exp: num('exp') };
  }
  function applySky(ph) {
    skyPhase = ((ph % 1) + 1) % 1;
    const s = skyAt(skyPhase);
    // 着色器直接输出，颜色按 sRGB 传入
    dome.material.uniforms.top.value.copy(s.top).convertLinearToSRGB();
    dome.material.uniforms.bottom.value.copy(s.bottom).convertLinearToSRGB();
    if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 200, 900);
    scene.fog.color.copy(s.fog);
    hemi.intensity = s.hemi;
    sun.color.copy(s.sunColor); sun.intensity = s.sunI;
    renderer.toneMappingExposure = s.exp;
    // 太阳东升、过南、西落（北半球）；夜里换成月光
    const a = skyPhase * Math.PI * 2, d = (model ? model.stats.totalHeight : 60) * 2.5;
    let x = -Math.cos(a), y = Math.sin(a); // 东 = -x：日出在东
    if (y < 0.12) { x = -x * 0.6; y = Math.max(0.35, -y); }
    sun.position.set(x * d, y * d, -0.5 * d);
    tmpA.copy(s.top);
    // 入夜槅扇透灯、招牌点亮（“灯烛晃耀”）
    const dark = clamp01((0.18 - Math.sin(skyPhase * Math.PI * 2)) / 0.4);
    for (const m of glowMats) m.emissiveIntensity = dark * (m.userData.glowMax ?? 1.1);
  }
  function setTime(k) {
    timeOfDay = k;
    autoSky = false;
    const cb = document.querySelector('#autosky'); if (cb) cb.checked = false;
    $$('[data-time]').forEach(b => b.setAttribute('aria-pressed', b.dataset.time === k));
    if (stage === 'build') applySky(PRESET_PHASE[k]);
    else skyPhase = PRESET_PHASE[k];
  }
  function setupShadowCam() {
    const R = Math.max(model.stats.plinthW, model.stats.plinthD, model.stats.totalHeight) * 0.9;
    const sc = sun.shadow.camera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.far = R * 8; sc.updateProjectionMatrix();
  }

  // ---------- 标尺 ----------
  let ruler = null;
  function label(text, h, color = '#2b2520', bg = 'rgba(245,239,226,.92)') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 14, 504, 100, 18); g.fill();
    g.fillStyle = color; g.font = '600 64px "Noto Sans SC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false }));
    sp.scale.set(h * 4, h, 1); sp.renderOrder = 10;
    return sp;
  }
  function makeRuler() {
    const H = model.stats.totalHeight;
    const g = new THREE.Group();
    const x = model.stats.plinthW / 2 + 5, z = -6;
    g.position.set(x, 0, z);
    // 标杆
    // 标杆随施工一节节接高：几何体原点在底部，按当前高度拉伸
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1, 0.35), new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8 }));
    pole.geometry.translate(0, 0.5, 0); pole.castShadow = true; g.add(pole);
    const labels = [];
    // 刻度：每米短线，每 5 米长线，每 10 米标数字
    const pts = [];
    for (let m = 0; m <= Math.ceil(H + 2); m++) {
      const len = m % 10 === 0 ? 2.2 : m % 5 === 0 ? 1.4 : 0.7;
      pts.push(-0.2, m, 0.2, -0.2 - len, m, 0.2);
      if (m % 10 === 0) { const l = label(`${m} ${L('米', 'm')}`, 2.2); l.position.set(-6.5, m, 0.2); l.userData.m = m; labels.push(l); g.add(l); }
    }
    const ticks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x2b2520 }));
    g.add(ticks);
    const cur = label(`0.0 ${L('米', 'm')}`, 2.2, '#fff', 'rgba(184,53,42,.95)'); g.add(cur);
    // 环绕塔身的高度线
    const hx = model.stats.halfX ?? model.params.baseWidth * 0.62 + model.params.eaveOut, hz = model.stats.halfZ ?? hx;
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-hx, 0, -hz, hx, 0, -hz, hx, 0, hz, -hx, 0, hz], 3)), new THREE.LineBasicMaterial({ color: 0xc0392b, transparent: true, opacity: 0.8 }));
    ring.position.x = -x; ring.position.z = -z; g.add(ring);
    ruler = { g, pole, ticks, labels, cur, ring, last: -1 };
    group.add(g);
  }
  function updateRuler(h) {
    if (!ruler) return;
    ruler.g.visible = stage === 'build' && showRuler && h > 0.01;
    // 只长到当前高度：标杆、刻度、数字都跟着塔一起往上走
    ruler.pole.scale.y = Math.max(0.001, h + 0.8);
    ruler.ticks.geometry.setDrawRange(0, (Math.floor(h) + 1) * 2);
    for (const l of ruler.labels) l.visible = l.userData.m <= h;
    ruler.cur.position.set(3.6, h + 0.6, 0.2);
    ruler.ring.position.y = h;
    ruler.ring.visible = h > 0.05 && time < model.timing.total;
    const v = h.toFixed(1);
    if (v !== ruler.last) {
      ruler.last = v;
      const old = ruler.cur;
      const nl = label(`${v} ${L('米', 'm')}`, 2.2, '#fff', 'rgba(184,53,42,.95)');
      nl.position.copy(old.position);
      ruler.g.remove(old); old.material.map.dispose(); old.material.dispose();
      ruler.g.add(nl); ruler.cur = nl;
    }
  }

  // ---------- 用料 ----------
  let est = null;
  const wan = n => lang === 'en'
    ? (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : Math.round(n).toLocaleString('en-US'))
    : (n >= 10000 ? `${(n / 10000).toFixed(1)} 万` : Math.round(n).toLocaleString('zh-CN'));
  const MONTH = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function updateHUD() {
    if (!est) return;
    const t = { brick: 0, mortar: 0, earth: 0, wood: 0, nails: 0, poles: 0, labor: 0, tile: 0, stone: 0 };
    for (const it of items) {
      const f = Math.max(0, Math.min(1, (time - it.t0) / (it.t1 - it.t0)));
      if (!f) continue;
      const r = est.per[it.comp.id];
      for (const k in t) t[k] += r[k] * f;
    }
    const P = est.plaque;
    const withPlaque = plaqueHung || (ceremony && ceremony.t > 0.5);
    let extraDays = 0;
    if (withPlaque) { t.labor += P.labor; extraDays = P.days; }
    const cal = calendar(t.labor, est.assume);
    const day = t.labor > 0 ? cal.day + extraDays : 0;
    const isDay = skyPhase > 0.02 && skyPhase < 0.52;
    const rows = tpl.id === 'jiulou' ? [
      [L('木料', 'Timber'), `${t.wood.toFixed(1)} ${L('方', 'm³')}`],
      [L('瓦', 'Roof tiles'), `${wan(t.tile)}${L(' 片', '')}`],
      [L('石料', 'Stone'), `${t.stone.toFixed(0)} ${L('方', 'm³')}`],
      [L('夯土', 'Rammed earth'), `${t.earth.toFixed(0)} ${L('方', 'm³')}`],
      [L('铁钉', 'Iron nails'), `${wan(t.nails)}${L(' 枚', '')}`],
      [L('杉篙', 'Scaffold poles'), `${wan(t.poles)}${L(' 根', '')}`],
      [L('人工', 'Labor'), `${wan(t.labor)} ${L('工日', 'worker-days')}`],
    ] : [
      [L('砖', 'Bricks'), `${wan(t.brick)}${L(' 块', '')}`],
      [L('灰浆', 'Mortar'), `${t.mortar.toFixed(0)} ${L('方', 'm³')}`],
      [L('夯土', 'Rammed earth'), `${t.earth.toFixed(0)} ${L('方', 'm³')}`],
      [L('木料', 'Timber'), `${t.wood.toFixed(1)} ${L('方', 'm³')}`],
      [L('铁钉', 'Iron nails'), `${wan(t.nails)}${L(' 枚', '')}`],
      [L('杉篙', 'Scaffold poles'), `${wan(t.poles)}${L(' 根', '')}`],
      [L('人工', 'Labor'), `${wan(t.labor)} ${L('工日', 'worker-days')}`],
    ];
    if (withPlaque && P.kind === 'opening') rows.push([L('灯箱招牌', 'Lightbox signs'), `${P.signs}${L(' 座', '')}`], [L('酒旗', 'Wine banner'), `${P.banners}${L(' 面', '')}`], [L('彩帛', 'Coloured silk'), `${P.silk} ${L('匹', 'bolts')}`], [L('爆竹', 'Firecrackers'), `${P.firecrackers}${L(' 挂', ' strings')}`]);
    else if (withPlaque) rows.push([L('圣教序碑', 'Steles'), `${P.steles}${L(' 通', '')}`], [L('碑石', 'Stone'), `${P.stone.toFixed(1)} ${L('方', 'm³')}`], [L('红绸', 'Red silk'), `${P.silk} ${L('匹', 'bolts')}`]);
    $('#hud-rows').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('#hud-day').innerHTML = day
      ? `<span class="sun ${isDay ? 'd' : 'n'}" aria-hidden="true"></span>` + L(`${tpl.era[0]}${cal.year === 1 ? '元' : NUM[cal.year] || cal.year}年${MONTH[cal.month - 1]}月 · 第 ${day} 日`, `${tpl.era[1]} year ${cal.year}, month ${cal.month} · Day ${day}`)
      : L('尚未动工', 'Not started');
  }

  // ---------- 界面 ----------
  const paramsHTML = () => Object.entries(tpl.gen.PARAM_DEFS).map(([k, d]) => `
    <label class="row" title="${L(d.hint || '', PARAM_HINT_EN[`${tpl.id}.${k}`] || PARAM_HINT_EN[k] || '')}">
      <span class="name">${L(d.label, PARAM_EN[k])}</span><output id="o-${k}"></output>
      <input type="range" id="p-${k}" min="${d.min}" max="${d.max}" step="${d.step}">
    </label>`).join('') + `<label class="row color"><span class="name">${L(tpl.color[0], tpl.color[1])}</span><input type="color" id="p-brickColor"></label>`;
  $('#params').innerHTML = paramsHTML();

  function syncInputs() {
    for (const [k, d] of Object.entries(tpl.gen.PARAM_DEFS)) {
      $(`#p-${k}`).value = params[k];
      $(`#o-${k}`).textContent = (d.step < 1 ? (+params[k]).toFixed(d.step < 0.1 ? 2 : 1) : params[k]) + (d.unit ? ' ' + unit(d.unit) : '');
    }
    $('#p-brickColor').value = params.brickColor;
  }
  let rebuildTimer = 0;
  $('#params').addEventListener('input', e => {
    const k = e.target.id.slice(2);
    if (k === 'brickColor') {
      params.brickColor = e.target.value;
      if (tpl.id === 'jiulou') { for (const [t, d] of Object.entries(JL_MAT)) if (d.col === 'paint' && realMats[t]) realMats[t].color.set(params.brickColor).multiplyScalar(d.k ?? 1); return; }
      for (const [t, m] of Object.entries(realMats)) if (!t.startsWith('finial') && t !== 'beam' && t !== 'plank' && t !== 'stairWood' && t !== 'post') m.color.set(params.brickColor).multiplyScalar(TYPE_TINT[t] ?? 1);
      return;
    }
    const v = Number(e.target.value);
    if (k === 'floors' && tpl.id === 'dayanta') params.bodyHeight = Math.round(params.bodyHeight / params.floors * v * 2) / 2;
    params[k] = v;
    syncInputs();
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => { build(); syncInputs(); }, 60);
  });
  $('#reset').addEventListener('click', () => { params = tpl.gen.defaultParams(); clearMats(); syncInputs(); build(); });
  function clearMats() { for (const k in realMats) { realMats[k].dispose(); delete realMats[k]; } glowMats.length = 0; }
  function setTemplate(id) {
    if (!TPL[id] || (tpl.id === id && model)) return;
    if (film.previewing) previewFilm();
    if (film.exporting) return;
    if (ceremony) endCeremony();
    plaqueHung = false;
    tpl = TPL[id];
    section.mode = 'none'; $('#sec-mode').value = 'none';
    params = tpl.gen.defaultParams();
    clearMats();
    film.title = tpl.filmTitle; $('#film-title').value = tpl.filmTitle;
    $('#params').innerHTML = paramsHTML();
    build(); syncInputs();
    applyTplText();
    setStage('paper');
    setView('persp');
    try { history.replaceState(null, '', '#' + [tpl.id === 'dayanta' ? '' : tpl.id, lang].filter(Boolean).join('-')); } catch {}
  }
  $$('[data-tpl]').forEach(b => b.addEventListener('click', () => setTemplate(b.dataset.tpl)));
  $('#commit').addEventListener('click', () => setStage('build'));
  $('#back').addEventListener('click', () => { setStage('paper'); });
  $$('.stage-tab').forEach(b => b.addEventListener('click', () => {
    if (film.previewing) previewFilm();
    if (film.exporting || b.disabled) return;
    if (document.body.dataset.stage !== b.dataset.stage) setStage(b.dataset.stage);
  }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  $$('[data-time]').forEach(b => b.addEventListener('click', () => setTime(b.dataset.time)));
  $$('[data-speed]').forEach(b => b.addEventListener('click', () => {
    speed = Number(b.dataset.speed);
    $$('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  $('#sec-mode').addEventListener('change', e => { section.mode = e.target.value; applySection(); });
  // 拖动滑块时如果还没选剖切方式，自动切到对应方式，避免“拖了没反应”
  $('#sec-pos').addEventListener('input', e => {
    section.pos = e.target.value / 100;
    if (section.mode === 'none') { section.mode = 'ew'; $('#sec-mode').value = 'ew'; }
    applySection();
  });
  $('#sec-ang').addEventListener('input', e => {
    section.angle = Number(e.target.value);
    $('#o-ang').textContent = section.angle + '°';
    if (section.mode !== 'free') { section.mode = 'free'; $('#sec-mode').value = 'free'; }
    applySection();
  });
  $('#autosky').addEventListener('change', e => { autoSky = e.target.checked; if (autoSky) { $$('[data-time]').forEach(b => b.setAttribute('aria-pressed', 'false')); render(); } });
  $('#ruler').addEventListener('change', e => { showRuler = e.target.checked; render(); });
  $('#follow').addEventListener('change', e => { follow = e.target.checked; });
  $('#play').addEventListener('click', () => {
    if (time >= model.timing.total) time = 0;
    playing = !playing;
    if (playing && time === 0 && follow) {
      setView('persp');
      const off = camera.position.clone().sub(controls.target).multiplyScalar(0.6);
      controls.target.set(0, model.stats.totalHeight * 0.12, 0);
      camera.position.copy(controls.target).add(off);
    }
    render();
  });
  $('#timeline').addEventListener('input', e => { playing = false; time = e.target.value / 1000 * model.timing.total; render(); });
  $('#finish').addEventListener('click', () => { playing = false; time = model.timing.total; render(); });
  $('#caption').addEventListener('click', e => { if (e.target.id === 'hang') startCeremony(); });
  $('#toggle-panel').addEventListener('click', () => document.body.classList.toggle('panel-closed'));

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }


  // ---------- 立碑仪式（永徽四年，褚遂良书二碑立于塔南东西两侧）----------
  let plaque = null, plaqueHung = false, ceremony = null; // plaque = 两通碑的组
  let ropes = null, silks = [], confetti = null, steles = [];
  const CER_LEN = 13;
  function steleTexture(title, side) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 820;
    const g = c.getContext('2d');
    const draw = () => {
      g.fillStyle = '#2c2f2e'; g.fillRect(0, 0, 256, 820);
      // 石纹
      for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * 256, Math.random() * 820, 2, 2); }
      // 碑额：竖排篆额
      g.strokeStyle = 'rgba(210,200,180,.35)'; g.lineWidth = 3; g.strokeRect(78, 18, 100, 230);
      g.fillStyle = '#d8ccb0'; g.font = '30px "Ma Shan Zheng","Noto Serif SC",serif'; g.textAlign = 'center';
      const chars = [...title];
      const cols = chars.length > 6 ? 2 : 1, per = Math.ceil(chars.length / cols);
      chars.forEach((ch, k) => {
        const col = Math.floor(k / per), row = k % per;
        const x = cols === 1 ? 128 : (col === 0 ? 150 : 106); // 竖排自右向左
        g.fillText(ch, x, 56 + row * 30);
      });
      // 碑文：只画出行格示意（不复刻原文）
      const rtl = side === 'west';
      for (let col = 0; col < 12; col++) {
        const x = rtl ? 230 - col * 18 : 26 + col * 18;
        for (let row = 0; row < 26; row++) {
          g.fillStyle = `rgba(216,204,176,${0.25 + Math.random() * 0.25})`;
          g.fillRect(x - 5, 280 + row * 20, 10, 12);
        }
      }
      t.needsUpdate = true;
    };
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    draw(); document.fonts?.load('30px "Ma Shan Zheng"').then(draw).catch(() => {});
    return t;
  }
  const steleTex = { west: steleTexture('大唐三藏聖教序', 'west'), east: steleTexture('述三藏聖教序記', 'east') };
  // 灯箱招牌：竖排大字，白纸灯箱，入夜点亮
  function signTexture(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 768;
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const draw = () => {
      g.fillStyle = '#f6eedb'; g.fillRect(0, 0, 256, 768);
      g.strokeStyle = '#a3261b'; g.lineWidth = 18; g.strokeRect(9, 9, 238, 750);
      g.fillStyle = '#1e1a17'; g.font = '200px "Ma Shan Zheng","Noto Serif SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const ch = [...text]; ch.forEach((x, i) => g.fillText(x, 128, 768 * (i + 0.5) / ch.length + 6));
      t.needsUpdate = true;
    };
    draw(); document.fonts?.load('200px "Ma Shan Zheng"').then(draw).catch(() => {});
    return t;
  }
  // 酒旗（望子）：青白布，中间一个“酒”字
  function bannerTexture(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 576;
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const draw = () => {
      g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 256, 576);
      g.fillStyle = '#2d4f7a'; g.fillRect(0, 0, 256, 44); g.fillRect(0, 0, 26, 576); g.fillRect(230, 0, 26, 576);
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(k * 64, 576); g.lineTo(k * 64 + 32, 520); g.lineTo(k * 64 + 64, 576); g.fill(); }
      g.fillStyle = '#1e1a17'; g.font = '190px "Ma Shan Zheng","Noto Serif SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 128, 290);
      t.needsUpdate = true;
    };
    draw(); document.fonts?.load('190px "Ma Shan Zheng"').then(draw).catch(() => {});
    return t;
  }
  let openParts = [];
  function makeOpening() {
    const C = model.plaque;
    for (let i = glowMats.length - 1; i >= 0; i--) if (glowMats[i].userData.sign) glowMats.splice(i, 1);
    openParts = C.items.map(it => {
      let mesh;
      if (it.kind === 'sign') {
        const tex = signTexture(it.title);
        const face = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffd9a0, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.6, clippingPlanes: clip });
        face.userData.glowMax = 0.9; face.userData.sign = true; glowMats.push(face);
        const wood = new THREE.MeshStandardMaterial({ color: 0x5a2a1c, roughness: 0.7, clippingPlanes: clip });
        mesh = new THREE.Mesh(new THREE.BoxGeometry(it.w, it.h, it.d), [wood, wood, wood, wood, face, face]);
        mesh.castShadow = true;
      } else {
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h, 8, 12), new THREE.MeshStandardMaterial({ map: bannerTexture(it.title), roughness: 0.9, side: THREE.DoubleSide, clippingPlanes: clip }));
        mesh.castShadow = true;
        // 挑杆：从望竿顶横出，挂住酒旗
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, it.w + 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x5a2a1c, roughness: 0.8 }));
        arm.rotation.z = Math.PI / 2; arm.position.set(it.cx + 0.25, it.cy + it.h / 2 + 0.04, it.cz); plaque.add(arm);
      }
      mesh.position.set(it.cx, it.cy, it.cz);
      if (it.kind === 'banner') mesh.rotation.y = Math.PI;
      plaque.add(mesh);
      return { it, mesh };
    });
  }
  function makeConfetti() {
    const N = 420, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N * 6);
    for (let k = 0; k < N; k++) {
      const c = new THREE.Color(Math.random() < 0.6 ? 0xc8231c : 0xe2bf62); col.set([c.r, c.g, c.b], k * 3);
      seed.set([(Math.random() - 0.5) * 8, 3 + Math.random() * 3, -0.5 - Math.random() * 3, (Math.random() - 0.5) * 1.5, Math.random() * 2, -Math.random() * 1.5], k * 6);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    cg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    confetti = new THREE.Points(cg, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true }));
    confetti.visible = false; confetti.userData.seed = seed;
    group.add(confetti);
  }
  // 彩纸、爆竹碎红：位置按公式算，可回放
  function burst(ct, cx, cy, cz, floorY) {
    confetti.visible = ct > 0;
    if (ct <= 0) return;
    const a = confetti.geometry.attributes.position.array, sd = confetti.userData.seed;
    for (let k = 0; k < a.length / 3; k++) {
      const o = k * 6;
      a[k * 3] = cx + sd[o] + sd[o + 3] * ct + Math.sin(ct * 3 + k) * 0.1;
      a[k * 3 + 1] = Math.max(floorY + 0.05, cy + sd[o + 1] + (sd[o + 4] - 0.6 * ct) * ct);
      a[k * 3 + 2] = cz + sd[o + 2] + sd[o + 5] * ct;
    }
    confetti.geometry.attributes.position.needsUpdate = true;
    confetti.material.opacity = clamp01(1 - (ct - 2.8) / 2);
  }
  function makePlaque() {
    plaque = new THREE.Group(); plaque.visible = false; group.add(plaque);
    steles = []; silks = []; openParts = [];
    ropes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3)),
      new THREE.LineBasicMaterial({ color: 0x8a6a3a, transparent: true }));
    ropes.visible = false; group.add(ropes);
    makeConfetti();
    if (model.plaque.kind === 'opening') { makeOpening(); return; }
    const S = model.plaque.steles;
    steles = S.map(st => {
      const stone = new THREE.MeshStandardMaterial({ color: 0x3a3d3c, roughness: 0.5, clippingPlanes: clip });
      const face = new THREE.MeshStandardMaterial({ map: steleTex[st.side], roughness: 0.45, clippingPlanes: clip });
      const m = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.h, st.d), [stone, stone, stone, stone, stone, face]);
      m.castShadow = true; plaque.add(m);
      // 砖砌碑龛边框
      const frameMat = realMat('pilaster');
      const fr = new THREE.Group();
      const f = 0.18;
      for (const [w2, h2, x2, y2] of [[st.w + 2 * f, f, 0, st.h / 2 + f / 2], [f, st.h + f, -st.w / 2 - f / 2, -f / 2 + f / 2], [f, st.h + f, st.w / 2 + f / 2, f / 2 - f / 2]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, st.d + 0.1), frameMat);
        b.position.set(st.cx + x2, st.cy + y2, st.cz + 0.05); fr.add(b);
      }
      fr.visible = false; group.add(fr);
      return { st, mesh: m, frame: fr };
    });
    silks = S.map(st => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(st.w * 1.15, st.h * 1.05), new THREE.MeshStandardMaterial({ color: 0xb3201c, roughness: 0.7, side: THREE.DoubleSide, transparent: true }));
      m.visible = false; group.add(m); return m;
    });
  }
  const smooth = t => t * t * (3 - 2 * t);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function startCeremony() {
    if (ceremony || stage !== 'build') return;
    playing = false; follow = false; $('#follow').checked = false;
    setView('persp');
    if (autoSky) applySky(0.3);
    ceremony = { t: 0, say: '', camFrom: camera.position.clone(), tgtFrom: controls.target.clone() };
    render();
  }
  function endCeremony() {
    ceremony = null;
    if (ropes) ropes.visible = false;
    silks.forEach(m => (m.visible = false));
    if (confetti) confetti.visible = false;
    steles.forEach(({ st, mesh }) => { mesh.position.set(st.cx, st.cy, st.cz); mesh.rotation.set(0, 0, 0); });
    openParts.forEach(({ it, mesh }) => { mesh.position.set(it.cx, it.cy, it.cz); mesh.rotation.set(0, it.kind === 'banner' ? Math.PI : 0, 0); mesh.visible = true; });
  }
  // 仪式机位：立碑看南门两龛；开张看门面、招牌和望竿
  function cerCam() {
    const C = model.plaque;
    if (C.kind === 'opening') {
      const [cx, ph, cz] = C.center;
      const tgtTo = new THREE.Vector3(cx - 1, ph + 5.2, cz);
      return { camTo: tgtTo.clone().add(new THREE.Vector3(9, 1.5, -31)), tgtTo };
    }
    const st0 = C.steles[0];
    return { camTo: new THREE.Vector3(st0.cx * 0.2 + 3, st0.cy + 1.5, st0.cz - 14), tgtTo: new THREE.Vector3(0, st0.cy + 0.6, st0.cz) };
  }
  // 开张：抬出两座灯箱招牌立在门前，升酒旗，放爆竹
  function openingAt(t) {
    const C = model.plaque;
    plaque.visible = true;
    let si = 0;
    for (const { it, mesh } of openParts) {
      if (it.kind === 'sign') {
        const k = smooth(clamp01((t - 1.5 - si * 1.6) / 2.2)); si++;
        mesh.position.set(it.cx, it.cy + Math.sin(Math.PI * k) * 0.25, it.cz - (1 - k) * 3.5);
        mesh.visible = t > 0.3;
      } else {
        const k = smooth(clamp01((t - 5.5) / 3.2)), y0 = C.center[1] + it.h / 2 + 0.6;
        mesh.position.set(it.cx, y0 + (it.cy - y0) * k, it.cz);
        mesh.rotation.y = Math.PI + Math.sin(t * 2.7) * 0.18;
        mesh.visible = t > 5.2;
      }
    }
    burst(t - 9, C.center[0], C.center[1] + 1.2, C.center[2] + 1, C.center[1]);
    return t < 1.5 ? L('伙计扎好彩楼欢门，把两座灯箱招牌抬到门前。', 'The crew finishes the decorated gateway and carries out the two lightbox signs.')
      : t < 5.5 ? L('立招牌：“正店”“香醪”，入夜点灯。', 'Up go the signs: “Licensed house” and “Fine wine” — lit from inside after dark.')
      : t < 9 ? L('升酒旗——望子扯上望竿，满城都望得见。', 'The wine banner climbs the pole, visible across the city.')
      : L('开张！放爆竹，迎客。', 'Open for business — firecrackers, and the first guests.');
  }
  // 立碑仪式的画面完全由时间 t（0–13 秒）决定，实时播放和导出视频共用
  function ceremonyAt(t, moveCam = true) {
    if (moveCam && ceremony) {
      const k = smooth(clamp01(t / 2));
      const { camTo, tgtTo } = cerCam();
      camera.position.lerpVectors(ceremony.camFrom, camTo, k);
      controls.target.lerpVectors(ceremony.tgtFrom, tgtTo, k);
    }
    if (model.plaque.kind === 'opening') return openingAt(t);
    const S = model.plaque.steles, st0 = S[0];
    plaque.visible = true;
    const rope = ropes.geometry.attributes.position.array;
    steles.forEach(({ st, mesh, frame }, i) => {
      frame.visible = true;
      // 西碑先立（1.5–5.5 秒），东碑后立（3–7 秒）：用绞车吊起，前移，落进碑龛
      const t0 = 1.5 + i * 1.5;
      const k = smooth(clamp01((t - t0) / 4));
      const lift = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 1.2;
      mesh.position.set(st.cx, st.cy + lift, st.cz - (1 - k) * 4);
      mesh.rotation.x = (1 - k) * 0.08;
      const top = mesh.position.y + st.h / 2;
      rope.set([st.cx - st.w * 0.3, top, mesh.position.z, st.cx - st.w * 0.3, model.plaque.anchorY + 3, st.cz - 3,
                st.cx + st.w * 0.3, top, mesh.position.z, st.cx + st.w * 0.3, model.plaque.anchorY + 3, st.cz - 3], i * 12);
      const reveal = clamp01((t - 8.2) / 1.4);
      const sm = silks[i];
      sm.visible = reveal < 1 && t > 0.2;
      sm.position.set(st.cx, mesh.position.y - reveal * st.h * 0.5, mesh.position.z - st.d / 2 - 0.03);
      sm.scale.y = 1 - reveal * 0.9;
      sm.material.opacity = 1 - reveal;
    });
    ropes.geometry.attributes.position.needsUpdate = true;
    const ropeA = clamp01((8 - t) / 1);
    ropes.visible = ropeA > 0; ropes.material.opacity = ropeA;
    // 揭碑撒彩纸：位置按公式算，可回放
    burst(t - 8.2, 0, st0.cy, st0.cz, model.params.plinthHeight);
    return t < 1.5 ? L('石匠备好绞车和绳索，两通圣教序碑运到塔下。', 'Masons rig the winch and ropes; the two steles arrive at the pagoda.')
      : t < 5.5 ? L('起——西龛先立《大唐三藏圣教序》。', 'Up — first the Preface to the Sacred Teachings goes into the west niche.')
      : t < 8.2 ? L('再立东龛《述三藏圣教序记》，两碑就位，撤下绳索。', 'Then its companion Record goes into the east niche. Both in place, ropes off.')
      : L('揭碑！红绸落下，礼成。', 'Unveiling — the red silk falls. Done.');
  }
  function updateCeremony(dt) {
    ceremony.t += dt;
    ceremony.say = ceremonyAt(ceremony.t);
    if (ceremony.t > CER_LEN) { endCeremony(); plaqueHung = true; }
    render();
  }


  // ---------- 出片：古风短片（预览 + 逐帧导出 MP4）----------
  // 分镜（按总时长比例）：图样 → 墨线化为工地 → 营造延时 → 落成环绕 → 立碑 → 落款
  const SHOTS = { paper: [0, 0.12], fade: [0.12, 0.145], build: [0.145, 0.72], orbit: [0.72, 0.82], stele: [0.82, 0.94], end: [0.94, 1] };
  const film = { aspect: 'portrait', dur: 30, title: tpl.filmTitle, previewing: false, t0: 0, exporting: false, blob: null };
  const within = (u, [a, b]) => u >= a && u < b;
  const local = (u, [a, b]) => clamp01((u - a) / (b - a));
  function laborAt(tm) {
    let l = 0;
    for (const it of items) { const f = clamp01((tm - it.t0) / (it.t1 - it.t0)); if (f) l += est.per[it.comp.id].labor * f; }
    return l;
  }
  // 把画面设成短片第 u（0–1）处的样子；返回该处要叠加的文字
  function filmState(u, aspect) {
    const H = model.stats.totalHeight, T = model.timing.total;
    const R = aspect < 0.8 ? H * 1.7 + 14 : H * 1.55 + 18;
    if (persp.view && persp.view.enabled) { persp.clearViewOffset(); }
    persp.aspect = aspect; persp.updateProjectionMatrix();
    const orbitCam = (ang, rad, ty, el = 0.32) => {
      camera = persp; controls.object = persp;
      persp.position.set(Math.sin(ang) * rad, ty + rad * el, -Math.cos(ang) * rad);
      persp.lookAt(0, ty, 0); controls.target.set(0, ty, 0);
    };
    const over = { paperAlpha: 0, kind: '' };
    if (within(u, SHOTS.paper)) {
      if (stage !== 'paper') setStage('paper', true);
      const k = local(u, SHOTS.paper);
      orbitCam(0.5 + k * 0.5, R, H * 0.45, 0.25);
      over.kind = 'title'; over.k = k;
    } else {
      if (stage === 'paper') { setStage('film', true); autoSky = false; }
      if (within(u, SHOTS.fade)) {
        time = 0; render();
        orbitCam(1.0, R * 0.8, H * 0.2);
        over.paperAlpha = 1 - local(u, SHOTS.fade);
        applySky(0.25);
      } else if (within(u, SHOTS.build)) {
        const k = local(u, SHOTS.build);
        time = k * T; plaqueHung = false; if (ceremony) endCeremony();
        render();
        const ty = Math.max(H * 0.14, lastBuildTop * 0.75);
        orbitCam(1.0 + k * Math.PI * 2, R * (0.65 + 0.35 * k), ty);
        const cycles = Math.max(1, Math.round(film.dur / 15)); // 短片里每 15 秒左右一个昼夜
        const f = (k * cycles) % 1; // 白天长、夜里短，画面不至于一半时间黑着
        applySky(f < 0.8 ? 0.06 + f / 0.8 * 0.46 : 0.52 + (f - 0.8) / 0.2 * 0.54);
        const lab = laborAt(time), cal = calendar(lab, est.assume);
        const si = model.timing.steps.findIndex(s2 => time < s2.end);
        over.kind = 'build'; over.day = lab > 0 ? cal.day : 1; over.h = lastBuildTop; over.step = model.steps[Math.max(0, si)].title; over.stepEn = stepEn(model.steps[Math.max(0, si)])[0];
      } else if (within(u, SHOTS.orbit)) {
        const k = local(u, SHOTS.orbit);
        time = T; render();
        orbitCam(1.0 + Math.PI * 2 + k * 0.8, R, H * 0.45);
        applySky(0.25 + k * 0.2);
        over.kind = 'done';
      } else {
        time = T;
        const { camTo, tgtTo } = cerCam();
        if (within(u, SHOTS.stele)) {
          const k = local(u, SHOTS.stele);
          if (!ceremony) ceremony = { t: 0, say: '', camFrom: camTo, tgtFrom: tgtTo };
          ceremony.t = k * CER_LEN;
          plaqueHung = false;
          render();
          ceremonyAt(ceremony.t, false);
          const a = 1.0 + Math.PI * 2 + 0.8, from = new THREE.Vector3(Math.sin(a) * R, H * 0.45 + R * 0.32, -Math.cos(a) * R);
          const kk = smooth(clamp01(k / 0.2));
          camera = persp; controls.object = persp;
          persp.position.lerpVectors(from, camTo, kk);
          const tg = new THREE.Vector3(0, H * 0.45, 0).lerp(tgtTo, kk);
          persp.lookAt(tg); controls.target.copy(tg);
          applySky(0.3);
          over.kind = 'stele';
        } else {
          if (ceremony) endCeremony();
          plaqueHung = true; render();
          const k = local(u, SHOTS.end);
          orbitCam(1.0 + Math.PI * 2 + 0.8 + k * 0.3, R, H * 0.45);
          applySky(0.47);
          over.kind = 'end'; over.paperAlpha = smooth(clamp01(k * 2.2)) * 0.92;
        }
      }
    }
    return over;
  }
  // 古风叠字：竖排题签、朱印、营造进度、落款
  function seal(g, x, y, s, text) {
    g.save(); g.translate(x, y); g.rotate(-0.06);
    g.strokeStyle = '#b8352a'; g.lineWidth = s * 0.06; g.strokeRect(0, 0, s, s);
    g.fillStyle = '#b8352a'; g.font = `${s * 0.4}px "Ma Shan Zheng","Noto Serif SC",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ch = [...text];
    [[0.72, 0.3], [0.72, 0.72], [0.28, 0.3], [0.28, 0.72]].forEach(([fx, fy], i) => ch[i] && g.fillText(ch[i], s * fx, s * fy));
    g.restore();
  }
  function vtext(g, str, x, y, size, color, gap = 1.08) {
    g.fillStyle = color; g.font = `${size}px "Ma Shan Zheng","Noto Serif SC",serif`; g.textAlign = 'center'; g.textBaseline = 'top';
    [...str].forEach((ch, i) => g.fillText(ch, x, y + i * size * gap));
  }
  function drawOverlay(g, W, H, over) {
    const S = Math.min(W, H);
    if (over.paperAlpha > 0) { g.fillStyle = `rgba(239,230,211,${over.paperAlpha})`; g.fillRect(0, 0, W, H); }
    const ink = '#2b2520';
    if (over.kind === 'title') {
      const a = clamp01(over.k * 4);
      g.globalAlpha = a;
      vtext(g, film.title, W - S * 0.13, S * 0.08, S * 0.11, ink);
      vtext(g, tpl.slip[1].replace(/ /g, ''), W - S * 0.24, S * 0.1, S * 0.035, '#5a5048', 1.25);
      seal(g, W - S * 0.2, S * 0.08 + film.title.length * S * 0.12 + S * 0.03, S * 0.1, '营造之印');
      g.globalAlpha = 1;
    } else if (over.kind === 'build') {
      const pad = S * 0.05;
      g.fillStyle = 'rgba(20,21,24,.55)';
      g.beginPath(); g.roundRect(pad, H - pad - S * 0.2, S * 0.62, S * 0.2, S * 0.02); g.fill();
      g.fillStyle = '#ece6da'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.font = `${S * 0.05}px "Noto Serif SC",serif`;
      g.fillText(L(`第 ${over.day} 日 · 高 ${over.h.toFixed(1)} 米`, `Day ${over.day} · ${over.h.toFixed(1)} m`), pad + S * 0.035, H - pad - S * 0.115);
      g.font = `${S * 0.034}px "Noto Sans SC",sans-serif`; g.fillStyle = '#c9c0b0';
      g.fillText(over.stepEn && lang === 'en' ? over.stepEn : over.step, pad + S * 0.035, H - pad - S * 0.05);
    } else if (over.kind === 'stele') {
      const op = tpl.id === 'jiulou';
      vtext(g, op ? '开张' : '立碑', W - S * 0.12, S * 0.08, S * 0.08, '#f3ecdc');
      vtext(g, op ? '正店香醪' : '雁塔圣教序', W - S * 0.22, S * 0.1, S * 0.04, '#f3ecdc', 1.2);
      if (lang === 'en') { g.fillStyle = '#f3ecdc'; g.font = `${S * 0.032}px "Noto Serif SC",serif`; g.textAlign = 'right'; g.fillText(op ? 'Grand opening, Bianjing' : 'Raising the Tang steles, 653', W - S * 0.06, H - S * 0.08); }
    } else if (over.kind === 'end') {
      const cx = W / 2;
      vtext(g, film.title, cx, H * 0.2, S * 0.16, ink);
      g.fillStyle = '#5a5048'; g.font = `${S * 0.036}px "Noto Serif SC",serif`; g.textAlign = 'center';
      const hh = model.stats.totalHeight.toFixed(1), fl = model.params.floors;
      g.fillText(tpl.id === 'jiulou'
        ? L(`通高 ${hh} 米 · ${fl} 层 · 面阔 ${model.params.baysX} 间`, `A Song restaurant tower · ${hh} m · ${fl} floors`)
        : L(`通高 ${hh} 米 · ${fl} 层 · 248 阶`, `Giant Wild Goose Pagoda · ${hh} m · ${fl} floors · 248 steps`), cx, H * 0.2 + film.title.length * S * 0.175 + S * 0.06);
      seal(g, cx + S * 0.14, H * 0.2 + film.title.length * S * 0.17 - S * 0.12, S * 0.11, '营造之印');
      g.font = `${S * 0.026}px "Noto Sans SC",sans-serif`; g.fillStyle = '#8a8076';
      g.fillText(L('营造 · 中式古建搭建实验', 'Yingzao · building Chinese architecture in code'), cx, H - S * 0.06);
    }
  }

  const filmCanvas = $('#film-overlay');
  function previewFilm() {
    if (film.exporting) return;
    film.previewing = !film.previewing;
    $('#film-preview').textContent = film.previewing ? L('停止预览', 'Stop preview') : L('预览', 'Preview');
    if (film.previewing) { film.t0 = performance.now(); playing = false; }
    else { const g = filmCanvas.getContext('2d'); g.clearRect(0, 0, filmCanvas.width, filmCanvas.height); resize(); }
  }
  function previewTick() {
    const u = (performance.now() - film.t0) / 1000 / film.dur;
    if (u >= 1) { previewFilm(); if (stage !== 'film') setStage('film', true); return; }
    const over = filmState(u, view.clientWidth / view.clientHeight);
    const W = filmCanvas.width = view.clientWidth, H = filmCanvas.height = view.clientHeight;
    const g = filmCanvas.getContext('2d'); g.clearRect(0, 0, W, H);
    drawOverlay(g, W, H, over);
    $('#film-progress').value = Math.round(u * 1000);
  }

  async function exportFilm() {
    if (film.exporting) return;
    if (!('VideoEncoder' in window)) { toast(L('这个浏览器不支持导出 MP4，请用最新版 Chrome 或 Edge。', 'This browser cannot export MP4. Please use the latest Chrome or Edge.')); return; }
    const portrait = film.aspect === 'portrait';
    const W = portrait ? 1080 : 1920, H = portrait ? 1920 : 1080, fps = 30, N = Math.round(film.dur * fps);
    const codecs = ['avc1.640033', 'avc1.640032', 'avc1.4d0033', 'avc1.42e033'];
    let config = null;
    for (const codec of codecs) {
      const c = { codec, width: W, height: H, bitrate: 10e6, framerate: fps, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch {}
    }
    if (!config) { toast(L('这个浏览器的视频编码器不支持 1080p H.264，请换最新版 Chrome 或 Edge。', 'This browser cannot encode 1080p H.264. Please use the latest Chrome or Edge.')); return; }
    if (film.previewing) previewFilm();
    film.exporting = true; film.blob = null;
    document.body.classList.add('exporting');
    $('#film-save').hidden = true;
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory' });
    let failed = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => (failed = e) });
    enc.configure(config);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const g = out.getContext('2d');
    const keep = { ratio: renderer.getPixelRatio(), autoSky, stage, time };
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    persp.clearViewOffset(); persp.aspect = W / H; persp.updateProjectionMatrix();
    try { await document.fonts?.load(`100px "Ma Shan Zheng"`); } catch {}
    try {
      for (let i = 0; i < N && !failed; i++) {
        const over = filmState(i / N, W / H);
        renderer.render(scene, camera);
        g.drawImage(renderer.domElement, 0, 0, W, H);
        drawOverlay(g, W, H, over);
        const frame = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();
        while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 1));
        if (i % 5 === 0) { $('#film-status').textContent = L(`正在逐帧渲染：${i + 1} / ${N} 帧`, `Rendering frame ${i + 1} of ${N}`); $('#film-progress').value = Math.round(i / N * 1000); await new Promise(r => setTimeout(r, 0)); }
      }
      await enc.flush();
      if (failed) throw failed;
      muxer.finalize();
      film.blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
      film.lastBytes = muxer.target.buffer;
      $('#film-status').textContent = L(`已生成 ${W}×${H}、${film.dur} 秒、${(film.blob.size / 1048576).toFixed(1)} MB 的 MP4，点下面保存。`, `Done: ${W}×${H}, ${film.dur} s, ${(film.blob.size / 1048576).toFixed(1)} MB MP4. Click below to save.`);
      $('#film-progress').value = 1000;
      $('#film-save').hidden = false;
    } catch (e) {
      $('#film-status').textContent = L('导出失败：', 'Export failed: ') + (e && e.message ? e.message : e) + L('。作品没有丢，可以重试。', '. Nothing is lost; you can try again.');
    } finally {
      try { enc.close(); } catch {}
      renderer.setPixelRatio(keep.ratio);
      film.exporting = false;
      document.body.classList.remove('exporting');
      resize();
    }
  }
  let downloads = null;
  (async () => { try { downloads = await window.claude?.use?.('downloads'); } catch { downloads = null; } })();
  async function saveFilm() {
    if (!film.blob) return;
    if (!downloads) {
      // 本地直接打开 index.html 时：用浏览器自带下载
      const a = document.createElement('a');
      a.href = URL.createObjectURL(film.blob);
      a.download = L(`${film.title}-营造-${film.aspect === 'portrait' ? '竖屏' : '横屏'}.mp4`, `${film.title}-yingzao-${film.aspect}.mp4`);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('#film-status').textContent = L('已交给浏览器下载。', 'Handed to your browser to download.');
      return;
    }
    try {
      await downloads.save({ filename: L(`${film.title}-营造-${film.aspect === 'portrait' ? '竖屏' : '横屏'}.mp4`, `${film.title}-yingzao-${film.aspect}.mp4`), data: film.blob });
      $('#film-status').textContent = L('已保存。', 'Saved.');
    } catch (e) {
      const code = e && e.code;
      $('#film-status').textContent = code === 'declined' ? L('已取消保存，可以再点一次。', 'Save cancelled — click again to retry.')
        : code === 'rate_limited' ? L('保存窗口还开着，稍等再试。', 'A save dialog is still open; try again in a moment.')
        : code === 'host_unavailable' ? L('这个 App 里不能保存文件，请在浏览器或电脑上打开再保存。', 'This app cannot save files; open the page in a browser or on a computer.')
        : L('保存失败，可以稍后再试。', 'Save failed; please try again later.');
    }
  }
  $('#film-preview').addEventListener('click', previewFilm);
  $('#film-export').addEventListener('click', exportFilm);
  $('#film-save').addEventListener('click', saveFilm);
  $$('[data-aspect]').forEach(b => b.addEventListener('click', () => { film.aspect = b.dataset.aspect; $$('[data-aspect]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  $$('[data-dur]').forEach(b => b.addEventListener('click', () => { film.dur = Number(b.dataset.dur); $$('[data-dur]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  $('#film-title').addEventListener('input', e => { film.title = e.target.value.trim().slice(0, 6) || tpl.filmTitle; });

  // ---------- 循环 ----------
  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setSize(w, h, false);
    persp.aspect = w / h;
    if (model) {
      const H = model.stats.totalHeight, R = Math.max(model.stats.plinthW, model.stats.plinthD, H) * 0.62;
      const half = viewMode === 'plan' ? R : H * 0.62;
      ortho.top = half; ortho.bottom = -half; ortho.left = -half * w / h; ortho.right = half * w / h;
    }
    for (const c of [persp, ortho]) {
      if (w > 760) c.setViewOffset(w, h, -160, 0, w, h); else c.setViewOffset(w, h, 0, h * 0.2, w, h);
      c.updateProjectionMatrix();
    }
  }
  new ResizeObserver(resize).observe(view);
  controls.addEventListener('start', () => { flyTarget = null; });

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing && !film.previewing) {
      time += dt * speed;
      if (time >= model.timing.total) { time = model.timing.total; playing = false; }
      render();
    }
    if (flyTarget) {
      const d = flyTarget.clone().sub(controls.target).multiplyScalar(0.15);
      controls.target.add(d); camera.position.add(d);
      if (d.length() < 0.01) flyTarget = null;
    }
    if (film.previewing) previewTick();
    else if (ceremony && !film.exporting) updateCeremony(dt);
    controls.autoRotate = stage === 'build' && playing && follow && viewMode === 'persp' && !ceremony;
    controls.autoRotateSpeed = 0.6;
    controls.update();
    // 镜头不能钻到地面以下（站在地上仰视可以）
    if (camera === persp) {
      const minY = stage === 'build' ? 1.6 : 0.5;
      if (camera.position.y < minY) camera.position.y = minY;
      if (controls.target.y < 0) controls.target.y = 0;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  window.__gujian = {
    setStage, setView, setTime,
    seek: s => { time = Math.min(s, model.timing.total); render(); },
    section: (m, p, a) => { section.mode = m; if (p != null) section.pos = p; if (a != null) section.angle = a; applySection(); },
    get model() { return model; },
    hang: () => startCeremony(),
    setTemplate: id => setTemplate(id),
    film: (u, aspect = 9 / 16) => { const o = filmState(u, aspect); return o; },
    exportFilm: async (opts = {}) => { Object.assign(film, opts); await exportFilm(); return film.lastBytes ? btoa(String.fromCharCode(...new Uint8Array(film.lastBytes).slice(0, 0))) || film.lastBytes.byteLength : 0; },
    filmBytes: () => film.lastBytes,
    tick: sec => { for (let i = 0; i < sec * 30; i++) { if (ceremony) updateCeremony(1 / 30); } },
    orbit: (x, y, z, tx, ty, tz) => { if (ty != null) controls.target.set(tx, ty, tz); camera.position.set(x, y, z); controls.update(); },
  };

  function setLang(l) {
    lang = l;
    try { localStorage.setItem('yingzao-lang', l); } catch {}
    const keepTime = time, keepStage = document.body.dataset.stage;
    $('#params').innerHTML = paramsHTML();
    build(); syncInputs();
    time = keepTime;
    if (keepStage !== 'paper') { $$('#params input').forEach(i => (i.disabled = true)); }
    applyLangStatic(); render();
    $('#film-preview').textContent = L('预览', 'Preview');
  }
  $('#lang').addEventListener('click', () => setLang(lang === 'en' ? 'zh' : 'en'));
  $('#film-title').value = tpl.filmTitle;
  build();
  syncInputs();
  applyLangStatic();
  setStage('paper');
  setView('persp');
  requestAnimationFrame(tick);
}
