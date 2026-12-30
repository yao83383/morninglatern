# 内容数据规范（引擎按此实现，内容按此编写）

所有文件都是 CommonJS：`module.exports = {...}`。中文文本每句尽量不超过 2 行，每行约 22 个全角字。对话文本里可以用 `\n` 手动换行。

## js/data/db.js
```js
module.exports = {
  heroes: {
    silas: {
      name: '塞拉斯', cls: '剑士', sprite: 'silas', battler: 'silas', portrait: 'silas',
      base:   { hp: 80, mp: 10, atk: 14, def: 8, mag: 5, mdf: 5, spd: 10 },  // 1 级属性
      growth: { hp: 14, mp: 2, atk: 2.2, def: 1.5, mag: 0.6, mdf: 0.8, spd: 0.6 }, // 每级增长，可为小数，引擎取整
      skills: { 1: 'slash', 4: 'xxx' },          // 等级 -> 技能 id
      equip: { weapon: 'bronze_sword', armor: 'cloth' }, // 初始装备
    },
    ...
  },
  skills: {
    slash: { name:'重斩', mp:3, target:'enemy', type:'phys', power:150, element:null, desc:'…', anim:'slash' },
    // target: enemy | enemies | ally | allies | self | ally_dead
    // type:   phys | mag | heal | revive | buff_def | buff_atk | cure（解毒）
    // element: null | fire | ice | thunder | holy | dark
    // anim: slash | fire | ice | thunder | holy | heal | dark | hit （引擎内置特效）
    // field: true 表示可在地图菜单中使用（只对 heal/revive/cure 有效）
  },
  items: {
    herb: { name:'疗伤草', price:20, type:'use', target:'ally', effect:{ hp:60 }, desc:'恢复60HP', field:true, battle:true },
    // effect 可组合: hp, mp, hpPct(0~1), revive(复活后HP比例), cure:true, damage:{power, element}(对敌, target:'enemy'/'enemies')
    // 特殊 effect: expBoost: 3（之后 3 场战斗经验×2）, repel: 150（150 步内不遇敌）
    bronze_sword: { name:'青铜剑', price:100, type:'weapon', atk:6, equip:['silas'], desc:'' },
    cloth: { name:'布衣', price:40, type:'armor', def:3, mdf:1, equip:['silas','mira','bran'], desc:'' },
    // type: use | weapon | armor | key（关键道具，不可使用/出售）
  },
  enemies: {
    jelly: { name:'青果冻', sprite:'e_jelly', hp:30, mp:0, atk:9, def:3, mag:3, mdf:2, spd:6,
             exp:6, gold:5, drops:[['herb',0.2]], weak:['fire'], resist:[], skills:[['attack',3],['acid',1]] },
    // skills: [skillId, 权重]，'attack' 为普通攻击；敌人技能也写在 skills 表里
    // boss: true 表示不可逃跑，immune:['poison'] 可选
  },
  groups: {
    field_1: { enemies:['jelly','jelly'], bg:'field' },  // bg: field | cave | boss
  },
  shops: {
    village_items: ['herb', 'ether_drop', ...],
  },
  speakers: {   // 对话说话人
    silas: { name:'塞拉斯', portrait:'silas' },
    elder: { name:'奥德村长', portrait:'elder' },
    sys:   { name:'' },  // 旁白，无名字
  },
  // 广告奖池已移到 js/data/ad_rewards.js（格式与设计见 docs/AD_ECONOMY.md），db.js 不再有 adRewards
  start: { map:'village', x:10, y:10, dir:'down', party:['silas','mira'], gold:100, items:{ herb:3 }, script:'intro' },
};
```
状态异常 Demo 只做 `poison`（毒，每回合扣 8% 最大HP）。技能/物品可带 `status:'poison', chance:0.3`。

## js/data/maps.js
```js
module.exports = {
  village: {
    name: '晨风村',
    tiles: [ '....TTTT', ... ],          // 所有行等长，字符见 GDD 4.2
    encounter: null,                      // 或 { steps: 22, groups: ['field_1','field_2'] } 平均多少步遇敌一次
    dark: false,                          // true = 洞窟暗色滤镜
    events: [
      { id:'elder', type:'npc', x:5, y:4, sprite:'elder', dir:'down', move:'still', script:'talk_elder' },
      // move: still | wander（在出生点 2 格内随机走）
      { id:'chest_v1', type:'chest', x:3, y:2, item:'herb', qty:2 },   // 或 gold: 50
      { id:'to_field', type:'warp', x:15, y:19, to:'field', tx:8, ty:3, dir:'down' },  // 踩上触发
      { id:'save_v', type:'save', x:7, y:7 },                           // 存档点：调查 → 存档 + 全回复
      { id:'t1', type:'trigger', x:10, y:12, script:'xxx', once:true }, // 踩上触发脚本
      { id:'sign1', type:'sign', x:4, y:6, script:'read_sign' },       // 调查触发（不可见，叠在阻挡 tile 上）
    ],
  },
};
```
所有事件都可以带条件：`showIf:'flagName'` 表示 flag 为真时才存在，`hideIf:'flagName'` 表示 flag 为真时消失。
注意：npc / chest / save 会阻挡移动；warp 和 trigger 不阻挡。所有 id 在同一张地图内唯一，宝箱 id 必须全局唯一（用于记录是否已开）。

## js/data/scripts.js
```js
module.exports = {
  talk_elder: [
    ['if', 'got_shard', 'elder_after'],   // flag 为真则跳到另一个脚本（goto），否则继续往下
    ['say', 'elder', '塞拉斯，星灯熄灭了……'],
    ['choice', '要出发吗？', [['出发', 'elder_yes'], ['再准备一下', null]]],  // null = 结束
    ['set', 'talked_elder'],              // 设置 flag
    ['unset', 'x'],
  ],
};
```
指令全集：
| 指令 | 说明 |
|---|---|
| `['say', speakerId, text]` | 对话框 |
| `['if', flag, scriptId]` / `['ifnot', flag, scriptId]` | 条件跳转 |
| `['goto', scriptId]` | 跳转 |
| `['choice', prompt, [[label, scriptId|null], ...]]` | 选项 |
| `['set', flag]` / `['unset', flag]` | flag |
| `['item', itemId, qty]` | 获得道具（负数为失去），自动提示 |
| `['gold', n]` | 获得金币 |
| `['join', heroId]` / `['leave', heroId]` | 入队、离队 |
| `['heal']` | 全队完全回复 |
| `['inn', price]` | 旅店：询问 → 扣钱 → 黑屏 → 回复 |
| `['shop', shopId]` | 打开商店（买 / 卖） |
| `['battle', groupId, loseScript?]` | 剧情战；失败默认 Game Over；可指定 loseScript |
| `['warp', mapId, x, y, dir]` | 传送（带淡入淡出） |
| `['face', eventId, dir]` | 改变 NPC 朝向（eventId 为 'player' 时改主角） |
| `['move', eventId, 'UUDDLLRR']` | NPC/主角按路径行走（U/D/L/R） |
| `['show', eventId]` / `['hide', eventId]` | 等价于设置 flag：hide 会写入 `_hide_<map>_<id>` |
| `['wait', frames]` | 等待（60 帧 = 1 秒） |
| `['shake', frames]` | 屏幕震动 |
| `['flash', '#ffffff']` | 闪屏 |
| `['fadeout']` / `['fadein']` | 淡出 / 淡入 |
| `['tile', x, y, ch]` | 修改当前地图某格（如 `L`→`l` 点亮星灯），会写入存档 |
| `['notice', text]` | 屏幕中间的提示条 |
| `['end_demo']` | Demo 结束画面 |
| `['bgm', trackId]` / `['bgm', null]` | 切换 / 停止背景音乐（曲目见 js/data/music.js） |
| `['se', name]` | 播放音效（见 js/systems/audio.js 的 SFX） |

地图可选字段：`bgm: 'village'`，默认 cave* → cave、field → field、其他 → village；`safe: [[x1,y1,x2,y2], ...]` 不遇敌区域。
