# 贡献一座建筑

[English below](#english)

欢迎把你搭的古建筑合并进来。只要通过自动审核，就会出现在网站的“建筑”列表里，所有人都能看它怎么一步步盖起来、导出短片。

## 一句话流程

复制示例 → 改成你的建筑 → 本地 `npm run check` 全过 → 提拉取请求（PR）→ 自动审核通过 → 维护者合并 → 网站自动更新。

## 第一步：准备

需要 Node 18 以上。

```
git clone https://github.com/s87343472/gujian-yingzao.git
cd gujian-yingzao
npm install
npm run check
```

## 第二步：写生成器

1. 想好一个 id，只用小写英文字母和数字，例如 `yingxianmuta`（应县木塔）。它也是网址：`#yingxianmuta`。
2. 复制 `src/generator/example-pavilion.js`（四角亭，最简单的完整例子）为 `src/generator/<id>.js`。
3. 改 `META`：中英文名称、题签、说明、材质表。说明文字要老实写哪些是推测。
4. 改 `PARAM_DEFS`：哪些尺寸可以让玩家拖滑块调，每个都要有中文名 `label` 和英文名 `labelEn`。
5. 改 `generate(params)`：按真实施工顺序，一道工序一道工序地 `addStep`，每道工序里 `add` 构件。

几条规矩（检查会自动查）：

- **一个构件一个盒子**：`min:[x,y,z]` 到 `max:[x,y,z]`，y 向上，+z 北，+x 西，单位米，正门朝南。
- **不能穿插**：两个构件的盒子不能互相插进去。斜檐、屋顶这种盒子会罩住下面构件的，在 `META.overlapAllowed` 里声明。
- **不能悬空**：每个构件底面要压在地面或者更早（或同一道）工序的某个构件顶面上。斜檐、屋顶用 `rest` 写真正落脚的高度。
- **按古法顺序**：先台基，再柱、梁、墙、檐、顶，从下往上。同一道工序里构件按高度自动排序出现。
- **纯计算**：生成器不能用随机数、时间、网络、页面对象，同样的参数永远得到同样的结果。
- **全程不超过 240 秒**：工序太多就合并，单道工序里的构件太多会自动加速。
- **每道工序写中英文**：`addStep(中文标题, 中文说明, 英文标题, 英文说明)`。

可以用的形状：`box`（默认）、`cyl` 圆柱、`sphere`、`slope` 单坡檐（四面拼成一圈会自动斜接起翘）、`hip` 四坡顶（`ridgeHalf` 是正脊半长，接近 0 就是攒尖）。材质贴图可选 `brick` 砖石、`tile` 筒瓦、`lattice` 槅扇（夜里透光）、`rail` 勾栏、`stripe` 彩帛；`color: 'paint'` 的构件跟着玩家调的颜色变。

想要落成仪式（像大雁塔立碑、酒楼开张），参考 `jiulou.js` 里的 `plaque`（`kind: 'opening'`）。不需要就写 `plaque: null`。

## 第三步：登记、写资料

1. 在 `src/generator/registry.js` 加一行 `import * as 名字 from './<id>.js';`，再把名字放进 `TEMPLATES`。
2. 写 `data/<id>.md`：哪些有出处、哪些是推测，最后 `## 来源` 列出书、论文、测绘或网页链接，至少一条。可以参考 `data/jiulou.md`。
3. 可选：放一张截图到 `public/<id>-built.png`。

## 第四步：本地检查、提 PR

```
npm run check   # 每个建筑都会跑通用检查 G0–G9
npm run build   # 生成 dist/index.html，用 Chrome 打开看看
```

打开 `dist/index.html#<id>` 能直接看到你的建筑。确认图纸、施工、剖切、出片都正常，再提 PR。

## 自动审核查什么

每个 PR 都会自动跑“自动审核”工作流：

- **G0–G9 通用检查**：META 齐全、参数合法、默认参数和每个参数的最小最大值都无穿插无悬空、施工从下往上、不超过 240 秒、纯函数、源码不碰网络和页面、资料文档写了来源。
- **构建**：能生成网页，构建结果作为附件上传，审核的人可以下载预览。
- **改动范围**：只新增了你的生成器、资料文档、截图，并在 registry.js 里登记，就算“纯新建筑投稿”。改到界面、检查脚本或别的建筑，会标成需要人工看。

纯新建筑投稿、检查全过，维护者确认史料说得通就合并，合并后网站几分钟内自动更新。

## 其他改动

修 bug、改界面、补史料也欢迎，直接提 PR 写清楚改了什么、为什么。这类改动需要人工审。

---

<a id="english"></a>

# Contributing a building

Any building that passes the automated review can be merged and will show up in the site's **Building** list.

1. `npm install && npm run check` (Node 18+).
2. Pick an id (lowercase letters and digits). Copy `src/generator/example-pavilion.js` to `src/generator/<id>.js`.
3. Edit `META` (names and notes in Chinese and English, materials), `PARAM_DEFS` (each with `label` and `labelEn`) and `generate()`. Add steps in real construction order with `addStep(zhTitle, zhDesc, enTitle, enDesc)`.
4. Rules enforced by the checks: one bounding box per part (y up, +z north, +x west, metres, front door facing south); no intersections (declare intentional ones in `META.overlapAllowed`); nothing floating (use `rest` for sloped roofs); pure function (no randomness, time, network or DOM); whole build under 240 s.
5. Register it in `src/generator/registry.js`, and write `data/<id>.md` saying what is sourced and what is a guess, ending with a `## 来源` (sources) list.
6. `npm run check && npm run build`, open `dist/index.html#<id>`, then open a pull request.

The **自动审核** (automated review) workflow runs the generic checks G0–G9 on every building, builds the page and uploads it for preview, and checks the PR only adds building files. A pure building contribution that passes is merged after a maintainer has looked over the sources.
