#!/usr/bin/env node
// 场上随机冒出「血包」能不能把参与度推动、会不会把平衡做坏(补充轮十九)。
// 血包 = 场上随机点冒出来的一次性回血物,原地留几秒,走到就回血;它不产生分数,所以理论上只改变「活得久不久」。
// 血包个数 = 0 是关掉这条规则的对照档:关掉时这段代码不取随机数,所以读数应与基线逐字一致。
// 血包路线 = 0 顺路捡(不为它改路线)、1 血不满 70% 就专门为最近的一包改路线。
// 用法:node docs/playtest/heal-probe.js <原型html路径> [批号列表] [血包个数表] [回血表] [血包寿表] [血包路线表] [每台上限表]
const fs = require('fs'), crypto = require('crypto');
const path = process.argv[2] || 'prototypes/fuse-healpack-prototype.html';
const html = fs.readFileSync(path, 'utf8');
const i = html.indexOf('const FUSE = (() => {'), j = html.indexOf('\n})();', i);
if (i < 0 || j < 0) { console.error('没在 ' + path + ' 里找到逻辑模块'); process.exit(1); }
const tmp = '/tmp/jarvis-heal-module-' + crypto.createHash('md5').update(html).digest('hex').slice(0, 10) + '.js';
fs.writeFileSync(tmp, html.slice(i, j + 6) + '\nmodule.exports = FUSE;\n');
const F = require(tmp);
function mul(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const 批号 = process.argv[3] ? process.argv[3].split(',').map(Number) : [50, 51, 52, 53, 54];
const 个数表 = process.argv[4] ? process.argv[4].split(',').map(Number) : [0, F.参数.血包个数];
const 回血表 = process.argv[5] ? process.argv[5].split(',').map(Number) : [F.参数.血包回血];
const 寿表 = process.argv[6] ? process.argv[6].split(',').map(Number) : [F.参数.血包寿];
const 路线表 = process.argv[7] ? process.argv[7].split(',').map(Number) : [0, 1];
const 上限表 = process.argv[8] ? process.argv[8].split(',').map(Number) : [F.参数.血包每人上限];
const N = F.PRESET_NAMES.length, 每批 = 400;
function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [(c - h) * 100, (c + h) * 100];
}
const pct = (n, d) => (d ? (100 * n / d).toFixed(1) : '0') + '%';
console.log('文件:' + path + '   批号:' + 批号.join(',') + '   每批 ' + 每批 + ' 局   主动 ' + F.参数.主动 + ' / 策略 ' + F.参数.主动策略 +
  ' / 带伤害的两种 ' + (F.参数.主动伤害类 ? '开' : '关') + '   拾取量 掉' + F.参数.掉料个数 + ' 块/留' + F.参数.搜尸秒 + ' 秒');
for (const 个数 of 个数表) for (const 回血 of 回血表) for (const 寿 of 寿表) for (const 路线 of 路线表) for (const 上限 of 上限表) {
  F.参数.血包个数 = 个数; F.参数.血包回血 = 回血; F.参数.血包寿 = 寿; F.参数.血包路线 = 路线; F.参数.血包每人上限 = 上限;
  if (个数 === 0 && 路线 === 1) continue;   // 关掉规则就没有路线可谈
  const 夺冠 = {}, 上场 = {}, 批内最高 = [];
  let 局 = 0, 机器 = 0, 局长和 = 0, 零分 = 0, 零杀 = 0, 出 = 0, 捡 = 0, 过期 = 0, 救场 = 0;
  let 捡过的机器 = 0, 捡过且零分 = 0, 捡过且夺冠 = 0, 捡过且活着 = 0, 没捡过 = 0, 没捡过且夺冠 = 0, 没捡过且活着 = 0, 捡数分布 = [];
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
      出 += m.统计.血包出; 捡 += m.统计.血包捡; 过期 += m.统计.血包过期; 救场 += m.统计.血包救场;
      for (const a of m.机器) {
        机器++; 上场[a.名称] = (上场[a.名称] || 0) + 1;
        if (a.分杀 + a.分点 === 0) 零分++;
        if (a.击杀 === 0) 零杀++;
        const 捡过 = a.捡血 > 0;
        if (捡过) { 捡过的机器++; 捡数分布.push(a.捡血); if (a.分杀 + a.分点 === 0) 捡过且零分++; if (a.活) 捡过且活着++; }
        else { 没捡过++; if (a.活) 没捡过且活着++; }
      }
      for (const b of m.机器) cu[b.名称] = (cu[b.名称] || 0) + 1;
      if (m.冠军 && m.冠军 !== "无人存活") {
        c[m.冠军] = (c[m.冠军] || 0) + 1; 夺冠[m.冠军] = (夺冠[m.冠军] || 0) + 1;
        const 王 = m.机器.find(x => x.名称 === m.冠军);
        if (王 && 王.捡血 > 0) 捡过且夺冠++; else 没捡过且夺冠++;
      }
    }
    批内最高.push(Math.max(...Object.keys(c).map(k => (c[k] || 0) / (cu[k] || 1))));
  }
  const 胜率 = Object.keys(上场).map(k => [k, (夺冠[k] || 0) / 上场[k]]).sort((a, b) => b[1] - a[1]);
  const 最弱 = 胜率[胜率.length - 1], w = wilson(夺冠[胜率[0][0]], 上场[胜率[0][0]]);
  const 中位 = 捡数分布.length ? 捡数分布.slice().sort((a, b) => a - b)[Math.floor(捡数分布.length / 2)] : 0;
  console.log('血包 ' + 个数 + ' 包/局 / 回血 ' + 回血 + ' / 留 ' + 寿 + ' 秒 / 路线 ' + (路线 ? '血不满就专门去捡' : '顺路捡') +
    ' / 每台上限 ' + (上限 || '不限') + '(2000 局、20000 台)');
  console.log('  最强 ' + 胜率[0][0] + ' ' + (胜率[0][1] * 100).toFixed(1) + '%(区间 ' + w[0].toFixed(1) + '~' + w[1].toFixed(1) + '%)/ 最弱 ' +
    最弱[0] + ' ' + (最弱[1] * 100).toFixed(1) + '% / 差距 ' + (胜率[0][1] / 最弱[1]).toFixed(2) + ' 倍 / 批内最高 ' +
    批内最高.map(x => (x * 100).toFixed(1) + '%').join(' ') + ' / 局长 ' + (局长和 / 局).toFixed(1) + ' 秒');
  console.log('  参与度:整局一分没拿到 ' + pct(零分, 机器) + ' / 一台都没打掉 ' + pct(零杀, 机器) +
    ' / 至少捡到一包 ' + pct(捡过的机器, 机器) + ' / 捡过血包但仍一分没拿到 ' + pct(捡过且零分, 机器));
  console.log('  血包:出 ' + 出 + ' 个(' + (出 / 局).toFixed(1) + ' 个/局)、捡到 ' + 捡 + ' 个(' + pct(捡, 出) + ')、到点没人来 ' + pct(过期, 出) +
    '、每台平均捡到 ' + (捡 / 机器).toFixed(2) + ' 个、捡到过的机器中位 ' + 中位 + ' 个、低血时救场 ' + 救场 + ' 次');
  console.log('  捡到血包的那台 vs 没捡到的:夺冠 ' + pct(捡过且夺冠, 捡过的机器) + ' vs ' + pct(没捡过且夺冠, 没捡过) +
    '、活到终局 ' + pct(捡过且活着, 捡过的机器) + ' vs ' + pct(没捡过且活着, 没捡过));
}
