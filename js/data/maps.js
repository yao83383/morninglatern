// 《晨灯物语》地图数据。字符 legend 见 docs/GDD.md 4.2，事件格式见 docs/DATA_SPEC.md。
// 约定：门 / 楼梯 / 地图图标上放 warp；落点放在入口旁边一格（不与任何 warp 重叠）。
// 室内是独立的小地图（13x9 / 15x9 / 15x11），比一屏小。

module.exports = {
  // ==================================================================
  // 晨风村 32x22
  // 门：村长家(5,4) 守灯人家(26,4) 教堂(5,11) 杂货店(26,10) 武器防具店(5,17) 旅店(26,17)
  // 北口(15,0)(16,0) → 原野；中央广场星灯 L(15,10)
  // ==================================================================
  village: {
    name: '晨风村',
    tiles: [
      'TTTTTTTTTTTTTTT==TTTTTTTTTTTTTTT',
      'T,........"....==i..."........,T',
      'T.rrrrrrr......==......rrrrrrr.T',
      'T.rrrrrrr..,...==...,..rrrrrrr.T',
      'T.wnwdwnw......==......wnwdwnw.T',
      'T....=.........==.........=....T',
      'T."..======================..".T',
      'T........,...i.==.....,........T',
      'T.rrrrrrr..==========..rrrrrrr.T',
      'T.rrrrrrr."=o========".rrrrrrr.T',
      'T.rrrrrrr..====L=====..wnwdwnw.T',
      'T.wnwdwnw."=========="....=....T',
      'T....=.....==========.....=....T',
      'T..,.======================.,..T',
      'T......""......==......""......T',
      'T.rrrrrrr~~~~..==..fff.rrrrrrr.T',
      'T.rrrrrrr~~~~..==......rrrrrrr.T',
      'Txwnwdwnwx...""==""....wnwdwnwXT',
      'T....=...X.....==.....x...=....T',
      'T....======================....T',
      'T,...........,....,............T',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    encounter: null,
    dark: false,
    events: [
      // 出入口
      { id: 'to_field_a', type: 'warp', x: 15, y: 0, to: 'field', tx: 20, ty: 25, dir: 'up' },
      { id: 'to_field_b', type: 'warp', x: 16, y: 0, to: 'field', tx: 20, ty: 25, dir: 'up' },
      { id: 'door_elder', type: 'warp', x: 5,  y: 4,  to: 'elder_house', tx: 6, ty: 7, dir: 'up' },
      { id: 'door_home',  type: 'warp', x: 26, y: 4,  to: 'home',        tx: 6, ty: 7, dir: 'up' },
      { id: 'door_church',type: 'warp', x: 5,  y: 11, to: 'church',      tx: 7, ty: 9, dir: 'up' },
      { id: 'door_items', type: 'warp', x: 26, y: 10, to: 'shop_items',  tx: 6, ty: 7, dir: 'up' },
      { id: 'door_arms',  type: 'warp', x: 5,  y: 17, to: 'shop_arms',   tx: 6, ty: 7, dir: 'up' },
      { id: 'door_inn',   type: 'warp', x: 26, y: 17, to: 'inn',         tx: 7, ty: 7, dir: 'up' },

      // 广场
      { id: 'lamp',       type: 'sign', x: 15, y: 10, script: 'lamp_check' },
      { id: 'sign_plaza', type: 'sign', x: 13, y: 7,  script: 'sign_plaza' },
      { id: 'sign_north', type: 'sign', x: 17, y: 1,  script: 'sign_north' },
      { id: 'well',       type: 'sign', x: 12, y: 9,  script: 'well' },
      { id: 'save_v',     type: 'save', x: 18, y: 8 },
      { id: 'elder_plaza', type: 'npc', x: 14, y: 11, sprite: 'elder', dir: 'up', move: 'still', script: 'lamp_check', showIf: 'got_shard' },

      // 村民
      { id: 'vm_plaza',  type: 'npc', x: 11, y: 10, sprite: 'villager_m', dir: 'right', move: 'still',  script: 'talk_vm_plaza' },
      { id: 'vf_road',   type: 'npc', x: 22, y: 7,  sprite: 'villager_f', dir: 'down',  move: 'wander', script: 'talk_vf_road' },
      { id: 'vm_pond',   type: 'npc', x: 7,  y: 13, sprite: 'villager_m', dir: 'down',  move: 'wander', script: 'talk_vm_pond' },
      { id: 'kid_a',     type: 'npc', x: 19, y: 11, sprite: 'child',      dir: 'left',  move: 'wander', script: 'talk_kid_a' },
      { id: 'kid_b',     type: 'npc', x: 12, y: 18, sprite: 'child',      dir: 'up',    move: 'wander', script: 'talk_kid_b' },
      { id: 'vf_inn',    type: 'npc', x: 22, y: 19, sprite: 'villager_f', dir: 'left',  move: 'wander', script: 'talk_vf_inn' },

      // 宝箱
      { id: 'chest_v1', type: 'chest', x: 1,  y: 1,  item: 'herb', qty: 2 },
      { id: 'chest_v2', type: 'chest', x: 30, y: 20, gold: 80 },
      { id: 'chest_v3', type: 'chest', x: 1,  y: 20, item: 'revive_feather', qty: 1 },
    ],
  },

  // ==================================================================
  // 守灯人的家 13x9（开场所在地）
  // ==================================================================
  home: {
    name: '守灯人的家',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwnwwwwwnwww',
      'w_B___cc__B_w',
      'w_B_______B_w',
      'w___________w',
      'w___________w',
      'w___________w',
      'wx_________Xw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 6, y: 8, to: 'village', tx: 26, ty: 5, dir: 'down' },
      // 老格林躺在左边的床旁（npc 不能站在阻挡格上，所以放在床边的地板上）
      { id: 'keeper',  type: 'npc', x: 3, y: 3, sprite: 'keeper', dir: 'left',  move: 'still', script: 'talk_keeper' },
      { id: 'elder_h', type: 'npc', x: 5, y: 4, sprite: 'elder',  dir: 'right', move: 'still', script: 'talk_keeper', hideIf: 'intro_done' },
      { id: 'mira_h',  type: 'npc', x: 7, y: 4, sprite: 'mira',   dir: 'left',  move: 'still', script: 'talk_keeper', hideIf: 'intro_done' },
      { id: 'shelf',   type: 'sign', x: 6, y: 2, script: 'home_shelf' },
    ],
  },

  // ==================================================================
  // 村长家 13x9
  // ==================================================================
  elder_house: {
    name: '村长家',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wXX_______XXw',
      'w___ccccc___w',
      'w___________w',
      'w___________w',
      'w__________Bw',
      'w__________Bw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',  type: 'warp', x: 6, y: 8, to: 'village', tx: 5, ty: 5, dir: 'down' },
      { id: 'elder', type: 'npc', x: 6, y: 4, sprite: 'elder', dir: 'down', move: 'still', script: 'talk_elder', hideIf: 'got_shard' },
      { id: 'desk',  type: 'sign', x: 6, y: 3, script: 'elder_desk' },
    ],
  },

  // ==================================================================
  // 教堂 15x11
  // ==================================================================
  church: {
    name: '晨风村教堂',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwnwwwnwwwnwww',
      'wlsss_____ssslw',
      'wssssscccsssssw',
      'wsssssssssssssw',
      'wsccccsssccccsw',
      'wsssssssssssssw',
      'wsccccsssccccsw',
      'wsssssssssssssw',
      'wsssssssssssssw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',  type: 'warp', x: 7, y: 10, to: 'village', tx: 5, ty: 12, dir: 'down' },
      { id: 'nun',   type: 'npc', x: 7, y: 4, sprite: 'nun', dir: 'down', move: 'still', script: 'talk_nun' },
      { id: 'altar', type: 'sign', x: 7, y: 3, script: 'church_altar' },
      { id: 'vf_pray', type: 'npc', x: 11, y: 8, sprite: 'villager_f', dir: 'up', move: 'still', script: 'talk_vf_pray' },
    ],
  },

  // ==================================================================
  // 杂货店 13x9（隔着柜台交易：调查柜台）
  // ==================================================================
  shop_items: {
    name: '杂货店',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wxx_______XXw',
      'w___________w',
      'wcccccccccccw',
      'w___________w',
      'w___________w',
      'wx_________Xw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',     type: 'warp', x: 6, y: 8, to: 'village', tx: 26, ty: 11, dir: 'down' },
      { id: 'merchant', type: 'npc', x: 6, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'shop_items' },
      { id: 'counter',  type: 'sign', x: 6, y: 4, script: 'shop_items' },
    ],
  },

  // ==================================================================
  // 武器防具店 13x9
  // ==================================================================
  shop_arms: {
    name: '武器防具店',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wX_________Xw',
      'wX_________xw',
      'w_ccccccccc_w',
      'w___________w',
      'w___________w',
      'wX________xXw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',    type: 'warp', x: 6, y: 8, to: 'village', tx: 5, ty: 18, dir: 'down' },
      { id: 'smith',   type: 'npc', x: 6, y: 3, sprite: 'villager_m', dir: 'down', move: 'still', script: 'shop_arms' },
      { id: 'counter', type: 'sign', x: 6, y: 4, script: 'shop_arms' },
    ],
  },

  // ==================================================================
  // 旅店 15x9
  // ==================================================================
  inn: {
    name: '晨风旅店',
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
    dark: false,
    events: [
      { id: 'exit',      type: 'warp', x: 7, y: 8, to: 'village', tx: 26, ty: 18, dir: 'down' },
      { id: 'innkeeper', type: 'npc', x: 4, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'inn' },
      { id: 'counter',   type: 'sign', x: 4, y: 4, script: 'inn' },
      { id: 'tobin',     type: 'npc', x: 10, y: 6, sprite: 'apprentice', dir: 'left', move: 'still', script: 'talk_tobin_inn', showIf: 'met_tobin' },
    ],
  },

  // ==================================================================
  // 原野 40x30：南端村庄 V(20,26)，北端洞窟 C(20,3)，中部河流、桥(20,14~15)
  // 东侧山口 (39,11) → world(12,51)，第二章开放
  // ==================================================================
  field: {
    name: '晨风原野',
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^...^^^C^^^...^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^......=......^^^^^^^^^^^^^',
      '^^..................=.................^^',
      '^^.TTTTTT...........=...TTTTT.........^^',
      '^^.TTTTTT...........=...TTTTT..^^^^^..^^',
      '^^.TT..TT......,.,..=...TTTTT..^^^^^..^^',
      '^^.TTT.TT.......,...=..........^^^^^..^^',
      '^^.TTT.TT.....""....=..........^^^^^..^^',
      '^^..........,.......=..,..............==',
      '^^.......,..........=.....""..,...,...^^',
      '^^::::::::::::::::::=:::::::::::::::::^^',
      '^^~~~~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~~^^',
      '^^~~~~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~~^^',
      '^^::::::::::::::::::=:::::::::::::::::^^',
      '^^........^^^.......=.................^^',
      '^^........^^^.......=.........TTTTTT..^^',
      '^^.TTTTT............=....,....TTTTTT..^^',
      '^^.TTTTT.......,....=.""......TT,,TT..^^',
      '^^.TTTTT............=.........TT,,TT..^^',
      '^^.TTTTT..TTTT..."..=.....^^..TTT,TT..^^',
      '^^........TTTT......=.....^^..TTT,TT..^^',
      '^^......,.TTTT..,...=i..,.............^^',
      '^^..................=.................^^',
      '^^................TTVTT...............^^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
    ],
    encounter: { steps: 22, groups: ['f_jelly2', 'f_wolf', 'f_jelly_shroom', 'f_wolf2', 'f_beetle', 'f_shroom3'] },
    dark: false,
    events: [
      { id: 'to_village', type: 'warp', x: 20, y: 26, to: 'village', tx: 15, ty: 1, dir: 'down' },
      { id: 'to_cave',    type: 'warp', x: 20, y: 3,  to: 'cave1',   tx: 17, ty: 23, dir: 'up' },
      { id: 'sign_road',  type: 'sign', x: 21, y: 24, script: 'sign_road' },
      { id: 'tut',        type: 'trigger', x: 20, y: 23, script: 'field_tutorial', once: true },
      { id: 'chest_f1',   type: 'chest', x: 5, y: 8,  item: 'ether_drop', qty: 2 },
      { id: 'chest_f2',   type: 'chest', x: 32, y: 20, item: 'hi_herb', qty: 1 },
      // 第一章毒伞菇提示（STORY 第 9 节 4 号）：过桥进入北半边原野时
      { id: 'tut_poison', type: 'trigger', x: 20, y: 13, script: 'field_poison_tip', once: true },
      // 第二章：东侧山口通往大地图 world（c2_started 之前被巨石挡住）
      { id: 'to_world',   type: 'warp', x: 39, y: 11, to: 'world', tx: 12, ty: 51, dir: 'down', showIf: 'c2_started' },
      { id: 'east_rock',  type: 'block', x: 39, y: 11, sprite: 'boulder', hideIf: 'c2_started', script: 'c2_field_rock' },
    ],
  },

  // ==================================================================
  // 回音洞窟 B1 34x26：入口 <(17,24)，下层 >(30,2)
  // 西厅宝箱、东厅宝箱、西北密室宝箱；中央大厅为布兰事件
  // ==================================================================
  cave1: {
    name: '回音洞窟 B1',
    tiles: [
      '##################################',
      '##################################',
      '##-----####################--->-##',
      '##-----###---------------##-----##',
      '##-----###--R---------R--##-----##',
      '##-----------------------##-----##',
      '##------------R-----------------##',
      '##########------------------R---##',
      '##########---------------##-----##',
      '##########-R-----------*-#########',
      '##########---------------#########',
      '################---###############',
      '##------########-----#############',
      '##------########-----#############',
      '##------########---#######------##',
      '##--R---########---#######------##',
      '##------########---#######--*---##',
      '##-----------------#######------##',
      '##---R--------------------------##',
      '##------########-------------R--##',
      '##------########---#######-*----##',
      '################---#######------##',
      '################---###############',
      '################---###############',
      '################-<-###############',
      '##################################',
    ],
    encounter: { steps: 20, groups: ['c1_bat2', 'c1_imp_bat', 'c1_bones', 'c1_wisp_bat', 'c1_imp2', 'c1_bat3'] },
    dark: true,
    events: [
      { id: 'to_field', type: 'warp', x: 17, y: 24, to: 'field', tx: 20, ty: 4, dir: 'down' },
      { id: 'to_b2',    type: 'warp', x: 30, y: 2,  to: 'cave2', tx: 3,  ty: 18, dir: 'up' },
      { id: 'entry_talk', type: 'trigger', x: 17, y: 22, script: 'cave1_enter', once: true },
      { id: 'save_c1',  type: 'save', x: 20, y: 12 },
      // 布兰事件：踩进大厅入口任意一格触发
      { id: 'bran_t1', type: 'trigger', x: 16, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_t2', type: 'trigger', x: 17, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_t3', type: 'trigger', x: 18, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_npc', type: 'npc', x: 17, y: 6, sprite: 'bran', dir: 'down', move: 'still', script: 'bran_meet', hideIf: 'bran_joined' },
      // 宝箱
      { id: 'chest_c1a', type: 'chest', x: 3,  y: 13, item: 'hi_herb', qty: 2 },
      { id: 'chest_c1b', type: 'chest', x: 30, y: 20, gold: 150 },
      { id: 'chest_c1c', type: 'chest', x: 2,  y: 2,  item: 'echo_blade', qty: 1 },
      { id: 'chest_c1d', type: 'chest', x: 31, y: 8,  item: 'ether_drop', qty: 2 },
    ],
  },

  // ==================================================================
  // 回音洞窟 B2 28x22：入口 <(3,19)，存档室(14,7)，Boss 厅 x18~26
  // ==================================================================
  cave2: {
    name: '回音洞窟 B2',
    tiles: [
      '############################',
      '############################',
      '##################DDDDDDDDD#',
      '#----#############DDDDDDDDD#',
      '#----#############DPDDDDDPD#',
      '#----#############DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--------------#DDDDDDDDD#',
      '###---------------DPDDDDDPD#',
      '###--#######------DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--#############DDDDDDDDD#',
      '###--#############DDDDDDDDD#',
      '###--######-----##DDDDDDDDD#',
      '##------###-----##DPDDDDDPD#',
      '##------###--R--##DDDDDDDDD#',
      '##--------------##DDDDDDDDD#',
      '##--------------##DDDDDDDDD#',
      '##-<----###-----############',
      '############################',
      '############################',
    ],
    encounter: { steps: 18, groups: ['cv2_bones2', 'cv2_mix', 'cv2_beetle', 'cv2_wisp2', 'cv2_bat3'] },
    dark: true,
    events: [
      { id: 'to_b1',  type: 'warp', x: 3, y: 19, to: 'cave1', tx: 29, ty: 2, dir: 'left' },
      { id: 'save_c2', type: 'save', x: 14, y: 7 },
      { id: 'tobin',  type: 'npc', x: 2, y: 4, sprite: 'apprentice', dir: 'down', move: 'still', script: 'tobin_found', hideIf: 'met_tobin' },
      { id: 'chest_c2a', type: 'chest', x: 15, y: 14, item: 'starlace_robe', qty: 1 },
      { id: 'chest_c2b', type: 'chest', x: 15, y: 19, item: 'revive_feather', qty: 2 },
      { id: 'pre_boss', type: 'trigger', x: 16, y: 9, script: 'pre_boss', once: true },
      // Boss 厅：灰冕一直站在大厅深处；踏进大厅即触发 Boss 战
      { id: 'boss_t1', type: 'trigger', x: 18, y: 9,  script: 'boss_event', hideIf: 'golem_down' },
      { id: 'boss_t2', type: 'trigger', x: 18, y: 10, script: 'boss_event', hideIf: 'golem_down' },
      { id: 'greycrown', type: 'npc', x: 23, y: 10, sprite: 'greycrown', dir: 'left', move: 'still', script: 'boss_event', hideIf: 'greycrown_gone' },
    ],
  },
};
