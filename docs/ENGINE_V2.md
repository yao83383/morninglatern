# 引擎 v2 规范（完整版新增功能的数据契约）

在 docs/DATA_SPEC.md 基础上扩展。旧格式全部继续有效。

## 1. 章节内容模块
每章写成一个独立文件 `js/data/chapters/chN.js`（N = 2..5），**不要改 db.js / maps.js / scripts.js 以外别人的章节文件**：
```js
module.exports = {
  maps: { ... }, scripts: { ... },
  heroes: {}, skills: {}, items: {}, enemies: {}, groups: {}, shops: {}, speakers: {},
  quests: {}, recipes: {},
};
```
`js/data/content.js` 会把各章合并进 DB / MAPS / SCRIPTS；**key 重复会报错**，所以 id 要带章节前缀（如 `c3_xxx`）。
第一章仍在 db.js / maps.js / scripts.js 中，全局通用的东西（四名英雄、通用道具、状态技能）也放在 db.js。

## 2. 状态异常
| status | 效果 | 战后 |
|---|---|---|
| poison 毒 | 每次行动前扣 8% 最大 HP | 保留 |
| silence 沉默 | 不能使用魔法类技能（type 为 mag / heal / revive / cure / buff_*，或 `magic:true`） | 解除 |
| sleep 睡眠 | 不能行动，ATB 不增长；受到物理伤害或约 8 秒后醒来 | 解除 |
| stone 石化 | 不能行动，视为倒下（全员倒下或石化 = 失败） | 保留 |

- 技能和物品可以带 `status:'silence', chance:0.4` 附加状态。
- 道具的 `effect.cure` 可以写 `true`（解除全部状态）或数组，如 `['poison','silence']`。
- 技能 `type:'cure'` 可以带 `cures:[...]`，默认解除除石化外的所有状态。
- 敌人和饰品都可以带 `immune:[...]`。

## 3. 饰品栏
- 装备槽为 `weapon / armor / acc`。
- 道具 `type:'accessory'`，字段有 atk/def/mag/mdf/spd/hp/mp、`immune:[...]`、`equip:[heroIds]`（可省略，表示所有人可装备）。

## 4. 角色特色系统
- **塞拉斯：誓约槽**（`special:'oath'`）。受到伤害、攻击命中时积累，满 100 后战斗指令出现「誓约」，消耗全部誓约值、不耗 MP，释放 `oath` 表里当前等级可用的最高技能：`heroes.silas.oath = { 1:'oath_xxx', 20:'oath_yyy' }`。
- **米拉：星图石碑**。地图事件 `{type:'stele', skill:'skill_id', hero:'mira'}`，调查后学会该技能，写入存档 `hero.extra`。
- **布兰：锻造**。脚本指令 `['forge']` 打开锻造界面，布兰必须在队伍中。配方写在 `recipes: { id: { result:'item_id', materials:{ mat_id:2 }, gold:300 } }`。
  - 素材道具 `type:'material'`，主要由敌人掉落，可以出售。
- **艾琳：魔导书**（`special:'resonance'`）。道具 `{type:'tome', skill:'skill_id', hero:'eileen'}` 在物品菜单中使用即可学会。
  - 战斗中连续施放同属性魔法时，每层威力 +20%，最多 3 层；换属性后重置。

## 5. 迷宫机关（地图事件）
| type | 字段 | 说明 |
|---|---|---|
| `boulder` | sprite 默认 'boulder' | 主角朝它走就推动一格（前方必须可走且无事件）。离开地图后复位，除非 `fixedIf` flag 为真 |
| `plate` | `flag`, `script?` | 压力板（不阻挡）。有巨石压着时 flag 为真，巨石移开后 flag 变假；带 `latch:true` 的一旦压下就保持为真。首次压下时执行 script |
| `switch` | `flag`, `script?` | 调查后切换 flag，显示 switch_off / switch_on |
| `block` | `sprite`（objects 中的 key） | 阻挡物，比如闸门 gate、冰块、封印，通常配合 `hideIf:'flag'` 使用；可带 `script`，调查时执行（比如检查钥匙） |
| `stele` | `skill`, `hero` | 星图石碑 |
| `ship` | — | 船，见第 6 节 |

## 6. 大地图与船
- 大地图就是一张普通地图，加 `world:true`（不显示地图名横幅）。城镇和迷宫入口用 warp 事件放在图标格上。
- 船：flag `has_ship` 为真时出现。船的位置存在 `state.ship = {map,x,y}`，初始位置由脚本 `['ship', map, x, y]` 设定。
  - 主角面朝船调查即可登船。登船后只能在 `~` 水面移动，朝陆地方向走一步即下船，船停在原地。
  - 航行时使用 BGM `sail`，地图的 `seaEncounter:{steps, groups}` 是海上遇敌。

## 7. 支线任务
`quests: { id: { name:'', giver:'', desc:'', start:'flag', done:'flag', reward:'说明文字' } }`。菜单里的「任务」会列出已开始和已完成的任务，由 flag 驱动，具体奖励用脚本发放。

## 8. 新脚本指令
| 指令 | 说明 |
|---|---|
| `['chapter', n, '章节标题']` | 章节标题卡（黑屏大字），同时设置 state.chapter = n |
| `['forge']` | 锻造界面 |
| `['learn', heroId, skillId]` | 直接学会技能（带提示） |
| `['ship', mapId, x, y]` | 放置船（同时设 has_ship） |
| `['status', heroId, 'stone' 或 null]` | 设置或清除状态 |
| `['tip', '文字']` | 新手提示框（同一句只出现一次） |
| `['end_game']` | 全剧终（滚动制作人员表） |
| `['bgm', id]` / `['se', id]` | 已有 |

第一章结尾的 `end_demo` 改为接续第二章，即 `['goto','c2_start']`。

## 9. 新地图字符（GDD 4.2 之外）
| 字符 | tile | 阻挡 | 说明 |
|---|---|---|---|
| `S` | snow | | 雪地 |
| `Y` | snow_tree | ✔ | 雪松 |
| `I` | ice | | 冰面（可走） |
| `K` | cactus | ✔ | 仙人掌（透明底，下面垫地面） |
| `z` | dune | | 沙丘纹理沙地 |
| `q` | lava / lava2 | ✔ | 熔岩，带动画 |
| `g` | ash | | 火山灰地面 |
| `W` | stone_wall | ✔ | 城墙、遗迹墙 |
| `E` | ruins_floor | | 遗迹石板 |
| `H` | statue | ✔ | 石像（透明底） |
| `t` | carpet | | 红地毯 |
| `k` | bookshelf | ✔ | 书架 |
| `h` | altar | ✔ | 祭坛（透明底） |
| `j` | tower_wall | ✔ | 魔塔墙（暗紫） |
| `J` | tower_floor | | 魔塔地面 |
| `v` | swamp | | 沼泽（可走） |
| `U` | city | | 大地图城市图标 |
| `A` | castle | | 大地图城堡图标 |
| `Q` | tower | | 大地图塔图标 |
| `O` | dock | | 码头木板 |
| `m` | snow_mountain | ✔ | 雪山 |
| `a` | sand_rock | ✔ | 沙漠岩石（透明底） |

新增 objects：boulder, plate, plate_on, switch_off, switch_on, gate, ice_block, seal, stele, ship, anvil。
新增 chars：eileen，以及各章 NPC（以 STORY.md 为准）。新增 battlers：eileen。

## 10. 引擎确认（回复 STORY.md 第 11 节）
1. 武器、防具和饰品上的 `mag` / `mdf` / `spd` / `hp` / `mp` 加成都会生效。
2. 无属性魔法不参与共鸣：不叠层，也不会重置层数。
3. 新指令 `['ifitem', itemId, n, scriptId]`：持有数量 ≥ n 时跳转；`['ifgold', n, scriptId]`：金币 ≥ n 时跳转。
4. "不可回头"由第五章负责人用单向 warp 加 hideIf 实现，引擎不需要额外机制。
5. 不写 `once` 的 trigger 每次踩上都会触发，可以放心用作大地图入口。
6. **新增分区遇敌**：地图可以写 `encounterZones: [{ rect:[x1,y1,x2,y2], steps, groups }]`，主角所在区域的遇敌表优先，不在任何区域时用 `encounter`。大地图可以按区域设置不同强度的遇敌。
7. 第一章里占用 `c2_` 前缀的 5 个敌群已经改名为 `cv2_*`，第二章可以直接用 `c2_` 前缀。

## 11. 整合阶段新增（第二轮）
- **敌群字段**：`groups.x = { enemies:[...], bg:'desert', bgm:'boss2' }`。
  - `bgm` 为该场战斗的曲目，不写时按 boss → `boss`、其余 → `battle`。
  - `bg` 可选值：field / cave / boss / desert / sea / snow / marsh / ruins / library / monastery / tower / abyss。
- **配方字段**：`recipes.x.chapter = N`，表示第 N 章起才在锻造界面显示；不写时按 id 前缀 cN_ 推断，无前缀视为第 1 章。
- **巨石**：`fixedIf:'flag'` 已实现。该 flag 为真时，巨石保持最后被推到的位置，存入存档；否则离开地图后复位。
- **trigger**：踩上 trigger 并执行脚本、传送或进入战斗后，当帧不会再多走一格。
- **对齐 STORY**：
  - 沉默只封印 mag / heal / revive / cure 类技能，不包括 buff_*，也就是战吼、铁壁不受沉默影响。
  - 元素共鸣只对火、冰、雷生效。
- **片尾**：`end_game` 播放 `credits` 曲目，背景是清晨山丘。
