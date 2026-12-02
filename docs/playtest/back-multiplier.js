#!/usr/bin/env node
// 背面判定这一个规则单独的影响:把「背面倍率」设成 1 就等于关掉它(只留搜尸),
// 扫 1/1.5/2/3 用来看倍率定多少合适、以及它到底是不是一个压胜率的旋钮。
// 额度口径(捡来的零件占不占三条额度)跟着被跑的那份原型走,所以同一份脚本能跑新旧两版做对照。
// 用法:node docs/playtest/back-multiplier.js <原型html路径> [批号列表] [倍率列表]
const fs = require('fs'), crypto = require('crypto');
const html = fs.readFileSync(process.argv[2] || 'prototypes/fuse-royale-prototype.html', 'utf8');
const i = html.indexOf('const FUSE = (() => {'), j = html.indexOf('\n})();', i);
if (i < 0 || j < 0) { console.error('没找到逻辑模块'); process.exit(1); }
const tmp = '/tmp/jarvis-multiplier-module-' + crypto.createHash('md5').update(html).digest('hex').slice(0, 10) + '.js';
fs.writeFileSync(tmp, html.slice(i, j + 6) + '\nmodule.exports = FUSE;\n');
const F = require(tmp);
function mul(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const N = F.PRESET_NAMES.length, 每批 = 400;
const 批号 = process.argv[3] ? process.argv[3].split(',').map(Number) : [90, 91, 92, 93, 94];
const 倍率表 = process.argv[4] ? process.argv[4].split(',').map(Number) : [1, 1.5, 2, 3];
console.log('文件:' + (process.argv[2] || 'prototypes/fuse-royale-prototype.html') + '   批号:' + 批号.join(',') + '   每批 ' + 每批 + ' 局');
for (const 倍率 of 倍率表) {
  F.参数.背面倍率 = 倍率;
  const 夺冠 = {}, 上场 = {}; let 局 = 0, 局长和 = 0, 零分 = 0, 机器 = 0;
  for (const 批 of 批号) for (let r = 0; r < 每批; r++) {
    const rnd = mul((批 * 1000 + r) * 7919 + 13), idx = [...Array(N).keys()];
    for (let k = N - 1; k > 0; k--) { const s2 = Math.floor(rnd() * (k + 1)); [idx[k], idx[s2]] = [idx[s2], idx[k]]; }
    const pick = []; for (let x = 0; x < 10; x++) pick.push(idx[x % N]);
    const m = F.newMatch(F.preset(pick[0]), pick.slice(1).map(F.preset), (批 * 1000 + r) * 17 + 3, 0, 2);
    m.机器[0].名称 = F.PRESET_NAMES[pick[0]];   // 第 0 台是"你的机器",按它的预设名记账,和 winner-rule-baseline 一致
    F.runAll(m, 420);
    局++; 局长和 += m.tick / 10;
    for (const a of m.机器) { 机器++; 上场[a.名称] = (上场[a.名称] || 0) + 1; if (a.分杀 + a.分点 === 0) 零分++; }
    if (m.冠军 && m.冠军 !== "无人存活") 夺冠[m.冠军] = (夺冠[m.冠军] || 0) + 1;
  }
  const 胜率 = Object.keys(上场).map(k => [k, (夺冠[k] || 0) / 上场[k]]).sort((a, b) => b[1] - a[1]);
  const 最弱 = 胜率[胜率.length - 1];
  console.log('背面倍率 ' + 倍率 + ':最强 ' + 胜率[0][0] + ' ' + (胜率[0][1] * 100).toFixed(1) + '% / 最弱 ' +
    最弱[0] + ' ' + (最弱[1] * 100).toFixed(1) + '% / 差距 ' + (胜率[0][1] / 最弱[1]).toFixed(2) +
    ' / 局长 ' + (局长和 / 局).toFixed(1) + ' 秒 / 整局零分 ' + (零分 / 机器 * 100).toFixed(1) + '%');
}
