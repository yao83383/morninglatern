# 《晨灯物语》Demo 设计文档（GDD v0.1）

> 参考方向：90 年代 SFC 时代 JRPG 的玩法（ATB 半即时战斗、侧视战斗画面、队伍剧情驱动）。
> **版权红线**：世界观、角色、剧情、地名、怪物、地图、UI、音乐全部原创。不得使用任何现有作品的专有名词（如"水晶/Crystal 守护""飞空艇红翼""暗黑骑士→圣骑士"转职剧情、凤凰之尾、Potion/Ether 原名等）。

## 1. 平台与技术
- 微信小游戏，横屏 (`deviceOrientation: landscape`)，原生 Canvas 2D，CommonJS `require`，无第三方引擎。
- 逻辑分辨率：高度固定 240，宽度 = 240 × 屏幕宽高比（约 427~520）。整体按整数/非整数比例放大，`imageSmoothingEnabled=false` 保持像素风。
- 图块 16×16。
- 同一套代码可在浏览器 (`web/index.html`) 预览，Node 冒烟测试 (`tools/smoke.js`)。
- 本地存档：`wx.setStorageSync`，3 个存档位。
- 激励视频广告：`js/systems/ads.js`，未配置 adUnitId 时用模拟广告。

## 2. 世界观与 Demo 剧情（原创）
世界「艾瑟兰」：每座城镇都有一盏「星灯」，灯中燃烧着从天而落的「星核」，星灯的光让魔物不敢靠近。
最近各地星灯接连熄灭，魔物开始出没。

- **塞拉斯 Silas**（主角，17 岁，剑士）：晨风村守灯人的养子，冲动但正直。
- **米拉 Mira**（16 岁，祈祷师 / 治疗）：村里教堂的见习修女，塞拉斯的青梅竹马，温柔但意志坚定。
- **布兰 Bran**（42 岁，斧战士）：流浪的矮人铁匠，在洞窟里寻找失踪的徒弟，中途加入。
- **灰冕 Greycrown**（反派，身份不明的黑袍人）：在各地熄灭星灯、收集星核。
- **村长 奥德**、**守灯人 老格林**（塞拉斯的养父，开场时病倒）。

Demo 流程（约 20~30 分钟）：
1. 晨风村：星灯熄灭，养父病倒。村长请塞拉斯去北方「回音洞窟」取回星核碎片重燃星灯。米拉坚持同行（开场入队）。
2. 村外原野：首次遇敌、教学。
3. 回音洞窟 B1：遇见被魔物围困的布兰（剧情战后入队）。
4. 回音洞窟 B2：Boss「岩心魔像」——被灰冕用黑色星核腐化的洞窟守护者。
5. Boss 战后灰冕现身，夺走一半星核碎片后消失，留下伏笔。回村重燃星灯 → "Demo 结束，敬请期待"。

## 3. 核心系统
### 3.1 ATB 战斗
- 每个单位有 ATB 槽，每秒增加 `15 + spd × 2.5`，满 100 行动。
- 等待模式：玩家打开指令菜单时全部 ATB 暂停。
- 指令：攻击 / 技能 / 物品 / 防御 / 逃跑（Boss 战不可逃）。
- 公式：
  - 物理：`(atk×2 − def) × power/100 × rand(0.85~1.0)`，最小 1；命中 95%，暴击 5% ×1.5；防御中受伤 ×0.5。
  - 魔法：`(mag×2 − mdf) × power/100 × rand(0.9~1.0)`；弱点 ×1.5，抗性 ×0.5。
  - 治疗：`mag × power/100 × rand(0.9~1.0)`。
  - atk/def 等于基础值加上装备加成。
- 经验：升到下一级所需 `15×lv² + 10×lv`。

### 3.2 成长
等级上限 99（Demo 预期打 Boss 时约 7~9 级）；每级按 growth 增长属性；指定等级学会技能。

### 3.3 菜单
物品、技能（可在地图上使用治疗类）、装备（武器 / 防具）、状态、存档、补给（看广告）。

### 3.4 广告补给（激励视频）
地图右上角的「补给」按钮。点开先展示当章「可能获得」的奖池（按 common / rare / epic 分栏，公示每箱概率和箱子数概率），看完激励视频后随机给出 **1~3 个宝箱**（70% / 22% / 8%），每个宝箱独立抽一件奖励（金币、药品、解状态药、驱魔香、锻造素材；epic 为启明卷轴或当章商店已有的防具 / 饰品）。
- **只有单箱的广告才可能出 epic**；给 2~3 箱时每箱只从 common / rare 抽（`multiBoxMaxRarity: 'rare'`）。
- 每天最多 50 次，无冷却；按 `ST.s.chapter` 分 5 档。**递减奖励**（`decay`）：第 1~6 次为完整奖励；第 7~10 次为半价补给（×0.5、最高 rare、1~2 箱）；**第 11 次起只给金币**（`goldOnly`），第 11~20 次 ×0.2，第 21~50 次 ×0.075（四舍五入，最少 1 金）。
- 保底按广告次数计：连续 4 次广告没有任何 rare 以上，下一次的第 1 个箱子必出 rare+（计数存档、跨天保留；只在第 1~10 次生效）。
- 一次广告的价值不超过当章普通战斗金币的 8 倍；每天看 6 次的额外收益约占本章收入的 18%~29%；看满 50 次不超过 80%（第 4、5 章约 71%~78%，第 1~3 章约 34%~60%）。奖池里没有伤害道具和攻击装备，不能靠广告秒 Boss。
- 配置：js/data/ad_rewards.js；设计依据：docs/AD_ECONOMY.md；校验：`node tools/check_ad_rewards.js`。

## 4. 数据规范（各成员必须遵守）

### 4.1 美术 `js/data/sprites.js`
```js
module.exports = {
  tiles:   { key: Sprite },  // 16x16，不透明
  objects: { key: Sprite },  // 16x16，可透明（宝箱、存档点等）
  chars:   { key: { down:[S,S], up:[S,S], left:[S,S] } }, // 16x16 地图行走图，right = left 镜像
  battlers:{ key: { idle,S attack,S cast,S hurt,S ko:S } }, // 24x24 战斗英雄，面朝左
  enemies: { key: Sprite },  // 面朝右，小怪 24~40px，Boss 64x64
};
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }  '.' 为透明，每行长度一致
```
**tiles**（不透明）：grass, grass2, flowers, tree, water, water2, sand, path, mountain, bridge,
wall_house, roof, door, window, floor_wood, floor_stone, fence, well, sign, counter, bed, barrel, crate,
lamp_dark, lamp_lit, cave_wall, cave_floor, stairs_down, stairs_up, rock, ore, village, cave_entrance,
dark_floor, pillar, void
**objects**：chest_closed, chest_open, save_point
**chars**：silas, mira, bran, elder, keeper, villager_m, villager_f, child, merchant, innkeeper, nun, greycrown, apprentice
**battlers**：silas, mira, bran
**enemies**：e_jelly, e_wolf, e_bat, e_shroom, e_imp, e_bones, e_wisp, e_beetle, boss_golem

### 4.2 地图字符（引擎默认 legend）
| 字符 | tile | 阻挡 | 字符 | tile | 阻挡 |
|---|---|---|---|---|---|
| `.` | grass | | `_` | floor_wood | |
| `,` | grass2 | | `s` | floor_stone | |
| `"` | flowers | | `f` | fence | ✔ |
| `T` | tree | ✔ | `o` | well | ✔ |
| `~` | water(动画) | ✔ | `i` | sign | ✔ |
| `:` | sand | | `c` | counter | ✔ |
| `=` | path | | `B` | bed | ✔ |
| `^` | mountain | ✔ | `x` | barrel | ✔ |
| `b` | bridge | | `X` | crate | ✔ |
| `w` | wall_house | ✔ | `L` | lamp_dark | ✔ |
| `r` | roof | ✔ | `l` | lamp_lit | ✔ |
| `d` | door | | `#` | cave_wall | ✔ |
| `n` | window | ✔ | `-` | cave_floor | |
| `>` | stairs_down | | `<` | stairs_up | |
| `R` | rock | ✔ | `*` | ore | ✔ |
| `V` | village | | `C` | cave_entrance | |
| `D` | dark_floor | | `P` | pillar | ✔ |
| ` `(空格) | void | ✔ | | | |

### 4.3 内容数据 `js/data/maps.js`、`js/data/scripts.js`、`js/data/db.js`
见 `docs/DATA_SPEC.md`。
