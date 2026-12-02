#!/usr/bin/env node
// 背包规则这一个旋钮的影响(补充轮十七):局中捡来的零件先进背包(容量 容量 块),
// 只有「同时」这么几块真的装在机器上、参与质量/伤害/推力/特性,其余带着但不生效。
// 起因是补充轮十六读到「捡来的零件不占额度以后,赢家能靠捡零件一直变大」,最高胜率从 15.3% 涨到 15.8%。
// 上限咬不咬得住要看捡的量,所以顺带扫两个拾取量旋钮:掉料个数(淘汰一台掉几块)、搜尸秒(原地能被捡多久)。
// 换装 = "最优"(脚本每次都换成背包里最值钱的几块,是玩家自己挑的上限)或 "不换"(先捡的先占住位子,是下限)。
// 用法:node docs/playtest/bag-cap-probe.js <原型html路径> [批号列表] [配置表] [情形表]
//   配置表每一项形如 容量x同时:换装        例:4x2:最优,4x2:不换,4x3:最优,99x99:最优(等于不设上限)
//   情形表每一项形如 掉料个数/搜尸秒       例:1/3(现状),2/6(捡得多)
const fs = require('fs'), crypto = require('crypto');
const path = process.argv[2] || 'prototypes/fuse-royale-prototype.html';
const html = fs.readFileSync(path, 'utf8');
const i = html.indexOf('const FUSE = (() => {'), j = html.indexOf('\n})();', i);
if (i < 0 || j < 0) { console.error('没在 ' + path + ' 里找到逻辑模块'); process.exit(1); }
const tmp = '/tmp/jarvis-bag-module-' + crypto.createHash('md5').update(html).digest('hex').slice(0, 10) + '.js';
fs.writeFileSync(tmp, html.slice(i, j + 6) + '\nmodule.exports = FUSE;\n');
const F = require(tmp);
function mul(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const N = F.PRESET_NAMES.length, 每批 = 400;
const 批号 = process.argv[3] ? process.argv[3].split(',').map(Number) : [50, 51, 52, 53, 54];
const 配置表 = process.argv[4]
  ? process.argv[4].split(',').map(s => { const [cx, 换] = s.split(':'); const [c, t] = cx.split('x'); return { 容量: +c, 同时: +t, 换装: 换 || '最优' }; })
  : [{ 容量: 4, 同时: 2, 换装: '最优' }];
const 情形表 = process.argv[5]
  ? process.argv[5].split(',').map(s => { const [n, sec] = s.split('/'); return { 掉料: +n, 秒: +sec }; })
  : [{ 掉料: F.参数.掉料个数, 秒: F.参数.搜尸秒 }];
// Wilson 95% 波动区间:区间上限越线就不能写成"达标",这份原型一直用这个口径
function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [(c - h) * 100, (c + h) * 100];
}
const pct = (n, d) => (100 * n / d).toFixed(1) + '%';
console.log('文件:' + path + '   批号:' + 批号.join(',') + '   每批 ' + 每批 + ' 局   背面倍率 ' + F.参数.背面倍率);
for (const sc of 情形表) {
  for (const cfg of 配置表) {
    F.背包规则.容量 = cfg.容量; F.背包规则.同时 = cfg.同时; F.背包规则.换装 = cfg.换装;
    F.参数.掉料个数 = sc.掉料; F.参数.搜尸秒 = sc.秒;
    const 夺冠 = {}, 上场 = {}, 批内最高 = [];
    let 局 = 0, 机器 = 0, 局长和 = 0, 零分 = 0, 零杀 = 0, 掉料 = 0, 捡起 = 0, 过期 = 0, 拒焊 = 0, 包满 = 0, 换装次数 = 0;
    let 捡到过的机器 = 0, 装过的机器 = 0, 背包件数和 = 0, 在用件数和 = 0, 局中收进数和 = 0;
    let 背包2块以上 = 0, 背包3块以上 = 0, 撞过容量 = 0, 撞过同时 = 0;
    const 按造法收进 = {};
    for (const 批 of 批号) {
      let 批夺冠 = {}, 批上场 = {};
      for (let r = 0; r < 每批; r++) {
        const rnd = mul((批 * 1000 + r) * 7919 + 13), idx = [...Array(N).keys()];
        for (let k = N - 1; k > 0; k--) { const s2 = Math.floor(rnd() * (k + 1)); [idx[k], idx[s2]] = [idx[s2], idx[k]]; }
        const pick = []; for (let x = 0; x < 10; x++) pick.push(idx[x % N]);
        const m = F.newMatch(F.preset(pick[0]), pick.slice(1).map(F.preset), (批 * 1000 + r) * 17 + 3, 0, 2);
        m.机器[0].名称 = F.PRESET_NAMES[pick[0]];   // 第 0 台是"你的机器",按它的预设名记账,和 winner-rule-baseline 一致
        F.runAll(m, 420);
        局++; 局长和 += m.tick / 10;
        掉料 += m.统计.掉料; 捡起 += m.统计.捡起; 过期 += m.统计.过期; 拒焊 += m.统计.拒焊;
        包满 += m.统计.包满 || 0; 换装次数 += m.统计.换装 || 0;
        for (const a of m.机器) {
          机器++; 上场[a.名称] = (上场[a.名称] || 0) + 1; 批上场[a.名称] = (批上场[a.名称] || 0) + 1;
          if (a.分杀 + a.分点 === 0) 零分++;
          if (a.击杀 === 0) 零杀++;
          if (a.搜到 > 0) 捡到过的机器++;
          if (a.焊上 > 0) 装过的机器++;
          背包件数和 += a.背包.length; 在用件数和 += (a.生效 || []).length; 局中收进数和 += a.焊上;
          if (a.背包.length >= 2) 背包2块以上++;
          if (a.背包.length >= 3) 背包3块以上++;
          if (a.背包.length >= cfg.容量) 撞过容量++;
          if ((a.生效 || []).length >= cfg.同时 && a.背包.length > cfg.同时) 撞过同时++;
          const k2 = (按造法收进[a.名称] = 按造法收进[a.名称] || { 台: 0, 收: 0 });
          k2.台++; k2.收 += a.焊上;
        }
        if (m.冠军 && m.冠军 !== "无人存活") { 夺冠[m.冠军] = (夺冠[m.冠军] || 0) + 1; 批夺冠[m.冠军] = (批夺冠[m.冠军] || 0) + 1; }
      }
      let mx = 0; for (const k in 批上场) mx = Math.max(mx, (批夺冠[k] || 0) / 批上场[k]);
      批内最高.push(mx);
    }
    const 胜率 = Object.keys(上场).map(k => [k, (夺冠[k] || 0) / 上场[k]]).sort((a, b) => b[1] - a[1]);
    const 最强 = 胜率[0], 最弱 = 胜率[胜率.length - 1];
    const [lo, hi] = wilson(夺冠[最强[0]] || 0, 上场[最强[0]]);
    console.log('[掉 ' + sc.掉料 + ' 块/堆、原地留 ' + sc.秒 + ' 秒] 背包 ' + cfg.容量 + ' 格 / 同时用 ' + cfg.同时 + ' 块 / 换装' + cfg.换装 + '(' + 局 + ' 局、' + 机器 + ' 台)');
    console.log('  最强 ' + 最强[0] + ' ' + (最强[1] * 100).toFixed(1) + '%(区间 ' + lo.toFixed(1) + '~' + hi.toFixed(1) + '%)/ 最弱 ' +
      最弱[0] + ' ' + (最弱[1] * 100).toFixed(1) + '% / 差距 ' + (最强[1] / 最弱[1]).toFixed(2) +
      ' 倍 / 批内最高 ' + 批内最高.map(x => (x * 100).toFixed(1) + '%').join(' '));
    console.log('  局长 ' + (局长和 / 局).toFixed(1) + ' 秒 / 整局一分没拿到 ' + pct(零分, 机器) + ' / 没打掉任何一台 ' + pct(零杀, 机器));
    console.log('  零件堆 ' + (掉料 / 局).toFixed(1) + ' 堆/局(共 ' + 掉料 + ' 块)/ 收进背包 ' + pct(捡起, 掉料) + ' / 到点没人来 ' + pct(过期, 掉料) +
      ' / 背包满而抢不动 ' + 包满 + ' 次(每台平均 ' + (包满 / 机器).toFixed(2) + ' 次) / 至少收进过一块的机器 ' + pct(捡到过的机器, 机器));
    console.log('  结束时平均背包 ' + (背包件数和 / 机器).toFixed(2) + ' 块 / 平均在用 ' + (在用件数和 / 机器).toFixed(2) +
      ' 块 / 每台局中收进 ' + (局中收进数和 / 机器).toFixed(2) + ' 块 / 结束时背包 2 块以上 ' + pct(背包2块以上, 机器) +
      ' / 3 块以上 ' + pct(背包3块以上, 机器) + ' / 撞满背包的机器 ' + pct(撞过容量, 机器) + ' / 背包多于同时上限的机器 ' + pct(撞过同时, 机器));
    console.log('  换装 ' + (换装次数 / 局).toFixed(2) + ' 次/局 / 最强的三台各自局中收进:' +
      胜率.slice(0, 3).map(k => k[0] + ' ' + (按造法收进[k[0]] ? (按造法收进[k[0]].收 / 按造法收进[k[0]].台).toFixed(2) : '0') + ' 块').join('、'));
  }
}
