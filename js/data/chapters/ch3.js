// 《晨灯物语》第三章「沙海的壁画」——晨鸥号 / 萨鲁姆绿洲 / 赤砂荒原 / 沙眠神殿
// 依据 docs/STORY.md 第 5 节、第 8~10 节；数据格式见 docs/DATA_SPEC.md + docs/ENGINE_V2.md。
//
// 数值推算（推荐等级 16→24，每场平均经验约 930，敌人 HP 600~1300）：
//   Lv20 参考面板（带本章商店装备）：
//     塞拉斯 HP325 atk88 def55 mdf28 | 米拉 HP231 mag61 def37 mdf64
//     布兰   HP425 atk90 def72 mdf29 | 艾琳 HP247 mag83 def35 mdf74
//   塞拉斯普攻打 def40 的敌人约 125，四人一轮约 450~550 → 普通敌人 2~3 轮倒下。
//   敌人物理 atk55~70：打米拉约 70~95（三到四成血）；魔法 mag50~65 power120：打塞拉斯约 90。
//   蜃影 / 蜃影分身 def150+：塞拉斯普攻只剩个位数 → 教学「物理打不动就换魔法」。
//
// 入口：world 上的 trigger 调用 c3_enter_oasis（坐标 (66,48)，由第二章负责人放置）。
// 返回 world 的落点统一用 (66,49)。
// 结尾：c3_to_c4 → goto c4_start。

// 英雄技能和魔导书是全局 id（STORY 第 8.6 节）。第二章同事在 db.js 里写全局技能表，
// 为了不产生重复 key，本章的石碑技 / 魔导书技只在 db.js 和 ch2.js 都没有定义时才补上。
const DB = require('../db.js');
let C2 = {};
try {
  C2 = require('./ch2.js');
} catch (e) {
  C2 = {};
}
function fallback(kind, defs) {
  const out = {};
  for (const k in defs) {
    if ((DB[kind] && DB[kind][k]) || (C2[kind] && C2[kind][k])) continue;
    out[k] = defs[k];
  }
  return out;
}

module.exports = {
  // ==================================================================
  // 地图
  // ==================================================================
  maps: {
    // ----------------------------------------------------------------
    // 萨鲁姆绿洲 32x24
    // 南门 (15,23)(16,23) → world (66,49)；北门 (15,0)(16,0) → 赤砂荒原
    // 门：学者小屋 (4,5)  旅店驼铃居 (27,5)  集市铺 (4,17)
    // 星灯 L (15,7)；泉水 (12~19, 9~12)，重燃后四个角 (12,9)(19,9)(12,12)(19,12) 变成水
    // ----------------------------------------------------------------
    c3_town: {
      name: '萨鲁姆绿洲',
      bgm: 'oasis',
      tiles: [
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
        'W::K::::::::::::::::::::::::K::W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:wwdww::::::::::::::::::wwdww:W',
        'W::::::::::::::::::::::::::::::W',
        'W::::::::::::::L:::::::::::::::W',
        'W::::::::::::::::::::::::::::::W',
        'W::::::::::::~~~~~~::::::::::::W',
        'W:::::::::::~~~~~~~~:::::::::::W',
        'W:::::::::::~~~~~~~~:::::::::::W',
        'W::::::::::::~~~~~~::::::::::::W',
        'Wz::::::::::::::::::::::::::::zW',
        'W::::::::::::::::::::::::::::::W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:wwdww::::::::::::::::::wnwnw:W',
        'W::::::::::::::::::::::::::::::W',
        'W:K:::::::a::::::::::a:::::::K:W',
        'W::::::::::::::::::::::::::::::W',
        'W::K::::::::::::::::::::::::K::W',
        'W::::::::::::::::::::::::::::::W',
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
      ],
      encounter: null,
      events: [
        // 出入口
        { id: 'to_world_a', type: 'warp', x: 15, y: 23, to: 'world', tx: 66, ty: 49, dir: 'down' },
        { id: 'to_world_b', type: 'warp', x: 16, y: 23, to: 'world', tx: 66, ty: 49, dir: 'down' },
        { id: 'to_desert_a', type: 'warp', x: 15, y: 0, to: 'c3_desert', tx: 19, ty: 1, dir: 'down' },
        { id: 'to_desert_b', type: 'warp', x: 16, y: 0, to: 'c3_desert', tx: 20, ty: 1, dir: 'down' },
        { id: 'gate_chk_a', type: 'trigger', x: 15, y: 2, script: 'c3_gate_check', hideIf: 'c3_bran_talk' },
        { id: 'gate_chk_b', type: 'trigger', x: 16, y: 2, script: 'c3_gate_check', hideIf: 'c3_bran_talk' },
        { id: 'door_house', type: 'warp', x: 4, y: 5, to: 'c3_house', tx: 6, ty: 7, dir: 'up' },
        { id: 'door_inn', type: 'warp', x: 27, y: 5, to: 'c3_inn', tx: 7, ty: 7, dir: 'up' },
        { id: 'door_shop', type: 'warp', x: 4, y: 17, to: 'c3_shop', tx: 6, ty: 7, dir: 'up' },

        // 泉边
        { id: 'lamp', type: 'sign', x: 15, y: 7, script: 'c3_lamp' },
        { id: 'sadia', type: 'npc', x: 13, y: 7, sprite: 'desert_elder', dir: 'down', move: 'still', script: 'c3_talk_sadia' },
        { id: 'spring', type: 'sign', x: 15, y: 9, script: 'c3_spring' },
        { id: 'save_t', type: 'save', x: 17, y: 20 },

        // 铁砧（托宾）
        { id: 'anvil', type: 'block', x: 22, y: 7, sprite: 'anvil', script: 'c3_anvil' },
        { id: 'tobin', type: 'npc', x: 23, y: 7, sprite: 'apprentice', dir: 'left', move: 'still', script: 'c3_anvil', showIf: 'tobin_aboard' },

        // 人物
        { id: 'tahir', type: 'npc', x: 22, y: 20, sprite: 'caravan', dir: 'down', move: 'still', script: 'c3_talk_tahir' },
        { id: 'preacher', type: 'npc', x: 8, y: 13, sprite: 'greyrobe', dir: 'right', move: 'still', script: 'c3_talk_preacher', hideIf: 'c3_preacher_gone' },
        { id: 'dm_well', type: 'npc', x: 9, y: 8, sprite: 'desert_m', dir: 'down', move: 'wander', script: 'c3_talk_dm1' },
        { id: 'dm_gate', type: 'npc', x: 18, y: 3, sprite: 'desert_m', dir: 'down', move: 'still', script: 'c3_talk_dm2' },
        { id: 'df_market', type: 'npc', x: 24, y: 13, sprite: 'desert_f', dir: 'left', move: 'wander', script: 'c3_talk_df1' },
        { id: 'kid', type: 'npc', x: 18, y: 16, sprite: 'child', dir: 'up', move: 'wander', script: 'c3_talk_child' },
        { id: 'df_house', type: 'npc', x: 27, y: 18, sprite: 'desert_f', dir: 'up', move: 'still', script: 'c3_talk_df2' },
      ],
    },

    // ----------------------------------------------------------------
    // 绿洲旅店「驼铃居」15x9
    // ----------------------------------------------------------------
    c3_inn: {
      name: '驼铃居',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwwwww',
        'wwnwwwwwwwwwnww',
        'wB_B_______x_Bw',
        'w_____ccc_____w',
        'w_____________w',
        'wX___________xw',
        'w___cc___cc___w',
        'w_____________w',
        'wwwwwwwdwwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c3_town', tx: 27, ty: 6, dir: 'down' },
        { id: 'keeper', type: 'npc', x: 7, y: 2, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c3_innkeeper' },
        { id: 'counter', type: 'sign', x: 7, y: 3, script: 'c3_innkeeper' },
        { id: 'traveler', type: 'npc', x: 11, y: 5, sprite: 'desert_m', dir: 'left', move: 'still', script: 'c3_talk_traveler' },
      ],
    },

    // ----------------------------------------------------------------
    // 绿洲集市铺 13x9（左：杂货，右：武器防具）
    // ----------------------------------------------------------------
    c3_shop: {
      name: '绿洲集市铺',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwwnwwwnwwww',
        'wxX_______Xxw',
        'w___________w',
        'wcccccccccccw',
        'w___________w',
        'w___________w',
        'wx_________Xw',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c3_town', tx: 4, ty: 18, dir: 'down' },
        { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c3_shop_items' },
        { id: 'counter_l', type: 'sign', x: 3, y: 4, script: 'c3_shop_items' },
        { id: 'smith', type: 'npc', x: 9, y: 3, sprite: 'desert_m', dir: 'down', move: 'still', script: 'c3_shop_arms' },
        { id: 'counter_r', type: 'sign', x: 9, y: 4, script: 'c3_shop_arms' },
      ],
    },

    // ----------------------------------------------------------------
    // 隐居学者小屋 13x9（支线「沙中信笺」）
    // ----------------------------------------------------------------
    c3_house: {
      name: '学者小屋',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwnwwwwwnwww',
        'wkkk_____kkBw',
        'w___________w',
        'w___cc______w',
        'w___________w',
        'wX__________w',
        'w___________w',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c3_town', tx: 4, ty: 6, dir: 'down' },
        { id: 'scholar', type: 'npc', x: 7, y: 3, sprite: 'scholar', dir: 'down', move: 'still', script: 'c3_talk_scholar' },
        { id: 'shelf', type: 'sign', x: 2, y: 2, script: 'c3_house_shelf' },
      ],
    },

    // ----------------------------------------------------------------
    // 赤砂荒原 40x36
    // 北口 (19,0)(20,0) → 绿洲；西侧 (1~13, 9~21) 沙岩迷阵，入口 (13,16)，驼铃宝箱 (3,19)
    // 南端神殿前庭，神殿入口 C (20,33)；前庭缺口 (19,29)(20,29) 首次经过有对话
    // ----------------------------------------------------------------
    c3_desert: {
      name: '赤砂荒原',
      bgm: 'ruins',
      tiles: [
        'aaaaaaaaaaaaaaaaaaa::aaaaaaaaaaaaaaaaaaa',
        'a:::z:::::::::::::::::::::::::::::z::::a',
        'a:::::K:::::::::::::::::::::::K:::::::Ka',
        'a::aaaa:::::zz::::::::::::zz::::aaaa:::a',
        'a::a:::::::zzz::a::::::a::zzz::::::a:::a',
        'a::a::K::::::::aaa::::aaa:::::K::::a:::a',
        'a:::::::::::::::a:::::::a::::::::::::::a',
        'a::zz::::::::::::::::::::::::::::zz::::a',
        'aaaaaaaaaaaaaa:::::::::::::::::::::::::a',
        'a:::::a::::::a::::zz::::aa::::::::::K::a',
        'a:aaa:a:aaaa:a::::::K:::aa:::zz::::::::a',
        'a:a:::a::::a:a::::::::::aa::aaaa:::::::a',
        'a:a:aaaaaa:a:aaa::::::::::::a::a:::::::a',
        'a:a::::::a:a:a::::aa::::aa::a::a:K:::::a',
        'a:aaaaaa:a:::a::::zz::::aa::a::a:::::::a',
        'a::::::a:aaa:a::::::::K::::::::::zz::::a',
        'aaaaaa:a::::::::::::::::aa:::::::::::::a',
        'a::::a:aaaaa:a::aa::::::aa::K::::::::::a',
        'a:aa:a:::::a:a::a:::zz:::::::::aaaa::::a',
        'a:a::aaaaa:a:a::a:::::::aa:::::a::a::::a',
        'a:aaaa:::::a:a::::K:::::aa:::::a::a::::a',
        'a::::::aaaaa:az:::::::::aa:::::a::::K::a',
        'aaaaaaaaaaaaaa:::::::::::::::::::::::::a',
        'a::::z:::::::::::::::::::::::z:::::::::a',
        'a::K::::aaa:::::::::::::::aaa:::::K::::a',
        'a:::::::a::::zz::::::::zz::a:::::::::::a',
        'a::zz:::::::::::::::::::::::::::zz:::::a',
        'a:::::K:::::::::::::::::::::::::K::::::a',
        'a::::::::::::::::::::::::::::::::::::::a',
        'a::::::::WWWWWWWWWW::WWWWWWWWWW::::::::a',
        'a::::::::WEEEEEEEEEEEEEEEEEEEEW::::::::a',
        'a::::::::WEHEEEEEEEEEEEEEEEEHEW::::::::a',
        'a::::::::WEEEEEEHEEEEEEHEEEEEEW::::::::a',
        'a::::::::WWWWWWWWWWWCWWWWWWWWWW::::::::a',
        'a::::::::aaaaaaaaaaaaaaaaaaaaaa::::::::a',
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      ],
      encounter: { steps: 18, groups: ['c3_g_des1', 'c3_g_des2', 'c3_g_des3', 'c3_g_des4'] },
      safe: [[10, 30, 29, 32]],
      events: [
        { id: 'to_town_a', type: 'warp', x: 19, y: 0, to: 'c3_town', tx: 15, ty: 1, dir: 'down' },
        { id: 'to_town_b', type: 'warp', x: 20, y: 0, to: 'c3_town', tx: 16, ty: 1, dir: 'down' },
        { id: 'tip_a', type: 'trigger', x: 19, y: 2, script: 'c3_desert_enter', once: true },
        { id: 'tip_b', type: 'trigger', x: 20, y: 2, script: 'c3_desert_enter', once: true },
        { id: 'temple', type: 'warp', x: 20, y: 33, to: 'c3_dungeon1', tx: 10, ty: 19, dir: 'up' },
        { id: 'court_a', type: 'trigger', x: 19, y: 29, script: 'c3_temple_first', once: true },
        { id: 'court_b', type: 'trigger', x: 20, y: 29, script: 'c3_temple_first', once: true },
        { id: 'save_d', type: 'save', x: 13, y: 30 },
        { id: 'sign_maze', type: 'sign', x: 13, y: 15, script: 'c3_sign_maze' },
        { id: 'temple_statue', type: 'sign', x: 16, y: 32, script: 'c3_temple_statue' },
        // 宝箱
        { id: 'c3_chest_des_bell', type: 'chest', x: 3, y: 19, item: 'c3_camel_bell', qty: 1 },
        { id: 'c3_chest_des_m1', type: 'chest', x: 29, y: 12, item: 'c3_mat_copper', qty: 2 },
        { id: 'c3_chest_des_m2', type: 'chest', x: 32, y: 19, item: 'c3_mat_pearl', qty: 2 },
        { id: 'c3_chest_des_g', type: 'chest', x: 7, y: 9, gold: 600 },
        { id: 'c3_chest_des_h', type: 'chest', x: 38, y: 34, item: 'hi_herb', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 沙眠神殿 1F 前殿 21x21
    // 入口 (10,20) → 荒原；双板沙门房 (7~13, 9~12)，沙门 (10,8)
    // 壁画厅 y1~7：壁画一 M、石碑「潮光颂」(10,2)、下楼 > (18,3)
    // 解法：O1(8,10) 左推一格，再从 (7,9) 向下推两格到 P1(7,12)；
    //       O2(12,10) 右推一格，再从 (13,9) 向下推两格到 P2(13,12)。
    // ----------------------------------------------------------------
    c3_dungeon1: {
      name: '沙眠神殿 前殿',
      bgm: 'ruins',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWW',
        'WWWWWMMMMMMMMMMMWWWWW',
        'WEEEHEEEEEEEEEEEHEEEW',
        'WEEEEEEEEEEEEEEEEE>EW',
        'WEEPEEEEEEEEEEEEEPEEW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WEEPEEEEEEEEEEEEEPEEW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWWWWWEWWWWWWWWWW',
        'WWWWWWWEEEEHEEWWWWWWW',
        'WWWWWWWEEEaEEEWWWWWWW',
        'WWWWWWWEEEEEEEWWWWWWW',
        'WWWWWWWEEEEEEEWWWWWWW',
        'WWWWWWWWWWEWWWWWWWWWW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WE:EEHEEEEEEEEEHEE:EW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWEEEEEEEEEWWWWWW',
        'WWWWWWEEHEEEHEEWWWWWW',
        'WWWWWWEEEEEEEEEWWWWWW',
        'WWWWWWWWWWEWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c3_g_t1_1', 'c3_g_t1_2', 'c3_g_t1_3', 'c3_g_t1_4'] },
      safe: [[7, 9, 13, 12]],
      events: [
        { id: 'exit', type: 'warp', x: 10, y: 20, to: 'c3_desert', tx: 20, ty: 32, dir: 'up' },
        { id: 'to_b1', type: 'warp', x: 18, y: 3, to: 'c3_dungeon2', tx: 2, ty: 16, dir: 'right' },
        { id: 'save_1f', type: 'save', x: 13, y: 19 },
        // 双板沙门
        { id: 'tip_plates', type: 'trigger', x: 10, y: 13, script: 'c3_tip_plates', once: true },
        { id: 'o1', type: 'boulder', x: 8, y: 10, fixedIf: 'c3_gate1' },
        { id: 'o2', type: 'boulder', x: 12, y: 10, fixedIf: 'c3_gate1' },
        { id: 'p1', type: 'plate', x: 7, y: 12, flag: 'c3_pa', latch: true, script: 'c3_check_gate1' },
        { id: 'p2', type: 'plate', x: 13, y: 12, flag: 'c3_pb', latch: true, script: 'c3_check_gate1' },
        { id: 'sand_gate', type: 'block', x: 10, y: 8, sprite: 'gate', hideIf: 'c3_gate1', script: 'c3_sand_gate' },
        { id: 'guard_statue', type: 'sign', x: 11, y: 9, script: 'c3_statue_hint' },
        // 壁画厅
        { id: 'mural_scene', type: 'trigger', x: 10, y: 7, script: 'c3_mural1_scene', hideIf: 'c3_mural1' },
        { id: 'mural_l', type: 'sign', x: 7, y: 1, script: 'c3_mural1_look' },
        { id: 'mural_r', type: 'sign', x: 13, y: 1, script: 'c3_mural1_look' },
        { id: 'stele_tide', type: 'stele', x: 10, y: 2, skill: 'tidal_hymn', hero: 'mira' },
        // 宝箱
        { id: 'c3_chest_d1_tome', type: 'chest', x: 2, y: 3, item: 'tome_blizzard', qty: 1 },
        { id: 'c3_chest_d1_staff', type: 'chest', x: 1, y: 7, item: 'c3_sun_staff', qty: 1 },
        { id: 'c3_chest_d1_herb', type: 'chest', x: 19, y: 7, item: 'hi_herb', qty: 2 },
        { id: 'c3_chest_d1_m1', type: 'chest', x: 1, y: 14, item: 'c3_mat_sting', qty: 2 },
        { id: 'c3_chest_d1_m2', type: 'chest', x: 19, y: 14, item: 'c3_mat_copper', qty: 2 },
      ],
    },

    // ----------------------------------------------------------------
    // 沙眠神殿 B1 星辰回廊 25x20
    // 回廊 y15~17：壁画 星 (4,14) / 沙 (8,14) / 泉 (16,14)，壁画二 (12,18)
    // 开关厅 y6~12：沙 (9,8) / 泉 (12,8) / 星 (15,8)，正确顺序 星 → 沙 → 泉
    // 石门 (12,5)；侧室门 (19,9) 后是石碑「星裁」(22,9)
    // 前室 y2~4：灰衣执事挡路，下楼 > (12,2)
    // ----------------------------------------------------------------
    c3_dungeon2: {
      name: '沙眠神殿 星辰回廊',
      bgm: 'ruins',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWMMMMMWWWWWWWWWW',
        'WWWWWWWWPEEE>EEEPWWWWWWWW',
        'WWWWWWWWEEEEEEEEEWWWWWWWW',
        'WWWWWWWWPEEEEEEEPWWWWWWWW',
        'WWWWWWWWWWWWEWWWWWWWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWWWWWW',
        'WWWWWWEPEEEEEEEEEPEWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWEEEWW',
        'WWWWWWEEEEEEEEEEEEEEEEEWW',
        'WWWWWWEEEEEEEEEEEEEWEEEWW',
        'WWWWWWEPEEEEEEEEEPEWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWWWWWW',
        'WWWWWWWWWWWWEWWWWWWWWWWWW',
        'WWWMMMWMMMWWEWWMMMWWWWWWW',
        'WEEEEEPEEEEEEEEEEEPEEEEEW',
        'W<EEEEEEEEEEEEEEEEEEEEEEW',
        'WEEEEEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWWWWWMMMMMWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c3_g_t2_1', 'c3_g_t2_2', 'c3_g_t2_3', 'c3_g_t2_4'] },
      safe: [[8, 2, 16, 4], [20, 8, 22, 10]],
      events: [
        { id: 'to_1f', type: 'warp', x: 1, y: 16, to: 'c3_dungeon1', tx: 18, ty: 4, dir: 'down' },
        { id: 'to_hall', type: 'warp', x: 12, y: 2, to: 'c3_dungeon3', tx: 8, ty: 12, dir: 'up' },
        // 回廊壁画
        { id: 'mural_star', type: 'sign', x: 4, y: 14, script: 'c3_mural_star' },
        { id: 'mural_sand', type: 'sign', x: 8, y: 14, script: 'c3_mural_sand' },
        { id: 'mural_spring', type: 'sign', x: 16, y: 14, script: 'c3_mural_spring' },
        { id: 'mural_lamp', type: 'sign', x: 12, y: 18, script: 'c3_mural2_look' },
        { id: 'mural2_scene', type: 'trigger', x: 12, y: 15, script: 'c3_mural2_scene', hideIf: 'c3_mural2' },
        // 顺序开关
        { id: 'sw_sand', type: 'switch', x: 9, y: 8, flag: 'c3_sw_sand', script: 'c3_sw_sand_s' },
        { id: 'sw_spring', type: 'switch', x: 12, y: 8, flag: 'c3_sw_spring', script: 'c3_sw_spring_s' },
        { id: 'sw_star', type: 'switch', x: 15, y: 8, flag: 'c3_sw_star', script: 'c3_sw_star_s' },
        { id: 'pillar_hint', type: 'sign', x: 7, y: 7, script: 'c3_switch_hint' },
        { id: 'stone_door', type: 'block', x: 12, y: 5, sprite: 'gate', hideIf: 'c3_spring_open', script: 'c3_stone_door' },
        { id: 'side_door', type: 'block', x: 19, y: 9, sprite: 'gate', hideIf: 'c3_spring_open', script: 'c3_stone_door' },
        { id: 'stele_judge', type: 'stele', x: 22, y: 9, skill: 'star_judgement', hero: 'mira' },
        // 灰衣执事
        { id: 'cult_t', type: 'trigger', x: 12, y: 4, script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'cultist_l', type: 'npc', x: 11, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'deacon', type: 'npc', x: 12, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'cultist_r', type: 'npc', x: 13, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'save_b1', type: 'save', x: 9, y: 3 },
        // 宝箱
        { id: 'c3_chest_d2_pearl', type: 'chest', x: 23, y: 15, item: 'c3_mat_pearl', qty: 1 },
        { id: 'c3_chest_d2_herb', type: 'chest', x: 23, y: 17, item: 'hi_herb', qty: 3 },
        { id: 'c3_chest_d2_ether', type: 'chest', x: 1, y: 15, item: 'ether_drop', qty: 3 },
        { id: 'c3_chest_d2_side', type: 'chest', x: 21, y: 8, item: 'revive_feather', qty: 2 },
        { id: 'c3_chest_d2_gold', type: 'chest', x: 6, y: 12, gold: 1200 },
      ],
    },

    // ----------------------------------------------------------------
    // 坠星之间 17x14（dark，D 地面不遇敌）
    // 入口 < (8,13)；咽喉格 (8,11) 触发 Boss；祭坛 h (8,3)
    // ----------------------------------------------------------------
    c3_dungeon3: {
      name: '坠星之间',
      bgm: 'ruins',
      dark: true,
      tiles: [
        'WWWWWWWWWWWWWWWWW',
        'WWWWWPMMMMMPWWWWW',
        'WWWWDDDDDDDDDWWWW',
        'WWWDDDDDhDDDDDWWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDPDDDDDDDPDDWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDPDDDDDDDPDDWW',
        'WWWDDDDDDDDDDDWWW',
        'WWWWDDDDDDDDDWWWW',
        'WWWWWWWWDWWWWWWWW',
        'WWWWWWWDDDWWWWWWW',
        'WWWWWWWW<WWWWWWWW',
      ],
      encounter: null,
      events: [
        { id: 'to_b1', type: 'warp', x: 8, y: 13, to: 'c3_dungeon2', tx: 11, ty: 2, dir: 'down' },
        { id: 'boss_t', type: 'trigger', x: 8, y: 11, script: 'c3_boss_event', hideIf: 'c3_boss_down' },
        { id: 'altar', type: 'sign', x: 8, y: 3, script: 'c3_altar' },
        { id: 'mural_fall', type: 'sign', x: 8, y: 1, script: 'c3_mural3_look' },
      ],
    },
  },

  // ==================================================================
  // 脚本
  // ==================================================================
  scripts: {
    c3_noop: [],

    // ---------------- C3-1 开场：晨鸥号 ----------------
    c3_start: [
      ['chapter', 3, '沙海的壁画'],
      ['say', 'sys', '三天后，潮鸣港码头。\n海雾散尽，海面亮得晃眼。'],
      ['say', 'c3_captain', '就是它，港务处的旧巡逻船\n「晨鸥号」。'],
      ['say', 'c3_captain', '船是老了，骨头还硬。\n海灯亮了，海就是你们的。'],
      ['say', 'silas', '……真的送给我们？'],
      ['say', 'c3_captain', '你们点亮的灯救了整个港口。\n一条船算什么。'],
      ['say', 'bran', '龙骨是好橡木，钉子也没锈。\n……行，能用。'],
      ['say', 'apprentice', '师——父——！\n等等我——！'],
      ['say', 'bran', '托宾？！\n你小子怎么跑这儿来了！'],
      ['say', 'apprentice', '村长让我送信来！\n是格林师傅写的！'],
      ['say', 'sys', '塞拉斯展开信纸。\n字歪歪扭扭的，像是靠在床头写的。'],
      ['say', 'keeper', '「烧退了，能下地了，别惦记。\n替我好好看看海。」'],
      ['say', 'keeper', '「还有——\n别去星冠城。」'],
      ['say', 'silas', '……又是这句。'],
      ['say', 'mira', '格林叔叔这么说，\n一定有他的理由。'],
      ['say', 'apprentice', '还、还有！我想跟船走！\n我会补船板，也会打铁！'],
      ['say', 'bran', '胡闹！\n海上可不是过家家的地方！'],
      ['say', 'eileen', '船上总得有人修船吧。\n按这条船的船龄，三天就得修一次。'],
      ['say', 'apprentice', '你看，这位姐姐都这么说！'],
      ['say', 'bran', '……啧。上船。\n敢吐在我的工具箱里，就扔你下海。'],
      ['say', 'apprentice', '是！'],
      ['set', 'tobin_aboard'],
      ['say', 'eileen', '对了，这是赛弗林导师的研究笔记。\n他让我们带着。'],
      ['say', 'eileen', '最古老的坠星记录，\n指向东南赤砂洲的「沙眠神殿」。'],
      ['say', 'eileen', '还有，赤砂洲萨鲁姆绿洲的星灯，\n一个月前也熄了。'],
      ['say', 'silas', '……灰冕。'],
      ['say', 'eileen', '很可能。'],
      ['say', 'sys', '米拉看了艾琳一眼。\n艾琳低头翻着笔记，没有抬头。'],
      ['say', 'silas', '那就去赤砂洲。\n出发吧，晨鸥号！'],
      ['set', 'c3_started'],
      ['ship', 'world', 48, 44],
      ['warp', 'world', 47, 44, 'right'],
      ['tip', '面朝船调查即可登船。船只能在海面上航行，\n朝陆地走一步就会下船，船会停在原处。'],
      ['tip', '海上也会遭遇魔物。打不过时可以先靠岸。'],
      ['notice', '向东南航行，前往赤砂洲的萨鲁姆绿洲。'],
    ],

    // ---------------- 大地图入口（world (66,48) 的 trigger 调用） ----------------
    c3_enter_oasis: [
      ['warp', 'c3_town', 15, 22, 'up'],
      ['ifnot', 'c3_arrived', 'c3_arrive'],
    ],

    // ---------------- C3-3 抵达绿洲 ----------------
    c3_arrive: [
      ['say', 'sys', '热风扑面而来。\n土黄色的平顶房，围着一汪浅浅的泉。'],
      ['say', 'mira', '泉边那一圈白印子……\n水好像在往后退。'],
      ['say', 'eileen', '白印子一共七道。\n按一天一道算，这周退了七掌宽。'],
      ['say', 'bran', '你连这个都数了？'],
      ['say', 'eileen', '数字又不会自己跳出来。'],
      ['say', 'c3_greyrobe', '……灯是锁链！\n灰冕大人会打碎它！'],
      ['say', 'sys', '集市的角落里，一个灰袍人\n正对着零零落落的人群布道。'],
      ['say', 'bran', '灰冕「大人」？'],
      ['say', 'silas', '先找能说上话的人问问。'],
      ['set', 'c3_arrived'],
      ['notice', '去和泉边的萨迪娅长老谈谈吧。'],
    ],

    // 北门：没听长老的话 / 没在旅店过夜就不放行
    c3_gate_check: [
      ['ifnot', 'c3_elder_told', 'c3_gate_early'],
      ['say', 'mira', '长老说夜里的荒原会吃人。\n先去驼铃居歇一晚吧。'],
      ['move', 'player', 'D'],
    ],
    c3_gate_early: [
      ['say', 'silas', '神殿在哪儿都不知道……\n先去泉边问问长老吧。'],
      ['move', 'player', 'D'],
    ],

    // ---------------- 萨迪娅长老 ----------------
    c3_talk_sadia: [
      ['if', 'c3_done', 'c3_sadia_after'],
      ['if', 'c3_boss_down', 'c3_sadia_relic'],
      ['if', 'c3_elder_told', 'c3_sadia_again'],
      ['say', 'desert_elder', '外乡人。\n你们身上……有星的味道。'],
      ['say', 'silas', '我们在追一个叫灰冕的人。\n这里的星灯，是怎么熄的？'],
      ['say', 'desert_elder', '一个月前的夜里，灯从里面碎了。\n没有人碰过它。'],
      ['say', 'mira', '和晨风村一模一样……'],
      ['say', 'desert_elder', '你们北边的人说，\n星是从天上掉下来的。'],
      ['say', 'desert_elder', '沙漠里的老话不一样——\n星不是掉下来的，是跪下来的。'],
      ['say', 'mira', '跪下来……？'],
      ['say', 'desert_elder', '它跪在大地的伤口上，\n像母亲护着睡着的孩子。'],
      ['say', 'desert_elder', '南边的沙眠神殿，\n底下埋着星的骨头。'],
      ['say', 'eileen', '星的骨头……坠星的残片。\n和导师的笔记对得上。'],
      ['say', 'desert_elder', '前些天，几个穿灰袍的人\n也往神殿去了。'],
      ['say', 'desert_elder', '夜里的荒原会吃人。今晚在驼铃居\n歇一晚，天亮再走。'],
      ['say', 'desert_elder', '房钱我跟老板娘说过了。\n就当是绿洲请客。'],
      ['say', 'bran', '……这位婆婆，我喜欢。'],
      ['set', 'c3_elder_told'],
      ['notice', '今晚在旅店「驼铃居」休息吧。'],
    ],
    c3_sadia_again: [
      ['say', 'desert_elder', '神殿在荒原的最南边。\n沙子会替你们指路的。'],
    ],
    c3_sadia_relic: [
      ['say', 'desert_elder', '你们手里那点光……\n把它放回灯里吧，孩子们。'],
    ],
    c3_sadia_after: [
      ['say', 'desert_elder', '泉水回来了。\n星没有忘记我们，我们也不会忘记。'],
    ],

    // ---------------- 星灯 / 泉 ----------------
    c3_lamp: [
      ['if', 'c3_done', 'c3_lamp_lit'],
      ['if', 'c3_boss_down', 'c3_relight'],
      ['say', 'sys', '灯罩里只剩一捧灰白的碎晶。\n碎口朝外，像是从里面炸开的。'],
    ],
    c3_lamp_lit: [
      ['say', 'sys', '淡金色的光静静地照着泉水。'],
    ],
    c3_spring: [
      ['if', 'c3_done', 'c3_spring_full'],
      ['say', 'sys', '泉水清得见底，\n岸边留着一道道退水的白痕。'],
    ],
    c3_spring_full: [
      ['say', 'sys', '泉水漫过了从前的白痕，\n水面映着星灯的光。'],
    ],

    // ---------------- C3-12 重燃绿洲星灯 ----------------
    c3_relight: [
      ['say', 'desert_elder', '回来了……\n你们手里那是……'],
      ['say', 'silas', '神殿最深处的「坠星残片」。\n该回到灯里了。'],
      ['say', 'sys', '塞拉斯把淡金色的残片\n放进了灯芯。'],
      ['item', 'c3_star_relic', -1],
      ['wait', 30],
      ['flash', '#fff2b0'],
      ['tile', 15, 7, 'l'],
      ['set', 'c3_lamp_lit'],
      ['wait', 30],
      ['shake', 30],
      ['say', 'sys', '脚下传来咕嘟、咕嘟的声音——'],
      ['tile', 12, 9, '~'],
      ['tile', 19, 9, '~'],
      ['tile', 12, 12, '~'],
      ['tile', 19, 12, '~'],
      ['se', 'ok'],
      ['say', 'mira', '泉水……涌回来了！'],
      ['say', 'desert_elder', '星没有忘记你们。\n……也没有忘记我们。'],
      ['say', 'desert_elder', '今晚绿洲请客。\n谁也不许跟我客气。'],
      ['fadeout'],
      ['say', 'sys', '那天夜里，泉边燃起了篝火。\n驼铃声一直响到很晚。'],
      ['fadein'],
      ['say', 'apprentice', '师父你看！沙漠的星星\n比晨风村的还要多！'],
      ['say', 'bran', '……嗯。'],
      ['say', 'apprentice', '格林师傅说过，\n天上每颗星，都是一盏灯。'],
      ['say', 'apprentice', '那地上的灯，是不是\n天上的星星掉下来变的？'],
      ['say', 'eileen', '按神殿的壁画，\n倒更像是反过来。'],
      ['say', 'mira', '是星星自己选择下来的。\n为了守住大地。'],
      ['say', 'apprentice', '……那它们会想家吗？'],
      ['say', 'sys', '没有人回答。\n篝火噼啪响了一声。'],
      ['say', 'silas', '艾琳。下一站——'],
      ['say', 'eileen', '北方。\n去那座他曾经被关过的修院。'],
      ['say', 'sys', '布兰仰头望着星空，\n很久都没有说话。'],
      ['set', 'c3_done'],
      ['goto', 'c3_to_c4'],
    ],
    // 第三章 → 第四章交接（STORY 10.4）
    c3_to_c4: [
      ['goto', 'c4_start'],
    ],

    // ---------------- 铁砧 / 托宾 ----------------
    c3_anvil: [
      ['ifnot', 'tobin_aboard', 'c3_anvil_plain'],
      ['say', 'apprentice', '师父，铁砧借好了！\n绿洲的铜里掺着红沙，打出来特别硬！'],
      ['forge'],
    ],
    c3_anvil_plain: [
      ['forge'],
    ],

    // ---------------- 旅店 / C3-4 布兰的夜话 ----------------
    c3_innkeeper: [
      ['ifnot', 'c3_elder_told', 'c3_inn_normal'],
      ['if', 'c3_bran_talk', 'c3_inn_normal'],
      ['say', 'innkeeper', '萨迪娅婆婆吩咐过了。\n今晚的房钱，不收。'],
      ['fadeout'],
      ['heal'],
      ['say', 'sys', '夜深了。驼铃声从远处\n断断续续地传来。'],
      ['say', 'sys', '塞拉斯睡不着，走下楼，\n看见布兰一个人坐在角落里。'],
      ['say', 'bran', '……睡不着？坐。'],
      ['say', 'bran', '绿洲的椰枣酒。\n你还小，闻闻就行。'],
      ['say', 'silas', '……我十七了。'],
      ['say', 'bran', '我十七的时候，在星冠城的锻炉边，\n一天抡八百锤。'],
      ['say', 'silas', '星冠城？你去过？'],
      ['say', 'bran', '年轻时在那儿，\n给灯冠院打过一件东西。'],
      ['say', 'bran', '……托宾捡到的那个铁环。\n上面那个印，是我的。'],
      ['say', 'silas', '锤子和七芒星……'],
      ['say', 'sys', '布兰张了张嘴，\n又把话和酒一起咽了回去。'],
      ['say', 'silas', '布兰。\n你想说的时候再说吧。'],
      ['say', 'bran', '……臭小子。\n倒比我更像个大人。'],
      ['say', 'bran', '去睡吧。\n明天还得赶路。'],
      ['set', 'c3_bran_talk'],
      ['wait', 40],
      ['fadein'],
      ['say', 'sys', '第二天清晨。'],
      ['say', 'eileen', '早。我昨晚算了一下，\n照泉水退的速度，绿洲还剩 37 天。'],
      ['say', 'mira', '艾琳，你又没睡吧？'],
      ['say', 'eileen', '睡了，三个小时。\n……那个，有件小事。'],
      ['say', 'eileen', '导师托我送一封信，\n给住在城西小屋的老学者。'],
      ['say', 'eileen', '他们是几十年前的同窗。\n顺路的话，陪我跑一趟吧。'],
      ['set', 'c3_q_letter_on'],
      ['item', 'c3_severin_letter', 1],
      ['notice', '向北穿过赤砂荒原，前往沙眠神殿。'],
    ],
    c3_inn_normal: [
      ['say', 'innkeeper', '欢迎来到驼铃居。\n沙子抖干净再进屋哦。'],
      ['inn', 80],
    ],
    c3_talk_traveler: [
      ['if', 'c3_done', 'c3_traveler_after'],
      ['say', 'c3_traveler', '从港口过来的？海上的浪鳗\n专缠小船，小心点。'],
      ['say', 'c3_traveler', '它们怕雷。\n我的船长每次都这么说。'],
    ],
    c3_traveler_after: [
      ['say', 'c3_traveler', '灯一亮，我就能安心睡觉了。\n明天一早就回港。'],
    ],

    // ---------------- 商店 ----------------
    c3_shop_items: [
      ['say', 'merchant', '沙漠里最缺的是水，\n其次是我这儿的药。'],
      ['shop', 'c3_items'],
    ],
    c3_shop_arms: [
      ['say', 'c3_smith', '赤砂铜打的家伙，\n砍蝎子壳都不卷刃。'],
      ['shop', 'c3_arms'],
    ],

    // ---------------- 支线：沙中信笺 ----------------
    c3_talk_scholar: [
      ['if', 'c3_q_letter_done', 'c3_scholar_after'],
      ['ifitem', 'c3_severin_letter', 1, 'c3_scholar_letter'],
      ['say', 'c3_scholar', '……又是来问路的？\n神殿往南，别的我一概不知。'],
    ],
    c3_scholar_letter: [
      ['say', 'eileen', '您好。这是赛弗林导师\n托我带给您的信。'],
      ['say', 'c3_scholar', '赛弗林？那老家伙还活着？\n……字还是这么难看。'],
      ['say', 'sys', '老学者眯着眼读完了信，\n半天没有说话。'],
      ['say', 'c3_scholar', '他问我「灯契」这个词。\n书院的书里，已经找不到它了吧。'],
      ['say', 'c3_scholar', '在古语里，「灯契」的本义\n是「借光」。'],
      ['say', 'eileen', '借光……\n向谁借？借多少？用什么还？'],
      ['say', 'c3_scholar', '问得好。可这几页，\n古书上全被人刮掉了。'],
      ['say', 'c3_scholar', '这本魔导书我留着也没用了。\n拿去吧，小姑娘。'],
      ['item', 'c3_severin_letter', -1],
      ['item', 'tome_thunder_net', 1],
      ['say', 'c3_scholar', '回去告诉赛弗林——\n少熬夜，多吃饭。'],
      ['say', 'eileen', '……这句我自己也该听听。'],
      ['set', 'c3_q_letter_done'],
    ],
    c3_scholar_after: [
      ['say', 'c3_scholar', '借来的东西，总有一天要还的。\n……我只是担心，是谁在替我们还。'],
    ],
    c3_house_shelf: [
      ['say', 'sys', '书架上全是手抄本。\n有几本的书脊被刀整齐地削掉了。'],
    ],

    // ---------------- 支线：失落的驼铃 ----------------
    c3_talk_tahir: [
      ['if', 'c3_q_camelbell_done', 'c3_tahir_after'],
      ['ifitem', 'c3_camel_bell', 1, 'c3_tahir_return'],
      ['if', 'c3_q_camelbell_on', 'c3_tahir_wait'],
      ['say', 'caravan', '唉……头驼「老琥珀」的铜铃丢了。'],
      ['say', 'caravan', '没有铃声，驼队在沙暴里会走散。\n是在荒原西边的沙岩迷阵里掉的。'],
      ['choice', '帮塔希尔找回驼铃吗？', [['交给我们', 'c3_tahir_accept'], ['下次吧', null]]],
    ],
    c3_tahir_accept: [
      ['set', 'c3_q_camelbell_on'],
      ['say', 'caravan', '真的？太好了！\n铃上刻着一圈小骆驼，一眼就认得。'],
      ['say', 'caravan', '迷阵的入口在荒原西边，\n石头上有我们刻的记号。'],
    ],
    c3_tahir_wait: [
      ['say', 'caravan', '老琥珀这几天都不肯吃东西。\n……它也想它的铃铛。'],
    ],
    c3_tahir_return: [
      ['set', 'c3_q_camelbell_on'],
      ['say', 'caravan', '就是它！\n……听，叮铃——'],
      ['say', 'sys', '远处的骆驼抬起头，\n「呜」地叫了一声。'],
      ['say', 'caravan', '哈哈，老琥珀听出来了！'],
      ['item', 'c3_camel_bell', -1],
      ['say', 'caravan', '这只「醒梦铃」送你们。\n戴着它，再浓的蜃气也迷不住人。'],
      ['item', 'c3_waking_bell', 1],
      ['gold', 500],
      ['set', 'c3_q_camelbell_done'],
    ],
    c3_tahir_after: [
      ['say', 'caravan', '下回在海上遇见驼队的旗子，\n记得挥挥手！'],
    ],

    // ---------------- 灰衣布道者 ----------------
    c3_talk_preacher: [
      ['if', 'c3_preacher_talked', 'c3_preacher_2'],
      ['say', 'c3_greyrobe', '灯是锁链。它锁住的不是魔物，\n是你们。'],
      ['say', 'c3_greyrobe', '灰冕大人会打碎所有的锁链。\n……外乡人，你们也被锁着。'],
      ['say', 'silas', '灯灭了，泉水在干。\n这就是你说的自由？'],
      ['say', 'c3_greyrobe', '……疼，是挣脱的代价。'],
      ['say', 'mira', '可疼的是绿洲的人，\n不是锁链。'],
      ['set', 'c3_preacher_talked'],
    ],
    c3_preacher_2: [
      ['say', 'c3_greyrobe', '你们身上有星核的气味。\n……要去神殿？'],
      ['say', 'c3_greyrobe', '那就去吧。看看墙上画的东西，\n再回来跟我说灯是好东西。'],
      ['fadeout'],
      ['set', 'c3_preacher_gone'],
      ['fadein'],
      ['say', 'sys', '灰衣人提起不亮的灯笼，\n转身走进了巷子深处。'],
    ],

    // ---------------- 绿洲居民 ----------------
    c3_talk_dm1: [
      ['if', 'c3_done', 'c3_dm1_after'],
      ['say', 'c3_man', '我小时候，泉边能并排跑三头骆驼。\n现在连一头都挤不下了。'],
    ],
    c3_dm1_after: [
      ['say', 'c3_man', '水回来了！今晚我要\n把三头骆驼都牵来喝个够！'],
    ],
    c3_talk_dm2: [
      ['if', 'c3_bran_talk', 'c3_dm2_go'],
      ['say', 'c3_man', '北门外就是赤砂荒原。\n天黑以后，谁都别出去。'],
    ],
    c3_dm2_go: [
      ['say', 'c3_man', '神殿里的石头兵会动。\n我爷爷说的，他从不说谎……大概。'],
    ],
    c3_talk_df1: [
      ['if', 'c3_done', 'c3_df1_after'],
      ['say', 'c3_woman', '那些灰袍人说话挺温和的，\n可我听着心里总发毛。'],
    ],
    c3_df1_after: [
      ['say', 'c3_woman', '今晚炖骆驼奶汤！\n你们一定要来喝一碗。'],
    ],
    c3_talk_df2: [
      ['say', 'c3_woman', '我家男人跟塔希尔的驼队跑货。\n听说他们的头驼闹脾气了。'],
    ],
    c3_talk_child: [
      ['if', 'c3_done', 'c3_child_after'],
      ['say', 'child', '我每天晚上在屋顶数星星。\n……星星会不会也口渴呀？'],
    ],
    c3_child_after: [
      ['say', 'child', '灯亮了！今晚的星星\n好像也多了几颗！'],
    ],

    // ---------------- 赤砂荒原 ----------------
    c3_desert_enter: [
      ['if', 'c3_desert_seen', 'c3_noop'],
      ['set', 'c3_desert_seen'],
      ['say', 'mira', '好热……\n远处的空气在晃。'],
      ['say', 'eileen', '是蜃气。那些晃动的影子别盯太久，\n会让人犯困。'],
      ['say', 'bran', '谁要是睡着了，\n我就一巴掌把他拍醒。'],
      ['say', 'silas', '……能轻一点吗。'],
      ['tip', '睡眠：无法行动，挨一下物理攻击或过一会儿就会醒。\n提神薄荷可以立即唤醒。'],
    ],
    c3_sign_maze: [
      ['say', 'sys', '岩石上刻着一头小骆驼，\n鼻子指向西边的石阵。'],
    ],
    c3_temple_statue: [
      ['say', 'sys', '风化的石像。\n它跪在地上，双手捧着什么。'],
    ],
    c3_temple_first: [
      ['if', 'c3_temple_seen', 'c3_noop'],
      ['set', 'c3_temple_seen'],
      ['say', 'eileen', '这些石头……\n比书院还要老一千年。'],
      ['say', 'mira', '门口的石像都跪着。\n像在等谁回来。'],
      ['say', 'bran', '沙子底下还有新脚印。\n灰袍子们果然来过。'],
    ],

    // ---------------- 神殿 1F：双板沙门 ----------------
    c3_tip_plates: [
      ['say', 'bran', '两块石板，两块大石头。\n……意思很明白了。'],
      ['tip', '有些压力板一旦压下就不会弹起。\n先压一块，再去找另一块。'],
    ],
    c3_check_gate1: [
      ['ifnot', 'c3_pa', 'c3_noop'],
      ['ifnot', 'c3_pb', 'c3_noop'],
      ['set', 'c3_gate1'],
      ['shake', 20],
      ['notice', '沙门缓缓沉入地下。'],
    ],
    c3_sand_gate: [
      ['say', 'sys', '厚重的沙岩门。\n门缝里一点风都透不进来。'],
    ],
    c3_statue_hint: [
      ['say', 'sys', '石像底座上刻着一行字：\n「两位守卫必须同时跪下。」'],
    ],

    // ---------------- C3-6 壁画一 ----------------
    c3_mural1_scene: [
      ['bgm', 'mystery'],
      ['say', 'sys', '前殿的北墙上，是一整面\n褪了色的金色壁画。'],
      ['say', 'sys', '一颗巨大的星，\n从天空缓缓降下。'],
      ['say', 'sys', '大地上裂开一道漆黑的口子，\n像一张张开的嘴。'],
      ['say', 'sys', '星没有砸下去。\n它弯下身，跪在了裂口上。'],
      ['say', 'mira', '「它以身为盖，\n覆渊之喉。」'],
      ['say', 'silas', '……米拉？\n你看得懂？'],
      ['say', 'mira', '我也不知道……那些星点的排列，\n自己就变成了句子。'],
      ['say', 'eileen', '星文。书院里能读的人不超过三个，\n而且都七十多岁了。'],
      ['say', 'bran', '所以星不是掉下来的。'],
      ['say', 'mira', '是跪下来的。\n和萨迪娅婆婆说的一样。'],
      ['say', 'eileen', '「渊之喉」……\n魔物难道是从那道裂口里来的？'],
      ['say', 'silas', '等等，我有点跟不上了。'],
      ['say', 'mira', '没关系。\n我一句一句念给你听。'],
      ['say', 'eileen', '壁画下面那块石碑，\n也刻着同样的星文。'],
      ['set', 'c3_mural1'],
      ['bgm', 'ruins'],
    ],
    c3_mural1_look: [
      ['say', 'sys', '跪伏的星，\n用身体盖住了大地的裂口。'],
    ],

    // ---------------- 神殿 B1：回廊壁画 / 顺序开关 ----------------
    c3_mural_star: [
      ['say', 'sys', '第一幅壁画：\n星辰从天空坠落。'],
    ],
    c3_mural_sand: [
      ['say', 'sys', '第二幅壁画：\n黄沙覆盖了坠落的星。'],
    ],
    c3_mural_spring: [
      ['say', 'sys', '第三幅壁画：\n沙中涌出了清泉。'],
    ],
    c3_switch_hint: [
      ['say', 'sys', '石柱上刻着：「循着回廊的记忆，\n唤醒沉睡的门。」'],
    ],
    c3_stone_door: [
      ['say', 'sys', '石门纹丝不动。\n门上刻着星、沙、泉三个记号。'],
    ],
    c3_sw_star_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '星辰纹样的机关转动了。'],
      ['set', 'c3_ord1'],
    ],
    c3_sw_sand_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '黄沙纹样的机关转动了。'],
      ['ifnot', 'c3_ord1', 'c3_order_fail'],
      ['set', 'c3_ord2'],
    ],
    c3_sw_spring_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '清泉纹样的机关转动了。'],
      ['ifnot', 'c3_ord2', 'c3_order_fail'],
      ['set', 'c3_spring_open'],
      ['shake', 20],
      ['notice', '地下传来水声，石门打开了。'],
    ],
    c3_order_fail: [
      ['unset', 'c3_sw_star'],
      ['unset', 'c3_sw_sand'],
      ['unset', 'c3_sw_spring'],
      ['unset', 'c3_ord1'],
      ['unset', 'c3_ord2'],
      ['shake', 10],
      ['say', 'sys', '三块机关同时弹回了原位。'],
    ],
    c3_sw_done: [
      ['say', 'sys', '机关空转了几下。\n石门已经开着了。'],
    ],

    // ---------------- C3-7 壁画二 ----------------
    c3_mural2_scene: [
      ['bgm', 'mystery'],
      ['say', 'sys', '回廊南墙上，有一幅\n和其他壁画都不一样的画。'],
      ['say', 'sys', '一盏灯。\n灯下跪着一个人。'],
      ['say', 'sys', '一条光做的锁链从灯里垂下来，\n轻轻连着那个人的心口。'],
      ['say', 'mira', '「灯以人续，\n光以命偿」……'],
      ['say', 'eileen', '如果灯的光，\n是从人身上……'],
      ['say', 'eileen', '那一盏灯每年要用掉……\n全境有多少盏灯……'],
      ['say', 'sys', '艾琳的手指停在半空，\n脸色一点点白了下去。'],
      ['say', 'silas', '艾琳？'],
      ['say', 'eileen', '……没什么。只是一个很糟的算式。\n我大概算错了。'],
      ['say', 'bran', '算错了就再算一遍。\n不急在这一时。'],
      ['say', 'mira', '我们先往下走吧。\n答案也许在更深的地方。'],
      ['set', 'c3_mural2'],
      ['bgm', 'ruins'],
    ],
    c3_mural2_look: [
      ['say', 'sys', '灯下跪着的人低着头。\n看不清他的脸。'],
    ],

    // ---------------- C3-8 灰衣执事 ----------------
    c3_cultists: [
      ['if', 'c3_cultists_down', 'c3_noop'],
      ['say', 'c3_deacon', '止步。'],
      ['say', 'c3_deacon', '灰冕大人说过——\n别让他们下去。'],
      ['say', 'silas', '灰冕在下面？'],
      ['say', 'c3_deacon', '大人早就走了。他只是不想\n让任何人再看到那些东西。'],
      ['say', 'eileen', '那些东西？\n你是说墙上的壁画？'],
      ['say', 'c3_deacon', '请回吧。我们不想伤人，\n大人也不许我们伤人。'],
      ['say', 'bran', '巧了，我们也不想。'],
      ['say', 'silas', '但我们必须下去。'],
      ['say', 'c3_deacon', '……那就只好得罪了。'],
      ['battle', 'c3_g_cultists'],
      ['say', 'sys', '灰衣人们力竭地坐倒在地，\n灰灯笼滚到了一边。'],
      ['say', 'c3_deacon', '……果然拦不住。'],
      ['say', 'mira', '你们为什么要跟着灰冕？'],
      ['say', 'c3_deacon', '我原本是个守灯人。\n灯灭以后，我的病反而好了。'],
      ['say', 'eileen', '……！'],
      ['say', 'c3_deacon', '灰冕大人往北去了。\n去那座……他曾经被关过的修院。'],
      ['say', 'silas', '被关过？'],
      ['say', 'c3_deacon', '我只知道这么多。\n去吧，你们自己去看。'],
      ['fadeout'],
      ['set', 'c3_cultists_down'],
      ['wait', 20],
      ['fadein'],
      ['say', 'bran', '……走了。\n那人走路的样子，倒像个老实人。'],
    ],

    // ---------------- 坠星之间：Boss ----------------
    c3_boss_event: [
      ['if', 'c3_boss_down', 'c3_noop'],
      ['say', 'sys', '石厅高得看不见顶。\n细沙从黑暗里簌簌落下。'],
      ['say', 'mira', '好安静……\n像有谁在屏住呼吸。'],
      ['shake', 30],
      ['say', 'sys', '地上的沙流动起来，\n聚成一条巨大的蛇身——'],
      ['flash', '#d0a060'],
      ['say', 'c3_mirage', '……光……\n给我……光……'],
      ['say', 'eileen', '额头那块黑石——\n又是黑色星核！'],
      ['say', 'bran', '这回是条大虫子。\n都醒着点，别被它晃睡了！'],
      ['say', 'silas', '来了！'],
      ['battle', 'c3_g_boss'],
      ['set', 'c3_boss_down'],
      ['goto', 'c3_after_boss'],
    ],
    // C3-11 坠星残片 / 艾琳坦白
    c3_after_boss: [
      ['say', 'sys', '蜃砂之母化作一阵热风，\n散进了沙里。'],
      ['say', 'sys', '黑色的晶石落在地上，\n碎成了一捧粉末。'],
      ['say', 'sys', '祭坛前的地面上，\n嵌着一块淡金色的碎片。'],
      ['say', 'mira', '好暖……\n和晨风村的星核一样。'],
      ['say', 'eileen', '旁边还有一个坑。\n边缘很新——有人撬走了一块。'],
      ['say', 'bran', '灰冕来过。'],
      ['item', 'c3_star_relic', 1],
      ['say', 'eileen', '……我有件事，\n一直没说。'],
      ['say', 'eileen', '灰冕……\n我想，是洛温学长。'],
      ['say', 'silas', '洛温？'],
      ['say', 'eileen', '书院里最好的学生。\n我的共鸣魔法，是他手把手教的。'],
      ['say', 'eileen', '沉书塔里他叫我名字的声音……\n我不会认错。'],
      ['say', 'mira', '所以那天回港的路上，\n你一句话都没说。'],
      ['say', 'eileen', '对不起。我想先自己弄清楚，\n结果越弄越不清楚。'],
      ['say', 'silas', '洛温……\n没听过的名字。'],
      ['say', 'sys', '这个名字对塞拉斯来说，\n没有任何意义。至少现在还没有。'],
      ['say', 'bran', '说出来就好。\n下回别一个人扛着。'],
      ['say', 'eileen', '……嗯。'],
      ['say', 'silas', '走吧。先把残片带回绿洲。\n泉水等不了 37 天。'],
      ['say', 'eileen', '……你居然记得那个数。'],
      ['set', 'c3_eileen_confess'],
      ['fadeout'],
      ['warp', 'c3_town', 15, 8, 'up'],
      ['notice', '把坠星残片放回绿洲的星灯里吧。'],
    ],
    c3_altar: [
      ['ifnot', 'c3_boss_down', 'c3_altar_before'],
      ['say', 'sys', '祭坛前有一个新撬开的浅坑。\n坑底还留着淡淡的金光。'],
    ],
    c3_altar_before: [
      ['say', 'sys', '古老的祭坛。\n台面被磨得发亮，像被无数人跪拜过。'],
    ],
    c3_mural3_look: [
      ['say', 'sys', '壁画上，跪着的星\n一点点碎成了许多小小的光。'],
    ],
  },

  // ==================================================================
  // 英雄技能（STORY 8.6 的第三章部分；仅在全局表缺失时补上）
  // ==================================================================
  skills: Object.assign(
    fallback('skills', {
      tidal_hymn:     { name: '潮光颂', mp: 22, target: 'allies', type: 'heal', power: 260, element: null, anim: 'heal', field: true, desc: '潮水般的星光漫过全体同伴，恢复体力。' },
      star_judgement: { name: '星裁',   mp: 20, target: 'enemy',  type: 'mag',  power: 300, element: 'holy', anim: 'holy', desc: '星光凝成的审判之剑。圣属性。' },
      blizzard:       { name: '霜爆',   mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'ice', anim: 'ice', desc: '寒气在敌阵中炸开。冰属性，全体。' },
      thunder_net:    { name: '雷网',   mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'thunder', anim: 'thunder', desc: '织成网状的雷光罩住敌群。雷属性，全体。' },
      hush:           { name: '缄言',   mp: 8,  target: 'enemy',  type: 'mag',  power: 30,  element: null, anim: 'dark', status: 'silence', chance: 0.6, desc: '封住一名敌人的咒语，使其沉默。' },
    }),
    {
      // --- 敌人技能 ---
      c3_eel_coil:    { name: '缠绕',     mp: 0, target: 'enemy',   type: 'phys', power: 150, element: null,      anim: 'hit',   desc: '' },
      c3_pincer:      { name: '钳击',     mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,      anim: 'hit',   desc: '' },
      c3_sand_dive:   { name: '潜沙冲撞', mp: 0, target: 'enemy',   type: 'phys', power: 170, element: null,      anim: 'hit',   desc: '' },
      c3_tail_sting:  { name: '尾针',     mp: 0, target: 'enemy',   type: 'phys', power: 120, element: null,      anim: 'slash', status: 'poison', chance: 0.5, desc: '' },
      c3_lull:        { name: '催眠',     mp: 0, target: 'enemy',   type: 'mag',  power: 30,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.4, desc: '' },
      c3_sweep:       { name: '横扫',     mp: 0, target: 'enemies', type: 'phys', power: 110, element: null,      anim: 'slash', desc: '' },
      c3_grey_candle: { name: '灰烛',     mp: 0, target: 'enemy',   type: 'mag',  power: 120, element: 'dark',    anim: 'dark',  desc: '' },
      c3_hush_word:   { name: '噤声',     mp: 0, target: 'enemy',   type: 'mag',  power: 40,  element: null,      anim: 'dark',  status: 'silence', chance: 0.4, desc: '' },
      c3_ash_hymn:    { name: '灰之颂',   mp: 0, target: 'enemies', type: 'mag',  power: 70,  element: 'dark',    anim: 'dark',  desc: '' },
      c3_twin_lull:   { name: '催眠',     mp: 0, target: 'enemy',   type: 'mag',  power: 20,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.5, desc: '' },
      // --- Boss 蜃砂之母 ---
      c3_dream_haze:  { name: '蜃梦',     mp: 0, target: 'enemies', type: 'mag',  power: 60,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.45, desc: '' },
      c3_sand_coil:   { name: '沙缠',     mp: 0, target: 'enemy',   type: 'phys', power: 190, element: null,      anim: 'hit',   desc: '' },
      c3_quicksand:   { name: '流沙',     mp: 0, target: 'enemies', type: 'phys', power: 120, element: null,      anim: 'hit',   desc: '' },
      c3_heat_wave:   { name: '热浪',     mp: 0, target: 'enemies', type: 'mag',  power: 130, element: 'fire',    anim: 'fire',  desc: '' },
    }
  ),

  // ==================================================================
  // 道具
  // ==================================================================
  items: Object.assign(
    // 魔导书（全局 id；仅在全局表缺失时补上）
    fallback('items', {
      tome_blizzard:    { name: '魔导书·霜爆', price: 1200, type: 'tome', skill: 'blizzard', hero: 'eileen', desc: '艾琳使用后学会「霜爆」（冰属性全体魔法）。' },
      tome_thunder_net: { name: '魔导书·雷网', price: 1200, type: 'tome', skill: 'thunder_net', hero: 'eileen', desc: '艾琳使用后学会「雷网」（雷属性全体魔法）。' },
      tome_hush:        { name: '魔导书·缄言', price: 1500, type: 'tome', skill: 'hush', hero: 'eileen', desc: '艾琳使用后学会「缄言」（使一名敌人沉默）。' },
    }),
    {
      // 关键道具
      c3_star_relic:     { name: '坠星残片', price: 0, type: 'key', desc: '坠星之间的淡金色碎片，握在手里暖暖的。' },
      c3_camel_bell:     { name: '老琥珀的铜铃', price: 0, type: 'key', desc: '刻着一圈小骆驼的铜驼铃。塔希尔在找它。' },
      c3_severin_letter: { name: '赛弗林的信', price: 0, type: 'key', desc: '赛弗林导师写给绿洲老学者的信。' },

      // 素材
      c3_mat_copper: { name: '赤砂铜', price: 70, type: 'material', desc: '带着红沙的铜块，质地很硬。' },
      c3_mat_sting:  { name: '蝎尾针', price: 70, type: 'material', desc: '红铜色的弯针，尖端还有点麻。' },
      c3_mat_pearl:  { name: '蜃珠',   price: 90, type: 'material', desc: '珠子里有扭曲晃动的光影。' },

      // 武器
      c3_sunsand_sword: { name: '曜砂剑',   price: 2200, type: 'weapon', atk: 34, equip: ['silas'], desc: '赤砂铜打的长剑，剑身像沙丘一样泛着金光。' },
      c3_sun_staff:     { name: '日轮杖',   price: 1600, type: 'weapon', atk: 13, mag: 7, equip: ['mira'], desc: '神殿祭司的手杖，杖头是一轮小小的太阳。' },
      c3_storm_axe:     { name: '沙暴战斧', price: 2400, type: 'weapon', atk: 32, equip: ['bran'], desc: '布兰用赤砂铜和蝎尾针锻成的战斧，挥起来呼呼作响。' },
      c3_mirage_wand:   { name: '蜃珠杖',   price: 2000, type: 'weapon', atk: 11, mag: 10, equip: ['eileen'], desc: '镶着蜃珠的短杖，魔力会在珠子里打转。' },

      // 防具
      c3_copper_scale:  { name: '赤铜鳞甲', price: 2000, type: 'armor', def: 21, mdf: 8,  equip: ['silas'], desc: '赤铜鳞片缀成的轻甲，不怕沙磨。' },
      c3_silk_vestment: { name: '沙绢圣衣', price: 1900, type: 'armor', def: 12, mdf: 19, equip: ['mira'], desc: '绿洲织工的沙绢做成，薄而凉爽。' },
      c3_studded_plate: { name: '铜钉重甲', price: 2100, type: 'armor', def: 24, mdf: 7,  equip: ['bran'], desc: '钉满铜钉的厚甲，布兰说穿着刚好。' },
      c3_sand_cloak:    { name: '沙行斗篷', price: 1800, type: 'armor', def: 11, mdf: 18, equip: ['eileen'], desc: '驼队用的防沙斗篷，兜帽很大，适合怕晒的人。' },

      // 饰品
      c3_waking_bell: { name: '醒梦铃',   price: 1200, type: 'accessory', spd: 2, immune: ['sleep'], desc: '清脆的铃声能驱散睡意。防止睡眠，速度+2。' },
      c3_wind_boots:  { name: '疾风靴',   price: 2500, type: 'accessory', spd: 5, desc: '鞋底轻得像踩着风。速度+5。' },
      c3_sage_ring:   { name: '贤者指环', price: 2800, type: 'accessory', mag: 8, desc: '刻着古老星文的指环。魔力+8。' },
    }
  ),

  // ==================================================================
  // 敌人（STORY 5.7；HP 600~1300，exp 300~450，gold 150~250）
  // ==================================================================
  enemies: {
    // 海上（Lv16~18）
    c3_seaeel:      { name: '浪鳗',     sprite: 'e_seaeel',      hp: 650,  mp: 0, atk: 58, def: 32, mag: 30, mdf: 26, spd: 15,
                      exp: 300, gold: 150, drops: [['c2_mat_scale', 0.3]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['c3_eel_coil', 1]] },
    c3_reefcrab:    { name: '礁壳蟹',   sprite: 'e_reefcrab',    hp: 780,  mp: 0, atk: 56, def: 62, mag: 20, mdf: 24, spd: 8,
                      exp: 330, gold: 170, drops: [['c3_mat_copper', 0.2]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['c3_pincer', 1]] },
    // 赤砂荒原（Lv17~20）
    c3_sandfin:     { name: '沙鳍鱼',   sprite: 'e_sandfin',     hp: 820,  mp: 0, atk: 64, def: 38, mag: 25, mdf: 28, spd: 16,
                      exp: 340, gold: 170, drops: [['hi_herb', 0.2]], weak: ['ice'], resist: [], skills: [['attack', 3], ['c3_sand_dive', 1]] },
    c3_scorpion:    { name: '赤尾蝎',   sprite: 'e_scorpion',    hp: 760,  mp: 0, atk: 62, def: 44, mag: 30, mdf: 30, spd: 13,
                      exp: 350, gold: 180, drops: [['c3_mat_sting', 0.3]], weak: ['ice'], resist: [], skills: [['attack', 2], ['c3_tail_sting', 1]] },
    c3_mirage:      { name: '蜃影',     sprite: 'e_mirage',      hp: 640,  mp: 0, atk: 42, def: 160, mag: 54, mdf: 16, spd: 14,
                      exp: 380, gold: 190, drops: [['c3_mat_pearl', 0.25]], weak: ['holy'], resist: [], immune: ['poison'], skills: [['attack', 2], ['c3_lull', 2]] },
    // 神殿（Lv20~23）
    c3_sandsoldier: { name: '砂岩兵俑', sprite: 'e_sandsoldier', hp: 1300, mp: 0, atk: 70, def: 52, mag: 20, mdf: 34, spd: 9,
                      exp: 440, gold: 230, drops: [['c3_mat_copper', 0.3]], weak: ['thunder', 'ice'], resist: [], immune: ['poison'], skills: [['attack', 2], ['c3_sweep', 1]] },
    c3_greyrobe:    { name: '灰衣信徒', sprite: 'e_greyrobe',    hp: 1000, mp: 0, atk: 52, def: 42, mag: 64, mdf: 48, spd: 13,
                      exp: 420, gold: 240, drops: [['voice_leaf', 0.2], ['mint_drop', 0.2]], weak: [], resist: ['dark'], skills: [['attack', 1], ['c3_grey_candle', 2], ['c3_hush_word', 1]] },
    // 剧情战：灰衣执事（与两名信徒一起，约 Lv22）
    c3_greydeacon:  { name: '灰衣执事', sprite: 'e_greyrobe',    hp: 2600, mp: 0, atk: 60, def: 48, mag: 72, mdf: 55, spd: 14,
                      exp: 900, gold: 500, drops: [['ether_drop', 0.5]], weak: [], resist: ['dark'], skills: [['attack', 1], ['c3_grey_candle', 2], ['c3_hush_word', 1], ['c3_ash_hymn', 1]] },
    // Boss：蜃砂之母（STORY 5.6）
    c3_mirage_boss: { name: '蜃砂之母', sprite: 'boss_mirage',   hp: 15000, mp: 0, atk: 80, def: 60, mag: 78, mdf: 50, spd: 16,
                      exp: 6000, gold: 3000, drops: [], weak: ['ice'], resist: ['fire', 'thunder'], immune: ['poison', 'sleep'], boss: true,
                      skills: [['attack', 2], ['c3_dream_haze', 2], ['c3_sand_coil', 2], ['c3_quicksand', 1], ['c3_heat_wave', 2]] },
    c3_mirage_twin: { name: '蜃影分身', sprite: 'e_mirage',      hp: 1200, mp: 0, atk: 42, def: 150, mag: 50, mdf: 20, spd: 10,
                      exp: 400, gold: 0, drops: [], weak: ['holy'], resist: [], immune: ['poison'], skills: [['attack', 1], ['c3_twin_lull', 1]] },
  },

  // ==================================================================
  // 敌群（单人全额经验：海上 ~600~1000，荒原 ~700~1100，神殿 ~900~1300）
  // ==================================================================
  groups: {
    // 海上（world.seaEncounter 引用，第二章负责人放置）
    c3_g_sea1: { enemies: ['c3_seaeel', 'c3_seaeel'], bg: 'sea' },
    c3_g_sea2: { enemies: ['c3_reefcrab', 'c3_seaeel'], bg: 'sea' },
    c3_g_sea3: { enemies: ['c3_seaeel', 'c3_reefcrab', 'c3_seaeel'], bg: 'sea' },
    // 赤砂荒原
    c3_g_des1: { enemies: ['c3_sandfin', 'c3_sandfin'], bg: 'desert' },
    c3_g_des2: { enemies: ['c3_scorpion', 'c3_sandfin'], bg: 'desert' },
    c3_g_des3: { enemies: ['c3_mirage', 'c3_scorpion'], bg: 'desert' },
    c3_g_des4: { enemies: ['c3_scorpion', 'c3_mirage', 'c3_scorpion'], bg: 'desert' },
    // 神殿 1F
    c3_g_t1_1: { enemies: ['c3_sandsoldier', 'c3_scorpion'], bg: 'ruins' },
    c3_g_t1_2: { enemies: ['c3_mirage', 'c3_mirage'], bg: 'ruins' },
    c3_g_t1_3: { enemies: ['c3_sandsoldier', 'c3_mirage'], bg: 'ruins' },
    c3_g_t1_4: { enemies: ['c3_scorpion', 'c3_mirage', 'c3_scorpion'], bg: 'ruins' },
    // 神殿 B1
    c3_g_t2_1: { enemies: ['c3_greyrobe', 'c3_sandsoldier'], bg: 'ruins' },
    c3_g_t2_2: { enemies: ['c3_mirage', 'c3_greyrobe', 'c3_mirage'], bg: 'ruins' },
    c3_g_t2_3: { enemies: ['c3_sandsoldier', 'c3_sandsoldier'], bg: 'ruins' },
    c3_g_t2_4: { enemies: ['c3_greyrobe', 'c3_scorpion', 'c3_greyrobe'], bg: 'ruins' },
    // 剧情战 / Boss
    c3_g_cultists: { enemies: ['c3_greyrobe', 'c3_greydeacon', 'c3_greyrobe'], bg: 'ruins', bgm: 'tension' },
    c3_g_boss:     { enemies: ['c3_mirage_twin', 'c3_mirage_boss', 'c3_mirage_twin'], bg: 'boss', bgm: 'boss2' },
  },

  shops: {
    c3_items: ['hi_herb', 'ether_drop', 'antidote', 'voice_leaf', 'mint_drop', 'revive_feather', 'repel_incense', 'tome_hush'],
    c3_arms: ['c3_sunsand_sword', 'c3_copper_scale', 'c3_silk_vestment', 'c3_studded_plate', 'c3_mirage_wand', 'c3_sand_cloak', 'c3_wind_boots', 'c3_sage_ring'],
  },

  speakers: {
    desert_elder: { name: '萨迪娅长老' },
    caravan:      { name: '塔希尔' },
    c3_captain:   { name: '杜朗港务长' },
    c3_greyrobe:  { name: '灰衣布道者' },
    c3_deacon:    { name: '灰衣执事' },
    c3_man:       { name: '绿洲男子' },
    c3_woman:     { name: '绿洲女子' },
    c3_traveler:  { name: '旅人' },
    c3_smith:     { name: '武器商' },
    c3_scholar:   { name: '隐居学者' },
    c3_mirage:    { name: '蜃砂之母' },
  },

  quests: {
    c3_q_camelbell: { name: '失落的驼铃', giver: '塔希尔商队长', desc: '头驼「老琥珀」的铜铃丢在了赤砂荒原西侧的沙岩迷阵里。', start: 'c3_q_camelbell_on', done: 'c3_q_camelbell_done', reward: '醒梦铃、500 金' },
    c3_q_letter:    { name: '沙中信笺', giver: '艾琳', desc: '把赛弗林导师的信交给住在绿洲城西小屋的老学者。', start: 'c3_q_letter_on', done: 'c3_q_letter_done', reward: '魔导书·雷网' },
  },

  recipes: {
    c3_r_storm_axe:   { result: 'c3_storm_axe', materials: { c3_mat_copper: 4, c3_mat_sting: 2 }, gold: 900 },
    c3_r_waking_bell: { result: 'c3_waking_bell', materials: { c3_mat_pearl: 2, c3_mat_copper: 2 }, gold: 800 },
  },
};
