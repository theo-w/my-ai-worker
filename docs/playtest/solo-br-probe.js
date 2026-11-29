#!/usr/bin/env node
// 单人版读数(补充轮二十六):把对手整个拿掉,压力只剩「安全圈越缩越小」,余料改成在圈内随机刷 —— 这样还量得出造法之间的强弱差吗?
// 得分来源换成两条不打人的动作:站进余料点攒分(沿用原规则)、每成功焊上一块余料给 组合分 分;攒满目标分不再算赢(单人版没有对手)。
// 判据:每个造法各自跑独立的一局(同一批种子、同一个圈子),比 平均分 与 活着到局末的比例。强弱比 = 最高平均分 / 最低平均分,阈值定 1.5 倍。
// 「空转」= 这一拍既没站进点里也没捡到东西,用来量单人版有没有重犯同场版那个「整局没事情做」的毛病。
// 关(对照)档跑的还是原来 10 台同场那套,用来证明这份文件与轮十八基线逐字相同。
// 用法:node docs/playtest/solo-br-probe.js [原型html路径] [批号列表] [档名列表(逗号)]
const fs = require('fs'), crypto = require('crypto');
const path = process.argv[2] || 'prototypes/fuse-solo-prototype.html';
const html = fs.readFileSync(path, 'utf8');
const i = html.indexOf('const FUSE = (() => {'), j = html.indexOf('\n})();', i);
if (i < 0 || j < 0) { console.error('没在 ' + path + ' 里找到逻辑模块'); process.exit(1); }
const tmp = '/tmp/jarvis-solobr-module-' + crypto.createHash('md5').update(html).digest('hex').slice(0, 10) + '.js';
fs.writeFileSync(tmp, html.slice(i, j + 6) + '\nmodule.exports = FUSE;\n');
const F = require(tmp);
function mul(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const 批号 = process.argv[3] ? process.argv[3].split(',').map(Number) : [50, 51, 52, 53, 54];
const 档表 = {
  '关(对照)':                          { 单人模式: 0 },
  '单人/刷料2秒/组合10分':              { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 60, 组合分: 10 },
  '单人/刷料1秒/组合10分':              { 单人模式: 1, 单人刷料秒: 1, 单人局秒: 60, 组合分: 10 },
  '单人/刷料3秒/组合10分':              { 单人模式: 1, 单人刷料秒: 3, 单人局秒: 60, 组合分: 10 },
  '单人/刷料2秒/组合0分':               { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 60, 组合分: 0 },
  '单人/刷料2秒/组合25分':              { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 60, 组合分: 25 },
  '单人/刷料2秒/组合10/缩圈快2':        { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 60, 组合分: 10, 缩圈倍率: 2 },
  '单人/刷料2秒/组合10/缩圈慢0.5':      { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 60, 组合分: 10, 缩圈倍率: 0.5 },
  '单人/刷料2秒/组合10/局45秒':         { 单人模式: 1, 单人刷料秒: 2, 单人局秒: 45, 组合分: 10 },
};
const 名单 = process.argv[4] ? process.argv[4].split(',') : Object.keys(档表);
const 每批 = 400, 造法名 = F.PRESET_NAMES;
const 复位 = ['血包个数', '血包混池率', '血包占格', '血包使用秒', '血包回血封顶', '血包寿', '血包路线', '血包每人上限', '血包使用门槛', '血包圈里随机',
  '血包慢回秒', '血包每人总量', '血包风险权重', '血包落点广播', '存活给分', '血包人堆候选', '血包慢回怕打',
  '开场半径倍率', '开场方位抖动', '缩圈倍率', '开场免战秒', '单人模式', '单人刷料秒', '单人局秒', '组合分'];
const 基线 = F.参数;
function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [(c - h) * 100, (c + h) * 100];
}
const pct = (n, d) => (d ? (100 * n / d).toFixed(1) : '0') + '%';
console.log('文件:' + path + '   批号:' + 批号.join(',') + '   每批 ' + 每批 + ' 局   主动 ' + 基线.主动 + ' / 策略 ' + 基线.主动策略 +
  ' / 带伤害的两种 ' + (基线.主动伤害类 ? '开' : '关') + '   拾取量 掉' + 基线.掉料个数 + ' 块/留' + 基线.搜尸秒 + ' 秒   开局捡到 0 块(单人档不带开局余料)');
for (const 名 of 名单) {
  const 档 = 档表[名];
  if (!档) { console.error('没有这个档:' + 名); process.exit(1); }
  for (const k of 复位) F.参数[k] = 档[k] !== undefined ? 档[k] : (k === '血包寿' ? 8 : 0);
  console.log('档【' + 名 + '】单人 ' + (档.单人模式 ? '开(没有对手,压力只剩圈)' : '关(跑原来 10 台同场)') +
    ' / 圈内刷料 ' + (档.单人刷料秒 || 0) + ' 秒一堆 / 焊上一块给 ' + (档.组合分 || 0) + ' 分 / 一局跑 ' + (档.单人局秒 || 0 || 40) +
    ' 秒 / 缩圈 ' + (档.缩圈倍率 || 1) + '×');
  if (!档.单人模式) {   // 对照档:同场 10 台口径,与 heal-br-probe 同一套种子,用来逐字复现轮十八基线
    const 夺冠 = {}, 上场 = {}, 批内最高 = [];
    let 局 = 0, 机器 = 0, 局长和 = 0, 零分 = 0, 零杀 = 0;
    for (const 批 of 批号) {
      const c = {}, cu = {};
      for (let r = 0; r < 每批; r++) {
        const rnd = mul((批 * 1000 + r) * 7919 + 13), idx = [...Array(造法名.length).keys()];
        for (let k = 造法名.length - 1; k > 0; k--) { const s2 = Math.floor(rnd() * (k + 1)); [idx[k], idx[s2]] = [idx[s2], idx[k]]; }
        const pick = []; for (let x = 0; x < 10; x++) pick.push(idx[x % 造法名.length]);
        const m = F.newMatch(F.preset(pick[0]), pick.slice(1).map(F.preset), (批 * 1000 + r) * 17 + 3, 0, 2);
        m.机器[0].名称 = F.PRESET_NAMES[pick[0]];
        F.runAll(m, 420);
        局++; 局长和 += m.tick / 10;
        for (const a of m.机器) { 机器++; 上场[a.名称] = (上场[a.名称] || 0) + 1; if (a.分杀 + a.分点 === 0) 零分++; if (a.击杀 === 0) 零杀++; }
        for (const b of m.机器) cu[b.名称] = (cu[b.名称] || 0) + 1;
        if (m.冠军 && m.冠军 !== "无人存活") { c[m.冠军] = (c[m.冠军] || 0) + 1; 夺冠[m.冠军] = (夺冠[m.冠军] || 0) + 1; }
      }
      批内最高.push(Math.max(...Object.keys(c).map(k => (c[k] || 0) / (cu[k] || 1))));
    }
    const 胜率 = Object.keys(上场).map(k => [k, (夺冠[k] || 0) / 上场[k]]).sort((a, b) => b[1] - a[1]);
    const 最弱 = 胜率[胜率.length - 1], w = wilson(夺冠[胜率[0][0]], 上场[胜率[0][0]]);
    console.log('  同场口径:最强 ' + 胜率[0][0] + ' ' + (胜率[0][1] * 100).toFixed(1) + '%(区间 ' + w[0].toFixed(1) + '~' + w[1].toFixed(1) +
      '%)/ 最弱 ' + 最弱[0] + ' ' + (最弱[1] * 100).toFixed(1) + '% / 差距 ' + (胜率[0][1] / 最弱[1]).toFixed(2) + ' 倍 / 批内最高 ' +
      批内最高.map(x => (x * 100).toFixed(1) + '%').join(' ') + ' / 局长 ' + (局长和 / 局).toFixed(1) + ' 秒 / 整局一分没拿到 ' + pct(零分, 机器) +
      ' / 一台都没打掉 ' + pct(零杀, 机器) + '(' + 局 + ' 局、' + 机器 + ' 台)');
    continue;
  }
  // 单人档:每个造法各自跑一局,同一批号同一局号换造法轮换(种子按造法错开)
  const S = {}; for (const n of 造法名) S[n] = { 局: 0, 活: 0, 分: 0, 零: 0, 分合: 0, 分点: 0, 焊: 0, 搜: 0, 拒: 0, 包满: 0, 超线: 0, 过期: 0, 秒: 0, 有事拍: 0, 拍: 0, 在点拍: 0, 捡拍: 0 };
  let 局 = 0;
  for (const 批 of 批号) for (let r = 0; r < 每批; r++) {
    for (let pi = 0; pi < 造法名.length; pi++) {
      const m = F.newMatch(F.preset(pi), [], (批 * 1000 + r) * 17 + 3 + pi * 7, 0, 0);
      m.机器[0].名称 = 造法名[pi];   // newMatch 会把这台命名为「你的机器」,按造法记数要改回造法名
      const a = m.机器[0];
      const 上限 = (档.单人局秒 || 60) * 10 + 30;
      let 上一搜 = a.搜到;
      while (!m.结束 && m.tick < 上限) {
        F.step(m); F.burnTick(m);
        const 在点 = Math.hypot(a.x - m.点[0], a.y - m.点[1]) <= F.点位半径;
        const 捡到 = a.搜到 > 上一搜; 上一搜 = a.搜到;
        const st = S[a.名称];
        st.拍++; if (在点) st.在点拍++; if (捡到) st.捡拍++; if (在点 || 捡到) st.有事拍++;
        if (!a.活) break;
      }
      const st = S[a.名称];
      st.局++; st.秒 += m.tick / 10; st.分 += a.分数; st.分合 += (a.分合 || 0); st.分点 += a.分点;
      if (a.分数 === 0) st.零++;
      if (a.活) st.活++;
      st.焊 += a.焊上; st.搜 += a.搜到; st.拒 += m.统计.拒焊; st.包满 += a.包满; st.超线 += (a.超线 || 0); st.过期 += m.统计.过期;
      局++;
    }
  }
  const 排 = 造法名.map(n => [n, S[n].局 ? S[n].分 / S[n].局 : 0]).sort((a, b) => b[1] - a[1]);
  const 高 = 排[0], 低 = 排[排.length - 1];
  console.log('  单人一局共 ' + 局 + ' 场(每个造法 ' + S[造法名[0]].局 + ' 场、' + 造法名.length + ' 个造法各跑自己的独立一局)');
  console.log('  平均分档(阈值:最高平均分不超过最低的 1.5 倍):最强 ' + 高[0] + ' ' + 高[1].toFixed(1) + ' 分 / 最弱 ' + 低[0] + ' ' +
    低[1].toFixed(1) + ' 分 / 强弱比 ' + (低[1] ? (高[1] / 低[1]).toFixed(2) : '无穷') + ' 倍');
  console.log('  活着到局末率档(每造法 ' + S[造法名[0]].局 + ' 场,带 95% 波动区间):');
  const 活排 = 造法名.map(n => [n, S[n].活 / S[n].局]).sort((a, b) => b[1] - a[1]);
  for (const [n, v] of 活排) {
    const w = wilson(S[n].活, S[n].局);
    console.log('    ' + n + ' 活着到局末 ' + pct(S[n].活, S[n].局) + '(区间 ' + w[0].toFixed(1) + '~' + w[1].toFixed(1) + '%)、平均分 ' +
      (S[n].分 / S[n].局).toFixed(1) + '(靠焊 ' + (S[n].分合 / S[n].局).toFixed(1) + ' 分、靠站点 ' + (S[n].分点 / S[n].局).toFixed(1) +
      ' 分)、一局焊上 ' + (S[n].焊 / S[n].局).toFixed(2) + ' 块、收进背包 ' + (S[n].搜 / S[n].局).toFixed(2) + ' 块、拒焊 ' + (S[n].拒 / S[n].局).toFixed(2) +
      ' 次、背包满带不动 ' + (S[n].包满 / S[n].局).toFixed(2) + ' 次、到点没人来就过期 ' + (S[n].过期 / S[n].局).toFixed(2) + ' 堆');
  }
  const 总拍 = 造法名.reduce((t, n) => t + S[n].拍, 0), 有事 = 造法名.reduce((t, n) => t + S[n].有事拍, 0), 在点 = 造法名.reduce((t, n) => t + S[n].在点拍, 0), 捡 = 造法名.reduce((t, n) => t + S[n].捡拍, 0);
  console.log('  参与度(单人版对应同场版那个「整局一分没拿到」):整局一分没拿到 ' + pct(造法名.reduce((t, n) => t + S[n].零, 0), 局) +
    '、一局里既没站进点也没捡到东西的时间占 ' + pct(总拍 - 有事, 总拍) + '(站进点里占 ' + pct(在点, 总拍) + '、正在捡到东西的那一拍占 ' + pct(捡, 总拍) +
    ')、平均一局跑 ' + (造法名.reduce((t, n) => t + S[n].秒, 0) / 局).toFixed(1) + ' 秒');
  const 超线 = 造法名.reduce((t, n) => t + S[n].超线, 0);
  console.log('  额度撞线:一局里焊完就超过质量/伤害/推力额度的次数合计 ' + 超线 + ' 次(每台平均 ' + (超线 / 局).toFixed(2) + ' 次)');
}
