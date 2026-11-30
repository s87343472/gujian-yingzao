// 新建筑投稿的改动范围检查：node scripts/pr-scope.js <基准分支>
// 只允许：新增 src/generator/<id>.js、data/<id>.md、public/<id>-*.png，并在 registry.js 里加 import 和登记。
// 改到其他文件（界面、检查脚本、工作流……）不算失败，但会提示“需要维护者人工看”。
import { execSync } from 'node:child_process';

const base = process.argv[2] || 'origin/main';
const sh = cmd => execSync(cmd, { encoding: 'utf8' }).trim();
const files = sh(`git diff --name-status ${base}...HEAD`).split('\n').filter(Boolean).map(l => l.split('\t'));

const allowed = [
  /^src\/generator\/[a-z][a-z0-9]*\.js$/,
  /^data\/[a-z][a-z0-9]*\.md$/,
  /^public\/[a-z][a-z0-9]*-[\w-]+\.(png|jpg|webp)$/,
  /^src\/generator\/registry\.js$/,
];
const protectedFiles = ['src/generator/dayanta.js', 'src/generator/jiulou.js', 'src/generator/estimate.js', 'src/generator/example-pavilion.js'];
const outside = [], touchedExisting = [];
for (const [status, path] of files) {
  if (!allowed.some(re => re.test(path))) outside.push(path);
  else if (protectedFiles.includes(path) || (status !== 'A' && path.startsWith('src/generator/') && path !== 'src/generator/registry.js')) touchedExisting.push(path);
}
// registry.js 只能新增 import 行和数组里的名字，不能删别人的
let registryOk = true;
if (files.some(([, p]) => p === 'src/generator/registry.js')) {
  const diff = sh(`git diff ${base}...HEAD -- src/generator/registry.js`).split('\n').filter(l => /^[-+][^-+]/.test(l));
  const removed = diff.filter(l => l.startsWith('-'));
  const added = diff.filter(l => l.startsWith('+'));
  const oldList = removed.find(l => l.includes('TEMPLATES')), newList = added.find(l => l.includes('TEMPLATES'));
  const names = l => (l && l.match(/\[(.*)\]/) ? l.match(/\[(.*)\]/)[1].split(',').map(x => x.trim()).filter(Boolean) : []);
  registryOk = removed.every(l => l.includes('TEMPLATES')) && names(oldList).every(n => names(newList).includes(n))
    && added.every(l => /^\+import \* as \w+ from '\.\/[a-z][a-z0-9]*\.js';$/.test(l) || l.includes('TEMPLATES'));
}

const pure = !outside.length && !touchedExisting.length && registryOk;
const lines = [
  `改动文件 ${files.length} 个。`,
  outside.length ? `建筑以外的文件：${outside.join('、')}` : '',
  touchedExisting.length ? `改动了已有建筑或公共生成器：${touchedExisting.join('、')}` : '',
  registryOk ? '' : 'registry.js 的改动不只是新增登记',
  pure ? '结论：纯新建筑投稿，检查通过即可合并。' : '结论：不是纯新建筑投稿，需要维护者人工看。',
].filter(Boolean);
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### 改动范围\n\n' + lines.map(l => '- ' + l).join('\n') + '\n');
}
process.exit(pure ? 0 : 1);
