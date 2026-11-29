#!/usr/bin/env node
// 挂在零件上的主动效果有没有被用上、有没有换来参与度(补充轮十八)。
// 「焊上某块余料并且它正在生效」就带一个能按的效果:火=灼烧喷发、电=放电、烟=丢烟、闪光=闪光弹、弹=弹射冲刺。
// 自动对局里由脚本替身按下(玩家自己按的替身),所以这里量的是"这套效果装在一台会自己按的机器上会怎样"。
// 主动 = 效果强度倍率(0 = 关掉这条规则,用来做对照)、主动冷却 = 冷却倍率(越小按得越勤)。
// 用法:node docs/playtest/active-probe.js <原型html路径> [批号列表] [主动倍率表] [冷却倍率表]
const fs = require('fs'), crypto = require('crypto');
const path = process.argv[2] || 'prototypes/fuse-royale-prototype.html';
const html = fs.readFileSync(path, 'utf8');
const i = html.indexOf('const FUSE = (() => {'), j = html.indexOf('\n})();', i);
if (i < 0 || j < 0) { console.error('没在 ' + path + ' 里找到逻辑模块'); process.exit(1); }
const tmp = '/tmp/jarvis-active-module-' + crypto.createHash('md5').update(html).digest('hex').slice(0, 10) + '.js';
fs.writeFileSync(tmp, html.slice(i, j + 6) + '\nmodule.exports = FUSE;\n');
const F = require(tmp);
function mul(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const 批号 = process.argv[3] ? process.argv[3].split(',').map(Number) : [50, 51, 52, 53, 54];
const 强度表 = process.argv[4] ? process.argv[4].split(',').map(Number) : [0, F.参数.主动];   // 默认跑「关掉」与「按原型默认强度开」两档做对照
const 冷却表 = process.argv[5] ? process.argv[5].split(',').map(Number) : [F.参数.主动冷却];
const 策略表 = process.argv[6] ? process.argv[6].split(',') : [F.参数.主动策略];
const 伤害表 = process.argv[7] ? process.argv[7].split(',').map(Number) : [F.参数.主动伤害类];
const N = F.PRESET_NAMES.length, 每批 = 400;
// Wilson 95% 波动区间:区间上限越线就不能写成"达标"
function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [(c - h) * 100, (c + h) * 100];
}
const pct = (n, d) => (d ? (100 * n / d).toFixed(1) : '0') + '%';
console.log('文件:' + path + '   批号:' + 批号.join(',') + '   每批 ' + 每批 + ' 局   拾取量 掉' + F.参数.掉料个数 + ' 块/留' + F.参数.搜尸秒 + ' 秒   背面倍率 ' + F.参数.背面倍率);
for (const 策略 of 策略表) for (const 强度 of 强度表) for (const 冷却 of 冷却表) for (const 伤害类 of 伤害表) {
  F.参数.主动策略 = 策略; F.参数.主动 = 强度; F.参数.主动冷却 = 冷却; F.参数.主动伤害类 = 伤害类;
  const 夺冠 = {}, 上场 = {}, 批内最高 = [];
  let 局 = 0, 机器 = 0, 局长和 = 0, 零分 = 0, 零杀 = 0, 按 = 0, 按后击杀 = 0, 按过的机器 = 0, 零分但按过 = 0;
  const 各类 = {}, 按数分布 = [];
  for (const 批 of 批号) {
    const c = {}, cu = {};
    for (let r = 0; r < 每批; r++) {
      const rnd = mul((批 * 1000 + r) * 7919 + 13), idx = [...Array(N).keys()];
      for (let k = N - 1; k > 0; k--) { const s2 = Math.floor(rnd() * (k + 1)); [idx[k], idx[s2]] = [idx[s2], idx[k]]; }
      const pick = []; for (let x = 0; x < 10; x++) pick.push(idx[x % N]);
      const m = F.newMatch(F.preset(pick[0]), pick.slice(1).map(F.preset), (批 * 1000 + r) * 17 + 3, 0, 2);
      m.机器[0].名称 = F.PRESET_NAMES[pick[0]];
      F.runAll(m, 420);
      局++; 局长和 += m.tick / 10;
      按 += m.统计.主动按; 按后击杀 += m.统计.主动后击杀;
      for (const a of m.机器) {
        机器++; 上场[a.名称] = (上场[a.名称] || 0) + 1;
        if (a.分杀 + a.分点 === 0) 零分++;
        if (a.击杀 === 0) 零杀++;
        if (a.按 > 0) { 按过的机器++; if (a.分杀 + a.分点 === 0) 零分但按过++; }
        for (const k in (a.按过 || {})) 各类[k] = (各类[k] || 0) + a.按过[k];
        按数分布.push(a.按);
      }
      for (const a of m.机器) cu[a.名称] = (cu[a.名称] || 0) + 1;
      if (m.冠军 && m.冠军 !== "无人存活") { c[m.冠军] = (c[m.冠军] || 0) + 1; 夺冠[m.冠军] = (夺冠[m.冠军] || 0) + 1; }
    }
    批内最高.push(Math.max(...Object.keys(c).map(k => (c[k] || 0) / (cu[k] || 1))) * 100);
  }
  const 胜率 = Object.keys(上场).map(k => [k, (夺冠[k] || 0) / 上场[k]]).sort((a, b) => b[1] - a[1]);
  const 最弱 = 胜率[胜率.length - 1], w = wilson(夺冠[胜率[0][0]], 上场[胜率[0][0]]);
  console.log('按的目的 ' + 策略 + ' / 主动倍率 ' + 强度 + ' / 冷却倍率 ' + 冷却 + ' / 带伤害的两种 ' + (伤害类 ? '开' : '关') + '(2000 局、20000 台)');
  console.log('  最强 ' + 胜率[0][0] + ' ' + (胜率[0][1] * 100).toFixed(1) + '%(区间 ' + w[0].toFixed(1) + '~' + w[1].toFixed(1) + '%)/ 最弱 ' +
    最弱[0] + ' ' + (最弱[1] * 100).toFixed(1) + '% / 差距 ' + (胜率[0][1] / 最弱[1]).toFixed(2) +
    ' 倍 / 批内最高 ' + 批内最高.map(x => x.toFixed(1) + '%').join(' ') + ' / 局长 ' + (局长和 / 局).toFixed(1) + ' 秒');
  console.log('  参与度:整局一分没拿到 ' + pct(零分, 机器) + ' / 一台都没打掉 ' + pct(零杀, 机器) +
    ' / 至少按过一次主动 ' + pct(按过的机器, 机器) + ' / 按过主动但仍一分没拿到 ' + pct(零分但按过, 机器));
  console.log('  按的次数:' + 按 + ' 次共 ' + (按 / 局).toFixed(2) + ' 次/局、每台平均 ' + (按 / 机器).toFixed(2) + ' 次、中位 ' +
    按数分布.slice().sort((a, b) => a - b)[Math.floor(按数分布.length / 2)] + ' 次   按以后 2 秒内打出的击杀 ' + 按后击杀 +
    '(' + pct(按后击杀, 按) + ' 次按里出一次击杀)');
  console.log('  按的都是哪类:' + Object.keys(各类).sort((a, b) => 各类[b] - 各类[a]).map(k => k + ' ' + 各类[k]).join(' / '));
}
