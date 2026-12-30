// 《晨灯物语》第四章「灰冕之名」
// 依据 docs/STORY.md 第 6 节。格式见 docs/DATA_SPEC.md、docs/ENGINE_V2.md。
//
// 流程：c4_start（船→北岸码头）→ 霜钟镇 c4_town（灰病、石化教学）→ 旅店之夜（托宾被带走、布兰坦白）
//   → 白棘雪原 c4_snowfield → 霜冠修院 1F c4_dungeon1（霜钟三响、名册：洛温·格林、石碑「解石祷」）
//   → 地下冰窟 c4_dungeon2（《继灯录》、冰块+推石、托宾、石碑「再明」）
//   → 圣灯厅 c4_dungeon3（洛温揭面、Boss 灰冕、灯卫骑士）→ 回霜钟镇（灰病退去）→ c5_start
//
// 主要 flag（章内一律 c4_ 前缀；跨章 flag 见 STORY 10.5）：
//   c4_started c4_arrived c4_tobin_taken bran_confessed lowen_named c4_truth2 c4_tobin_back
//   lowen_revealed c4_boss_down c4_lowen_fled c4_done
//   机关：c4_g1~3（三道闸门）c4_bellf_a/b/c（钟的显示）c4_ice_1~3（冰块）c4_p_cave（冰窟压力板）
//   支线：c4_q_mittens_on/_done，c4_q_names_on/_done，c4_name1~5
//
// 数值（STORY 8.1）：本章 Lv24→32，杂兵 HP 1200~2400、exp 550~800、gold 300~450；
//   雪原组均约 1450exp，1F 约 1700，冰窟约 2150；全章约 50 场 + Boss 12000 ≈ 93600。
//   参考：Lv28 塞拉斯 atk≈106（含曜砂剑）def≈66 mdf≈34；米拉 mag≈79 mdf≈78；艾琳 mag≈104。

// ------------------------------------------------------------------
// 全局 id 的兜底定义
// STORY 10.1 把石碑技 / 魔导书技 / tome_* 道具 / speaker lowen 划给 db.js（数值主策），
// 但本章需要它们。若 db.js 或其他章节已经定义，就不重复定义（避免 content.js 的 key 冲突）。
// ------------------------------------------------------------------
const DB0 = require('../db.js');
const SIBLINGS = [];
try { SIBLINGS.push(require('./ch2.js')); } catch (e) {}
try { SIBLINGS.push(require('./ch3.js')); } catch (e) {}
try { SIBLINGS.push(require('./ch5.js')); } catch (e) {}
function definedElsewhere(kind, id) {
  if (DB0[kind] && Object.prototype.hasOwnProperty.call(DB0[kind], id)) return true;
  return SIBLINGS.some((m) => m && m[kind] && Object.prototype.hasOwnProperty.call(m[kind], id));
}
function fallback(kind, defs, own) {
  const out = Object.assign({}, own || {});
  for (const id in defs) if (!definedElsewhere(kind, id)) out[id] = defs[id];
  return out;
}
// 第五章开场脚本在 ch5.js 中；未合入时临时以 end_demo 收尾（STORY 10.4）
const HAS_C5 = SIBLINGS.some((m) => m && m.scripts && m.scripts.c5_start) || !!(require('../scripts.js').c5_start);

// 引导提示文本（STORY 第 9 节 20、21 号）
const TIP_STONE = '【石化】完全不能行动，视为倒下，\n战斗结束后也不会解除。\n全员倒下或石化就会战败。融石软膏可以解除。';
const TIP_ICE = '【冰块】艾琳的火焰可以融化冰块，\n调查冰块即可。';
const TIP_BOSS = '【灰冕】「灰瞳」「灰潮」会让同伴石化。\n让米拉戴上暖心石坠，优先解除石化。\n他的铁冠怕雷；圣光与暗影对他只有一半效果。';

module.exports = {
  // ==================================================================
  // 地图
  // ==================================================================
  maps: {
    // ----------------------------------------------------------------
    // 霜钟镇 36x22
    // 北口(17,0)(18,0)→雪原；南口(17,21)(18,21)→大地图(24,7)
    // 旅店门(6,13) 商铺门(28,13)；霜钟 h(11,8)；星灯 L(23,8)；铁砧(31,14)
    // ----------------------------------------------------------------
    c4_town: {
      name: '霜钟镇',
      bgm: 'frostbell',
      tiles: [
        'mmmmmmmmmmmmmmmmmSSmmmmmmmmmmmmmmmmm',
        'mYYYSSSSSSSSSSSSS==SSSSSSSSSSSSSYYYm',
        'mYSSSrrrrrSSSSSSS==SSSSSSSrrrrrSSSYm',
        'mYSSSrrrrrSSSSSSS==SSSSSSSrrrrrSSSYm',
        'mSSSSwnwnwSSSSSSS==SSSSSSSwnwnwSSSSm',
        'mSSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSSm',
        'mSSSSSS======================SSSSSSm',
        'mSSSSSS=SSrrrSSSS==SSSSSSSSS=SSSSSSm',
        'mSYSSSS=SSPhPSSSS==SSSSLSSSS=SSSYSSm',
        'mSSSSSS=SSSSSSSSS==SSSSSSSSS=SSSSSSm',
        'mSSSSSS======================SSSSSSm',
        'mSSrrrrrrrSSSSSSS==SSSSSSrrrrrrrSSSm',
        'mSSrrrrrrrSSSSSSS==SSSSSSrrrrrrrSSSm',
        'mSSwnwdwnwSSSSSSS==SSSSSSwnwdwnwSSSm',
        'mSSSSS=SSSSSSSSSS==SSSSSSSSS=SSSSSSm',
        'mSSSSS========================SSSSSm',
        'mSYSSSSSSSSSSSSSS==SSSSSSSSSSSSSSYSm',
        'mSSSSoSSSSSSSSSSS==SSSSSSSSSSSSSSSSm',
        'mYSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSYm',
        'mYYSSSSSSSSSSSSSS==SSSSSSSSSSSSSSYYm',
        'mYYYYYYYYYYYYYYYS==SYYYYYYYYYYYYYYYm',
        'mmmmmmmmmmmmmmmmmSSmmmmmmmmmmmmmmmmm',
      ],
      encounter: null,
      events: [
        // 出入口
        { id: 'to_snow_a', type: 'warp', x: 17, y: 0, to: 'c4_snowfield', tx: 19, ty: 28, dir: 'up' },
        { id: 'to_snow_b', type: 'warp', x: 18, y: 0, to: 'c4_snowfield', tx: 20, ty: 28, dir: 'up' },
        { id: 'to_world_a', type: 'warp', x: 17, y: 21, to: 'world', tx: 24, ty: 7, dir: 'down' },
        { id: 'to_world_b', type: 'warp', x: 18, y: 21, to: 'world', tx: 24, ty: 7, dir: 'down' },
        { id: 'door_inn', type: 'warp', x: 6, y: 13, to: 'c4_inn', tx: 7, ty: 7, dir: 'up' },
        { id: 'door_shop', type: 'warp', x: 28, y: 13, to: 'c4_shop', tx: 6, ty: 7, dir: 'up' },
        // 托宾被带走之前，北口不放行
        { id: 'north_hold_a', type: 'trigger', x: 17, y: 2, script: 'c4_not_yet', hideIf: 'c4_tobin_taken' },
        { id: 'north_hold_b', type: 'trigger', x: 18, y: 2, script: 'c4_not_yet', hideIf: 'c4_tobin_taken' },

        // 广场
        { id: 'bell', type: 'sign', x: 11, y: 8, script: 'c4_bell_sign' },
        { id: 'lamp', type: 'sign', x: 23, y: 8, script: 'c4_lamp_sign' },
        { id: 'well', type: 'sign', x: 5, y: 17, script: 'c4_well' },
        { id: 'save_t', type: 'save', x: 20, y: 5 },
        { id: 'ig', type: 'npc', x: 12, y: 9, sprite: 'bellringer', dir: 'down', move: 'still', script: 'c4_talk_ig' },
        { id: 'mayor', type: 'npc', x: 22, y: 9, sprite: 'elder', dir: 'down', move: 'still', script: 'c4_talk_mayor' },
        { id: 'snow_m1', type: 'npc', x: 4, y: 9, sprite: 'snow_m', dir: 'down', move: 'wander', script: 'c4_talk_snow_m' },
        { id: 'snow_f1', type: 'npc', x: 31, y: 9, sprite: 'snow_f', dir: 'left', move: 'wander', script: 'c4_talk_snow_f' },
        { id: 'kid', type: 'npc', x: 21, y: 17, sprite: 'child', dir: 'up', move: 'wander', script: 'c4_talk_child' },

        // 石化的镇民（灰病）→ 第四章结束后恢复
        { id: 'stone_1', type: 'block', x: 9, y: 9, sprite: 'stone_person', script: 'c4_stone_1', hideIf: 'c4_done' },
        { id: 'stone_2', type: 'block', x: 20, y: 9, sprite: 'stone_person', script: 'c4_stone_2', hideIf: 'c4_done' },
        { id: 'stone_3', type: 'block', x: 14, y: 17, sprite: 'stone_person', script: 'c4_stone_3', hideIf: 'c4_done' },
        { id: 'thawed_1', type: 'npc', x: 9, y: 9, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_talk_thawed_1', showIf: 'c4_done' },
        { id: 'thawed_2', type: 'npc', x: 20, y: 9, sprite: 'snow_f', dir: 'down', move: 'still', script: 'c4_talk_thawed_2', showIf: 'c4_done' },
        { id: 'thawed_3', type: 'npc', x: 14, y: 17, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_talk_thawed_3', showIf: 'c4_done' },

        // 铁砧与托宾
        { id: 'anvil', type: 'block', x: 31, y: 14, sprite: 'anvil', script: 'c4_anvil' },
        { id: 'tobin', type: 'npc', x: 32, y: 14, sprite: 'apprentice', dir: 'left', move: 'still', script: 'c4_talk_tobin', showIf: 'tobin_aboard', hideIf: 'c4_tobin_taken' },
        { id: 'tobin_back', type: 'npc', x: 30, y: 14, sprite: 'apprentice', dir: 'right', move: 'still', script: 'c4_talk_tobin_back', showIf: 'c4_tobin_back' },

        // 宝箱
        { id: 'c4_chest_town', type: 'chest', x: 33, y: 18, item: 'soft_salve', qty: 2 },
      ],
    },

    // ----------------------------------------------------------------
    // 霜钟旅店「暖炉屋」15x9
    // ----------------------------------------------------------------
    c4_inn: {
      name: '暖炉屋',
      bgm: 'frostbell',
      tiles: [
        'wwwwwwwwwwwwwww',
        'wwwwnwwwwwwnwww',
        'w_________B_B_w',
        'w_________B_B_w',
        'w_ccccc_______w',
        'w_____________w',
        'w_____________w',
        'wx___________xw',
        'wwwwwwwdwwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c4_town', tx: 6, ty: 14, dir: 'down' },
        { id: 'innkeeper', type: 'npc', x: 3, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c4_inn' },
        { id: 'guest', type: 'npc', x: 11, y: 6, sprite: 'snow_m', dir: 'left', move: 'wander', script: 'c4_inn_guest' },
        { id: 'inn_kid', type: 'npc', x: 8, y: 7, sprite: 'child', dir: 'up', move: 'still', script: 'c4_inn_kid_talk', showIf: 'c4_night', hideIf: 'c4_tobin_taken' },
        { id: 'fire', type: 'sign', x: 13, y: 7, script: 'c4_inn_fire' },
      ],
    },

    // ----------------------------------------------------------------
    // 霜钟商铺 13x9（左：道具 右：武器防具）
    // ----------------------------------------------------------------
    c4_shop: {
      name: '霜钟商铺',
      bgm: 'frostbell',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwwnwwwnwwww',
        'wxx_______XXw',
        'w___________w',
        'wccccc_cccccw',
        'w___________w',
        'w___________w',
        'wx_________Xw',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c4_town', tx: 28, ty: 14, dir: 'down' },
        { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c4_shop_items' },
        { id: 'smith', type: 'npc', x: 9, y: 3, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_shop_arms' },
      ],
    },

    // ----------------------------------------------------------------
    // 白棘雪原 40x30
    // 南口(19,29)(20,29)→霜钟镇；北端修院大门(19,1)(20,1)→c4_dungeon1
    // 冰湖中央的小岛(17~22,14~15) 有霜铁宝箱，入口是水环东侧缺口(27,15)
    // ----------------------------------------------------------------
    c4_snowfield: {
      name: '白棘雪原',
      bgm: 'monastery',
      tiles: [
        'mmmmmmmmmmmmmmmWWWWWWWWWWmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmWWHWddWHWWmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmYYSSSS==SSSSYYmmmmmmmmmmmmm',
        'mmmmmmmmmmmYYSSSSSS==SSSSSSYYmmmmmmmmmmm',
        'mmmmmmmmmYYSSSSSSSS==SSSSSSSSYYmmmmmmmmm',
        'mmmmmmmYYSSSSSYSSSS==SSSSYSSSSSYYmmmmmmm',
        'mmmmmYYSSSSSSSSSSSS==SSSSSSSSSSSSYYmmmmm',
        'mmmmYSSSSYSSSSSSSSS==SSSSSSSSSYSSSSYmmmm',
        'mmmYSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSYmmm',
        'mmYSSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSSYmm',
        'mmYSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSYSmm',
        'mYSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSYm',
        'mSSSSSSIIIII~~~~~~~~~~~~~~~~IIIIISSSSSSm',
        'mSSYSSSIIIII~IIIIIIIIIIIIII~IIIIISSSYSSm',
        'mSSSSSSIIIII~IIIISSSSSSIIII~IIIIISSSSSSm',
        'mSSSSSSIIIII~IIIISSSSSSIIIIIIIIIISSSSSSm',
        'mSSSSSSIIIII~IIIIIIIIIIIIII~IIIIISSSSSSm',
        'mSSSSSSIIIII~~~~~~~~~~~~~~~~IIIIISSSSSSm',
        'mSSSYSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSSm',
        'mYSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSYm',
        'mmSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSmm',
        'mmSSSYSSSSSSSSSSSSSSSSSSSSSSSSSSSYSSSSmm',
        'mmmSSSSSSYYYYYYSSSSSSSSSSYYYYYYSSSSSSmmm',
        'mSSSSSSSmmmmmmmSSSS==SSSSmmmmmmmSSSSSSSm',
        'mSSSSSSSmmmmmmmSSSS==SSSSmmmmmmmSSSSSSSm',
        'mSSSSSSSmmmmmmmYSSS==SSSYmmmmmmmSSSSSSSm',
        'mmSSSSSmmmmmmmmYSSS==SSSYmmmmmmmmSSSSSmm',
        'mmmmmmmmmmmmmmmYYSS==SSYYmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmmYSS==SSYmmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmmmmS==Smmmmmmmmmmmmmmmmmm',
      ],
      encounter: { steps: 18, groups: ['c4_g_snow1', 'c4_g_snow2', 'c4_g_snow3', 'c4_g_snow4', 'c4_g_snow5'] },
      safe: [[15, 23, 24, 29]],
      events: [
        { id: 'to_town_a', type: 'warp', x: 19, y: 29, to: 'c4_town', tx: 17, ty: 1, dir: 'down' },
        { id: 'to_town_b', type: 'warp', x: 20, y: 29, to: 'c4_town', tx: 18, ty: 1, dir: 'down' },
        { id: 'to_abbey_a', type: 'warp', x: 19, y: 1, to: 'c4_dungeon1', tx: 19, ty: 19, dir: 'up' },
        { id: 'to_abbey_b', type: 'warp', x: 20, y: 1, to: 'c4_dungeon1', tx: 20, ty: 19, dir: 'up' },
        { id: 'enter_a', type: 'trigger', x: 19, y: 26, script: 'c4_snow_enter' },
        { id: 'enter_b', type: 'trigger', x: 20, y: 26, script: 'c4_snow_enter' },
        { id: 'abbey_statue_a', type: 'sign', x: 17, y: 1, script: 'c4_abbey_statue' },
        { id: 'abbey_statue_b', type: 'sign', x: 22, y: 1, script: 'c4_abbey_statue' },
        { id: 'c4_chest_lake', type: 'chest', x: 19, y: 14, item: 'c4_mat_frostiron', qty: 2 },
        { id: 'c4_chest_snow_w', type: 'chest', x: 2, y: 25, item: 'c4_mat_antler', qty: 1 },
        { id: 'c4_chest_snow_e', type: 'chest', x: 37, y: 25, gold: 1500 },
        { id: 'c4_chest_snow_n', type: 'chest', x: 14, y: 3, item: 'hi_herb', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 霜冠修院 1F 回廊 40x21
    // 大门(19,20)(20,20)→雪原；北走廊三道闸门(25,2)(29,2)(33,2)，尽头楼梯(37,2)→冰窟
    // 西：灯童宿舍（5 张床头名牌）；东：档案室（名册、石碑「解石祷」、钟 C）
    // 霜钟三响：钟 A 切换 G1+G2，钟 B 切换 G2+G3，钟 C 只切换 G3。最短解 A、C。
    // ----------------------------------------------------------------
    c4_dungeon1: {
      name: '霜冠修院 回廊',
      bgm: 'monastery',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWEEEEEEEEEEEEEEEEEE>WW',
        'WWWWWWWWWWWWWWWWWWWEEWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWEEEEEEEEEEEEEEWWWWWWWWWWWWW',
        'WB_B_B_B_B_WWEEEEEEEEEEEEEEWWkkkkkkkkkWW',
        'W__________WWEEIIEEEEEEIIEEWWEEEEEEEEEWW',
        'W__________WWEEIIIEEEEIIIEEWWEEkEEEkEEWW',
        'W__________WWEEEEEEHHEEEEEEWWEEkEEEkEEWW',
        'W____________EEEEEEEEEEEEEEEEEEkEEEkEEWW',
        'W__________WWEEEEEEEEEEEEEEWWEEEEEEEEEWW',
        'Wx________xWWEEIIEEEEEEIIEEWWkkEEEEEkkWW',
        'WWWWWWWWWWWWWEEEEEEEEEEEEEEWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWEEEEWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEHEEEEEEEEHEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEHEEEEEEEEHEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWddWWWWWWWWWWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c4_g_m1_1', 'c4_g_m1_2', 'c4_g_m1_3', 'c4_g_m1_4'] },
      safe: [[14, 14, 25, 19]],
      events: [
        { id: 'exit_a', type: 'warp', x: 19, y: 20, to: 'c4_snowfield', tx: 19, ty: 2, dir: 'down' },
        { id: 'exit_b', type: 'warp', x: 20, y: 20, to: 'c4_snowfield', tx: 20, ty: 2, dir: 'down' },
        { id: 'stairs', type: 'warp', x: 37, y: 2, to: 'c4_dungeon2', tx: 29, ty: 19, dir: 'left' },
        { id: 'enter_a', type: 'trigger', x: 19, y: 18, script: 'c4_d1_enter' },
        { id: 'enter_b', type: 'trigger', x: 20, y: 18, script: 'c4_d1_enter' },
        { id: 'luka', type: 'npc', x: 16, y: 15, sprite: 'monk', dir: 'down', move: 'still', script: 'c4_talk_luka' },
        { id: 'save_d1', type: 'save', x: 23, y: 15 },

        // 霜钟三响
        { id: 'bell_a', type: 'switch', x: 15, y: 5, flag: 'c4_bellf_a', script: 'c4_bell_a' },
        { id: 'bell_b', type: 'switch', x: 24, y: 5, flag: 'c4_bellf_b', script: 'c4_bell_b' },
        { id: 'bell_c', type: 'switch', x: 37, y: 10, flag: 'c4_bellf_c', script: 'c4_bell_c' },
        { id: 'gate_1', type: 'block', x: 25, y: 2, sprite: 'gate', hideIf: 'c4_g1', script: 'c4_gate_shut' },
        { id: 'gate_2', type: 'block', x: 29, y: 2, sprite: 'gate', hideIf: 'c4_g2', script: 'c4_gate_shut' },
        { id: 'gate_3', type: 'block', x: 33, y: 2, sprite: 'gate', hideIf: 'c4_g3', script: 'c4_gate_shut' },
        { id: 'inscription', type: 'sign', x: 21, y: 3, script: 'c4_inscription' },

        // 灯童宿舍：五张床头名牌
        { id: 'bed_1', type: 'sign', x: 1, y: 5, script: 'c4_name_1' },
        { id: 'bed_2', type: 'sign', x: 3, y: 5, script: 'c4_name_2' },
        { id: 'bed_3', type: 'sign', x: 5, y: 5, script: 'c4_name_3' },
        { id: 'bed_4', type: 'sign', x: 7, y: 5, script: 'c4_name_4' },
        { id: 'bed_5', type: 'sign', x: 9, y: 5, script: 'c4_name_5' },

        // 档案室
        { id: 'archive_in', type: 'trigger', x: 28, y: 9, script: 'c4_archive', once: true },
        { id: 'register', type: 'sign', x: 31, y: 8, script: 'c4_register' },
        { id: 'stele_unstone', type: 'stele', x: 33, y: 6, skill: 'unstone', hero: 'mira' },
        { id: 'c4_young_lowen', type: 'npc', x: 30, y: 10, sprite: 'young_lowen', dir: 'right', move: 'still', script: 'c4_noop', showIf: 'c4_memory' },

        // 宝箱
        { id: 'c4_chest_d1_plate', type: 'chest', x: 10, y: 6, item: 'c4_bear_plate', qty: 1 },
        { id: 'c4_chest_d1_salve', type: 'chest', x: 2, y: 11, item: 'soft_salve', qty: 2 },
        { id: 'c4_chest_d1_hall', type: 'chest', x: 26, y: 11, item: 'c4_mat_ashstone', qty: 2 },
        { id: 'c4_chest_d1_archive', type: 'chest', x: 29, y: 6, item: 'ether_drop', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 修院地下冰窟 34x24
    // 入口楼梯(30,19)←1F；出口楼梯(29,4)→圣灯厅
    // 冰块：① 主路窄口(20,20) ② 推石通道西口(11,9)（正解）③ 南侧岔路(15,10)（从这边只能把石头往左推）
    // 巨石(13,9) → 向右推三格压上压力板(16,9) → 闸门(14,8) 打开 → 托宾的小室
    // ----------------------------------------------------------------
    c4_dungeon2: {
      name: '修院地下冰窟',
      bgm: 'monastery',
      tiles: [
        '##################################',
        '##################################',
        '##################################',
        '##########-------------------#####',
        '##########-------------------<####',
        '##########---------###############',
        '##########---------###############',
        '##########---------###############',
        '##############-###################',
        '######------------################',
        '######--#######-##################',
        '######--#######-##################',
        '##kkkk--kk#####-##################',
        '##--------#####-##################',
        '##-h------#####-##################',
        '##--------#####-##################',
        '##kk----kk#####-##################',
        '####-##########-##################',
        '##--SS-----IIII----###--SS---I--##',
        '##-SSS----IIIIII---###--------<-##',
        '##--S--R----II-------------R----##',
        '##----------------S###---SS-----##',
        '##--II-----R-------###--SSSS----##',
        '##################################',
      ],
      encounter: { steps: 20, groups: ['c4_g_m2_1', 'c4_g_m2_2', 'c4_g_m2_3', 'c4_g_m2_4'] },
      events: [
        { id: 'stairs_up', type: 'warp', x: 30, y: 19, to: 'c4_dungeon1', tx: 36, ty: 2, dir: 'left' },
        { id: 'to_hall', type: 'warp', x: 29, y: 4, to: 'c4_dungeon3', tx: 10, ty: 14, dir: 'up' },
        { id: 'save_d2', type: 'save', x: 25, y: 3 },

        // 冰块
        { id: 'ice_1', type: 'block', x: 20, y: 20, sprite: 'ice_block', script: 'c4_melt_1', hideIf: 'c4_ice_1' },
        { id: 'ice_2', type: 'block', x: 11, y: 9, sprite: 'ice_block', script: 'c4_melt_2', hideIf: 'c4_ice_2' },
        { id: 'ice_3', type: 'block', x: 15, y: 10, sprite: 'ice_block', script: 'c4_melt_3', hideIf: 'c4_ice_3' },
        // 推石
        { id: 'boulder', type: 'boulder', x: 13, y: 9, fixedIf: 'c4_p_cave' },
        { id: 'plate', type: 'plate', x: 16, y: 9, flag: 'c4_p_cave', latch: true, script: 'c4_p_cave_on' },
        { id: 'gate', type: 'block', x: 14, y: 8, sprite: 'gate', hideIf: 'c4_p_cave', script: 'c4_cave_gate' },

        // 冰封的石室：《继灯录》
        { id: 'vault_in', type: 'trigger', x: 4, y: 17, script: 'c4_record', once: true },
        { id: 'record', type: 'sign', x: 3, y: 14, script: 'c4_record_read' },

        // 托宾的小室
        { id: 'tobin_room', type: 'trigger', x: 14, y: 7, script: 'c4_tobin_found', once: true },
        { id: 'tobin_cave', type: 'npc', x: 12, y: 5, sprite: 'apprentice', dir: 'right', move: 'still', script: 'c4_tobin_found', hideIf: 'c4_tobin_back' },
        { id: 'campfire', type: 'block', x: 13, y: 5, sprite: 'campfire', script: 'c4_campfire' },
        { id: 'stele_dawn', type: 'stele', x: 17, y: 3, skill: 'second_dawn', hero: 'mira' },

        // 宝箱
        { id: 'c4_chest_d2_wand', type: 'chest', x: 10, y: 7, item: 'c4_cold_star_wand', qty: 1 },
        { id: 'c4_chest_d2_vault', type: 'chest', x: 8, y: 13, item: 'c4_mat_ashstone', qty: 2 },
        { id: 'c4_chest_d2_sw', type: 'chest', x: 2, y: 22, item: 'clear_incense', qty: 2 },
        { id: 'c4_chest_d2_se', type: 'chest', x: 31, y: 22, gold: 2400 },
      ],
    },

    // ----------------------------------------------------------------
    // 圣灯厅 22x16
    // 楼梯(10,15)←冰窟；前厅窄道 (10~11, 9) 触发对峙；祭坛 h(10,1)(11,1)
    // ----------------------------------------------------------------
    c4_dungeon3: {
      name: '圣灯厅',
      bgm: 'monastery',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWHhhHWWWWWWWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWWWWWWWHttHWWWWWWWWW',
        'WWWWWWWWWPttPWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWPttPWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWW>WWWWWWWWWWW',
      ],
      encounter: null,
      events: [
        { id: 'stairs_down', type: 'warp', x: 10, y: 15, to: 'c4_dungeon2', tx: 28, ty: 4, dir: 'left' },
        { id: 'hush_a', type: 'trigger', x: 10, y: 13, script: 'c4_hall_hush', hideIf: 'c4_boss_down' },
        { id: 'hush_b', type: 'trigger', x: 11, y: 13, script: 'c4_hall_hush', hideIf: 'c4_boss_down' },
        { id: 'meet_a', type: 'trigger', x: 10, y: 9, script: 'c4_confront', hideIf: 'c4_boss_down' },
        { id: 'meet_b', type: 'trigger', x: 11, y: 9, script: 'c4_confront', hideIf: 'c4_boss_down' },
        { id: 'altar', type: 'sign', x: 10, y: 1, script: 'c4_altar' },
        { id: 'altar_b', type: 'sign', x: 11, y: 1, script: 'c4_altar' },
        // 灰冕（揭面前 / 揭面后）
        { id: 'c4_hooded', type: 'npc', x: 10, y: 3, sprite: 'greycrown', dir: 'up', move: 'still', script: 'c4_noop', hideIf: 'lowen_revealed' },
        { id: 'c4_lowen', type: 'npc', x: 10, y: 3, sprite: 'lowen', dir: 'down', move: 'still', script: 'c4_noop', showIf: 'lowen_revealed', hideIf: 'c4_lowen_fled' },
        // 灯卫骑士（战后登场，被灰化）
        { id: 'c4_knight_a', type: 'npc', x: 9, y: 14, sprite: 'knight', dir: 'up', move: 'still', script: 'c4_noop', showIf: 'c4_knights', hideIf: 'c4_knights_stone' },
        { id: 'c4_knight_b', type: 'npc', x: 12, y: 14, sprite: 'knight', dir: 'up', move: 'still', script: 'c4_noop', showIf: 'c4_knights', hideIf: 'c4_knights_stone' },
        { id: 'knight_stone_a', type: 'block', x: 9, y: 12, sprite: 'stone_person', script: 'c4_knight_stone', showIf: 'c4_knights_stone', hideIf: 'c4_done' },
        { id: 'knight_stone_b', type: 'block', x: 12, y: 12, sprite: 'stone_person', script: 'c4_knight_stone', showIf: 'c4_knights_stone', hideIf: 'c4_done' },
      ],
    },
  },

  // ==================================================================
  // 脚本
  // ==================================================================
  scripts: {
    c4_noop: [],

    // ----------------------------------------------------------------
    // C4-0 开场（ch3 最后的脚本 goto 到这里）
    // ----------------------------------------------------------------
    c4_start: [
      ['chapter', 4, '灰冕之名'],
      ['set', 'c4_started'],
      ['ship', 'world', 24, 13],
      ['warp', 'world', 24, 12, 'up'],
      ['bgm', 'sail'],
      ['say', 'sys', '晨鸥号穿过融开的浮冰，\n靠上了北岸的旧码头。'],
      ['say', 'eileen', '「他曾被关过的修院」……\n北方只有一座修院。霜冠修院。'],
      ['say', 'mira', '灯冠院的修院？那里不是\n培养修女和灯童的地方吗……'],
      ['say', 'silas', '灰冕被关在那种地方？\n洛温……他到底是什么人。'],
      ['say', 'eileen', '……我只知道他是书院里最好的学生。\n别的，他从来不说。'],
      ['say', 'sys', '布兰站在船尾，一直望着北方。\n这一路上，他几乎没有开过口。'],
      ['say', 'silas', '布兰？'],
      ['say', 'bran', '……没什么。风大，上岸吧。'],
      ['say', 'sys', '北方的海，冷得像铁。'],
      ['notice', '雪山脚下的霜钟镇，就在码头北边。'],
    ],
    // 大地图入口（world (24,6) 的 trigger 调用）
    c4_enter_frostbell: [
      ['warp', 'c4_town', 17, 20, 'up'],
      ['ifnot', 'c4_arrived', 'c4_arrive'],
    ],

    // ----------------------------------------------------------------
    // C4-1 霜钟镇
    // ----------------------------------------------------------------
    c4_arrive: [
      ['se', 'holy'],
      ['say', 'sys', '当——当——\n低沉的钟声在雪山之间回荡。'],
      ['say', 'sys', '霜钟镇。小镇中央挂着一口巨大的铜钟，\n星灯却是暗的。'],
      ['say', 'mira', '广场上那些……是石像吗？\n怎么都像在回头张望……'],
      ['say', 'c4_mayor', '外乡人？这个时节，\n竟然还有船能靠岸。'],
      ['say', 'c4_mayor', '我是这里的镇长。镇上在闹「灰病」——\n人走着走着，就变成了石头。'],
      ['say', 'c4_mayor', '星灯半个月前熄了。我们每个时辰\n敲一次钟，靠钟声把魔物挡在外面。'],
      ['say', 'eileen', '灰色的光……石化……\n和灰冕的手法一样。'],
      ['say', 'silas', '我们在找一个穿黑袍的人。\n他往北边的修院去了。'],
      ['say', 'c4_mayor', '霜冠修院？在白棘雪原的尽头。\n那地方……荒了好多年了。'],
      ['say', 'c4_mayor', '天快黑了，雪原夜里走不得。\n先去旅店歇一晚吧。'],
      ['say', 'c4_mayor', '这个拿着。融石软膏，\n能把刚灰化的人救回来。'],
      ['item', 'soft_salve', 3],
      ['set', 'c4_arrived'],
    ],
    c4_not_yet: [
      ['say', 'silas', '天已经黑了……\n先去旅店落脚，明天一早再出发。'],
      ['move', 'player', 'DD'],
    ],
    c4_stone_1: [
      ['tip', TIP_STONE],
      ['say', 'sys', '灰白色的石像。是个高个子的男人，\n还保持着回头张望的姿势。'],
      ['say', 'mira', '……还有一点点温度。\n他还活着。我能感觉到。'],
    ],
    c4_stone_2: [
      ['tip', TIP_STONE],
      ['say', 'sys', '提着篮子的妇人。\n篮子里的面包也变成了灰色。'],
      ['say', 'bran', '……连衣角都是石头。\n这不是诅咒，是星核的力量。'],
    ],
    c4_stone_3: [
      ['tip', TIP_STONE],
      ['say', 'sys', '扛着柴的老人。\n他的脚边落着一层薄薄的灰。'],
      ['say', 'eileen', '灰化是从脚下开始的。\n……像被什么东西一点点吸走了光。'],
    ],
    c4_bell_sign: [
      ['say', 'sys', '「霜钟」。比人还高的铜钟，\n钟口结着一圈冰凌。'],
      ['ifnot', 'c4_done', 'c4_noop'],
      ['say', 'sys', '钟绳上缠着新的绷带。\n是伊格的手套磨出来的。'],
    ],
    c4_lamp_sign: [
      ['if', 'c4_done', 'c4_lamp_after'],
      ['say', 'sys', '霜钟镇的星灯。灯芯里空空的，\n星核不见了。'],
      ['say', 'eileen', '不是碎了，是被整颗取走了。\n切口很干净……是他。'],
    ],
    c4_lamp_after: [
      ['say', 'sys', '星灯依旧是暗的。\n灯座下堆满了镇民放的松枝。'],
    ],
    c4_well: [
      ['say', 'sys', '井口结了厚厚的冰，\n旁边放着一把凿冰用的铁锤。'],
    ],
    c4_talk_mayor: [
      ['if', 'c4_done', 'c4_mayor_done'],
      ['if', 'c4_tobin_taken', 'c4_mayor_after'],
      ['say', 'c4_mayor', '旅店在广场西南边。\n今晚好好睡一觉吧。'],
    ],
    c4_mayor_after: [
      ['say', 'c4_mayor', '修院……我小时候听老人说，\n那里住过很多从南边来的孩子。'],
      ['say', 'c4_mayor', '后来孩子们都走了，\n修院也就空了。'],
    ],
    c4_mayor_done: [
      ['say', 'c4_mayor', '灰病退了，大家都醒过来了。\n……霜钟镇欠你们一份情。'],
    ],
    c4_talk_snow_m: [
      ['if', 'c4_done', 'c4_snow_m_done'],
      ['say', 'c4_townsman', '半夜里，修院那边会传来钟声。\n可那里早就没有人了啊。'],
    ],
    c4_snow_m_done: [
      ['say', 'c4_townsman', '半夜的钟声停了。\n……说不清是好事还是坏事。'],
    ],
    c4_talk_snow_f: [
      ['say', 'c4_townswoman', '听说修院以前收过很多孩子，\n叫什么「灯童」。'],
      ['say', 'c4_townswoman', '说是去星冠城侍奉圣灯了。\n……可一个都没回来看过。'],
    ],
    c4_talk_child: [
      ['if', 'c4_done', 'c4_child_done'],
      ['say', 'child', '我爹也变成石头了。\n就是广场西边那个。'],
      ['say', 'child', '我每天都去跟他说话。\n他听得见的，对吧？'],
      ['say', 'mira', '……嗯。一定听得见。'],
    ],
    c4_child_done: [
      ['say', 'child', '爹醒过来了！\n他说他做了一个好长好长的梦！'],
    ],
    c4_talk_thawed_1: [
      ['say', 'c4_townsman', '……我只记得一道灰光。\n然后就听见我家小子在跟我说话。'],
      ['say', 'c4_townsman', '每天都说。一天都没落下。'],
    ],
    c4_talk_thawed_2: [
      ['say', 'c4_townswoman', '哎呀，面包怎么硬成这样了……\n算了，人没事就好。'],
    ],
    c4_talk_thawed_3: [
      ['say', 'c4_townsman', '腿还麻着呢。\n人老了，连做石头都嫌累。'],
    ],

    // 铁砧 / 托宾（锻造）
    c4_anvil: [
      ['if', 'c4_tobin_back', 'c4_anvil_tobin'],
      ['say', 'bran', '北方的铁砧，敲起来声音脆。\n要打点什么？'],
      ['forge'],
    ],
    c4_anvil_tobin: [
      ['say', 'apprentice', '师父，火我生好了！'],
      ['forge'],
    ],
    c4_talk_tobin: [
      ['say', 'apprentice', '这镇子的铁砧真不错！\n我今晚想把它拾掇拾掇。'],
      ['say', 'apprentice', '要锻造的话，跟我说一声！'],
      ['forge'],
    ],
    c4_talk_tobin_back: [
      ['if', 'c4_done', 'c4_tobin_done'],
      ['say', 'apprentice', '师父，那个灰袍子的人……\n他其实不是坏人吧？'],
      ['say', 'bran', '……打你的铁去。'],
      ['forge'],
    ],
    c4_tobin_done: [
      ['say', 'apprentice', '师父，下次打铁的时候……\n能教我那种「活扣」吗？'],
      ['say', 'bran', '……嗯。等回了晨风村。'],
      ['forge'],
    ],

    // 支线「敲钟人的手套」
    c4_talk_ig: [
      ['if', 'c4_done', 'c4_ig_done'],
      ['if', 'c4_q_mittens_done', 'c4_ig_thanks'],
      ['if', 'c4_q_mittens_on', 'c4_ig_check'],
      ['say', 'bellringer', '我叫伊格，是敲钟的。\n钟一停，魔物就会进镇。'],
      ['say', 'bellringer', '……这双手冻裂了，\n绳子都快攥不住了。'],
      ['say', 'bran', '把手伸出来。……啧，\n再这么敲下去，手就废了。'],
      ['say', 'bran', '冰鹿角磨成扣，霜铁做衬里。\n我能缝一副不冻手的手套。'],
      ['say', 'bran', '冰鹿角三根，霜铁一块。\n雪原上的魔物身上都有。'],
      ['choice', '帮伊格收集材料吗？', [['交给我们', 'c4_ig_accept'], ['之后再说', null]]],
    ],
    c4_ig_accept: [
      ['set', 'c4_q_mittens_on'],
      ['say', 'bellringer', '……真的？那就拜托了！\n钟声我会一直敲着。'],
    ],
    c4_ig_check: [
      ['ifitem', 'c4_mat_antler', 3, 'c4_ig_check2'],
      ['say', 'bellringer', '冰鹿角要三根。霜角鹿灵在雪原上\n跑得飞快，小心别被顶到。'],
    ],
    c4_ig_check2: [
      ['ifitem', 'c4_mat_frostiron', 1, 'c4_ig_make'],
      ['say', 'bellringer', '还差一块霜铁。听说修院里那些\n冻住的修士身上会有。'],
    ],
    c4_ig_make: [
      ['item', 'c4_mat_antler', -3],
      ['item', 'c4_mat_frostiron', -1],
      ['say', 'sys', '布兰借来铁砧，\n一言不发地忙了半个时辰。'],
      ['say', 'bran', '试试。'],
      ['say', 'bellringer', '……暖的。\n手指头又是我自己的了！'],
      ['say', 'bellringer', '这是我娘留下的暖心石坠。\n戴着它，灰病就近不了身。'],
      ['say', 'bellringer', '你们要去修院吧？带上它。\n总得有人平平安安地回来。'],
      ['item', 'c4_warm_pendant', 1],
      ['set', 'c4_q_mittens_done'],
      ['say', 'mira', '暖心石坠能防止石化……\n这次我来戴吧。我不能倒下。'],
    ],
    c4_ig_thanks: [
      ['say', 'bellringer', '钟声会一直响着。\n你们放心去。'],
    ],
    c4_ig_done: [
      ['say', 'bellringer', '星灯点不着了……可钟还能敲。\n我们等你们回来。'],
    ],

    // 商店
    c4_shop_items: [
      ['say', 'merchant', '灰病用融石软膏能治。\n就是货不多了，要买趁早。'],
      ['shop', 'c4_items'],
    ],
    c4_shop_arms: [
      ['say', 'c4_smith', '北边的铁，耐冻。\n要上雪原，就穿厚一点。'],
      ['shop', 'c4_arms'],
    ],

    // ----------------------------------------------------------------
    // C4-2 旅店之夜：托宾被带走，布兰坦白
    // ----------------------------------------------------------------
    c4_inn: [
      ['ifnot', 'c4_tobin_taken', 'c4_inn_night'],
      ['say', 'innkeeper', '暖炉屋，一晚一百五十金币。\n热汤管够。'],
      ['inn', 150],
    ],
    c4_inn_night: [
      ['say', 'innkeeper', '外面冷吧？炉子正烧得旺。\n你们是来查灰病的？'],
      ['say', 'innkeeper', '那今晚的房钱就免了。\n好好睡一觉。'],
      ['bgm', null],
      ['fadeout'],
      ['heal'],
      ['say', 'sys', '那一夜，霜钟敲了十二下。'],
      ['say', 'sys', '托宾说想趁夜里把铁砧拾掇好，\n一个人去了广场。'],
      ['wait', 60],
      ['say', 'sys', '……天快亮的时候。'],
      ['set', 'c4_night'],
      ['fadein'],
      ['move', 'inn_kid', 'UUL'],
      ['say', 'child', '不、不好了！\n铁砧那边的大哥哥不见了！'],
      ['say', 'child', '雪地上全是灰袍子的脚印，\n往北边去了……这个插在铁砧上！'],
      ['say', 'sys', '一张折好的字条。字迹很工整。'],
      ['say', 'sys', '「借你的徒弟修一样东西。\n不会伤他。——灰冕」'],
      ['set', 'c4_tobin_taken'],
      ['shake', 20],
      ['say', 'bran', '……灰冕！！'],
      ['say', 'bran', '他敢动托宾——\n我拆了他头上那顶破冠！'],
      ['say', 'eileen', '……布兰。'],
      ['say', 'eileen', '你说「那顶冠」的口气，\n像是早就认识它。'],
      ['say', 'sys', '布兰攥着字条，很久没有说话。'],
      ['bgm', 'sorrow'],
      ['say', 'bran', '……是时候说了。'],
      ['say', 'bran', '二十二年前，灯冠院找到我。\n要我打一顶「能汲取星光的冠」。'],
      ['say', 'bran', '我那时候年轻，只想着手艺。\n能做别人做不出的东西，就够了。'],
      ['say', 'bran', '冠打好那天，他们请我去看仪式。\n一个孩子戴上了它……'],
      ['say', 'bran', '那孩子喊了一声。\n那一声，我到今天都忘不掉。'],
      ['say', 'bran', '我连夜逃出了星冠城。从那以后，\n只敢打斧头、打锄头。'],
      ['say', 'bran', '灰冕头上那顶冠……\n就是我打的那顶。'],
      ['say', 'mira', '布兰叔……'],
      ['say', 'silas', '……你早就知道？\n从托宾捡到那个铁环开始？'],
      ['say', 'bran', '……知道。'],
      ['se', 'hit'],
      ['shake', 16],
      ['say', 'sys', '塞拉斯一拳砸在墙上。'],
      ['say', 'silas', '为什么不早说！'],
      ['say', 'bran', '因为我怕。\n怕你们用现在这种眼神看我。'],
      ['say', 'eileen', '……塞拉斯，把拳头收起来。'],
      ['say', 'eileen', '墙没做错什么。布兰也没有逃——\n他刚才自己说出来了。'],
      ['say', 'silas', '……'],
      ['say', 'silas', '我出去吹吹风。'],
      ['fadeout'],
      ['say', 'sys', '那天早上，谁都没怎么说话。'],
      ['say', 'sys', '米拉给布兰盛了一碗汤。\n艾琳把字条摊平，一个字一个字地看。'],
      ['wait', 40],
      ['fadein'],
      ['say', 'silas', '……我还在生气。'],
      ['say', 'silas', '可托宾还在等。\n布兰，你认得那顶冠——路上你走前面。'],
      ['say', 'bran', '……嗯。'],
      ['say', 'mira', '走吧。我们一起把托宾带回来。'],
      ['set', 'bran_confessed'],
      ['bgm', 'frostbell'],
      ['notice', '脚印往北去了。穿过白棘雪原，就是霜冠修院。'],
    ],
    c4_inn_kid_talk: [
      ['say', 'child', '灰袍子的人往北边去了！'],
    ],
    c4_inn_guest: [
      ['if', 'c4_done', 'c4_inn_guest_done'],
      ['say', 'c4_townsman', '这屋里的暖炉烧的是松枝。\n闻着这味儿，才觉得自己还活着。'],
    ],
    c4_inn_guest_done: [
      ['say', 'c4_townsman', '广场上的人都醒了？\n……今晚我请大家喝一杯！'],
    ],
    c4_inn_fire: [
      ['say', 'sys', '木桶里堆着劈好的松枝，\n散发出淡淡的松脂香。'],
    ],

    // ----------------------------------------------------------------
    // C4-3 白棘雪原
    // ----------------------------------------------------------------
    c4_snow_enter: [
      ['if', 'c4_snow_seen', 'c4_noop'],
      ['set', 'c4_snow_seen'],
      ['say', 'eileen', '……零下十二度。\n我的手指已经不归我管了。'],
      ['say', 'mira', '艾琳，把围巾拉高一点。'],
      ['say', 'eileen', '……谢谢。'],
      ['say', 'bran', '脚印往北去了，还很新。\n跟上。'],
    ],
    c4_abbey_statue: [
      ['say', 'sys', '修院门口的石像。\n捧着一盏灯，灯里刻着七芒星。'],
    ],

    // ----------------------------------------------------------------
    // C4-4 / C4-5 霜冠修院 1F
    // ----------------------------------------------------------------
    c4_d1_enter: [
      ['if', 'c4_d1_seen', 'c4_noop'],
      ['set', 'c4_d1_seen'],
      ['say', 'sys', '修院里静得出奇。\n墙上的冰，像是很多年没有化过。'],
      ['say', 'bran', '……'],
      ['say', 'mira', '布兰叔，你来过这里？'],
      ['say', 'bran', '没有。只是……\n这里的味道，和星冠城很像。'],
    ],
    c4_gate_shut: [
      ['say', 'sys', '铁闸门纹丝不动。\n门框上刻着一口小钟。'],
    ],
    c4_inscription: [
      ['say', 'sys', '墙上刻着一行字：'],
      ['say', 'sys', '「首钟唤醒两扇门，末钟只为最后一扇。\n中间那口，总在帮倒忙。」'],
    ],
    // 钟 A：切换 G1 和 G2
    c4_bell_a: [
      ['if', 'c4_g1', 'c4_a1_off'],
      ['set', 'c4_g1'],
      ['goto', 'c4_a2'],
    ],
    c4_a1_off: [
      ['unset', 'c4_g1'],
      ['goto', 'c4_a2'],
    ],
    c4_a2: [
      ['if', 'c4_g2', 'c4_a2_off'],
      ['set', 'c4_g2'],
      ['goto', 'c4_bell_done'],
    ],
    c4_a2_off: [
      ['unset', 'c4_g2'],
      ['goto', 'c4_bell_done'],
    ],
    // 钟 B：切换 G2 和 G3
    c4_bell_b: [
      ['if', 'c4_g2', 'c4_b1_off'],
      ['set', 'c4_g2'],
      ['goto', 'c4_b2'],
    ],
    c4_b1_off: [
      ['unset', 'c4_g2'],
      ['goto', 'c4_b2'],
    ],
    c4_b2: [
      ['if', 'c4_g3', 'c4_b2_off'],
      ['set', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_b2_off: [
      ['unset', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    // 钟 C：只切换 G3
    c4_bell_c: [
      ['if', 'c4_g3', 'c4_c_off'],
      ['set', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_c_off: [
      ['unset', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_bell_done: [
      ['se', 'ok'],
      ['say', 'sys', '当——\n钟声顺着回廊传了出去。'],
      ['ifnot', 'c4_g1', 'c4_noop'],
      ['ifnot', 'c4_g2', 'c4_noop'],
      ['ifnot', 'c4_g3', 'c4_noop'],
      ['shake', 16],
      ['notice', '北边走廊的三道闸门全部升起来了。'],
    ],

    // 宿舍名牌（支线「刻在墙上的名字」）
    c4_name_1: [
      ['say', 'sys', '床头刻着「艾达」。\n字旁边画着一朵歪歪的小花。'],
      ['set', 'c4_name1'],
    ],
    c4_name_2: [
      ['say', 'sys', '床头刻着「贝里」。\n刻得很深，像是用钉子一笔笔划的。'],
      ['set', 'c4_name2'],
    ],
    c4_name_3: [
      ['say', 'sys', '床头刻着「诺娜」。\n名字下面画着一只胖胖的猫。'],
      ['set', 'c4_name3'],
    ],
    c4_name_4: [
      ['say', 'sys', '床头刻着「卡斯」。\n旁边一排小刻痕，像在数回家的日子。'],
      ['set', 'c4_name4'],
    ],
    c4_name_5: [
      ['say', 'sys', '床头刻着「洛温」。\n名字旁边，刻着一颗小小的星星。'],
      ['set', 'c4_name5'],
      ['if', 'lowen_named', 'c4_name_5b'],
      ['say', 'eileen', '……洛温。'],
    ],
    c4_name_5b: [
      ['say', 'silas', '……他也在这张床上，\n睡过好几年啊。'],
    ],

    // 档案室（C4-4）
    c4_archive: [
      ['bgm', 'mystery'],
      ['say', 'sys', '档案室。书架上落满了灰，\n只有一册名簿被人翻开过。'],
      ['say', 'mira', '是灯童的名册……\n每一页都写着孩子的名字和来历。'],
      ['say', 'eileen', '有人比我们先来过。\n这一页上的灰，被人擦掉了。'],
      ['say', 'mira', '「洛温·格林，八岁。」'],
      ['say', 'mira', '「晨风村守灯人，格林之子。」'],
      ['say', 'silas', '……格林？'],
      ['say', 'silas', '那是老爹的姓。'],
      ['say', 'eileen', '洛温。……是学长。'],
      ['set', 'c4_memory'],
      ['say', 'sys', '恍惚间，回廊里响起了\n赤脚踩在石板上的声音。'],
      ['move', 'c4_young_lowen', 'RRRRU'],
      ['say', 'sys', '一个穿白袍的小男孩，\n在结霜的窗上画了一颗星星。'],
      ['say', 'sys', '又在星星下面，\n画了一盏小小的灯。'],
      ['hide', 'c4_young_lowen'],
      ['say', 'mira', '……塞拉斯。你也看见了吗？'],
      ['say', 'silas', '……看见了。'],
      ['say', 'silas', '老爹从来没说过。\n我还有一个……哥哥？'],
      ['say', 'bran', '……'],
      ['say', 'eileen', '他教我共鸣的时候总说：\n「一个人能算清的事，别麻烦别人。」'],
      ['say', 'eileen', '我那时候觉得，\n这是很了不起的话。'],
      ['say', 'silas', '……走吧。不管他是谁，\n托宾还在他手里。'],
      ['set', 'lowen_named'],
      ['bgm', 'monastery'],
    ],
    c4_register: [
      ['say', 'sys', '「洛温·格林，八岁。\n晨风村守灯人，格林之子。」'],
      ['say', 'sys', '下面还有一行小字：\n「十五岁，入星心。」后面被划掉了。'],
    ],

    // 支线「刻在墙上的名字」：卢卡老修士
    c4_talk_luka: [
      ['if', 'c4_q_names_done', 'c4_luka_after'],
      ['if', 'c4_q_names_on', 'c4_luka_check'],
      ['say', 'monk', '……有客人？\n这里很久没人来了。'],
      ['say', 'monk', '我叫卢卡。年轻时在修院里\n烧炉子、扫雪，打打杂。'],
      ['say', 'monk', '修院废了以后，我舍不得走，\n就一直守在这儿。'],
      ['say', 'mira', '卢卡爷爷，这里以前……\n住过很多孩子吗？'],
      ['say', 'monk', '是啊。宿舍的床头上，\n还刻着他们的名字。'],
      ['say', 'monk', '我眼睛不行了，看不清楚。\n能替我去看看，名字还在不在吗？'],
      ['choice', '去宿舍看看五张床头吗？', [['好', 'c4_luka_accept'], ['之后再说', null]]],
    ],
    c4_luka_accept: [
      ['set', 'c4_q_names_on'],
      ['say', 'monk', '宿舍在大厅西边。一共五张床。\n……谢谢你们。'],
    ],
    c4_luka_check: [
      ['ifnot', 'c4_name1', 'c4_luka_wait'],
      ['ifnot', 'c4_name2', 'c4_luka_wait'],
      ['ifnot', 'c4_name3', 'c4_luka_wait'],
      ['ifnot', 'c4_name4', 'c4_luka_wait'],
      ['ifnot', 'c4_name5', 'c4_luka_wait'],
      ['goto', 'c4_luka_reward'],
    ],
    c4_luka_wait: [
      ['say', 'monk', '宿舍在大厅西边。\n五张床，一张都别漏了。'],
    ],
    c4_luka_reward: [
      ['say', 'mira', '艾达、贝里、诺娜、卡斯……\n还有洛温。名字都还在。'],
      ['say', 'monk', '……都还在啊。'],
      ['say', 'monk', '那些孩子，大多住上几年，\n就被送回了家。'],
      ['say', 'monk', '五十年里，只有一个孩子\n会被带去星冠城。'],
      ['say', 'monk', '洛温是个安静的孩子。\n每天晚上都把面包掰一半——'],
      ['say', 'monk', '分给最小的那个。\n他说，在家里也有人这样待他。'],
      ['say', 'silas', '……'],
      ['say', 'monk', '这是那孩子落下的书。\n我一直替他收着。'],
      ['item', 'tome_glacier', 1],
      ['say', 'eileen', '……冰系的魔导书。\n页边的批注，是学长的字。'],
      ['set', 'c4_q_names_done'],
    ],
    c4_luka_after: [
      ['say', 'monk', '去吧。\n愿灯下的人，都平平安安。'],
    ],

    // ----------------------------------------------------------------
    // C4-6 / C4-7 修院地下冰窟
    // ----------------------------------------------------------------
    c4_melt_1: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_1'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_melt_2: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_2'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_melt_3: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_3'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_p_cave_on: [
      ['shake', 20],
      ['notice', '冰窟深处，闸门升起来了。'],
    ],
    c4_cave_gate: [
      ['say', 'sys', '冰封的铁闸门。\n地上有一块压力板，旁边是一块巨石。'],
      ['say', 'bran', '石头得从西边往东推。\n站错了边，只会越推越远。'],
    ],
    c4_campfire: [
      ['say', 'sys', '篝火还暖着。\n锅里剩着半碗汤。'],
    ],

    // C4-6《继灯录》
    c4_record: [
      ['bgm', 'mystery'],
      ['say', 'sys', '冰封的石室里，书架码得整整齐齐。\n祭坛上压着一本厚厚的册子。'],
      ['say', 'mira', '《继灯录》……\n封皮上是灯冠院的印。'],
      ['say', 'eileen', '我来读。……米拉，你别看——'],
      ['say', 'mira', '让我读。'],
      ['say', 'mira', '「凡守灯人就任，须与灯立契，\n以己身之寿，补灯之光。」'],
      ['say', 'eileen', '灯契……\n外祖父的病。还有，我母亲。'],
      ['say', 'eileen', '原来是这样。\n……原来，一直是这样。'],
      ['say', 'mira', '「每五十年，择守灯人之子一名为灯童，\n戴汲星冠，入星心，为灯芯。」'],
      ['say', 'mira', '「对外称：赴星冠城，侍奉圣灯。」'],
      ['say', 'bran', '……'],
      ['say', 'mira', '最后一页……\n「星心将尽。」'],
      ['say', 'mira', '「下一代，拟选灯童二十名。」'],
      ['say', 'silas', '二十……个？'],
      ['say', 'sys', '米拉的手一松，\n册子落在了冰面上。'],
      ['say', 'mira', '教会……一直都知道。'],
      ['say', 'mira', '我每天早上念的祷文……\n修女长教我的每一句……'],
      ['say', 'mira', '我到底……在信什么？'],
      ['say', 'sys', '米拉跪坐在冰冷的地上。'],
      ['say', 'silas', '米拉。'],
      ['say', 'silas', '你信的不是灯冠院。\n是灯下的人。'],
      ['say', 'silas', '老爹、村长、修女长、托宾……\n你一直是在为他们祈祷。'],
      ['say', 'mira', '……'],
      ['say', 'sys', '艾琳在米拉身边坐了下来，\n什么也没说。'],
      ['say', 'eileen', '我算不出这种时候该说什么。'],
      ['say', 'eileen', '所以我就坐在这儿。\n坐到你想站起来为止。'],
      ['fadeout'],
      ['say', 'sys', '石室里很冷。\n可那天，谁都没有催谁。'],
      ['wait', 40],
      ['fadein'],
      ['say', 'mira', '……谢谢。我没事了。'],
      ['say', 'mira', '我还是想祈祷。\n——为灯下的人。'],
      ['say', 'bran', '……好姑娘。'],
      ['set', 'c4_truth2'],
      ['bgm', 'monastery'],
    ],
    c4_record_read: [
      ['say', 'sys', '《继灯录》。\n米拉把它合上了，没有再翻开。'],
    ],

    // C4-7 找到托宾
    c4_tobin_found: [
      ['if', 'c4_tobin_back', 'c4_noop'],
      ['say', 'apprentice', '师父！'],
      ['say', 'bran', '托宾！你这小子——\n伤着哪儿没有？！'],
      ['say', 'apprentice', '没、没有！我好着呢！\n还喝了两碗汤。'],
      ['say', 'bran', '……汤？'],
      ['say', 'apprentice', '那个灰袍子的人给我煮的。'],
      ['say', 'apprentice', '他说，在回音洞窟那几天——\n给我留干粮的，也是他。'],
      ['say', 'mira', '那时候……是他？'],
      ['say', 'apprentice', '他没让我修什么冠。\n说只是想见见布兰师傅的徒弟。'],
      ['say', 'apprentice', '他问我，师父现在还打不打\n金银细活。我说师父只打斧头。'],
      ['say', 'apprentice', '他听了，笑了一下。\n……看起来，有点难过。'],
      ['say', 'bran', '……'],
      ['say', 'silas', '托宾，你先回镇上。\n剩下的路，我们去走。'],
      ['say', 'apprentice', '嗯！灰衣人在冰上插了路标，\n我认得回去的路。'],
      ['say', 'apprentice', '师父——你们也要回来啊！'],
      ['fadeout'],
      ['set', 'c4_tobin_back'],
      ['wait', 20],
      ['fadein'],
      ['say', 'bran', '……那个人，\n到底想让我们看见什么。'],
    ],

    // ----------------------------------------------------------------
    // C4-8 ~ C4-11 圣灯厅
    // ----------------------------------------------------------------
    c4_hall_hush: [
      ['bgm', null],
    ],
    c4_altar: [
      ['say', 'sys', '圣灯厅的祭坛。\n灯座上空无一物，只剩一圈焦痕。'],
    ],
    c4_knight_stone: [
      ['say', 'sys', '灰化的灯卫骑士。\n石头底下，还能听见微弱的呼吸。'],
    ],
    c4_confront: [
      ['if', 'c4_boss_down', 'c4_noop'],
      ['move', 'player', 'UU'],
      ['say', 'sys', '圣灯厅里没有一点声音。\n黑袍人背对着他们，站在祭坛前。'],
      ['face', 'c4_hooded', 'down'],
      ['say', 'greycrown', '……比我想的，来得快。'],
      ['say', 'silas', '托宾在哪儿！'],
      ['say', 'greycrown', '应该已经回到镇上了。\n他煮汤的手艺，比我好。'],
      ['say', 'sys', '黑袍人抬起手，摘下了兜帽。'],
      ['set', 'lowen_revealed'],
      ['bgm', 'greycrown'],
      ['say', 'sys', '灰白的长发。灰色的眼睛。\n左颊上，一道星形的旧伤。'],
      ['say', 'lowen', '我叫洛温。洛温·格林。'],
      ['say', 'eileen', '……学长。'],
      ['say', 'lowen', '布兰师傅。'],
      ['say', 'lowen', '冠的内侧那道活扣……\n是你留的吧？'],
      ['say', 'bran', '……！'],
      ['say', 'lowen', '是它救了我。\n十五岁那年，我扯下冠，逃了出来。'],
      ['say', 'bran', '那道扣……我只是想着，\n万一有一天，有个孩子需要逃……'],
      ['say', 'lowen', '那个「万一」，就是我。'],
      ['say', 'lowen', '星心快熄了。就在这一代。\n灯冠院要一次选二十个孩子。'],
      ['say', 'lowen', '二十个。\n和我当年一样大的孩子。'],
      ['say', 'lowen', '所以我要把所有星核装进这顶冠，\n自己走进星心。'],
      ['say', 'lowen', '熔成一颗新的星。从此不再需要灯童，\n也不再需要灯契。'],
      ['say', 'mira', '那你……会死的。'],
      ['say', 'lowen', '一个人，换以后的所有人。\n这笔账不难算。'],
      ['say', 'lowen', '艾琳。你算过的。\n你知道我是对的。'],
      ['say', 'eileen', '……我算过。'],
      ['say', 'eileen', '数字……没有错。'],
      ['say', 'sys', '艾琳向前，迈了半步。'],
      ['say', 'lowen', '我回去过一次。\n站在晨风村口，看了很久。'],
      ['say', 'lowen', '老爹在教一个小孩握剑。\n……那就够了。'],
      ['say', 'silas', '那个小孩……是我。'],
      ['say', 'silas', '你要一个人去当灯芯——\n老爹就会再失去一个儿子！'],
      ['say', 'lowen', '……'],
      ['say', 'eileen', '……塞拉斯说得对。'],
      ['say', 'eileen', '学长，你的算式里，\n少算了一个数。'],
      ['say', 'sys', '艾琳退了回来，站到了塞拉斯身边。'],
      ['say', 'lowen', '……是吗。'],
      ['say', 'lowen', '那就让我看看——\n你们凭什么拦我。'],
      ['say', 'bran', '小子们听好——\n那冠是铁打的。用雷！'],
      ['say', 'eileen', '还有——他身上的灰光会吞掉圣光。\n塞拉斯，誓约的光对他只剩一半。'],
      ['say', 'silas', '……那就跟着布兰的雷走。'],
      ['say', 'mira', '小心他的灰光，会石化！\n有人变成石头，我马上来救！'],
      ['tip', TIP_BOSS],
      ['battle', 'c4_g_boss'],
      ['set', 'c4_boss_down'],
      ['goto', 'c4_after_boss'],
    ],
    // C4-10 战后
    c4_after_boss: [
      ['say', 'sys', '洛温单膝跪在了地上。'],
      ['flash', '#6040a0'],
      ['shake', 20],
      ['say', 'sys', '冠上的黑色星核，\n发出低低的、像在说话的嗡鸣。'],
      ['say', 'lowen', '……安静。我知道。\n我知道……'],
      ['say', 'mira', '他在……和谁说话？'],
      ['set', 'c4_knights'],
      ['say', 'c4_lampguard', '在这里！'],
      ['move', 'c4_knight_a', 'UU'],
      ['move', 'c4_knight_b', 'UU'],
      ['say', 'c4_lampguard', '奉首座之命——\n带回逃走的灯芯！'],
      ['say', 'silas', '逃走的……灯芯？'],
      ['say', 'sys', '洛温撑着膝盖，慢慢站了起来。'],
      ['flash', '#b0b0b0'],
      ['set', 'c4_knights_stone'],
      ['say', 'sys', '灰色的光扫过回廊，\n骑士们的铠甲一寸寸凝成了石头。'],
      ['say', 'lowen', '别担心。\n一个时辰后，他们就能动了。'],
      ['say', 'lowen', '我从来不伤人。\n……至少，现在还没有。'],
      ['say', 'lowen', '塞拉斯。'],
      ['say', 'lowen', '替我告诉老爹……\n他没做错。'],
      ['flash', '#ffffff'],
      ['set', 'c4_lowen_fled'],
      ['bgm', 'sorrow'],
      ['say', 'silas', '……洛温！'],
      ['say', 'sys', '灰色的光尘落下来，\n祭坛前已经没有人了。'],
      ['say', 'sys', '地上落着一本磨旧的笔记。'],
      ['say', 'eileen', '……是学长的字。'],
      ['item', 'tome_skybolt', 1],
      ['say', 'eileen', '最后一页写着：\n「这本你应该用得上。」'],
      ['say', 'eileen', '……我刚才，\n差一点就跟他走了。'],
      ['say', 'silas', '但你没有。'],
      ['say', 'eileen', '……嗯。'],
      ['say', 'silas', '布兰。那道活扣。'],
      ['say', 'bran', '……打的时候，我谁都没告诉。\n只是想着，万一。'],
      ['say', 'silas', '我还没有原谅你。'],
      ['say', 'silas', '……但这件事，我记住了。'],
      ['say', 'bran', '……够了。这样就够了。'],
      ['say', 'mira', '回镇上吧。\n托宾在等我们。'],
      ['warp', 'c4_town', 11, 11, 'up'],
      ['goto', 'c4_finale_town'],
    ],
    // C4-11 霜钟镇，灰病退去
    c4_finale_town: [
      ['bgm', 'frostbell'],
      ['say', 'sys', '回到霜钟镇的时候，雪停了。'],
      ['say', 'sys', '广场上，那几尊灰色的石像\n表面裂开了细细的纹路。'],
      ['shake', 20],
      ['flash', '#ffffff'],
      ['set', 'c4_done'],
      ['say', 'sys', '灰色一片片剥落下来——\n石像下面，是一张张冻得发红的脸。'],
      ['say', 'bellringer', '灰病……退了！\n大家都醒过来了！'],
      ['say', 'mira', '他离开了北方……\n灰化也就跟着解开了。'],
      ['say', 'bellringer', '可星灯还是点不着。\n星核被他带走了。'],
      ['say', 'bellringer', '不过没关系，钟还能敲。\n我们等你们回来。'],
      ['say', 'apprentice', '师父——！'],
      ['say', 'bran', '……嗯。回来了。'],
      ['say', 'silas', '……我想回一趟晨风村。'],
      ['say', 'silas', '有些话，\n我得当面问老爹。'],
      ['say', 'mira', '嗯。我们一起回去。'],
      ['goto', 'c4_to_c5'],
    ],
    // C4-12 交接第五章（ch5 未合入时临时 end_demo）
    c4_to_c5: HAS_C5 ? [['goto', 'c5_start']] : [['end_demo']],
  },

  // ==================================================================
  // 技能
  // ==================================================================
  skills: fallback('skills', {
    // 米拉：第 4 章石碑（STORY 8.6）
    unstone:     { name: '解石祷', mp: 16, target: 'ally',      type: 'cure',   power: 0,   element: null, anim: 'heal', field: true, cures: ['stone', 'poison', 'silence', 'sleep'], desc: '解开石化等一切异常的祷文。' },
    second_dawn: { name: '再明',   mp: 30, target: 'ally_dead', type: 'revive', power: 100, element: null, anim: 'holy', field: true, desc: '让倒下的同伴迎来第二次黎明，完全复苏。' },
    // 艾琳：第 4 章魔导书
    inferno:     { name: '烈阳',   mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'fire',    anim: 'fire',    desc: '召来正午的烈阳灼烧一名敌人。火属性。' },
    glacier:     { name: '极寒棺', mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'ice',     anim: 'ice',     desc: '把一名敌人封进万年寒冰。冰属性。' },
    skybolt:     { name: '天雷',   mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'thunder', anim: 'thunder', desc: '自云端劈落的雷霆。雷属性。' },
  }, {
    // ---- 本章敌人技能 ----
    c4_antler_charge: { name: '冰角冲',   mp: 0, target: 'enemy',   type: 'mag',  power: 160, element: 'ice',  anim: 'ice',   desc: '' },
    c4_needle_rain:   { name: '冰针雨',   mp: 0, target: 'enemies', type: 'phys', power: 110, element: null,   anim: 'slash', desc: '' },
    c4_spore_sleep:   { name: '雪孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'ice',   status: 'sleep', chance: 0.3, desc: '' },
    c4_spore_poison:  { name: '霜孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'poison', chance: 0.3, desc: '' },
    c4_grey_glare:    { name: '灰视',     mp: 0, target: 'enemy',   type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'stone', chance: 0.25, desc: '' },
    c4_tail_lash:     { name: '甩尾',     mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,   anim: 'hit',   desc: '' },
    c4_cold_prayer:   { name: '寒祷',     mp: 0, target: 'enemies', type: 'mag',  power: 120, element: 'ice',  anim: 'ice',   desc: '' },
    c4_hush_chant:    { name: '噤咒',     mp: 0, target: 'enemies', type: 'mag',  power: 30,  element: null,   anim: 'dark',  status: 'silence', chance: 0.3, desc: '' },
    // ---- Boss 灰冕 ----
    c4_ash_gaze:    { name: '灰瞳',     mp: 0, target: 'enemy',   type: 'mag', power: 60,  element: null,   anim: 'dark', status: 'stone', chance: 0.5, desc: '' },
    c4_grey_tide:   { name: '灰潮',     mp: 0, target: 'enemies', type: 'mag', power: 150, element: 'dark', anim: 'dark', status: 'stone', chance: 0.15, desc: '' },
    c4_frost_lance: { name: '霜枪·三叠', mp: 0, target: 'enemy',  type: 'mag', power: 240, element: 'ice',  anim: 'ice',  desc: '' },
    c4_crown_hush:  { name: '冠之缄默', mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'silence', chance: 0.35, desc: '' },
  }),

  // ==================================================================
  // 道具：装备（STORY 8.3 第 4 章列）、饰品（8.4）、素材（8.5）、魔导书
  // ==================================================================
  items: fallback('items', {
    tome_inferno: { name: '魔导书·烈阳',   price: 5000, type: 'tome', skill: 'inferno', hero: 'eileen', desc: '艾琳可学会「烈阳」。书页摸上去是烫的。' },
    tome_glacier: { name: '魔导书·极寒棺', price: 0,    type: 'tome', skill: 'glacier', hero: 'eileen', desc: '艾琳可学会「极寒棺」。页边写满了工整的批注。' },
    tome_skybolt: { name: '魔导书·天雷',   price: 0,    type: 'tome', skill: 'skybolt', hero: 'eileen', desc: '艾琳可学会「天雷」。洛温遗落的旧笔记。' },
  }, {
    // 武器
    c4_frost_sword:    { name: '霜纹剑', price: 6000, type: 'weapon', atk: 46, equip: ['silas'], desc: '霜铁锻成的长剑，剑身浮着冰花纹。' },
    c4_bell_staff:     { name: '霜铃杖', price: 3800, type: 'weapon', atk: 16, mag: 10, equip: ['mira'], desc: '杖头挂着霜钟镇的小铜铃。' },
    c4_icebreaker:     { name: '碎冰斧', price: 4500, type: 'weapon', atk: 44, equip: ['bran'], desc: '北方猎人凿冰用的重斧。' },
    c4_cold_star_wand: { name: '寒星杖', price: 4200, type: 'weapon', atk: 14, mag: 15, equip: ['eileen'], desc: '杖尖嵌着一颗冷光的星石。' },
    // 防具
    c4_wolf_plate:  { name: '雪狼铠',   price: 4200, type: 'armor', def: 28, mdf: 11, equip: ['silas'], desc: '镶着雪狼皮毛的铠甲。' },
    c4_snow_robe:   { name: '雪绒法衣', price: 4000, type: 'armor', def: 15, mdf: 24, equip: ['mira'], desc: '用雪兔绒织成的白法衣。' },
    c4_bear_plate:  { name: '熊皮铁甲', price: 4600, type: 'armor', def: 32, mdf: 10, equip: ['bran'], desc: '修院守卫留下的重甲，内衬熊皮。' },
    c4_frost_cloak: { name: '霜羽斗篷', price: 3900, type: 'armor', def: 14, mdf: 23, equip: ['eileen'], desc: '雪鸮羽毛缝成的斗篷，轻而暖。' },
    // 饰品
    c4_warm_pendant:  { name: '暖心石坠', price: 3000, type: 'accessory', hp: 50, immune: ['stone'], desc: '握在手里会发热的石坠。防止石化，HP+50。' },
    c4_guard_ring:    { name: '守护戒',   price: 4000, type: 'accessory', def: 8, mdf: 8, desc: '刻着盾纹的银戒。防御+8，魔防+8。' },
    c4_life_necklace: { name: '生命项链', price: 4500, type: 'accessory', hp: 150, desc: '串着红色冰晶的项链。HP+150。' },
    // 素材
    c4_mat_frostiron: { name: '霜铁',   price: 140, type: 'material', desc: '结着霜花的蓝灰色铁锭。' },
    c4_mat_antler:    { name: '冰鹿角', price: 140, type: 'material', desc: '冰晶状的鹿角断片。' },
    c4_mat_ashstone:  { name: '灰烬石', price: 160, type: 'material', desc: '摸上去温热的灰色石头。' },
  }),

  // ==================================================================
  // 敌人（STORY 6.7 / 6.6）
  // ==================================================================
  enemies: {
    c4_icestag:    { name: '霜角鹿灵', sprite: 'e_icestag', hp: 1700, mp: 0, atk: 82, def: 50, mag: 85, mdf: 60, spd: 20,
                     exp: 680, gold: 360, drops: [['c4_mat_antler', 0.3]], weak: ['fire'], resist: ['ice'],
                     skills: [['attack', 2], ['c4_antler_charge', 2]] },
    c4_frostquill: { name: '白棘刺猬', sprite: 'e_frostquill', hp: 1300, mp: 0, atk: 80, def: 70, mag: 30, mdf: 35, spd: 16,
                     exp: 560, gold: 300, drops: [['mint_drop', 0.25]], weak: ['fire'], resist: [],
                     skills: [['attack', 3], ['c4_needle_rain', 2]] },
    c4_snowcap:    { name: '雪帽菇',   sprite: 'e_snowcap', hp: 1500, mp: 0, atk: 72, def: 48, mag: 78, mdf: 50, spd: 10,
                     exp: 600, gold: 320, drops: [['antidote', 0.3]], weak: ['fire'], resist: [],
                     skills: [['attack', 2], ['c4_spore_sleep', 1], ['c4_spore_poison', 1]] },
    c4_greyeye:    { name: '灰瞳蜥',   sprite: 'e_greyeye', hp: 1900, mp: 0, atk: 88, def: 62, mag: 70, mdf: 45, spd: 14,
                     exp: 720, gold: 400, drops: [['c4_mat_ashstone', 0.25]], weak: ['thunder'], resist: ['dark'],
                     skills: [['attack', 2], ['c4_tail_lash', 1], ['c4_grey_glare', 1]] },
    c4_frozenmonk: { name: '冰封修士', sprite: 'e_frozenmonk', hp: 2300, mp: 0, atk: 78, def: 58, mag: 92, mdf: 70, spd: 13,
                     exp: 800, gold: 450, drops: [['c4_mat_frostiron', 0.3]], weak: ['fire', 'holy'], resist: ['ice'], immune: ['poison'],
                     skills: [['attack', 1], ['c4_cold_prayer', 2], ['c4_hush_chant', 1]] },
    // Boss：灰冕（建议 Lv31）。mag 由 STORY 的 110 下调到 95（测试 AI 40 个种子 61 次尝试胜 40 次，约 66%）
    c4_greycrown:  { name: '灰冕', sprite: 'boss_greycrown', hp: 24000, mp: 0, atk: 95, def: 75, mag: 95, mdf: 80, spd: 22,
                     exp: 12000, gold: 5000, drops: [], weak: ['thunder'], resist: ['holy', 'dark'], immune: ['poison', 'stone', 'sleep'], boss: true,
                     skills: [['c4_ash_gaze', 2], ['c4_grey_tide', 2], ['c4_frost_lance', 2], ['c4_crown_hush', 1], ['attack', 1]] },
  },

  // ==================================================================
  // 敌群
  // ==================================================================
  groups: {
    // 白棘雪原（Lv24~27，均约 1450exp）
    c4_g_snow1: { enemies: ['c4_icestag', 'c4_frostquill'], bg: 'snow' },
    c4_g_snow2: { enemies: ['c4_snowcap', 'c4_frostquill', 'c4_snowcap'], bg: 'snow' },
    c4_g_snow3: { enemies: ['c4_greyeye', 'c4_snowcap'], bg: 'snow' },
    c4_g_snow4: { enemies: ['c4_icestag', 'c4_icestag'], bg: 'snow' },
    c4_g_snow5: { enemies: ['c4_frostquill', 'c4_frostquill', 'c4_frostquill'], bg: 'snow' },
    // 修院 1F（Lv27~29，均约 1700exp）
    c4_g_m1_1: { enemies: ['c4_frozenmonk', 'c4_greyeye'], bg: 'monastery' },
    c4_g_m1_2: { enemies: ['c4_frozenmonk', 'c4_frozenmonk'], bg: 'monastery' },
    c4_g_m1_3: { enemies: ['c4_frostquill', 'c4_greyeye', 'c4_frostquill'], bg: 'monastery' },
    c4_g_m1_4: { enemies: ['c4_snowcap', 'c4_frozenmonk', 'c4_frostquill'], bg: 'monastery' },
    // 地下冰窟（Lv29~30，均约 2150exp）
    c4_g_m2_1: { enemies: ['c4_greyeye', 'c4_frozenmonk', 'c4_greyeye'], bg: 'monastery' },
    c4_g_m2_2: { enemies: ['c4_frostquill', 'c4_frozenmonk', 'c4_frostquill'], bg: 'monastery' },
    c4_g_m2_3: { enemies: ['c4_icestag', 'c4_greyeye', 'c4_icestag'], bg: 'monastery' },
    c4_g_m2_4: { enemies: ['c4_frozenmonk', 'c4_frozenmonk', 'c4_frozenmonk'], bg: 'monastery' },
    // Boss（单挑）
    c4_g_boss: { enemies: ['c4_greycrown'], bg: 'boss', bgm: 'greycrown' },
  },

  // ==================================================================
  // 商店（STORY 6.2）
  // ==================================================================
  shops: {
    c4_items: ['hi_herb', 'ether_drop', 'voice_leaf', 'mint_drop', 'soft_salve', 'clear_incense', 'revive_feather', 'tome_inferno'],
    c4_arms: ['c4_wolf_plate', 'c4_bell_staff', 'c4_snow_robe', 'c4_icebreaker', 'c4_frost_cloak', 'c4_guard_ring', 'c4_life_necklace'],
  },

  // ==================================================================
  // 说话人
  // ==================================================================
  speakers: fallback('speakers', {
    lowen: { name: '洛温', portrait: 'lowen' },
  }, {
    bellringer:    { name: '伊格' },
    monk:          { name: '卢卡老修士' },
    c4_mayor:      { name: '霜钟镇镇长' },
    c4_townsman:   { name: '镇民' },
    c4_townswoman: { name: '镇上的妇人' },
    c4_smith:      { name: '武器商' },
    c4_lampguard:  { name: '灯卫骑士' },
  }),

  // ==================================================================
  // 支线任务（STORY 6.8）
  // ==================================================================
  quests: {
    c4_q_mittens: {
      name: '敲钟人的手套', giver: '伊格',
      desc: '敲钟人伊格的手冻伤了。带回冰鹿角×3、霜铁×1，布兰会为他缝一副手套。',
      start: 'c4_q_mittens_on', done: 'c4_q_mittens_done', reward: '暖心石坠（防止石化）',
    },
    c4_q_names: {
      name: '刻在墙上的名字', giver: '卢卡老修士',
      desc: '去修院西侧的灯童宿舍，看看五张床头上刻的名字。',
      start: 'c4_q_names_on', done: 'c4_q_names_done', reward: '魔导书·极寒棺',
    },
  },

  // ==================================================================
  // 锻造配方（STORY 8.5）
  // ==================================================================
  recipes: {
    c4_r_frost_sword:  { result: 'c4_frost_sword', materials: { c4_mat_frostiron: 4, c4_mat_antler: 2 }, gold: 1800 },
    c4_r_warm_pendant: { result: 'c4_warm_pendant', materials: { c4_mat_ashstone: 3, c4_mat_frostiron: 1 }, gold: 1500 },
  },
};
