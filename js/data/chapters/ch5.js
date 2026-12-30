// 《晨灯物语》第五章「万灯」（最终章）
// 依据 docs/STORY.md 第 7 节、第 8 节、第 10 节；格式见 docs/DATA_SPEC.md + docs/ENGINE_V2.md。
//
// 流程：
//   c5_start（home → world）→ 星冠城 c5_castle（营地、支线）→ 正殿 c5_castle_in（告示）
//   → 灯冠塔下层 c5_tower1（星位校准）→ 顶层 c5_tower2（天穹颂石碑、首座维斯塔）
//   → 渊喉上层 c5_abyss1（冷却阀）→ 中层 c5_abyss2（万灯星图、归途星光、存档点）
//   → 【不可回头】星心之间 c5_abyss3（存档点 → 堕星·灰冕 → 洛温施放全回复 → 渊喉之主）
//   → 万灯仪式 → 洛温之死 → 晨风村尾声 → end_game
//
// 不可回头的实现：
//   · 塔顶「渊喉之门」是 trigger + 确认选项，单向下到 c5_abyss1（渊喉内没有向上的出口）。
//   · c5_abyss2 有一道「归途星光」（单向回营地，hideIf c5_heart_entered），
//     回营地后再走渊喉之门，若已读过最后的石碑（c5_truth3）会直接送到中层。
//   · c5_abyss2 → c5_abyss3 的「星心之门」是最终的单向入口：门前有存档点，确认选项里写明无法回头。
//   · 堕星·灰冕战后用一次同图 warp 触发自动存档（c5_fallen_down 已设置），
//     输给渊喉之主后读档不必重打灰冕；重试时由洛温再全回复一次。
//
// 数值（STORY 8.1，单人全额经验）：Lv32→40 需 154700 经验。
//   杂兵 HP 2000~4200，exp 750~1100（星骸龙 2400），每场约 1800~2800；
//   塔 ~12 场、渊喉上层 ~12 场、中层 ~14 场，加上首座 15000 与终局 40000，合计约 Lv40。
//   Boss HP 按 STORY：维斯塔 30000（+骑士 2×2400）/ 堕星 40000 / 渊喉之主 60000 + 2×9000。
//   Boss 技能威力按队伍 Lv35~40、终局装备反推：群体魔法约打掉脆皮 45~60% HP，
//   单体重击约 75~85%，不会一击秒杀满血角色（STORY 原值会秒杀，已下调并在注释标明）。
//   新增 c5_star_ether（星辉露，MP+120）：终局 Boss 血量很厚，给 MP 续航的手段。

// ---------------------------------------------------------------------------
// 灰化市民（支线「灰色的城」）：6 尊，脚本批量生成
// ---------------------------------------------------------------------------
const CITIZENS = [
  { x: 5, y: 7, look: '一个灰化的市民，\n仰着头，像是在看路灯。', thanks: '……灯呢？\n我刚刚还在等它亮起来……' },
  { x: 10, y: 9, look: '一位灰化的母亲，\n把孩子紧紧护在怀里。', thanks: '孩子……孩子没事吧？\n……谢谢，谢谢你们！' },
  { x: 20, y: 7, look: '一个灰化的面包师，\n手里还托着一盘面包。', thanks: '面包……全成灰了。\n算了，人还在就好。' },
  { x: 25, y: 9, look: '一位灰化的老学者，\n手里攥着一卷书。', thanks: '老夫……还以为再也\n看不见字了。' },
  { x: 21, y: 20, look: '一个灰化的少年，\n保持着奔跑的姿势。', thanks: '我、我要去告诉大家——\n骑士团没有丢下我们！' },
  { x: 26, y: 17, look: '一个灰化的守城兵，\n长枪还握在手里。', thanks: '……我睡了多久？\n营地在哪，我去报到。' },
];

const citizenEvents = CITIZENS.map((c, i) => ({
  id: 'c5_cit' + (i + 1), type: 'block', x: c.x, y: c.y, sprite: 'stone_person', script: 'c5_cit_' + (i + 1), hideIf: 'c5_citizen_' + (i + 1),
}));
const citizenScripts = {};
CITIZENS.forEach((c, i) => {
  const n = i + 1;
  citizenScripts['c5_cit_' + n] = [
    ['ifnot', 'c5_q_stone_on', 'c5_cit_look_' + n],
    ['say', 'mira', '……解石祷。'],
    ['se', 'holy'],
    ['flash', '#c8e0ff'],
    ['wait', 20],
    ['say', 'sys', '灰白的石壳一片片剥落，\n下面露出了有温度的皮肤。'],
    ['set', 'c5_citizen_' + n],
    ['say', 'c5_citizen', c.thanks],
    ['say', 'sys', '市民朝营地的方向跑去了。'],
  ];
  citizenScripts['c5_cit_look_' + n] = [['say', 'sys', c.look]];
});

// ---------------------------------------------------------------------------
module.exports = {
  // =========================================================================
  // 地图
  // =========================================================================
  maps: {
    // ---------------- 星冠城（含反抗营地） ----------------
    c5_castle: {
      name: '星冠城',
      bgm: 'capital',
      encounter: null,
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 0
        'WgggggggWWWWWWWWWWWWWWWgggggggW', // 1
        'WgggHgggWWWWWWWWWWWWWWWgggHgggW', // 2
        'WgggggggWWWWWWWWWWWWWWWgggggggW', // 3
        'WggggggPWWWWWWWdWWWWWWWPggggggW', // 4
        'WgggggggggggggEEEgggggggRgggggW', // 5
        'WggHggggggggggEEEggggggggggHggW', // 6
        'WggggggggggggLEEELggggggggggggW', // 7
        'WgggggggggggggEEEgggggggggggggW', // 8
        'WgggggRgggggggEEEgggggggggggggW', // 9
        'WgggggggggggggEEEgggggggggggggW', // 10
        'WggggggggggggLEEELggggggggggggW', // 11
        'WffffffffffgggEEEgggggggggggggW', // 12
        'WXX:::::xxfgggEEEgggrrrrrrrgggW', // 13
        'W:::::::::fgggEEEgggrrrrrrrgggW', // 14
        'W:::::::::fggLEEELggwnwwwnwgggW', // 15
        'W::::::::::gggEEEgggggggggggggW', // 16
        'W::::::::::gggEEEgggggggggggggW', // 17
        'W:::::::::fgggEEEgggggRgggggggW', // 18
        'W:::::::::fggLEEELggggggggggggW', // 19
        'W:::::::::fgggEEEggggggggggRggW', // 20
        'W::::::::XfgggEEEgggggggggggggW', // 21
        'WX:::::::xfgggEEEgggggggggggggW', // 22
        'WWWWWWWWWWWWWWEEEWWWWWWWWWWWWWW', // 23
      ],
      events: [
        // 出入口（大地图落点见 STORY 10.3：(30,23)）
        { id: 'c5_gate_a', type: 'warp', x: 14, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_gate_b', type: 'warp', x: 15, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_gate_c', type: 'warp', x: 16, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_to_hall', type: 'warp', x: 15, y: 4, to: 'c5_castle_in', tx: 6, ty: 12, dir: 'up' },
        // 反抗营地
        { id: 'c5_serin', type: 'npc', x: 5, y: 14, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_serin_talk' },
        { id: 'c5_holm', type: 'npc', x: 2, y: 16, sprite: 'elder', dir: 'right', move: 'still', script: 'c5_holm_talk' },
        { id: 'c5_merchant', type: 'npc', x: 8, y: 15, sprite: 'merchant', dir: 'left', move: 'still', script: 'c5_merchant' },
        { id: 'c5_medic', type: 'npc', x: 2, y: 19, sprite: 'nun', dir: 'right', move: 'still', script: 'c5_medic' },
        { id: 'c5_tobin', type: 'npc', x: 7, y: 20, sprite: 'apprentice', dir: 'down', move: 'still', script: 'c5_tobin_talk' },
        { id: 'c5_anvil', type: 'block', x: 8, y: 20, sprite: 'anvil', script: 'c5_anvil' },
        { id: 'c5_campfire', type: 'block', x: 5, y: 17, sprite: 'campfire', script: 'c5_campfire' },
        { id: 'c5_save_camp', type: 'save', x: 4, y: 21 },
        { id: 'c5_knight_a', type: 'npc', x: 1, y: 20, sprite: 'knight', dir: 'right', move: 'still', script: 'c5_knight_a' },
        { id: 'c5_knight_b', type: 'npc', x: 12, y: 22, sprite: 'knight', dir: 'up', move: 'still', script: 'c5_knight_b' },
        // 城内
        { id: 'c5_lamp_s1', type: 'sign', x: 13, y: 11, script: 'c5_lamp_sign' },
        { id: 'c5_lamp_s2', type: 'sign', x: 17, y: 19, script: 'c5_lamp_sign' },
        { id: 'c5_statue_s', type: 'sign', x: 26, y: 2, script: 'c5_statue_sign' },
        { id: 'c5_house_s', type: 'sign', x: 21, y: 15, script: 'c5_house_sign' },
        { id: 'c5_chest_castle', type: 'chest', x: 29, y: 1, item: 'c5_elixir', qty: 2 },
      ].concat(citizenEvents),
    },

    // ---------------- 灯冠院正殿 ----------------
    c5_castle_in: {
      name: '灯冠院正殿',
      bgm: 'capital',
      encounter: null,
      tiles: [
        'WWWWWWWWWWWWW', // 0
        'WkkkkWdWkkkkW', // 1
        'WEEEEPtPEEEEW', // 2
        'WhEEEEtEEEEhW', // 3
        'WEEEEEtEEEEEW', // 4
        'WXXEEEtEEEXXW', // 5
        'WEEEEEtEEEEEW', // 6
        'WXXEEEtEEEXXW', // 7
        'WEEEEEtEEEEEW', // 8
        'WHEEEEtEEEEHW', // 9
        'WEEEEEtEEEEEW', // 10
        'WWWWWEtEWWWWW', // 11
        'WWWWWEtEWWWWW', // 12
        'WWWWWWdWWWWWW', // 13
      ],
      events: [
        { id: 'c5_hall_out', type: 'warp', x: 6, y: 13, to: 'c5_castle', tx: 15, ty: 5, dir: 'down' },
        { id: 'c5_hall_up', type: 'warp', x: 6, y: 1, to: 'c5_tower1', tx: 9, ty: 12, dir: 'up' },
        { id: 'c5_hall_t1', type: 'trigger', x: 5, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_hall_t2', type: 'trigger', x: 6, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_hall_t3', type: 'trigger', x: 7, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_decree_s', type: 'sign', x: 7, y: 2, script: 'c5_decree_sign' },
        { id: 'c5_altar_s', type: 'sign', x: 1, y: 3, script: 'c5_altar_sign' },
        { id: 'c5_acolyte', type: 'npc', x: 3, y: 8, sprite: 'nun', dir: 'right', move: 'still', script: 'c5_acolyte' },
        { id: 'c5_chest_hall', type: 'chest', x: 11, y: 10, item: 'c5_star_ether', qty: 1 },
      ],
    },

    // ---------------- 灯冠塔 下层（星位校准） ----------------
    // 解法：O1 先向右推 1 格再向上推 5 格到 P1；O2 向上推 6 格到 P2（途中经过假板 PX，
    //       停在 PX 上时右侧走道会被闸门封住，推过去闸门就会打开）；O3 先向左推 1 格再向上推 6 格到 P3。
    c5_tower1: {
      name: '灯冠塔 下层',
      bgm: 'tower',
      dark: false,
      encounter: { steps: 26, groups: ['c5_g_tower1', 'c5_g_tower2', 'c5_g_tower3'] },
      tiles: [
        'jjjjjjjjjjjjjjjjjjj', // 0
        'j<jjjjjjjjjjjjjjjjj', // 1
        'jJjjjjjjjjjjjjjjjjj', // 2
        'jJjjjjMMjjjMjjjjjjj', // 3
        'jJJJJJJJJJJJjJJJJJj', // 4
        'jJJJJJJJJJJJjJJJJJj', // 5
        'jJJJJJJJJJJJjJJJJJj', // 6
        'jJJJJJJJJJJJjJJJJJj', // 7
        'jJJJJJJJJJJJjJJJJJj', // 8
        'jJJJJJJJJJJJJJJJJJj', // 9
        'jJJJJJJJJJJJjJJJJJj', // 10
        'jJJJJJJJtttJjJJJJkj', // 11
        'jHJJJJJJHtHHjJJJJkj', // 12
        'jjjjjjjjjdjjjjjjjjj', // 13
      ],
      events: [
        { id: 'c5_t1_down', type: 'warp', x: 9, y: 13, to: 'c5_castle_in', tx: 6, ty: 2, dir: 'down' },
        { id: 'c5_t1_up', type: 'warp', x: 1, y: 1, to: 'c5_tower2', tx: 8, ty: 12, dir: 'up' },
        { id: 'c5_t1_tip', type: 'trigger', x: 9, y: 11, script: 'c5_tower_tip', once: true },
        // 巨石护栏：巨石不能被推上 trigger。巨石设了 fixedIf，解开后会一直停在最后的位置，
        // 用这两格空 trigger 防止它们被推进出口走廊 (1,4)→(1,3) 或右侧通道口 (12,9) 而永久堵路。
        // 南门 (9,12) 两侧改成石像，(9,11) 本身就是 trigger，巨石也堵不住南门。
        { id: 'c5_guard_exit', type: 'trigger', x: 1, y: 4, script: 'c5_noop' },
        { id: 'c5_guard_mid', type: 'trigger', x: 12, y: 9, script: 'c5_noop' },
        { id: 'c5_o1', type: 'boulder', x: 3, y: 9, fixedIf: 'c5_star_aligned' },
        { id: 'c5_o2', type: 'boulder', x: 9, y: 10, fixedIf: 'c5_star_aligned' },
        { id: 'c5_o3', type: 'boulder', x: 16, y: 10, fixedIf: 'c5_star_aligned' },
        { id: 'c5_p1', type: 'plate', x: 4, y: 4, flag: 'c5_s1', latch: true, script: 'c5_check_stars' },
        { id: 'c5_p2', type: 'plate', x: 9, y: 4, flag: 'c5_s2', latch: true, script: 'c5_check_stars' },
        { id: 'c5_p3', type: 'plate', x: 15, y: 4, flag: 'c5_s3', latch: true, script: 'c5_check_stars' },
        { id: 'c5_px', type: 'plate', x: 9, y: 7, flag: 'c5_trap', script: 'c5_trap_first' },
        { id: 'c5_trap_gate', type: 'block', x: 12, y: 9, sprite: 'gate', showIf: 'c5_trap', script: 'c5_trap_gate_msg' },
        { id: 'c5_exit_gate', type: 'block', x: 1, y: 3, sprite: 'gate', hideIf: 'c5_star_aligned', script: 'c5_exit_gate_msg' },
        { id: 'c5_mural_a', type: 'sign', x: 6, y: 3, script: 'c5_mural_stars' },
        { id: 'c5_mural_b', type: 'sign', x: 11, y: 3, script: 'c5_mural_crack' },
        { id: 'c5_chest_starfire', type: 'chest', x: 13, y: 12, item: 'tome_starfire', qty: 1 },
        { id: 'c5_chest_t1', type: 'chest', x: 13, y: 4, item: 'c5_star_ether', qty: 2 },
      ],
    },

    // ---------------- 灯冠塔 顶层·圣灯台 ----------------
    c5_tower2: {
      name: '灯冠塔 顶层·圣灯台',
      bgm: 'tower',
      encounter: null,
      tiles: [
        'jjjjjjjjjjjjjjjjj', // 0
        'jjjjjjjjhjjjjjjjj', // 1
        'jjjjjjjPDPjjjjjjj', // 2
        'jJJJJJJJtJJJJJJJj', // 3
        'jJPJJJJJtJJJJJPJj', // 4
        'jJJJJJJJtJJJJJJJj', // 5
        'jJJJJJJJtJJJJJJJj', // 6
        'jJPJJJJJtJJJJJPJj', // 7
        'jJJJJJJJtJJJJJJJj', // 8
        'jJJJJJJJtJJJJJJJj', // 9
        'jJPJJJJJtJJJJJPJj', // 10
        'jJJJJJJJtJJJJJJJj', // 11
        'jjjjjjjJtJjjjjjjj', // 12
        'jjjjjjjj>jjjjjjjj', // 13
      ],
      events: [
        { id: 'c5_t2_down', type: 'warp', x: 8, y: 13, to: 'c5_tower1', tx: 1, ty: 2, dir: 'down' },
        { id: 'c5_t2_enter', type: 'trigger', x: 8, y: 11, script: 'c5_tower2_enter', once: true },
        { id: 'c5_stele_heaven', type: 'stele', x: 1, y: 5, skill: 'heaven_hymn', hero: 'mira' },
        { id: 'c5_save_t2', type: 'save', x: 14, y: 11 },
        { id: 'c5_chest_t2', type: 'chest', x: 15, y: 3, item: 'revive_feather', qty: 3 },
        { id: 'c5_vesta', type: 'npc', x: 8, y: 4, sprite: 'high_keeper', dir: 'down', move: 'still', script: 'c5_vesta_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_guard_l', type: 'npc', x: 7, y: 5, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_guard_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_guard_r', type: 'npc', x: 9, y: 5, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_guard_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_serin_t2', type: 'npc', x: 10, y: 3, sprite: 'knight', dir: 'left', move: 'still', script: 'c5_serin_t2', showIf: 'c5_vesta_down' },
        { id: 'c5_seal', type: 'block', x: 8, y: 2, sprite: 'seal', hideIf: 'c5_abyss_open', script: 'c5_seal_msg' },
        { id: 'c5_abyss_gate', type: 'trigger', x: 8, y: 2, showIf: 'c5_abyss_open', script: 'c5_abyss_gate' },
      ],
    },

    // ---------------- 渊喉 上层·灰烬裂谷（冷却阀） ----------------
    // V1：熔岩带 (7,13)(8,13) → 灰烬，通往 V2 所在的区域 B。
    // V2：熔岩带 (12,9)(12,10) → 灰烬，通往下层楼梯所在的区域 C。
    // V3（陷阱，可选，旁边有诱饵宝箱）：把 (7,13)(8,13) 变回熔岩，同时打开 (18,15)，
    //     走南侧长走廊仍可回到存档点，不会卡死。
    c5_abyss1: {
      name: '渊喉 上层·灰烬裂谷',
      bgm: 'abyss',
      dark: true,
      encounter: { steps: 22, groups: ['c5_g_abyss1_1', 'c5_g_abyss1_2', 'c5_g_abyss1_3'] },
      tiles: [
        '########################', // 0
        '#########ggggggggggggg##', // 1
        '#########ggggggggggg>g##', // 2
        '#########ggggggggggggg##', // 3
        '#########ggRgggqqggggg##', // 4
        '#########ggggggqqggggg##', // 5
        '#########ggggggggggggg##', // 6
        '#########gggggggggRggg##', // 7
        '#########ggggggggggggg##', // 8
        '#########qqqqqqqqqqqqq##', // 9
        '#########qqqqqqqqqqqqq##', // 10
        '#Rgggggqqggggggggg######', // 11
        '#ggggggqqggggggggg######', // 12
        '#ggggggqqggggRggggg#####', // 13
        '#ggggggqqgggggggggg#####', // 14
        '#ggggggqqgggggggggq#####', // 15
        '##g#######g#######g#####', // 16
        '##ggggggggggggggggg#####', // 17
        '########################', // 18
      ],
      events: [
        { id: 'c5_a1_down', type: 'warp', x: 20, y: 2, to: 'c5_abyss2', tx: 2, ty: 2, dir: 'down' },
        { id: 'c5_save_a1', type: 'save', x: 2, y: 12 },
        { id: 'c5_v1', type: 'switch', x: 5, y: 11, flag: 'c5_v1', script: 'c5_valve1' },
        { id: 'c5_v2', type: 'switch', x: 16, y: 11, flag: 'c5_v2', script: 'c5_valve2' },
        { id: 'c5_v3', type: 'switch', x: 17, y: 15, flag: 'c5_v3', script: 'c5_valve3' },
        { id: 'c5_chest_a1_bait', type: 'chest', x: 16, y: 15, item: 'c5_star_ether', qty: 2 },
        { id: 'c5_chest_a1_iron', type: 'chest', x: 10, y: 16, item: 'c5_mat_coreiron', qty: 2 },
        { id: 'c5_chest_a1_c', type: 'chest', x: 10, y: 2, item: 'c5_elixir', qty: 1 },
        { id: 'c5_ash_ambush', type: 'trigger', x: 12, y: 8, script: 'c5_ash_ambush', once: true },
        { id: 'c5_crack_s', type: 'sign', x: 1, y: 11, script: 'c5_crack_sign' },
      ],
    },

    // ---------------- 渊喉 中层·星骸回廊（最后的石碑） ----------------
    c5_abyss2: {
      name: '渊喉 中层·星骸回廊',
      bgm: 'abyss',
      dark: true,
      encounter: { steps: 22, groups: ['c5_g_abyss2_1', 'c5_g_abyss2_1', 'c5_g_abyss2_2', 'c5_g_abyss2_3', 'c5_g_abyss2_3', 'c5_g_abyss2_4'] },
      tiles: [
        '##########################', // 0
        '##<#######################', // 1
        '#EEEEEEP############PEEEE#', // 2
        '#EEEEEEE#MMMMMMMMMM#EEEEE#', // 3
        '#EEEEEEEEEEEEEEEEEEEEEEEE#', // 4
        '#EEEEEEEEEEEEEEEqqEEEEEEE#', // 5
        '#EEEqqEEEEEEEEEEEEEEEEEEE#', // 6
        '#EEEqqEEEEEEEEEEEEEEEEEEE#', // 7
        '#EEEEEEEEEEEEEEEEEEEEEEEE#', // 8
        '#PEEEEEEEEqqEEEEEEEEEEEEE#', // 9
        '#EEEEEEEEEEEEEEEEEEEEEEEP#', // 10
        '#EEEEEEE############DDDDD#', // 11
        '#EEEEEEE############DDDDD#', // 12
        '#EEEEEEE############DDDDZ#', // 13
        '######################Z###', // 14
        '##########################', // 15
      ],
      events: [
        { id: 'c5_a2_up', type: 'warp', x: 2, y: 1, to: 'c5_abyss1', tx: 20, ty: 3, dir: 'down' },
        { id: 'c5_a2_enter', type: 'trigger', x: 2, y: 3, script: 'c5_abyss2_enter', once: true },
        { id: 'c5_mural_c', type: 'sign', x: 11, y: 3, script: 'c5_mural_net' },
        { id: 'c5_mural_d', type: 'sign', x: 16, y: 3, script: 'c5_mural_cut' },
        { id: 'c5_last_stele', type: 'block', x: 22, y: 3, sprite: 'stele', script: 'c5_last_stele' },
        { id: 'c5_chest_aether', type: 'chest', x: 1, y: 13, item: 'tome_aether', qty: 1 },
        { id: 'c5_chest_a2_dust', type: 'chest', x: 24, y: 2, item: 'c5_mat_stardust', qty: 2 },
        { id: 'c5_chest_a2_e', type: 'chest', x: 8, y: 10, item: 'c5_star_ether', qty: 2 },
        { id: 'c5_save_a2', type: 'save', x: 20, y: 12 },
        { id: 'c5_heart_seal', type: 'block', x: 22, y: 13, sprite: 'seal', hideIf: 'c5_truth3', script: 'c5_heart_seal_msg' },
        { id: 'c5_heart_gate', type: 'trigger', x: 22, y: 14, showIf: 'c5_truth3', script: 'c5_heart_gate' },
        { id: 'c5_return_light', type: 'trigger', x: 24, y: 13, hideIf: 'c5_heart_entered', script: 'c5_return_light' },
      ],
    },

    // ---------------- 星心之间 ----------------
    c5_abyss3: {
      name: '星心之间',
      bgm: 'abyss',
      dark: false, // 星心自己会发光
      encounter: null,
      tiles: [
        '                 ', // 0
        '     JJJJJJJ     ', // 1
        '     JJJhJJJ     ', // 2
        '     JZZZZZJ     ', // 3
        '     JZZZZZJ     ', // 4
        '     JZZZZZJ     ', // 5
        '       ZZZ       ', // 6
        '       ZZZ       ', // 7
        '       ZZZ       ', // 8
        '       ZZZ       ', // 9
        '     ZZZZZZZ     ', // 10
        '     ZZZZZZZ     ', // 11
        '     ZZZZZZZ     ', // 12
        '     ZZZZZZZ     ', // 13
        '                 ', // 14
      ],
      events: [
        { id: 'c5_save_a3', type: 'save', x: 6, y: 12 },
        { id: 'c5_lowen', type: 'npc', x: 8, y: 4, sprite: 'lowen', dir: 'up', move: 'still', script: 'c5_heart_scene', hideIf: 'c5_done' },
        { id: 'c5_heart_t1', type: 'trigger', x: 7, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_t2', type: 'trigger', x: 8, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_t3', type: 'trigger', x: 9, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_s', type: 'sign', x: 8, y: 2, script: 'c5_heart_sign' },
      ],
    },
  },

  // =========================================================================
  // 脚本
  // =========================================================================
  scripts: Object.assign({
    c5_noop: [],

    // ---------------- C5-1 开场 ----------------
    c5_start: [
      ['chapter', 5, '万灯'],
      ['warp', 'home', 6, 5, 'up'],
      ['say', 'sys', '晨鸥号回到潮鸣港之后，\n众人短暂地回了一趟晨风村。'],
      ['say', 'keeper', '……坐吧。都坐。\n有些话，我欠了你二十年。'],
      ['say', 'keeper', '灯冠院来带走洛温那天，\n我没拦。'],
      ['say', 'keeper', '灯契的律法写着，守灯人的孩子\n被选中是荣耀……我不敢拦。'],
      ['say', 'keeper', '后来我收养了你，\n从不让你靠近星冠城。'],
      ['say', 'keeper', '……我怕。\n怕再看着一个孩子被带走。'],
      ['say', 'silas', '老爹。'],
      ['say', 'silas', '我会把哥哥带回来。'],
      ['say', 'keeper', '……别学我。'],
      ['say', 'keeper', '别让他一个人。'],
      ['say', 'mira', '格林爷爷，我们四个人一起去。\n回来的时候，是五个人。'],
      ['say', 'bran', '……格林。那顶冠，是我打的。\n这笔账，我自己去还。'],
      ['say', 'keeper', '布兰师傅。账不在你身上。\n……替我看着这几个孩子就好。'],
      ['say', 'eileen', '中央山口的灰雾昨夜散了。\n按距离算，步行两天就到星冠城。'],
      ['set', 'c5_started'],
      ['set', 'c5_pass_open'],
      ['ship', 'world', 48, 44],
      ['warp', 'world', 30, 31, 'up'],
      ['say', 'sys', '高原上的天空，下着灰。'],
      ['notice', '中央山口的灰雾散去了。\n向北前往星冠城。'],
    ],

    // world 上星冠城图标 (30,22) 的入口 trigger 调用
    c5_enter_capital: [
      ['ifnot', 'c5_started', 'c5_capital_closed'],
      ['warp', 'c5_castle', 15, 22, 'up'],
      ['ifnot', 'c5_camp', 'c5_arrive'],
    ],
    c5_capital_closed: [
      ['say', 'sys', '灰雾太浓，看不清前方的路。'],
    ],

    // ---------------- C5-2 灰都与营地 ----------------
    c5_arrive: [
      ['say', 'sys', '星冠城——灯冠院的圣都。\n灰烬像雪一样，落个不停。'],
      ['say', 'eileen', '街上那些……是人。\n全都是灰化了的人。'],
      ['say', 'mira', '还有温度……他们还活着。'],
      ['say', 'knight', '站住！\n……你们不是灯冠院的人。'],
      ['say', 'knight', '我是灯卫骑士团长赛琳。\n——前团长。我拒绝了首座的命令。'],
      ['say', 'knight', '三天前，一个戴铁冠的人\n独自走进了城下的渊喉。'],
      ['say', 'silas', '洛温……！'],
      ['say', 'knight', '你们认识他？\n他走过的地方，灰病就退了一点。'],
      ['say', 'knight', '首座维斯塔封锁了灯冠塔。\n塔顶的圣灯台，是打开渊喉之门的地方。'],
      ['say', 'knight', '而且他颁了新令——\n要再选二十名灯童。'],
      ['say', 'bran', '……跟那小子说的一样。'],
      ['say', 'knight', '营地在城门西侧，补给不多，\n但能睡个安稳觉。'],
      ['say', 'knight', '要进塔，先从北边的正殿穿过去。\n准备好了再走。'],
      ['set', 'c5_camp'],
      ['notice', '反抗营地在城门西侧。\n灯冠院正殿在城北。'],
    ],

    c5_serin_talk: [
      ['if', 'c5_q_stone_done', 'c5_serin_after'],
      ['if', 'c5_q_stone_on', 'c5_serin_check'],
      ['say', 'knight', '城里的人不是死了，只是灰化了。\n可我们的随军修女解不开这么重的灰。'],
      ['say', 'knight', '你们的修女……米拉，对吧？\n能不能为他们祈祷一次？'],
      ['choice', '帮助灰化的市民吗？', [['交给我们', 'c5_serin_accept'], ['以后再说', null]]],
    ],
    c5_serin_accept: [
      ['set', 'c5_q_stone_on'],
      ['say', 'mira', '交给我。一个一个来。'],
      ['say', 'knight', '城里一共有六个人，\n灰得最重的那些，我们搬不动。'],
      ['notice', '接受委托「灰色的城」。\n调查城中六尊灰化的市民。'],
    ],
    c5_serin_check: [
      ['ifnot', 'c5_citizen_1', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_2', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_3', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_4', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_5', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_6', 'c5_serin_wait'],
      ['say', 'knight', '六个人，全都醒过来了。\n营地里现在吵得像集市。'],
      ['say', 'knight', '……我当了十年灯卫，\n头一次觉得自己守住了什么。'],
      ['say', 'knight', '这些拿着。是骑士团最后的家底了。'],
      ['item', 'c5_mana_pendant', 1],
      ['gold', 2000],
      ['item', 'clear_incense', 3],
      ['set', 'c5_q_stone_done'],
    ],
    c5_serin_wait: [
      ['say', 'knight', '还有灰化的人没醒过来。\n城里一共六个，拜托了。'],
    ],
    c5_serin_after: [
      ['if', 'c5_vesta_down', 'c5_serin_after2'],
      ['say', 'knight', '正殿后面就是灯冠塔。\n首座在塔顶，身边带着他的亲卫。'],
    ],
    c5_serin_after2: [
      ['say', 'knight', '首座已经关起来了。\n我的人守着塔顶，你们放心下去。'],
    ],

    c5_holm_talk: [
      ['if', 'c5_holm_met', 'c5_holm_again'],
      ['say', 'dean', '啊，你们总算来了……\n老夫坐了三天的船，骨头都散了。'],
      ['say', 'eileen', '霍尔姆院长？\n您不是说书院不会再派人送死吗。'],
      ['say', 'dean', '……是老夫说的。\n所以这一次，老夫自己来了。'],
      ['say', 'dean', '书院地库里藏着一页残图，\n三百年前就被列为禁书。'],
      ['say', 'dean', '是最初的星网原图。\n线条……和灯冠院的完全不一样。'],
      ['item', 'c5_net_page', 1],
      ['say', 'dean', '老夫胆小了一辈子。\n可总得有人站出来作证。'],
      ['set', 'c5_holm_met'],
    ],
    c5_holm_again: [
      ['say', 'dean', '那页残图上缺了一角。\n剩下的部分，也许在更深的地方。'],
    ],

    c5_merchant: [
      ['say', 'merchant', '打仗也得吃饭、也得穿甲。\n我从港口一路跟着骑士团过来的。'],
      ['choice', '要看点什么？', [['道具', 'c5_shop_items'], ['装备', 'c5_shop_arms'], ['不用了', null]]],
    ],
    c5_shop_items: [['shop', 'c5_items']],
    c5_shop_arms: [['shop', 'c5_arms']],

    c5_medic: [
      ['say', 'c5_medic', '帐篷里还有空铺位。\n营地的规矩，收一点灯油钱。'],
      ['inn', 250],
    ],

    c5_knight_a: [
      ['if', 'c5_vesta_down', 'c5_knight_a2'],
      ['say', 'c5_knight', '首座把塔封了，亲卫守在顶层。\n我们冲过一次，伤了一半的人。'],
    ],
    c5_knight_a2: [
      ['say', 'c5_knight', '团长说，等这一切结束，\n骑士团要改名叫「守灯团」。'],
    ],
    c5_knight_b: [
      ['say', 'c5_knight', '城门由我守着。\n要回大地图，从南门出去就行。'],
    ],

    c5_campfire: [
      ['if', 'c5_vesta_down', 'c5_campfire2'],
      ['say', 'sys', '篝火噼啪作响。\n四个人围着火坐了下来。'],
      ['say', 'eileen', '……塞拉斯。'],
      ['say', 'eileen', '你和他一样固执。\n可你从不一个人扛。'],
      ['say', 'eileen', '所以这次，我想赌你这边。'],
      ['say', 'silas', '不是赌。\n是我们四个一起。'],
      ['say', 'bran', '喂，汤要煮干了。'],
    ],
    c5_campfire2: [
      ['say', 'sys', '篝火还在烧。\n托宾往锅里多添了一把豆子。'],
      ['say', 'mira', '吃饱了再下去吧。\n……回来的时候，再一起吃。'],
    ],

    // ---------------- 支线：最后一锤 ----------------
    c5_tobin_talk: [
      ['if', 'c5_q_lastforge_done', 'c5_tobin_after'],
      ['if', 'c5_q_lastforge_on', 'c5_tobin_check'],
      ['say', 'apprentice', '师父！塞拉斯哥！\n我把铁砧扛到营地来了！'],
      ['say', 'apprentice', '师父……我们一起打一件\n真正该打的东西吧。'],
      ['say', 'bran', '……真正该打的东西？'],
      ['say', 'apprentice', '首座头上那顶七芒星冠，\n听说是用最好的星铁打的。'],
      ['say', 'apprentice', '要是能拿到它的残铁，\n我想跟师父一起，把它打成别的样子。'],
      ['say', 'bran', '哼。徒弟倒教起师父来了。\n——行，算我一个。'],
      ['set', 'c5_q_lastforge_on'],
      ['notice', '接受委托「最后一锤」。\n带回首座星冠的残铁。'],
    ],
    c5_tobin_check: [
      ['ifitem', 'c5_crown_iron', 1, 'c5_tobin_forge'],
      ['say', 'apprentice', '星冠残铁……首座就在塔顶。\n要锻造的话，调查铁砧就行！'],
    ],
    c5_tobin_forge: [
      ['say', 'apprentice', '就是它！星冠的残铁！'],
      ['item', 'c5_crown_iron', -1],
      ['say', 'sys', '布兰把残铁放上铁砧，\n托宾抡起了大锤。'],
      ['se', 'hit'],
      ['shake', 10],
      ['wait', 20],
      ['se', 'hit'],
      ['shake', 10],
      ['say', 'bran', '……二十二年前，我也是这样\n打出了那顶冠。'],
      ['say', 'bran', '手还是那双手。\n这回，总算是打对了东西。'],
      ['say', 'silas', '布兰。'],
      ['say', 'silas', '我的剑，也拜托你。\n用你的手……做点对的东西吧。'],
      ['say', 'bran', '……臭小子。'],
      ['say', 'bran', '星誓剑，包在我身上。\n素材凑齐了就拿来。'],
      ['learn', 'bran', 'thousand_fold'],
      ['set', 'c5_q_lastforge_done'],
    ],
    c5_tobin_after: [
      ['say', 'apprentice', '星誓剑、千锻斧、万灯徽……\n素材够了就来铁砧找师父！'],
    ],
    c5_anvil: [
      ['say', 'apprentice', '叮叮当当——要打什么？'],
      ['forge'],
      ['ifitem', 'c5_lamp_crest', 1, 'c5_tip_crest'],
    ],
    c5_tip_crest: [
      ['tip', '万灯徽可以防止所有状态异常。\n交给最容易被针对的同伴吧。'],
    ],

    // ---------------- 城内调查 ----------------
    c5_lamp_sign: [
      ['say', 'sys', '熄灭的路灯。\n灯罩里积满了灰。'],
    ],
    c5_statue_sign: [
      ['say', 'sys', '「初代首座像」\n底座上的名字被人凿掉了。'],
    ],
    c5_house_sign: [
      ['say', 'sys', '窗户里黑漆漆的。\n桌上还摆着没吃完的晚饭。'],
    ],

    // ---------------- C5-3 正殿告示 ----------------
    c5_decree_scene: [
      ['if', 'c5_decree', 'c5_noop'],
      ['say', 'sys', '正殿空荡荡的。\n柱子上贴着一张盖着金印的告示。'],
      ['say', 'sys', '「为续星心，征选灯童二十名。\n各地守灯人之子，不得隐匿。」'],
      ['say', 'sys', '「——灯冠院首座 维斯塔」'],
      ['say', 'sys', '米拉走上前，\n一把撕下了告示。'],
      ['say', 'mira', '我在教堂里长大，\n每天都为灯冠院祈祷。'],
      ['say', 'mira', '可是这种东西——\n我不会再替它祈祷了。'],
      ['say', 'silas', '米拉……'],
      ['say', 'mira', '我没事。\n你说过的，我信的是灯下的人。'],
      ['say', 'mira', '走吧。塔就在后面。'],
      ['set', 'c5_decree'],
    ],
    c5_decree_sign: [
      ['if', 'c5_decree', 'c5_decree_torn'],
      ['say', 'sys', '柱子上贴着一张告示。'],
    ],
    c5_decree_torn: [
      ['say', 'sys', '柱子上只剩一圈撕破的纸边。'],
    ],
    c5_altar_sign: [
      ['say', 'sys', '祭坛上供着一盏小星灯。\n灯芯是冷的。'],
    ],
    c5_acolyte: [
      ['if', 'c5_vesta_down', 'c5_acolyte2'],
      ['say', 'c5_acolyte', '我、我只是个见习修士……\n首座大人说，灯童是去侍奉圣灯的。'],
      ['say', 'c5_acolyte', '……那为什么，\n从来没有一个人回来过？'],
    ],
    c5_acolyte2: [
      ['say', 'c5_acolyte', '我把殿里的灯油都收起来了。\n等灯重新亮起来，还用得上。'],
    ],

    // ---------------- C5-4 星位校准 ----------------
    c5_tower_tip: [
      ['say', 'eileen', '地上有三块压力板……\n墙上的壁画，画的是三颗星。'],
      ['tip', '没有标记的压力板，石头一离开就会弹起。'],
    ],
    c5_check_stars: [
      ['ifnot', 'c5_s1', 'c5_noop'],
      ['ifnot', 'c5_s2', 'c5_noop'],
      ['ifnot', 'c5_s3', 'c5_noop'],
      ['set', 'c5_star_aligned'],
      ['flash', '#fff2b0'],
      ['notice', '星图亮了起来。'],
      ['say', 'eileen', '三星一线。\n左边的闸门开了。'],
    ],
    c5_trap_first: [
      ['notice', '咔哒——\n右侧的走道被闸门封住了。'],
      ['say', 'bran', '这块板子没刻星。\n石头一挪开，闸门应该就会退回去。'],
    ],
    c5_trap_gate_msg: [
      ['say', 'sys', '闸门落了下来。\n好像和地上某块石板连着。'],
    ],
    c5_exit_gate_msg: [
      ['say', 'sys', '闸门纹丝不动。\n门上刻着三颗连成一线的星。'],
    ],
    c5_mural_stars: [
      ['say', 'sys', '壁画上，三颗星排成一线，\n各自落在一块石板上。'],
    ],
    c5_mural_crack: [
      ['say', 'sys', '壁画的一角：中间那颗星的下方，\n还画着一块没有星的石板。'],
      ['say', 'sys', '旁边刻着一行小字：\n「勿停于无星之处。」'],
    ],

    // ---------------- C5-5 / C5-6 首座维斯塔 ----------------
    c5_tower2_enter: [
      ['say', 'sys', '塔顶的风里飘着焚香的味道。\n圣灯台前，站着一个金白长袍的老人。'],
    ],
    c5_guard_talk: [
      ['say', 'c5_knight', '……退下。首座面前，\n不得无礼。'],
    ],
    c5_vesta_talk: [
      ['choice', '首座维斯塔就在眼前。要上前吗？', [['上前', 'c5_vesta_scene'], ['再准备一下', null]]],
    ],
    c5_vesta_scene: [
      ['say', 'vesta', '守灯人格林的养子。\n还有……锤星印的铁匠。'],
      ['say', 'vesta', '你们来得正好。\n二十名灯童，名单上还缺几个。'],
      ['say', 'silas', '你明知道他们会怎样，\n还要把孩子送进去？'],
      ['say', 'vesta', '灯童们会被铭记。\n这就是秩序的代价。'],
      ['say', 'vesta', '少数人献身，多数人安宁。\n三百年来，灯冠院一直这样守护艾瑟兰。'],
      ['say', 'mira', '你们守护的不是艾瑟兰。\n是"不必付出代价"的那些人。'],
      ['say', 'mira', '那就由我们来付——\n所有人一起付。'],
      ['say', 'vesta', '天真。\n灯光从来就不平等。'],
      ['say', 'vesta', '亲卫。拿下他们。'],
      ['tip', '首座会同时使用沉默和睡眠。把静语耳坠和醒梦铃分给不同的同伴；清心香能一次解除多种状态。先打倒两名骑士会轻松很多。'],
      ['battle', 'c5_g_vesta'],
      ['goto', 'c5_vesta_won'],
    ],
    c5_vesta_won: [
      ['say', 'vesta', '……不可能。\n星心的光，竟然站在你们那边。'],
      ['say', 'knight', '首座维斯塔。\n骑士团以篡改灯律之罪拘押你。'],
      ['say', 'vesta', '赛琳……没有灯童，\n星心撑不过这个冬天。'],
      ['say', 'eileen', '撑得过。\n——我们会证明给你看。'],
      ['say', 'sys', '维斯塔被骑士们带走了。\n七芒星冠掉在地上，摔成了几块。'],
      ['item', 'c5_crown_iron', 1],
      ['say', 'bran', '这铁是好铁，可惜打错了东西。\n托宾那小子，大概会想要它。'],
      ['say', 'sys', '圣灯台上，嵌着一把星形的钥匙。'],
      ['item', 'c5_heart_key', 1],
      ['shake', 40],
      ['flash', '#6040a0'],
      ['say', 'sys', '钥匙转动的一瞬间，\n脚下传来很深、很深的震动。'],
      ['set', 'c5_vesta_down'],
      ['set', 'c5_abyss_open'],
      ['say', 'knight', '渊喉之门开了。\n我的人会守在这里。'],
      ['say', 'knight', '准备好了，就下去吧。\n……把那个人带回来。'],
      ['tip', '前方是最终决战之地。渊喉的路只能向下走，中层的「归途星光」是唯一回营地的路。请在营地做好准备。'],
    ],
    c5_serin_t2: [
      ['say', 'knight', '首座已经押下去了。\n营地那边的补给，随时可以回去拿。'],
    ],
    c5_seal_msg: [
      ['say', 'sys', '圣灯台前的石板上刻着星形的锁孔。\n石板下面，隐约有风声。'],
    ],

    // ---------------- 渊喉之门（塔顶 → 渊喉） ----------------
    c5_abyss_gate: [
      ['if', 'c5_done', 'c5_gate_closed'],
      ['say', 'sys', '石板下，是一条通往地底的漫长阶梯。\n渊喉的热风从下面涌上来。'],
      ['choice', '要下到渊喉吗？（渊喉内没有回头的台阶）', [['下去', 'c5_gate_go'], ['再准备一下', null]]],
    ],
    c5_gate_go: [
      ['if', 'c5_truth3', 'c5_gate_go2'],
      ['warp', 'c5_abyss1', 3, 14, 'up'],
      ['ifnot', 'c5_abyss_entered', 'c5_abyss_enter'],
    ],
    c5_gate_go2: [
      ['warp', 'c5_abyss2', 23, 12, 'up'],
      ['say', 'sys', '星光顺着阶梯一路照下来，\n把众人直接送回了星骸回廊。'],
    ],
    c5_gate_closed: [
      ['say', 'sys', '石板严丝合缝地合上了。\n缝隙里透出一点暖暖的光。'],
    ],

    // ---------------- C5-7 渊喉上层 ----------------
    c5_abyss_enter: [
      ['set', 'c5_abyss_entered'],
      ['say', 'sys', '热。岩缝里流着暗红的熔岩，\n空气里是烧焦的星光的味道。'],
      ['say', 'eileen', '熔岩把路封死了。\n那边的阀门……也许能引开它。'],
      ['say', 'bran', '古人修的冷却阀。\n拧开试试，别拧错了就行。'],
    ],
    c5_valve1: [
      ['if', 'c5_v1_done', 'c5_valve_stuck'],
      ['set', 'c5_v1_done'],
      ['se', 'ok'],
      ['shake', 20],
      ['tile', 7, 13, 'g'],
      ['tile', 8, 13, 'g'],
      ['notice', '冷却阀转动了。\n东边的熔岩退去，露出一段灰烬地面。'],
    ],
    c5_valve2: [
      ['if', 'c5_v2_done', 'c5_valve_stuck'],
      ['set', 'c5_v2_done'],
      ['se', 'ok'],
      ['shake', 20],
      ['tile', 12, 9, 'g'],
      ['tile', 12, 10, 'g'],
      ['notice', '冷却阀转动了。\n北边的熔岩河里，出现了一条通路。'],
    ],
    c5_valve3: [
      ['if', 'c5_v3_done', 'c5_valve_stuck'],
      ['set', 'c5_v3_done'],
      ['se', 'bad'],
      ['shake', 40],
      ['tile', 7, 13, 'q'],
      ['tile', 8, 13, 'q'],
      ['tile', 18, 15, 'g'],
      ['say', 'sys', '……熔岩涌了回来！\n西边来时的路被吞没了。'],
      ['say', 'eileen', '别慌。东南角好像塌开了一个口子。\n绕远路，一样能回到存档点。'],
    ],
    c5_valve_stuck: [
      ['say', 'sys', '阀门已经拧到底了，\n再也转不动。'],
    ],
    c5_crack_sign: [
      ['say', 'sys', '岩壁的裂缝里，\n有什么东西在轻轻地呼吸。'],
    ],
    c5_ash_ambush: [
      ['shake', 30],
      ['say', 'sys', '墙缝里伸出了两只灰烬巨手！'],
      ['battle', 'c5_g_ashhands'],
      ['say', 'bran', '这些手……像是想把什么东西\n拖回地底下去。'],
      ['say', 'mira', '它们在害怕。\n害怕光回到上面去。'],
    ],

    // ---------------- C5-8 最后的石碑 ----------------
    c5_abyss2_enter: [
      ['say', 'sys', '回廊两侧，躺着巨大的星骸。\n墙上的壁画一直延伸到黑暗深处。'],
      ['say', 'eileen', '这些壁画……比沙眠神殿的还要古老。'],
    ],
    c5_mural_net: [
      ['say', 'sys', '壁画上，无数盏小灯连成一张网。\n每盏灯下，都站着许多小小的人。'],
    ],
    c5_mural_cut: [
      ['say', 'sys', '后半段的壁画被凿花了。\n凿痕很新，大约只有三百年。'],
    ],
    c5_last_stele: [
      ['if', 'c5_truth3', 'c5_stele_again'],
      ['say', 'sys', '回廊尽头立着一块星图石碑，\n比之前见过的任何一块都要古老。'],
      ['say', 'mira', '这是……星图。可是和灯冠院的\n完全不一样。'],
      ['say', 'mira', '每一盏灯都连着一根线，\n线的另一头……是灯下的每一个人。'],
      ['say', 'mira', '「光不取于一人。\n取万人之一息，万人不觉其寒。」'],
      ['say', 'eileen', '院长给的残图——对上了。\n缺掉的那一角，就在这里。'],
      ['say', 'eileen', '三百年前，灯冠院把这些线\n全部剪断了。'],
      ['say', 'bran', '剪断了，就只剩守灯人和孩子来扛。\n……好一个「秩序」。'],
      ['say', 'eileen', '等一下，让我算算。\n人口、灯数、星心的损耗……'],
      ['say', 'eileen', '……成立。\n每个人只需要一根蜡烛的暖意。'],
      ['say', 'silas', '也就是说——\n谁都不用一个人去当灯芯。'],
      ['say', 'sys', '四个人对视了一眼。\n不知道是谁，先笑出了声。'],
      ['se', 'holy'],
      ['flash', '#a0c8ff'],
      ['learn', 'mira', 'lamp_chart'],
      ['set', 'c5_truth3'],
      ['say', 'mira', '我把它记住了。\n这一次，换我们把线接回去。'],
      ['say', 'sys', '回廊深处的封印，松开了。'],
    ],
    c5_stele_again: [
      ['say', 'sys', '石碑上的星图静静地发着光。'],
    ],
    c5_heart_seal_msg: [
      ['say', 'sys', '一道星形的封印挡住了去路。\n回廊尽头的石碑，好像在发光。'],
    ],
    c5_return_light: [
      ['choice', '星光里传来营地篝火的气息。\n要回到地面的营地吗？', [['回营地', 'c5_return_go'], ['留下', null]]],
    ],
    c5_return_go: [
      ['warp', 'c5_castle', 5, 19, 'down'],
      ['say', 'sys', '……回到了营地。\n从塔顶的渊喉之门可以再回到回廊。'],
    ],

    // ---------------- 星心之门（真正的不可回头） ----------------
    c5_heart_gate: [
      ['say', 'sys', '前方就是星心之间。\n洛温……就在那里。'],
      ['tip', '进入星心之间后将无法回头，并会连续迎来两场决战。请先在存档点存档，整理好装备与道具。'],
      ['choice', '进入星心之间吗？（无法回头）', [['进入', 'c5_heart_go'], ['再准备一下', null]]],
    ],
    c5_heart_go: [
      ['set', 'c5_heart_entered'],
      ['warp', 'c5_abyss3', 8, 13, 'up'],
      ['say', 'sys', '身后的通路无声地合上了。'],
    ],
    c5_heart_sign: [
      ['say', 'sys', '星心。艾瑟最大的一块碎片。\n它跪在这里，已经一千年了。'],
    ],

    // ---------------- C5-10 / C5-11 两连 Boss ----------------
    c5_heart_scene: [
      ['if', 'c5_maw_down', 'c5_noop'],
      ['if', 'c5_fallen_down', 'c5_maw_retry'],
      ['bgm', null],
      ['say', 'sys', '星心之间。巨大的星心悬在半空，\n光暗得像一块冷掉的炭。'],
      ['say', 'sys', '星心前，站着一个人。'],
      ['say', 'silas', '——洛温！'],
      ['face', 'c5_lowen', 'down'],
      ['say', 'lowen', '……弟弟。\n你们……还是来了。'],
      ['say', 'sys', '他头上的铁冠里，星核全变成了黑色。\n他的眼睛，是渊喉的颜色。'],
      ['say', 'lowen', '走。快走……\n它……在笑。'],
      ['say', 'lowen', '我一直以为，那是星的声音……\n原来从头到尾，都是它。'],
      ['say', 'eileen', '学长！'],
      ['say', 'c5_maw', '……全部……都带来了。\n星的碎片，和守灯人的血。'],
      ['say', 'lowen', '别过来……\n我……控制不住——'],
      ['shake', 40],
      ['flash', '#6040a0'],
      ['say', 'sys', '黑色的晶体从冠冕里爆开，\n吞没了洛温的半边身体。'],
      ['say', 'mira', '他被渊喉染黑了……可是星光\n能把他拉回来！用圣光！'],
      ['say', 'silas', '哥，撑住！\n我这就把你拉回来！'],
      ['tip', '堕星·灰冕被渊喉染黑，弱点从雷变成了圣属性。他会同时使用毒和石化：备好解药，别让治疗者被石化。'],
      ['battle', 'c5_g_fallen'],
      ['set', 'c5_fallen_down'],
      ['say', 'sys', '黑色的晶体一片片剥落。\n洛温跪倒在地，大口喘着气。'],
      ['say', 'lowen', '……塞拉斯。'],
      ['say', 'silas', '我在。'],
      ['say', 'lowen', '你的剑，比我想的还要沉。\n……老爹教得好。'],
      ['shake', 60],
      ['say', 'sys', '从冠冕里剥离的黑暗没有散去，\n而是沉进了星心下方的裂口——'],
      ['say', 'c5_maw', '终于……\n全部都在一处了。'],
      ['say', 'sys', '大地，张开了嘴。'],
      // 同图 warp：触发自动存档（此时 c5_fallen_down 已设置），输掉终局战不必重打灰冕
      ['warp', 'c5_abyss3', 8, 7, 'up'],
      ['say', 'c5_maw', '一千年了。那颗星……\n把我堵在这里，堵了一千年。'],
      ['say', 'c5_maw', '星的碎片、守灯人、灯童……\n现在，全都送到了我嘴边。'],
      ['say', 'bran', '想得美。\n——这顿饭，你吃不上了。'],
      ['say', 'lowen', '我还剩一点光……拿去吧。\n这一次，换我来护着你们。'],
      ['goto', 'c5_maw_fight'],
    ],
    c5_maw_retry: [
      ['say', 'lowen', '……它还在那里。\n弟弟，再来一次。我的光还够用。'],
      ['goto', 'c5_maw_fight'],
    ],
    c5_maw_fight: [
      ['se', 'holy'],
      ['flash', '#fff2b0'],
      ['heal'],
      ['notice', '洛温的光包围了众人。\nHP、MP 全部恢复了！'],
      ['tip', '渊喉之主：左手怕火、右手怕冰，用同一属性连打，打完一只再换另一只。核心只怕圣属性和无属性攻击，并且免疫一切状态异常。'],
      ['battle', 'c5_g_maw'],
      ['set', 'c5_maw_down'],
      ['goto', 'c5_finale'],
    ],

    // ---------------- C5-12 万灯仪式 ----------------
    c5_finale: [
      ['say', 'sys', '渊喉之主发出无声的哀嚎，\n缩回了大地深处的黑暗里。'],
      ['say', 'c5_maw', '……光……为什么……\n总是……聚在一起……'],
      ['shake', 40],
      ['say', 'sys', '星心上，裂开了一道缝。\n光正从裂缝里一点点漏出去。'],
      ['say', 'eileen', '星心在流失！按这个速度……\n撑不过一刻钟。'],
      ['say', 'lowen', '……我来。冠还在我手里，\n只要我走进去——'],
      ['say', 'silas', '不行。'],
      ['say', 'silas', '我立过誓。\n不让任何人一个人去当灯芯。'],
      ['say', 'lowen', '塞拉斯，这不是逞强的时候。'],
      ['say', 'mira', '不是逞强。——是星图。\n古人真正的星网。'],
      ['say', 'mira', '一个人的光会烧尽。\n可是一万个人，每人只出一点点……'],
      ['say', 'eileen', '我算过了。每个人一根蜡烛的暖意，\n误差在可以接受的范围内。'],
      ['say', 'eileen', '学长，这次是你的算式错了。\n——你少算了所有人。'],
      ['say', 'lowen', '……所有人。'],
      ['say', 'bran', '冠给我。\n这东西是我打的，也该由我来拆。'],
      ['say', 'bran', '活扣还在。……二十二年了，\n总算能把它整个打开。'],
      ['se', 'hit'],
      ['shake', 20],
      ['say', 'sys', '锤子落下。铁冠应声而开，\n里面的星核一颗接一颗浮了起来。'],
      ['say', 'mira', '万灯星图——展开！'],
      ['se', 'holy'],
      ['flash', '#fff2b0'],
      ['say', 'sys', '星核化作流光，穿过岩层，\n飞向艾瑟兰的每一盏灯。'],
      ['bgm', 'finale'],
      ['fadeout'],
      ['say', 'sys', '——晨风村。'],
      ['say', 'elder', '灯在发烫……！\n大家，都把手放上来！'],
      ['say', 'keeper', '……是塞拉斯。'],
      ['say', 'keeper', '还有……\n是洛温。'],
      ['say', 'sys', '——潮鸣港。'],
      ['say', 'lightkeeper', '艾琳那丫头，到底还是做到了。\n来，港口的人都过来，一人一只手！'],
      ['say', 'sys', '——萨鲁姆绿洲。'],
      ['say', 'desert_elder', '星又跪下来了。\n这一次，我们陪它一起扛。'],
      ['say', 'sys', '——霜钟镇。'],
      ['say', 'bellringer', '最后一响！\n敲完了，都把手放到灯上！'],
      ['say', 'sys', '每一盏灯下，都有人伸出了手。\n一点点的暖意，汇成了一条河。'],
      ['say', 'sys', '那一夜——'],
      ['say', 'sys', '万灯，齐亮。'],
      ['fadein'],
      ['flash', '#fff2b0'],
      ['say', 'sys', '星心重新亮了起来。\n渊喉的裂口，在光里慢慢合拢。'],
      ['say', 'eileen', '……成立了。\n星网在呼吸。'],
      ['say', 'lowen', '原来是这样的……\n一点也不痛啊。'],
      ['goto', 'c5_lowen_farewell'],
    ],
    c5_lowen_farewell: [
      ['say', 'sys', '洛温的手指，\n正在一点一点变成灰白的石头。'],
      ['say', 'mira', '洛温先生，你的身体……！\n解石祷——'],
      ['say', 'lowen', '没用的，米拉。黑核在我身体里\n待得太久了。我早就知道。'],
      ['say', 'silas', '别说了！回去，\n老爹还在等——'],
      ['say', 'lowen', '塞拉斯。\n……我一直想看看这个。'],
      ['say', 'lowen', '没有灯童，没有灯契。\n每个人只出一点光，谁都不用消失。'],
      ['say', 'lowen', '原来星光……\n是暖的。'],
      ['say', 'lowen', '艾琳。你长成了\n比我更好的学者。'],
      ['say', 'lowen', '布兰师傅。那道活扣，\n我一直想当面谢谢你。'],
      ['say', 'lowen', '这顶冠，替我带给老爹。\n告诉他……他没做错。'],
      ['say', 'lowen', '还有——\n谢谢你，弟弟。'],
      ['bgm', 'sorrow'],
      ['flash', '#ffffff'],
      ['hide', 'c5_lowen'],
      ['say', 'sys', '洛温化作灰白的光尘，\n轻轻地，融进了星心的光里。'],
      ['item', 'c5_broken_crown', 1],
      ['wait', 40],
      ['say', 'silas', '……哥。'],
      ['say', 'eileen', '学长的名字，\n我会写进真正的历史里。'],
      ['say', 'bran', '……这顶冠，我会好好地\n打成一样能留下来的东西。'],
      ['say', 'mira', '他最后，是笑着的。'],
      ['say', 'silas', '嗯。'],
      ['say', 'silas', '……我们回家吧。'],
      ['set', 'c5_done'],
      ['fadeout'],
      ['bgm', 'finale'],
      ['warp', 'village', 15, 11, 'up'],
      ['goto', 'c5_epilogue_scene'],
    ],

    // ---------------- C5-13 尾声 ----------------
    c5_epilogue_scene: [
      ['say', 'sys', '——几个月后。晨风村。'],
      ['say', 'sys', '广场上的星灯，\n换上了一只新的灯罩。'],
      ['say', 'keeper', '……这就是他的冠啊。'],
      ['say', 'silas', '嗯。\n他说……你没做错。'],
      ['say', 'sys', '父子俩在星灯下站了很久，\n谁也没有说话。'],
      ['say', 'keeper', '二十年了。我一直在想，\n那天要是拦住了他……'],
      ['say', 'keeper', '可他自己走出来了，\n还走了那么远。……是个好孩子。'],
      ['say', 'keeper', '塞拉斯。\n灯，以后就交给你了。'],
      ['say', 'silas', '新的灯契里没有寿命那一条。\n……所以老爹，你得长命百岁。'],
      ['say', 'keeper', '哈……臭小子。'],
      ['say', 'apprentice', '师父！灯罩装好了！\n——用的是那顶冠的铁！'],
      ['say', 'bran', '冠是我这辈子打错的头一件东西。\n灯罩，是打得最好的一件。'],
      ['say', 'bran', '铺子的招牌我也想好了——\n「锤星与学徒」。'],
      ['say', 'apprentice', '为什么我只是「学徒」啊！'],
      ['say', 'eileen', '我下个月回书院。\n真正的历史，第一页已经写好了。'],
      ['say', 'eileen', '「灯，是所有人的。」\n……然后顺路去看外公。'],
      ['say', 'mira', '我在教堂讲了「万灯」的故事。\n孩子们都抢着去摸灯呢。'],
      ['say', 'mira', '守灯人和修女……\n以后也请多指教了，塞拉斯。'],
      ['say', 'silas', '……嗯。彼此彼此。'],
      ['say', 'sys', '星冠城里，赛琳的守灯团\n正一盏一盏地修着路灯。'],
      ['say', 'sys', '霍尔姆院长把那页残图，\n挂在了书院的正门上。'],
      ['say', 'sys', '据说维斯塔在受审之前，\n第一次把手放在了灯上。'],
      ['say', 'sys', '那一夜，晨风村的星灯亮着。'],
      ['say', 'sys', '每一盏灯里，\n都有一点你的光。'],
      ['set', 'c5_epilogue'],
      ['end_game'],
    ],
  }, citizenScripts),

  // =========================================================================
  // 技能（敌人技能）
  //   本章石碑技 heaven_hymn / lamp_chart、魔导书技 starfire / aether 及
  //   tome_starfire / tome_aether 已由数值主策写在 db.js，这里只引用。
  // =========================================================================
  skills: {
    // --- 杂兵 ---
    c5_holy_blade:   { name: '圣剑',     mp: 0, target: 'enemy',   type: 'phys',     power: 170, element: 'holy',  anim: 'holy',    desc: '' },
    c5_guard:        { name: '守护',     mp: 0, target: 'self',    type: 'buff_def', power: 50,  element: null,    anim: 'hit',     desc: '' },
    c5_candle_flame: { name: '烛焰',     mp: 0, target: 'enemies', type: 'mag',      power: 115, element: 'fire',  anim: 'fire',    desc: '' },
    c5_lull_candle:  { name: '安眠烛',   mp: 0, target: 'enemies', type: 'mag',      power: 30,  element: null,    anim: 'dark',    status: 'sleep', chance: 0.3, desc: '' },
    c5_melt_bite:    { name: '熔噬',     mp: 0, target: 'enemy',   type: 'mag',      power: 170, element: 'fire',  anim: 'fire',    desc: '' },
    c5_venom_spit:   { name: '毒液',     mp: 0, target: 'enemy',   type: 'phys',     power: 120, element: null,    anim: 'dark',    status: 'poison', chance: 0.5, desc: '' },
    c5_ash_grip:     { name: '灰握',     mp: 0, target: 'enemy',   type: 'mag',      power: 60,  element: null,    anim: 'dark',    status: 'stone', chance: 0.25, desc: '' },
    c5_void_venom:   { name: '蚀光毒',   mp: 0, target: 'enemy',   type: 'mag',      power: 70,  element: 'dark',  anim: 'dark',    status: 'poison', chance: 0.6, desc: '' },
    c5_void_hush:    { name: '吞声',     mp: 0, target: 'enemies', type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'silence', chance: 0.35, desc: '' },
    c5_void_lull:    { name: '暗眠',     mp: 0, target: 'enemy',   type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'sleep', chance: 0.5, desc: '' },
    c5_void_ash:     { name: '灰息',     mp: 0, target: 'enemy',   type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'stone', chance: 0.2, desc: '' },
    c5_star_breath:  { name: '星骸吐息', mp: 0, target: 'enemies', type: 'mag',      power: 150, element: null,    anim: 'thunder', desc: '' },

    // --- 首座维斯塔（STORY：圣裁 160 / 灯契 230，下调为 140 / 200） ---
    c5_judgment:     { name: '圣裁',   mp: 0, target: 'enemies', type: 'mag', power: 140, element: 'holy', anim: 'holy', desc: '' },
    c5_hush_decree:  { name: '噤令',   mp: 0, target: 'enemies', type: 'mag', power: 40,  element: null,   anim: 'holy', status: 'silence', chance: 0.4, desc: '' },
    c5_slumber_hymn: { name: '安眠颂', mp: 0, target: 'enemies', type: 'mag', power: 40,  element: null,   anim: 'holy', status: 'sleep', chance: 0.35, desc: '' },
    c5_lamp_pact:    { name: '灯契',   mp: 0, target: 'enemy',   type: 'mag', power: 200, element: null,   anim: 'dark', desc: '' },

    // --- 堕星·灰冕（STORY：灰潮·蚀 170 / 霜枪·五叠 280，下调为 130 / 180） ---
    c5_grey_erosion: { name: '灰潮·蚀',  mp: 0, target: 'enemies', type: 'mag', power: 130, element: 'dark', anim: 'dark', status: 'stone', chance: 0.15, desc: '' },
    c5_core_rain:    { name: '黑核毒雨', mp: 0, target: 'enemies', type: 'mag', power: 70,  element: null,   anim: 'dark', status: 'poison', chance: 0.6, desc: '' },
    c5_frost_lance5: { name: '霜枪·五叠', mp: 0, target: 'enemy',  type: 'mag', power: 180, element: 'ice',  anim: 'ice',  desc: '' },
    c5_fallen_gaze:  { name: '灰瞳',     mp: 0, target: 'enemy',   type: 'mag', power: 60,  element: null,   anim: 'dark', status: 'stone', chance: 0.5, desc: '' },

    // --- 渊喉之主（STORY：吞光 200 / 星蚀 320，下调为 140 / 180；新增渊息=毒，凑齐四种状态） ---
    c5_devour_light: { name: '吞光',   mp: 0, target: 'enemies', type: 'mag', power: 140, element: 'dark', anim: 'dark', desc: '' },
    c5_abyss_hush:   { name: '渊之寂', mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'silence', chance: 0.3, desc: '' },
    c5_star_eclipse: { name: '星蚀',   mp: 0, target: 'enemy',   type: 'mag', power: 180, element: null,   anim: 'dark', desc: '' },
    c5_abyss_breath: { name: '渊息',   mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'poison', chance: 0.4, desc: '' },
    c5_grasp:        { name: '攫握',   mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,  anim: 'hit',  desc: '' },
    c5_sleep_touch:  { name: '安眠之触', mp: 0, target: 'enemy', type: 'mag', power: 40,  element: null,   anim: 'dark', status: 'sleep', chance: 0.5, desc: '' },
    c5_stone_touch:  { name: '灰化之触', mp: 0, target: 'enemy', type: 'mag', power: 40,  element: null,   anim: 'dark', status: 'stone', chance: 0.4, desc: '' },
  },

  // =========================================================================
  // 道具
  // =========================================================================
  items: {
    // 消耗品
    c5_elixir:     { name: '万灯露', price: 1200, type: 'use', target: 'allies', effect: { hpPct: 0.5 }, field: true, battle: true, desc: '万灯下收集的露水。全体恢复50%HP。' },
    c5_star_ether: { name: '星辉露', price: 900, type: 'use', target: 'ally', effect: { mp: 120 }, field: true, battle: true, desc: '盛着星光的小瓶。恢复120MP。' },

    // 素材
    c5_mat_coreiron: { name: '熔心铁', price: 300, type: 'material', desc: '内部发着红光的黑铁。' },
    c5_mat_stardust: { name: '星屑',   price: 350, type: 'material', desc: '一小瓶淡金色的光尘。' },

    // 关键道具
    c5_heart_key:    { name: '星心钥',       price: 0, type: 'key', desc: '圣灯台上取下的星形钥匙。能打开渊喉之门。' },
    c5_crown_iron:   { name: '星冠残铁',     price: 0, type: 'key', desc: '首座七芒星冠的碎片。托宾一直想要它。' },
    c5_net_page:     { name: '星网原图残页', price: 0, type: 'key', desc: '群星书院地库里的禁书残页。画着最初的星网。' },
    c5_broken_crown: { name: '破损的铁冠',   price: 0, type: 'key', desc: '洛温留下的铁冠。要带回去交给老格林。' },

    // 终局装备（STORY 8.3）
    c5_oath_sword:      { name: '星誓剑', price: 9600, type: 'weapon', atk: 62, equip: ['silas'], desc: '布兰与托宾合力打造的剑。剑脊里嵌着一道星纹。' },
    c5_star_plate:      { name: '星辉铠', price: 9000, type: 'armor', def: 36, mdf: 16, equip: ['silas'], desc: '灯卫骑士团的旧制式铠甲，镀着星银。' },
    c5_chart_staff:     { name: '星图杖', price: 8000, type: 'weapon', atk: 20, mag: 14, equip: ['mira'], desc: '杖头刻着星网的法杖。' },
    c5_dawn_vestment:   { name: '晨星圣衣', price: 8500, type: 'armor', def: 19, mdf: 30, equip: ['mira'], desc: '白金两色的圣衣，衣摆缀着晨星。' },
    c5_forged_axe:      { name: '千锻斧', price: 9600, type: 'weapon', atk: 60, equip: ['bran'], desc: '千锤百炼的战斧。斧面上有锤星印。' },
    c5_master_plate:    { name: '匠王铠', price: 9500, type: 'armor', def: 40, mdf: 14, equip: ['bran'], desc: '老匠人们口口相传的厚重铠甲。' },
    c5_resonance_wand:  { name: '共鸣杖', price: 8800, type: 'weapon', atk: 18, mag: 21, equip: ['eileen'], desc: '三色晶石嵌成的法杖，能放大元素的共鸣。' },
    c5_sky_cloak:       { name: '星穹斗篷', price: 8200, type: 'armor', def: 18, mdf: 29, equip: ['eileen'], desc: '深蓝的斗篷，里衬像一片星空。' },

    // 饰品（STORY 8.4）
    c5_mana_pendant: { name: '魔泉坠', price: 3000, type: 'accessory', mp: 60, desc: '泉水形状的吊坠。最大MP+60。' },
    c5_lamp_crest:   { name: '万灯徽', price: 6000, type: 'accessory', atk: 5, def: 5, mag: 5, mdf: 5, spd: 5, immune: ['poison', 'silence', 'sleep', 'stone'], desc: '万盏星灯的徽记。防止一切状态异常，全属性+5。' },
  },

  // =========================================================================
  // 敌人
  //   基准：队伍 Lv33~38。塞拉斯（Lv35，霜纹剑）atk≈133、def≈83、mdf≈44、HP≈520；
  //   米拉 mdf≈96、HP≈366。杂兵单次伤害约为脆皮 HP 的 25~40%。
  // =========================================================================
  enemies: {
    c5_lampknight: { name: '灯卫骑士', sprite: 'e_lampknight', hp: 2400, mp: 0, atk: 108, def: 95, mag: 60, mdf: 70, spd: 18,
      exp: 820, gold: 450, drops: [['hi_herb', 0.3]], weak: ['thunder'], resist: ['holy'], skills: [['attack', 3], ['c5_holy_blade', 2], ['c5_guard', 1]] },
    c5_candelabra: { name: '烛台魔', sprite: 'e_candelabra', hp: 2000, mp: 0, atk: 70, def: 60, mag: 105, mdf: 85, spd: 17,
      exp: 780, gold: 420, drops: [['c5_mat_stardust', 0.2]], weak: ['ice'], resist: ['fire'], skills: [['attack', 1], ['c5_candle_flame', 2], ['c5_lull_candle', 1]] },
    c5_abyssworm: { name: '渊息蠕虫', sprite: 'e_abyssworm', hp: 2800, mp: 0, atk: 112, def: 80, mag: 100, mdf: 60, spd: 15,
      exp: 900, gold: 480, drops: [['c5_mat_coreiron', 0.3]], weak: ['ice'], resist: ['fire'], skills: [['attack', 2], ['c5_melt_bite', 2], ['c5_venom_spit', 1]] },
    c5_ashhand: { name: '灰烬巨手', sprite: 'e_ashhand', hp: 2600, mp: 0, atk: 115, def: 110, mag: 70, mdf: 60, spd: 13,
      exp: 880, gold: 460, drops: [['c4_mat_ashstone', 0.3]], weak: ['holy'], resist: [], immune: ['stone', 'poison'], skills: [['attack', 3], ['c5_ash_grip', 1]] },
    c5_voidspawn: { name: '噬光幼体', sprite: 'e_voidspawn', hp: 2300, mp: 0, atk: 90, def: 70, mag: 110, mdf: 90, spd: 19,
      exp: 950, gold: 520, drops: [['c5_mat_stardust', 0.3]], weak: ['holy'], resist: ['dark'],
      skills: [['attack', 2], ['c5_void_venom', 1], ['c5_void_hush', 1], ['c5_void_lull', 1], ['c5_void_ash', 1]] },
    c5_stardrake: { name: '星骸龙', sprite: 'e_stardrake', hp: 4200, mp: 0, atk: 125, def: 95, mag: 120, mdf: 80, spd: 20,
      exp: 2400, gold: 1200, drops: [['c5_mat_stardust', 1]], weak: ['holy', 'thunder'], resist: [], skills: [['attack', 2], ['c5_star_breath', 2]] },

    // ---- Boss ①：首座维斯塔（Lv35）----
    c5_vesta: { name: '首座维斯塔', sprite: 'boss_vesta', hp: 30000, mp: 0, atk: 100, def: 85, mag: 125, mdf: 95, spd: 20,
      exp: 15000, gold: 8000, drops: [], weak: ['thunder'], resist: ['holy'], immune: ['poison', 'stone'], boss: true,
      skills: [['attack', 2], ['c5_judgment', 2], ['c5_hush_decree', 2], ['c5_slumber_hymn', 2], ['c5_lamp_pact', 1]] },

    // ---- Boss ②：堕星·灰冕（Lv38，连战，经验在终局结算）----
    c5_fallen: { name: '堕星·灰冕', sprite: 'boss_fallen', hp: 40000, mp: 0, atk: 120, def: 90, mag: 140, mdf: 90, spd: 24,
      exp: 0, gold: 0, drops: [], weak: ['holy'], resist: ['dark', 'ice', 'fire'], immune: ['stone', 'sleep'], boss: true,
      skills: [['attack', 1], ['c5_grey_erosion', 2], ['c5_core_rain', 2], ['c5_frost_lance5', 1], ['c5_fallen_gaze', 2]] },

    // ---- Boss ③：渊喉之主·奥穆尔（Lv40）----
    c5_maw: { name: '渊喉之主', sprite: 'boss_maw', hp: 60000, mp: 0, atk: 130, def: 100, mag: 150, mdf: 100, spd: 22,
      exp: 40000, gold: 0, drops: [], weak: ['holy'], resist: ['fire', 'ice', 'thunder', 'dark'], immune: ['poison', 'silence', 'sleep', 'stone'], boss: true,
      skills: [['attack', 1], ['c5_devour_light', 2], ['c5_abyss_hush', 1], ['c5_star_eclipse', 1], ['c5_abyss_breath', 1]] },
    c5_maw_hand_l: { name: '渊喉左手', sprite: 'e_maw_hand', hp: 9000, mp: 0, atk: 120, def: 85, mag: 100, mdf: 70, spd: 16,
      exp: 0, gold: 0, drops: [], weak: ['fire'], resist: [], immune: ['stone'], boss: true,
      skills: [['attack', 1], ['c5_grasp', 2], ['c5_sleep_touch', 1]] },
    c5_maw_hand_r: { name: '渊喉右手', sprite: 'e_maw_hand_r', hp: 9000, mp: 0, atk: 120, def: 85, mag: 100, mdf: 70, spd: 16,
      exp: 0, gold: 0, drops: [], weak: ['ice'], resist: [], immune: ['stone'], boss: true,
      skills: [['attack', 1], ['c5_grasp', 2], ['c5_stone_touch', 1]] },
  },

  // =========================================================================
  // 敌群
  // =========================================================================
  groups: {
    // 灯冠塔（约 1700~2400 exp / 场）
    c5_g_tower1: { enemies: ['c5_lampknight', 'c5_candelabra'], bg: 'tower' },
    c5_g_tower2: { enemies: ['c5_candelabra', 'c5_lampknight', 'c5_candelabra'], bg: 'tower' },
    c5_g_tower3: { enemies: ['c5_lampknight', 'c5_ashhand'], bg: 'tower' },
    // 渊喉上层（约 1800~2700）
    c5_g_abyss1_1: { enemies: ['c5_abyssworm', 'c5_abyssworm'], bg: 'abyss' },
    c5_g_abyss1_2: { enemies: ['c5_abyssworm', 'c5_ashhand'], bg: 'abyss' },
    c5_g_abyss1_3: { enemies: ['c5_abyssworm', 'c5_ashhand', 'c5_abyssworm'], bg: 'abyss' },
    c5_g_ashhands: { enemies: ['c5_ashhand', 'c5_ashhand'], bg: 'abyss' },
    // 渊喉中层（约 1800~2800；星骸龙出现率 1/6）
    c5_g_abyss2_1: { enemies: ['c5_voidspawn', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_2: { enemies: ['c5_voidspawn', 'c5_ashhand', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_3: { enemies: ['c5_ashhand', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_4: { enemies: ['c5_stardrake'], bg: 'abyss' },
    // Boss
    c5_g_vesta: { enemies: ['c5_lampknight', 'c5_vesta', 'c5_lampknight'], bg: 'tower', bgm: 'boss2' },
    c5_g_fallen: { enemies: ['c5_fallen'], bg: 'abyss', bgm: 'greycrown' },
    c5_g_maw: { enemies: ['c5_maw_hand_l', 'c5_maw', 'c5_maw_hand_r'], bg: 'abyss', bgm: 'final_boss' },
  },

  // =========================================================================
  // 商店
  // =========================================================================
  shops: {
    c5_items: ['hi_herb', 'ether_drop', 'voice_leaf', 'mint_drop', 'soft_salve', 'clear_incense', 'revive_feather', 'repel_incense', 'c5_elixir', 'c5_star_ether'],
    c5_arms: ['c5_star_plate', 'c5_dawn_vestment', 'c5_master_plate', 'c5_sky_cloak', 'c5_chart_staff', 'c5_resonance_wand', 'c5_mana_pendant'],
  },

  // =========================================================================
  // 支线
  // =========================================================================
  quests: {
    c5_q_stone: { name: '灰色的城', giver: '赛琳', desc: '星冠城里有六尊灰化的市民。请米拉为他们祈祷，解开灰化，然后回报赛琳。', start: 'c5_q_stone_on', done: 'c5_q_stone_done', reward: '魔泉坠、2000 金、清心香×3' },
    c5_q_lastforge: { name: '最后一锤', giver: '托宾', desc: '带回首座七芒星冠的残铁，和布兰、托宾一起打一件真正该打的东西。', start: 'c5_q_lastforge_on', done: 'c5_q_lastforge_done', reward: '布兰领悟「千锻一击」' },
  },

  // =========================================================================
  // 锻造配方（STORY 8.5）
  // =========================================================================
  recipes: {
    c5_r_oath_sword: { result: 'c5_oath_sword', materials: { c5_mat_coreiron: 3, c5_mat_stardust: 3, c2_mat_scale: 2 }, gold: 4000 },
    c5_r_forged_axe: { result: 'c5_forged_axe', materials: { c5_mat_coreiron: 4, c4_mat_frostiron: 2, c3_mat_copper: 2 }, gold: 4000 },
    c5_r_lamp_crest: { result: 'c5_lamp_crest', materials: { c5_mat_stardust: 5, c2_mat_ink: 2, c3_mat_pearl: 2, c4_mat_ashstone: 2 }, gold: 6000 },
  },

  // =========================================================================
  // 说话人（本章首次登场的角色）
  // =========================================================================
  speakers: {
    vesta:      { name: '首座维斯塔', portrait: 'vesta' },
    knight:     { name: '赛琳' },
    c5_knight:  { name: '灯卫骑士' },
    c5_medic:   { name: '随军修女' },
    c5_acolyte: { name: '见习修士' },
    c5_citizen: { name: '市民' },
    c5_maw:     { name: '渊喉之主' },
  },

  // =========================================================================
  // 制作人员表（Leader 接到 DB.credits；content.js 也会自动读取 credits 字段）
  // =========================================================================
  credits: [
    '晨灯物语',
    '',
    '',
    '【主演】',
    '塞拉斯',
    '米拉',
    '布兰',
    '艾琳',
    '洛温·格林',
    '',
    '【以及灯下的人们】',
    '老格林　托宾　奥德村长',
    '赛弗林导师　老海德　霍尔姆院长',
    '杜朗港务长　萨迪娅长老　塔希尔',
    '伊格　卢卡老修士　赛琳',
    '首座维斯塔',
    '',
    '【企划・剧本】',
    '晨灯物语制作组',
    '',
    '【关卡设计】',
    '第一章～第五章 关卡策划组',
    '',
    '【数值设计】',
    '数值策划组',
    '',
    '【程序】',
    '引擎组',
    '',
    '【像素美术】',
    '美术组',
    '',
    '【音乐・音效】',
    '作曲组',
    '',
    '【测试】',
    '晨灯物语制作组 全体成员',
    '',
    '【特别感谢】',
    '每一位玩到这里的你',
    '',
    '',
    '灯，是所有人的。',
    '',
    '',
    '—— 完 ——',
  ],
};

