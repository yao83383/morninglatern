// 《晨灯物语》数据库：英雄 / 技能 / 道具 / 敌人 / 敌群 / 商店 / 说话人 / 开局（广告奖池见 ad_rewards.js）
// 格式见 docs/DATA_SPEC.md。平衡推算的要点写在每段开头的注释里。
//
// 升级所需经验 15*lv^2 + 10*lv：
//   Lv1→2 25 | 2→3 80 | 3→4 165 | 4→5 280 | 5→6 425 | 6→7 600 | 7→8 805 | 8→9 1040
//   累计：Lv4 270  Lv5 550  Lv6 975  Lv7 1575  Lv8 2380  Lv9 3420
// 预期流程（按每名在场英雄都拿全额经验估算）：
//   原野 ~10 场 × ~24exp → Lv3~4；洞窟 B1 ~13 场 × ~55exp + 布兰剧情战 → Lv6；
//   洞窟 B2 ~8 场 × ~115exp → Lv7~8，打 Boss。合计约 30 场战斗。

module.exports = {
  // ------------------------------------------------------------------
  // 英雄
  // 塞拉斯：均衡物理输出；米拉：低物理、高魔力/魔防、MP 多、速度最快；
  // 布兰：中途 Lv1 入队，因此基础值按「老练战士」设计（约等于他人 Lv4~5 的体格），
  //       经验曲线让他在 B1 后半段迅速追上队伍。
  // ------------------------------------------------------------------
  // 全剧等级技能表（STORY 第 8.6 节）：正篇约 Lv40 通关，Lv41~50 给刷级玩家的追加技。
  // 米拉中后期主要靠星图石碑（stele），艾琳的魔法全部来自魔导书（tome），只有初始两招写在 skills 里。
  heroes: {
    silas: {
      name: '塞拉斯', cls: '剑士', sprite: 'silas', battler: 'silas', portrait: 'silas', special: 'oath',
      base:   { hp: 78, mp: 12, atk: 13, def: 8, mag: 5, mdf: 5, spd: 10 },
      growth: { hp: 13, mp: 2, atk: 2.2, def: 1.4, mag: 0.6, mdf: 0.8, spd: 0.5 },
      skills: { 1: 'slash', 3: 'flame_edge', 5: 'whirl_blade', 7: 'blaze_thrust', 9: 'star_cleave',
                12: 'thunder_slash', 17: 'frost_fang', 23: 'star_chain', 29: 'dawn_slash', 35: 'galaxy_break', 43: 'heaven_split' },
      // 誓约槽满后释放当前等级可用的最高一招（不耗 MP）
      oath: { 1: 'oath_lantern', 15: 'oath_tide', 25: 'oath_dawn', 35: 'oath_allstar' },
      equip: { weapon: 'bronze_sword', armor: 'cloth' },
    },
    mira: {
      name: '米拉', cls: '祈祷师', sprite: 'mira', battler: 'mira', portrait: 'mira',
      base:   { hp: 60, mp: 24, atk: 7, def: 6, mag: 13, mdf: 11, spd: 11 },
      growth: { hp: 9, mp: 4.5, atk: 1, def: 1, mag: 2.2, mdf: 1.8, spd: 0.6 },
      skills: { 1: 'mend', 2: 'radiance', 3: 'purify', 5: 'hymn', 6: 'rekindle', 8: 'starfall_prayer',
                12: 'great_mend', 20: 'holy_lance', 27: 'star_blessing', 34: 'full_mend', 45: 'holy_nova' },
      equip: { weapon: 'oak_staff', armor: 'novice_robe' },
    },
    bran: {
      name: '布兰', cls: '斧战士', sprite: 'bran', battler: 'bran', portrait: 'bran',
      base:   { hp: 140, mp: 14, atk: 20, def: 14, mag: 3, mdf: 7, spd: 6 },
      growth: { hp: 15, mp: 2, atk: 2, def: 1.8, mag: 0.3, mdf: 0.8, spd: 0.4 },
      skills: { 1: 'rock_smash', 2: 'iron_wall', 3: 'war_cry', 5: 'crag_splitter', 7: 'quake',
                11: 'molten_axe', 15: 'frost_hammer', 19: 'thunder_forge', 24: 'iron_bastion', 30: 'avalanche', 37: 'forge_soul', 44: 'titan_fall' },
      equip: { weapon: 'iron_axe', armor: 'leather_vest' },
    },
    // 艾琳：第二章 Lv1 入队，基础值约相当于他人 Lv6 的体格（按布兰先例）
    eileen: {
      name: '艾琳', cls: '魔法师', sprite: 'eileen', battler: 'eileen', portrait: 'eileen', special: 'resonance',
      base:   { hp: 95, mp: 40, atk: 6, def: 7, mag: 24, mdf: 18, spd: 12 },
      growth: { hp: 8, mp: 5, atk: 0.7, def: 0.9, mag: 2.6, mdf: 2.0, spd: 0.6 },
      skills: { 1: 'spark', 2: 'frost_needle' },
      equip: { weapon: 'eileen_wand', armor: 'eileen_coat' },
    },
  },

  // ------------------------------------------------------------------
  // 技能
  // buff_def / buff_atk 的 power 按「提升百分比」填写（50 = +50%），持续时间由引擎决定。
  // revive 的 power 按「复活后 HP 百分比」填写。
  // ------------------------------------------------------------------
  skills: {
    // --- 塞拉斯 ---
    slash:        { name: '断风斩', mp: 3,  target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'slash',   desc: '蓄力一剑，劈开风声。' },
    flame_edge:   { name: '焰纹斩', mp: 5,  target: 'enemy',   type: 'phys', power: 150, element: 'fire', anim: 'fire',    desc: '剑身燃起火纹的斩击。火属性。' },
    whirl_blade:  { name: '回旋斩', mp: 8,  target: 'enemies', type: 'phys', power: 95,  element: null,   anim: 'slash',   desc: '旋身横扫所有敌人。' },
    blaze_thrust: { name: '苍炎突刺', mp: 12, target: 'enemy', type: 'phys', power: 230, element: 'fire', anim: 'fire',    desc: '裹着青焰的全力突刺。火属性。' },
    star_cleave:  { name: '星落斩', mp: 16, target: 'enemy',   type: 'phys', power: 300, element: null,   anim: 'slash',   desc: '如流星坠地般的纵斩。' },

    // --- 米拉 ---
    mend:            { name: '愈光',     mp: 4,  target: 'ally',      type: 'heal',   power: 300, element: null,   anim: 'heal',  field: true, desc: '柔光抚平一名同伴的伤口。' },
    radiance:        { name: '星辉',     mp: 5,  target: 'enemy',     type: 'mag',    power: 150, element: 'holy', anim: 'holy',  desc: '召来一束星光灼烧敌人。圣属性。' },
    purify:          { name: '净化',     mp: 3,  target: 'ally',      type: 'cure',   power: 0,   element: null,   anim: 'heal',  field: true, desc: '祛除一名同伴身上的异常（石化除外）。' },
    hymn:            { name: '晨祷歌',   mp: 10, target: 'allies',    type: 'heal',   power: 170, element: null,   anim: 'heal',  field: true, desc: '祷歌回响，全体同伴恢复体力。' },
    rekindle:        { name: '唤魂',     mp: 12, target: 'ally_dead', type: 'revive', power: 40,  element: null,   anim: 'holy',  field: true, desc: '呼唤倒下同伴的名字，以四成体力复苏。' },
    starfall_prayer: { name: '星坠祷言', mp: 12, target: 'enemies',   type: 'mag',    power: 120, element: 'holy', anim: 'holy',  desc: '星屑如雨落向全体敌人。圣属性。' },

    // --- 布兰 ---
    rock_smash:    { name: '碎岩击', mp: 3,  target: 'enemy',   type: 'phys',     power: 180, element: null, anim: 'hit',   desc: '矿工的老手艺，一斧劈开硬物。' },
    iron_wall:     { name: '铁壁',   mp: 4,  target: 'self',    type: 'buff_def', power: 50,  element: null, anim: 'hit',   desc: '架起斧柄稳住阵脚，提升自身防御。' },
    war_cry:       { name: '战吼',   mp: 6,  target: 'allies',  type: 'buff_atk', power: 25,  element: null, anim: 'hit',   desc: '粗犷的吼声，提升全体同伴攻击。' },
    crag_splitter: { name: '裂山斧', mp: 8,  target: 'enemy',   type: 'phys',     power: 220, element: null, anim: 'hit',   desc: '抡圆了的一斧，专劈硬壳。' },
    quake:         { name: '震地',   mp: 10, target: 'enemies', type: 'phys',     power: 110, element: null, anim: 'hit',   desc: '重斧砸地，冲击波震伤全体敌人。' },

    // ================= 以下为完整版（第 2~5 章）全局技能，id 见 STORY 第 8.6 节 =================
    // --- 塞拉斯：等级技 ---
    thunder_slash: { name: '雷鸣斩',   mp: 14, target: 'enemy',   type: 'phys', power: 190, element: 'thunder', anim: 'thunder', desc: '剑锋引来雷光的斩击。雷属性。' },
    frost_fang:    { name: '霜牙斩',   mp: 16, target: 'enemy',   type: 'phys', power: 210, element: 'ice',     anim: 'ice',     desc: '剑刃凝霜，如狼牙般咬下。冰属性。' },
    star_chain:    { name: '星痕连斩', mp: 22, target: 'enemies', type: 'phys', power: 140, element: null,      anim: 'slash',   desc: '剑光连成星痕，斩过所有敌人。' },
    dawn_slash:    { name: '曙光斩',   mp: 26, target: 'enemy',   type: 'phys', power: 280, element: 'holy',    anim: 'holy',    desc: '破晓般的一剑。圣属性。' },
    galaxy_break:  { name: '星河破',   mp: 34, target: 'enemy',   type: 'phys', power: 380, element: null,      anim: 'slash',   desc: '倾尽全力，劈开星河的一击。' },
    heaven_split:  { name: '裂穹斩',   mp: 40, target: 'enemies', type: 'phys', power: 230, element: null,      anim: 'slash',   desc: '一剑横过天穹，斩向所有敌人。' },
    // --- 塞拉斯：誓约技（不耗 MP，满槽释放） ---
    oath_lantern:  { name: '守灯誓',     mp: 0, target: 'enemy',   type: 'phys', power: 320, element: null,   anim: 'slash', desc: '「这件事本来就该我去。」' },
    oath_tide:     { name: '潮誓·回澜', mp: 0, target: 'enemies', type: 'phys', power: 230, element: null,   anim: 'slash', desc: '「海灯由我们来守。」斩向全体敌人。' },
    oath_dawn:     { name: '曙誓',       mp: 0, target: 'enemy',   type: 'phys', power: 480, element: 'holy', anim: 'holy',  desc: '「不让任何人一个人扛。」圣属性。' },
    oath_allstar:  { name: '万灯誓',     mp: 0, target: 'enemies', type: 'phys', power: 400, element: 'holy', anim: 'holy',  desc: '「所有人一起分担。」圣属性全体。' },

    // --- 米拉：等级技 ---
    great_mend:    { name: '大愈光',   mp: 14, target: 'ally',    type: 'heal',     power: 650, element: null,   anim: 'heal', field: true, desc: '强烈的柔光，大幅治愈一名同伴。' },
    holy_lance:    { name: '圣枪',     mp: 18, target: 'enemy',   type: 'mag',      power: 230, element: 'holy', anim: 'holy', desc: '星光凝成长枪贯穿敌人。圣属性。' },
    star_blessing: { name: '星佑',     mp: 16, target: 'allies',  type: 'buff_atk', power: 25,  element: null,   anim: 'holy', desc: '星光加护，提升全体同伴攻击。' },
    full_mend:     { name: '满愈光',   mp: 28, target: 'ally',    type: 'heal',     power: 1400, element: null,  anim: 'heal', field: true, desc: '几乎能治愈一切伤口的光。' },
    holy_nova:     { name: '圣辉潮',   mp: 34, target: 'enemies', type: 'mag',      power: 220, element: 'holy', anim: 'holy', desc: '星光如潮水涌向全体敌人。圣属性。' },
    // --- 米拉：星图石碑技 ---
    veil:            { name: '星幕',     mp: 14, target: 'allies',    type: 'buff_def', power: 40,  element: null,   anim: 'holy', desc: '展开星光帷幕，提升全体同伴防御。' },
    clarity:         { name: '清心祷',   mp: 12, target: 'allies',    type: 'cure',     power: 0,   element: null,   anim: 'heal', field: true, desc: '澄澈的祷文，解除全体同伴的异常（石化除外）。' },
    tidal_hymn:      { name: '潮光颂',   mp: 22, target: 'allies',    type: 'heal',     power: 260, element: null,   anim: 'heal', field: true, desc: '如潮汐般往复的祷歌，治愈全体同伴。' },
    star_judgement:  { name: '星裁',     mp: 20, target: 'enemy',     type: 'mag',      power: 300, element: 'holy', anim: 'holy', desc: '星辰降下裁决。圣属性。' },
    unstone:         { name: '解石祷',   mp: 16, target: 'ally',      type: 'cure',     power: 0,   element: null,   anim: 'heal', field: true, cures: ['stone', 'poison', 'silence', 'sleep'], desc: '让灰化的身体重新温暖起来。解除所有异常。' },
    second_dawn:     { name: '再明',     mp: 30, target: 'ally_dead', type: 'revive',   power: 100, element: null,   anim: 'holy', field: true, desc: '如同第二次日出，让倒下的同伴完全复苏。' },
    heaven_hymn:     { name: '天穹颂',   mp: 36, target: 'allies',    type: 'heal',     power: 420, element: null,   anim: 'heal', field: true, desc: '天穹回响的圣歌，大幅治愈全体同伴。' },
    lamp_chart:      { name: '万灯星图', mp: 40, target: 'enemies',   type: 'mag',      power: 300, element: 'holy', anim: 'holy', desc: '万盏灯火连成星图。圣属性全体。' },

    // --- 布兰：等级技 / 支线技 ---
    molten_axe:    { name: '熔铁斧', mp: 12, target: 'enemy',   type: 'phys',     power: 200, element: 'fire',    anim: 'fire',    desc: '斧刃烧得通红的一击。火属性。' },
    frost_hammer:  { name: '霜锤',   mp: 14, target: 'enemy',   type: 'phys',     power: 210, element: 'ice',     anim: 'ice',     desc: '淬火般的冷锤。冰属性。' },
    thunder_forge: { name: '雷锻',   mp: 18, target: 'enemy',   type: 'phys',     power: 230, element: 'thunder', anim: 'thunder', desc: '把雷当成锤子砸下去。雷属性。' },
    iron_bastion:  { name: '铁壁阵', mp: 18, target: 'allies',  type: 'buff_def', power: 35,  element: null,      anim: 'hit',     desc: '矮人的阵型，提升全体同伴防御。' },
    avalanche:     { name: '山崩',   mp: 26, target: 'enemies', type: 'phys',     power: 170, element: null,      anim: 'hit',     desc: '整座山砸下来一样的横扫。' },
    forge_soul:    { name: '炉魂',   mp: 14, target: 'self',    type: 'buff_atk', power: 60,  element: null,      anim: 'fire',    desc: '让心里的炉火烧到最旺，大幅提升自身攻击。' },
    titan_fall:    { name: '巨匠崩', mp: 38, target: 'enemies', type: 'phys',     power: 210, element: null,      anim: 'hit',     desc: '匠人的全力一锤，震碎全体敌人。' },
    thousand_fold: { name: '千锻一击', mp: 36, target: 'enemy', type: 'phys',     power: 420, element: null,      anim: 'hit',     desc: '千锤百炼，只为这一斧。' },

    // --- 艾琳：初始魔法 + 魔导书魔法（道具 tome_* 见 items） ---
    spark:        { name: '火花',     mp: 4,  target: 'enemy',   type: 'mag', power: 140, element: 'fire',    anim: 'fire',    desc: '指尖弹出的火花。火属性。' },
    frost_needle: { name: '冰棱',     mp: 4,  target: 'enemy',   type: 'mag', power: 140, element: 'ice',     anim: 'ice',     desc: '射出一根冰棱。冰属性。' },
    bolt:         { name: '雷针',     mp: 5,  target: 'enemy',   type: 'mag', power: 150, element: 'thunder', anim: 'thunder', desc: '细如针的落雷。雷属性。' },
    sleepmist:    { name: '眠雾',     mp: 8,  target: 'enemies', type: 'mag', power: 20,  element: null,      anim: 'dark',    status: 'sleep', chance: 0.5, desc: '让敌人陷入沉睡的薄雾。' },
    flare:        { name: '炎环',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'fire',    anim: 'fire',    desc: '火焰之环卷过全体敌人。火属性。' },
    blizzard:     { name: '霜爆',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'ice',     anim: 'ice',     desc: '冰霜在敌群中炸开。冰属性。' },
    thunder_net:  { name: '雷网',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'thunder', anim: 'thunder', desc: '雷光织成的网罩住全体敌人。雷属性。' },
    hush:         { name: '缄言',     mp: 8,  target: 'enemy',   type: 'mag', power: 30,  element: null,      anim: 'dark',    status: 'silence', chance: 0.6, desc: '封住敌人的咏唱。' },
    inferno:      { name: '烈阳',     mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'fire',    anim: 'fire',    desc: '召来一轮小小的烈日。火属性。' },
    glacier:      { name: '极寒棺',   mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'ice',     anim: 'ice',     desc: '把敌人封进冰棺。冰属性。' },
    skybolt:      { name: '天雷',     mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'thunder', anim: 'thunder', desc: '从云端劈下的天雷。雷属性。' },
    starfire:     { name: '星火',     mp: 40, target: 'enemies', type: 'mag', power: 240, element: null,      anim: 'holy',    desc: '无属性的星之火焰，烧向全体敌人。' },
    aether:       { name: '万象归一', mp: 48, target: 'enemy',   type: 'mag', power: 420, element: null,      anim: 'holy',    desc: '一切元素归于一点。无属性。' },

    // --- 敌人 ---
    acid_spit:     { name: '酸液',     mp: 0, target: 'enemy',   type: 'mag',  power: 110, element: null,      anim: 'hit',     desc: '' },
    fang_rush:     { name: '獠牙猛扑', mp: 0, target: 'enemy',   type: 'phys', power: 135, element: null,      anim: 'slash',   desc: '' },
    spore_cloud:   { name: '毒孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 50,  element: null,      anim: 'dark',    status: 'poison', chance: 0.35, desc: '' },
    shell_ram:     { name: '硬壳冲撞', mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,      anim: 'hit',     desc: '' },
    echo_shriek:   { name: '回声尖啸', mp: 0, target: 'enemies', type: 'mag',  power: 70,  element: null,      anim: 'thunder', desc: '' },
    imp_ember:     { name: '小鬼火',   mp: 0, target: 'enemy',   type: 'mag',  power: 120, element: 'fire',    anim: 'fire',    desc: '' },
    bone_crush:    { name: '碎骨击',   mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,      anim: 'hit',     desc: '' },
    gloom_flame:   { name: '幽焰',     mp: 0, target: 'enemy',   type: 'mag',  power: 130, element: 'dark',    anim: 'dark',    desc: '' },
    frost_breath:  { name: '寒息',     mp: 0, target: 'enemies', type: 'mag',  power: 80,  element: 'ice',     anim: 'ice',     desc: '' },
    venom_bite:    { name: '毒牙',     mp: 0, target: 'enemy',   type: 'phys', power: 110, element: null,      anim: 'slash',   status: 'poison', chance: 0.4, desc: '' },
    // --- Boss 岩心魔像 ---
    rockfall:      { name: '落岩',     mp: 0, target: 'enemies', type: 'phys', power: 80,  element: null,      anim: 'hit',     desc: '' },
    dark_pulse:    { name: '黑核脉动', mp: 0, target: 'enemies', type: 'mag',  power: 90,  element: 'dark',    anim: 'dark',    desc: '' },
    core_fist:     { name: '岩核重拳', mp: 0, target: 'enemy',   type: 'phys', power: 170, element: null,      anim: 'hit',     desc: '' },
  },

  // ------------------------------------------------------------------
  // 道具
  // 治疗量参考：Lv1 塞拉斯 HP 78，Lv8 约 169；疗伤草 60 前期够用，回春药 180 给后期。
  // 武器只加 atk，防具加 def/mdf。
  // ------------------------------------------------------------------
  items: {
    // 消耗品
    herb:           { name: '疗伤草',   price: 20,  type: 'use', target: 'ally',    effect: { hp: 60 },   field: true,  battle: true, desc: '晒干的草药，恢复60HP。' },
    hi_herb:        { name: '回春药',   price: 70,  type: 'use', target: 'ally',    effect: { hp: 180 },  field: true,  battle: true, desc: '浓缩的药膏，恢复180HP。' },
    ether_drop:     { name: '灵露',     price: 60,  type: 'use', target: 'ally',    effect: { mp: 25 },   field: true,  battle: true, desc: '凝结的晨露，恢复25MP。' },
    antidote:       { name: '解毒草',   price: 12,  type: 'use', target: 'ally',    effect: { cure: ['poison'] }, field: true, battle: true, desc: '苦涩的根茎，解除中毒。' },
    // 状态解药（v2，STORY 第 8.7 节）
    voice_leaf:     { name: '醒言叶',   price: 30,  type: 'use', target: 'ally',    effect: { cure: ['silence'] }, field: true, battle: true, desc: '含在舌下清凉提神，解除沉默。' },
    mint_drop:      { name: '提神薄荷', price: 30,  type: 'use', target: 'ally',    effect: { cure: ['sleep'] },   field: true, battle: true, desc: '冲鼻的薄荷糖，立刻唤醒沉睡的同伴。' },
    soft_salve:     { name: '融石软膏', price: 150, type: 'use', target: 'ally',    effect: { cure: ['stone'] },   field: true, battle: true, desc: '温热的药膏，让石化的身体恢复柔软。' },
    clear_incense:  { name: '清心香',   price: 400, type: 'use', target: 'ally',    effect: { cure: true },        field: true, battle: true, desc: '清雅的香气，解除一名同伴的所有异常。' },
    revive_feather: { name: '晨星铃',   price: 150, type: 'use', target: 'ally_dead', effect: { revive: 0.3 }, field: true, battle: true, desc: '清亮的铃声唤醒倒下的同伴，复活并恢复30%HP。' },
    holy_water:     { name: '圣泉瓶',   price: 80,  type: 'use', target: 'enemy',   effect: { damage: { power: 120, element: 'holy' } }, field: false, battle: true, desc: '教堂泉水，泼向一名敌人造成圣属性伤害。' },
    exp_scroll:     { name: '启明卷轴', price: 300, type: 'use', target: 'allies',  effect: { expBoost: 3 }, field: true, battle: false, desc: '之后3场战斗获得经验翻倍。' },
    repel_incense:  { name: '驱魔香',   price: 80,  type: 'use', target: 'allies',  effect: { repel: 150 },  field: true, battle: false, desc: '点燃后150步内魔物不会靠近。' },

    // 关键道具
    star_shard:     { name: '星核碎片', price: 0, type: 'key', desc: '回音洞窟深处的星核碎片，只剩一半，仍有微温。' },

    // 武器
    bronze_sword:   { name: '青铜剑',   price: 60,  type: 'weapon', atk: 5,  equip: ['silas'], desc: '守灯人家里传下来的旧剑。' },
    iron_sword:     { name: '铁剑',     price: 220, type: 'weapon', atk: 11, equip: ['silas'], desc: '村里铁匠铺打的结实长剑。' },
    echo_blade:     { name: '回音剑',   price: 600, type: 'weapon', atk: 16, equip: ['silas'], desc: '挥动时会发出低鸣的古剑。' },
    oak_staff:      { name: '橡木杖',   price: 40,  type: 'weapon', atk: 3,  equip: ['mira'],  desc: '教堂见习修女的手杖。' },
    silver_rod:     { name: '银铃杖',   price: 200, type: 'weapon', atk: 7,  equip: ['mira'],  desc: '杖头挂着小银铃。' },
    iron_axe:       { name: '铁斧',     price: 120, type: 'weapon', atk: 8,  equip: ['bran'],  desc: '布兰自己打的旧斧，刃口满是缺痕。' },
    war_axe:        { name: '开山斧',   price: 360, type: 'weapon', atk: 14, equip: ['bran'],  desc: '厚重的双刃战斧。' },

    // 防具
    cloth:          { name: '布衣',     price: 30,  type: 'armor', def: 3,  mdf: 1,  equip: ['silas', 'mira', 'bran'], desc: '普通的粗布衣服。' },
    novice_robe:    { name: '见习袍',   price: 40,  type: 'armor', def: 2,  mdf: 3,  equip: ['mira'], desc: '白蓝两色的见习修女服。' },
    leather_vest:   { name: '皮背心',   price: 120, type: 'armor', def: 6,  mdf: 2,  equip: ['silas', 'bran'], desc: '鞣过的厚皮背心。' },
    chain_mail:     { name: '锁子甲',   price: 380, type: 'armor', def: 10, mdf: 3,  equip: ['silas', 'bran'], desc: '细密铁环编成的甲衣。' },
    blessed_robe:   { name: '祝福法衣', price: 260, type: 'armor', def: 5,  mdf: 7,  equip: ['mira'], desc: '经过祷告的法衣，能挡住邪气。' },
    starlace_robe:  { name: '星纹法衣', price: 700, type: 'armor', def: 7,  mdf: 11, equip: ['mira'], desc: '织有星辰纹样的古法衣，微微发光。' },

    // 艾琳初始装备
    eileen_wand:    { name: '蓝晶短杖', price: 80,  type: 'weapon', atk: 4, mag: 3, equip: ['eileen'], desc: '杖头嵌着一颗小蓝宝石的短杖。艾琳从不离手。' },
    eileen_coat:    { name: '书院短斗篷', price: 90, type: 'armor',  def: 4, mdf: 8, equip: ['eileen'], desc: '深紫色的短斗篷，内袋里塞满了笔记。' },

    // 魔导书（艾琳在「物品」中使用即可学会；price 0 = 不在商店出售）
    tome_bolt:        { name: '魔导书·雷针',     price: 0,    type: 'tome', skill: 'bolt',        hero: 'eileen', desc: '学会「雷针」：单体雷属性魔法。' },
    tome_sleepmist:   { name: '魔导书·眠雾',     price: 800,  type: 'tome', skill: 'sleepmist',   hero: 'eileen', desc: '学会「眠雾」：让全体敌人有几率睡眠。' },
    tome_flare:       { name: '魔导书·炎环',     price: 0,    type: 'tome', skill: 'flare',       hero: 'eileen', desc: '学会「炎环」：全体火属性魔法。' },
    tome_blizzard:    { name: '魔导书·霜爆',     price: 0,    type: 'tome', skill: 'blizzard',    hero: 'eileen', desc: '学会「霜爆」：全体冰属性魔法。' },
    tome_thunder_net: { name: '魔导书·雷网',     price: 0,    type: 'tome', skill: 'thunder_net', hero: 'eileen', desc: '学会「雷网」：全体雷属性魔法。' },
    tome_hush:        { name: '魔导书·缄言',     price: 1500, type: 'tome', skill: 'hush',        hero: 'eileen', desc: '学会「缄言」：让一名敌人沉默。' },
    tome_inferno:     { name: '魔导书·烈阳',     price: 5000, type: 'tome', skill: 'inferno',     hero: 'eileen', desc: '学会「烈阳」：强力单体火属性魔法。' },
    tome_glacier:     { name: '魔导书·极寒棺',   price: 0,    type: 'tome', skill: 'glacier',     hero: 'eileen', desc: '学会「极寒棺」：强力单体冰属性魔法。' },
    tome_skybolt:     { name: '魔导书·天雷',     price: 0,    type: 'tome', skill: 'skybolt',     hero: 'eileen', desc: '学会「天雷」：强力单体雷属性魔法。' },
    tome_starfire:    { name: '魔导书·星火',     price: 0,    type: 'tome', skill: 'starfire',    hero: 'eileen', desc: '学会「星火」：全体无属性魔法。' },
    tome_aether:      { name: '魔导书·万象归一', price: 0,    type: 'tome', skill: 'aether',      hero: 'eileen', desc: '学会「万象归一」：最强的单体无属性魔法。' },
  },

  // ------------------------------------------------------------------
  // 敌人
  // 原野段（预期 Lv1~4，塞拉斯普攻约 28~40）：HP 48~75，2~4 下击倒。
  // B1 段（预期 Lv4~6，塞拉斯普攻约 45~55）：HP 85~150。
  // B2 段（预期 Lv6~8，塞拉斯普攻约 55~70）：HP 150~220，鼓励用技能/弱点。
  // ------------------------------------------------------------------
  enemies: {
    // 原野
    jelly:   { name: '苔泥团',   sprite: 'e_jelly',  hp: 48,  mp: 0, atk: 11, def: 4,  mag: 5,  mdf: 3,  spd: 5,
               exp: 8,  gold: 6,  drops: [['herb', 0.2]], weak: ['fire'], resist: [], skills: [['attack', 3], ['acid_spit', 1]] },
    wolf:    { name: '灰鬃狼',   sprite: 'e_wolf',   hp: 62,  mp: 0, atk: 15, def: 5,  mag: 3,  mdf: 4,  spd: 12,
               exp: 12, gold: 9,  drops: [['herb', 0.15]], weak: ['fire'], resist: [], skills: [['attack', 3], ['fang_rush', 1]] },
    shroom:  { name: '毒伞菇',   sprite: 'e_shroom', hp: 55,  mp: 0, atk: 12, def: 6,  mag: 9,  mdf: 5,  spd: 6,
               exp: 10, gold: 8,  drops: [['antidote', 0.3]], weak: ['fire'], resist: [], skills: [['attack', 2], ['spore_cloud', 1]] },
    beetle:  { name: '铜壳甲虫', sprite: 'e_beetle', hp: 75,  mp: 0, atk: 14, def: 12, mag: 3,  mdf: 3,  spd: 5,
               exp: 15, gold: 14, drops: [['herb', 0.25]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['shell_ram', 1]] },
    // 回音洞窟 B1
    bat:     { name: '回声蝠',   sprite: 'e_bat',    hp: 85,  mp: 0, atk: 22, def: 8,  mag: 14, mdf: 8,  spd: 16,
               exp: 22, gold: 14, drops: [['herb', 0.2]], weak: ['holy'], resist: [], skills: [['attack', 3], ['echo_shriek', 1]] },
    imp:     { name: '灰角小鬼', sprite: 'e_imp',    hp: 110, mp: 0, atk: 20, def: 10, mag: 18, mdf: 12, spd: 11,
               exp: 30, gold: 22, drops: [['ether_drop', 0.15]], weak: ['holy', 'ice'], resist: ['fire'], skills: [['attack', 2], ['imp_ember', 2]] },
    bones:   { name: '游荡骸骨', sprite: 'e_bones',  hp: 150, mp: 0, atk: 26, def: 18, mag: 5,  mdf: 6,  spd: 8,
               exp: 38, gold: 25, drops: [['antidote', 0.2]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 3], ['bone_crush', 1]] },
    wisp:    { name: '幽暗鬼火', sprite: 'e_wisp',   hp: 90,  mp: 0, atk: 10, def: 30, mag: 22, mdf: 16, spd: 12,
               exp: 34, gold: 20, drops: [['ether_drop', 0.2]], weak: ['holy'], resist: ['fire', 'dark'], immune: ['poison'], skills: [['attack', 1], ['gloom_flame', 2]] },
    // 回音洞窟 B2（同 sprite 的强化种）
    shade_bat:   { name: '深渊蝠',   sprite: 'e_bat',    hp: 150, mp: 0, atk: 32, def: 14, mag: 24, mdf: 14, spd: 18,
                   exp: 40, gold: 26, drops: [['herb', 0.3]], weak: ['holy'], resist: [], skills: [['attack', 2], ['venom_bite', 1], ['echo_shriek', 1]] },
    grave_bones: { name: '墓穴骸骨', sprite: 'e_bones',  hp: 210, mp: 0, atk: 36, def: 22, mag: 8,  mdf: 10, spd: 9,
                   exp: 60, gold: 40, drops: [['hi_herb', 0.15]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 3], ['bone_crush', 1]] },
    crag_beetle: { name: '岩壳甲虫', sprite: 'e_beetle', hp: 190, mp: 0, atk: 34, def: 30, mag: 5,  mdf: 8,  spd: 7,
                   exp: 55, gold: 45, drops: [['hi_herb', 0.15]], weak: ['thunder', 'fire'], resist: [], skills: [['attack', 3], ['shell_ram', 1]] },
    frost_wisp:  { name: '冰冷鬼火', sprite: 'e_wisp',   hp: 140, mp: 0, atk: 14, def: 34, mag: 30, mdf: 20, spd: 13,
                   exp: 52, gold: 35, drops: [['ether_drop', 0.25]], weak: ['holy', 'fire'], resist: ['ice', 'dark'], immune: ['poison'], skills: [['attack', 1], ['frost_breath', 2]] },
    // Boss：岩心魔像（Lv7~8 队伍约 25~35 秒；建议 米拉 交替 星辉/晨祷歌，布兰 战吼+裂山斧）
    golem:   { name: '岩心魔像', sprite: 'boss_golem', hp: 2400, mp: 0, atk: 42, def: 30, mag: 30, mdf: 18, spd: 9,
               exp: 600, gold: 500, drops: [], weak: ['holy'], resist: ['fire', 'dark'], immune: ['poison'], boss: true,
               skills: [['attack', 3], ['rockfall', 2], ['dark_pulse', 2], ['core_fist', 2]] },
  },

  // ------------------------------------------------------------------
  // 敌群
  // ------------------------------------------------------------------
  groups: {
    // 原野（平均约 24exp / 场）
    f_jelly2:   { enemies: ['jelly', 'jelly'], bg: 'field' },
    f_wolf:     { enemies: ['wolf'], bg: 'field' },
    f_jelly_shroom: { enemies: ['jelly', 'shroom'], bg: 'field' },
    f_wolf2:    { enemies: ['wolf', 'wolf'], bg: 'field' },
    f_beetle:   { enemies: ['beetle', 'jelly'], bg: 'field' },
    f_shroom3:  { enemies: ['shroom', 'jelly', 'shroom'], bg: 'field' },
    // 回音洞窟 B1（平均约 55exp / 场）
    c1_bat2:    { enemies: ['bat', 'bat'], bg: 'cave' },
    c1_imp_bat: { enemies: ['imp', 'bat'], bg: 'cave' },
    c1_bones:   { enemies: ['bones'], bg: 'cave' },
    c1_wisp_bat:{ enemies: ['wisp', 'bat'], bg: 'cave' },
    c1_imp2:    { enemies: ['imp', 'imp'], bg: 'cave' },
    c1_bat3:    { enemies: ['bat', 'bat', 'bat'], bg: 'cave' },
    // 剧情战：围困布兰的魔物（布兰已入队，三人迎战）
    bran_ambush:{ enemies: ['bones', 'imp', 'bones'], bg: 'cave' },
    // 回音洞窟 B2（平均约 115exp / 场）
    cv2_bones2:  { enemies: ['grave_bones', 'grave_bones'], bg: 'cave' },
    cv2_mix:     { enemies: ['frost_wisp', 'shade_bat', 'shade_bat'], bg: 'cave' },
    cv2_beetle:  { enemies: ['crag_beetle', 'grave_bones'], bg: 'cave' },
    cv2_wisp2:   { enemies: ['frost_wisp', 'frost_wisp'], bg: 'cave' },
    cv2_bat3:    { enemies: ['shade_bat', 'shade_bat', 'shade_bat'], bg: 'cave' },
    // Boss
    boss_golem: { enemies: ['golem'], bg: 'boss' },
  },

  shops: {
    village_items: ['herb', 'hi_herb', 'ether_drop', 'antidote', 'revive_feather', 'holy_water', 'repel_incense'],
    village_arms:  ['iron_sword', 'silver_rod', 'war_axe', 'leather_vest', 'blessed_robe', 'chain_mail'],
  },

  // 有头像的说话人：portrait 与 speaker id 相同（images/portraits/<id>.png）
  speakers: {
    sys:        { name: '' },
    silas:      { name: '塞拉斯', portrait: 'silas' },
    mira:       { name: '米拉', portrait: 'mira' },
    bran:       { name: '布兰', portrait: 'bran' },
    elder:      { name: '奥德村长', portrait: 'elder' },
    keeper:     { name: '老格林', portrait: 'keeper' },
    greycrown:  { name: '灰冕', portrait: 'greycrown' },
    apprentice: { name: '托宾', portrait: 'apprentice' },
    nun:        { name: '艾格尼丝修女' },
    merchant:   { name: '杂货商' },
    smith:      { name: '铁匠哈洛' },
    innkeeper:  { name: '旅店老板娘' },
    villager_m: { name: '村民' },
    villager_f: { name: '村妇' },
    child:      { name: '小孩' },
    golem:      { name: '岩心魔像' },
    // 全局角色（完整版）
    eileen:     { name: '艾琳', portrait: 'eileen' },
    lowen:      { name: '洛温', portrait: 'lowen' },
  },

  start: { map: 'home', x: 6, y: 5, dir: 'up', party: ['silas'], gold: 100, items: { herb: 3 }, script: 'intro' },
};
