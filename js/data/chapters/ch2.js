// 《晨灯物语》第二章「沉默的书页」+ 世界大地图 world
// 依据 docs/STORY.md 第 3、4、10 节。格式见 docs/DATA_SPEC.md、docs/ENGINE_V2.md。
//
// 主线 flag：c2_started → c2_arrived → c2_met_eileen / eileen_joined → c2_met_heid → c2_seal_open
//   → c2_p1（1F 推石）→ c2_pw / c2_pe → c2_north_open（2F 潮闸）→ c2_severin_free → c2_inner_open
//   → c2_boss_down → c2_greycrown_met → c2_lamp_lit → c2_done
// 支线：c2_q_lostgirl_on / c2_girl_found / c2_q_lostgirl_done；c2_q_books_on / c2_q_books_done
//
// 巨石：各自用 fixedIf 绑定自己的压力板 flag（压上后位置写入存档；没压上就离开地图则复位）。
//
// 推石防卡死：闸门所在格和门口内侧格各放一个 once 的空 trigger（c2_noop）。
// 引擎不允许把巨石推到 warp / trigger 格上，所以巨石永远进不了门洞。
'use strict';
const SCRIPTS = require('../scripts.js');
const DB = require('../db.js');

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ==================================================================
// 大地图 world 80x60（坐标按 STORY 10.3 定死）
//   北方冰原 x6–58 / y1–11（四周全是雪山 m，只有北岸码头 (24,12) 能上岸）
//   海峡 y12–15；本陆 x2–50 / y16–57；中央环山 x22–38 / y16–30；雾沼 x6–20 / y30–42；赤砂洲 x56–78 / y38–58
//   晨风原野 V(12,50) 落点 (12,51)；沉书塔/雾沼 Q(14,36) 落点 (14,37)；潮鸣港 U(46,44) 落点 (46,45)
//   潮鸣港码头 O(47,44)，船初始格 (48,44)=~；萨鲁姆 U(66,48) 落点 (66,49)
//   北岸码头 O(24,12)，(24,13)=~；霜钟镇 U(24,6) 落点 (24,7)；中央山口 =(30,30)；星冠城 A(30,22) 落点 (30,23)
// ==================================================================
const WORLD_EVENTS = [
  { id: 'c2_w_morning', type: 'trigger', x: 12, y: 50, script: 'c2_enter_morning' },
  { id: 'c2_w_marsh', type: 'trigger', x: 14, y: 36, script: 'c2_enter_marsh' },
  { id: 'c2_w_port', type: 'trigger', x: 46, y: 44, script: 'c2_enter_port' },
  // 第一次走上大地图的提示：落点 (12,51) 本身不会触发 trigger，所以放在它周围三格
  { id: 'c2_w_tip_a', type: 'trigger', x: 11, y: 51, script: 'c2_tip_world', once: true },
  { id: 'c2_w_tip_b', type: 'trigger', x: 13, y: 51, script: 'c2_tip_world', once: true },
  { id: 'c2_w_tip_c', type: 'trigger', x: 12, y: 52, script: 'c2_tip_world', once: true },
  { id: 'c2_w_north_ice', type: 'block', x: 24, y: 12, sprite: 'ice_block', hideIf: 'c4_started', script: 'c2_north_ice' },
  { id: 'c2_w_pass_seal', type: 'block', x: 30, y: 30, sprite: 'seal', hideIf: 'c5_pass_open', script: 'c2_pass_sealed' },
];
// 其他章节的入口：脚本由各章自己定义。对应章节文件合入后才会出现（避免引用不存在的脚本）。
const WORLD_LATER = [
  { id: 'c3_w_oasis', type: 'trigger', x: 66, y: 48, script: 'c3_enter_oasis' },
  { id: 'c4_w_frostbell', type: 'trigger', x: 24, y: 6, script: 'c4_enter_frostbell' },
  { id: 'c5_w_capital', type: 'trigger', x: 30, y: 22, script: 'c5_enter_capital' },
];
const SEA_GROUPS = ['c3_g_sea1', 'c3_g_sea2', 'c3_g_sea3'];

const maps = {
  world: {
    name: '艾瑟兰',
    world: true,
    bgm: 'world',
    tiles: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSmSSSSmSmSmSmSmmSSmSSSSSSmmmmSmmSSSmmSmmSmSSmSmSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSYSSYSSYSSSSYSSSSSSmSSSSSSSSSSSIIIIIIISSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSmSSmSSSSSSSSSSSSSSSSSSSSSSSSSIIIIIIISSmSYSSSYSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSYmSSSSSSSSSSSSSSSSSSmSYSSSSmYSIIIIIIISSYSmSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSSSYSSSSSSSSUSSSSmSSSmSSmSYSIIIIIIImSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSYYSSSSSSSmSSSSS=SSSSSSSSmSSSmYSSYSSSSSSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSSmSSSSSSSSS=SSSSSYSSmSSSSSSSSSSSSYYSmSSSmSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSmSYSYSSSSSm=SSmSSSYSYmSYSSmSSSSSSmSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSmmmSSSSSSSmmS=mSmSmmSmSSmmmmmSSSSSmSSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmmmmmmmmmmmmmmmmm=mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~O~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..................^^^^^^^^^^^^^^^^^........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.,..............,^^^^^^^^^^^^^^^^^...,....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~.....^^^."...""...^^ggggggggggggg^^...T.T....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..^^^^^^..T..,.,.^^gggg,gggg,ggg^^...TTTTT..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.,^^^^^^^.,......^^g,ggg,ggg^^gg^^..TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..^^^^^^^^.......^^gg^gggggggggg^^."TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..^^^^^^^^^.......^^ggggggAggg^^g^^..TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~....^^^^^^^^.......^^gggggg=gggg^g^^...TTTTT.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~.....^^^^^^^....,...^^gg^ggg=gggg^g^^.,".TTT..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~......^^^^^^..^^."T.^^ggggg,=g,gggg^^.......T..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~......^^...^^^^....^^g,,ggg=gggg^g^^......".,.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..........^^^^^...^^gggg^g=ggg,gg^^...........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..T......,^^^^...^^gggggg=gggggg^^T.."..,....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~........."^^.....^^^^^^^^=^^^^^^^^.....,..,..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vTTv~vT~vvvvvvv.^^^^^^^^=^^^^^^^^...........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..vvvTvvvvvvvvvv~........,=.......,....,......~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~...vvTvTvTvTvv~v~v...."....=...............T,.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~....vvTvT~vvvTvvvvv..,...,..=....,...TT........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~....v~v~~v~vvvvvvvv,........=.......TTTTT.....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~,..vv~Tvvvvvvvvvv~.."......=......TTTTTTT,...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..TvvvvvvvQvvvTvv...,.....=..T.."TTTTTTT....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vvTv~vvvvTTvvTv......,..=".....TTTTTT.T...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vvvTTvvvvTv~vvv..".....T=.......TTTTT.....~~~~~~~~~~~:::::::::::::::~~~~~~',
      '~~~~~.vvvvvv~vb~vvvv~.........=.....^^.TT........~~~~~~~::z:::::K::::::zK::z~~~~',
      '~~~~..vTTv~vvvvvvv~Tv...,.....=,..^^^^^........".~~~~~~~::a:::::::::::a:K::z~~~~',
      '~~~.,.vvvvvvvvvvvT~vv........"=...^^^^^....,...~~~~~~~~~~::a::Kz:z:::a:z:::K~~~~',
      '~~....vTvv~~~v=v~Tv~v.T.......=....^^^..,......~~~~~~~~~~~:::::K:::az::aza::~~~~',
      '~~..,T....,..,=...............=.,".^^^....,,,..~~~~~~~~~~~a:z:zKz:z:::::a::::~~~',
      '~~~..TTTT...===..,........T...=....,.,.,......UO~~~~~~~~~~~a::::::::::::z::::~~~',
      '~~~~TTTTT...=............T....=================~~~~~~~~~~~~zz:K:::Kz:::K:z:z:~~~',
      '~~~~~TTTTT..=...===============.......,...,"T..~~~~~~~~~~~:::::::::::zK:::K:::~~',
      '~~~~~TTTTT..=...=..........."TTTT.T........T...~~~~~~~~~~~:::a:K:~:~:::::::z::~~',
      '~~~~~TTTT...=...=T..".......TTTTT......,......."~~~~~~~~~:z:aaz:::U::::::zK:::~~',
      '~~~~TTTTT...=...=..,TT..,....TTTT......,....T...~~~~~~~~:::za::::::::::Kz:K:::~~',
      '~~~.,TTT....V.,.=,TTTTT.......TT,........^^^....~~~~~~~~::z::::::::::::::KaK:~~~',
      '~~..........=...=TTTTTT.....,....,..,...^^^^^...~~~~~~~~::::::::::z::::::::::~~~',
      '~~..........=...=TTTTTTT......,...,.,...^^^^^^..~~~~~~~~~:aKa::::::::a:K:z:a~~~~',
      '~~~.,.......=====.TTTTTT.,..T.....T....^^^^^^^.,.~~~~~~~~~::::::a::::z::a::a~~~~',
      '~~~~........T.T.".TTTTT.......","..T....^^^^^^.T.~~~~~~~~~~zz:a:::zKz:::::::~~~~',
      '~~~~~.......,."."..TTT........T....T..".^^^^^T....~~~~~~~~~Kz:z:aa::Kz::::::~~~~',
      '~~~~~~~"..,..."..."......"..,.."..........^^..~~~~~~~~~~~~~::::::z:::::K:z:::~~~',
      '~~~~~~~.......................................~~~~~~~~~~~~:K:::z:::aK:z::::a:~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~:::::::::::::::~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    encounter: null,
    dark: false,
    get events() {
      return WORLD_EVENTS.concat(WORLD_LATER.filter((e) => SCRIPTS[e.script]));
    },
    get seaEncounter() {
      const groups = SEA_GROUPS.filter((g) => DB.groups && DB.groups[g]);
      return groups.length ? { steps: 28, groups } : null;
    },
  },

  // ==================================================================
  // 潮鸣港 36x28：西口 (0,13) → world；书院门 (17,4)；铁锚铺 (5,9)；海鸥亭 (23,9)；海灯 (32,3)
  // 码头栈桥 y21~22，两条突堤 x10 / x20；广场井 (16,15)；海边小祭坛 (3,16)
  // ==================================================================
  c2_town: {
    name: '潮鸣港',
    bgm: 'port',
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT~~~~~~',
      'T.........rrrrrrrrrrrrrr......~WWW:~',
      'T..TT.....rrrrrrrrrrrrrr...T..~WWW:~',
      'T..T......rrrrrrrrrrrrrr...T..~WdW:~',
      'T.........wnwnwnwdwnwnww......~::::~',
      'T................=============b::::~',
      'T................=............~::::~',
      'T.rrrrrrr........=..rrrrrrr...~~~~~~',
      'T.rrrrrrr........=..rrrrrrr...~~~~~~',
      'T.wnwdwnw........=..wnwdwnw...~~~~~~',
      'T.x..=...X.......=.....=....T.~~~~~~',
      'T....=...........=.....=......~~~~~~',
      'T....=...........=.....=......~~~~~~',
      '==============================~~~~~~',
      'T.............=....i..........~~~~~~',
      'T.".".......".=.o.............~~~~~~',
      'T..h........".=.....".........~~~~~~',
      'T.".L.........=...."..........~~~~~~',
      'T.......T.....=............T..~~~~~~',
      'T......T......=...............~~~~~~',
      'T.............=...............~~~~~~',
      'T..xXOOOOOOOOOOOOOOOOOOOOOOOxx~~~~~~',
      'T..xOOOOOOOOOOOOOOOOOOOOOOOOOX~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'to_world', type: 'warp', x: 0, y: 13, to: 'world', tx: 46, ty: 45, dir: 'down' },
      { id: 'door_academy', type: 'warp', x: 17, y: 4, to: 'c2_academy', tx: 10, ty: 11, dir: 'up' },
      { id: 'door_shop', type: 'warp', x: 5, y: 9, to: 'c2_shop', tx: 7, ty: 7, dir: 'up' },
      { id: 'door_inn', type: 'warp', x: 23, y: 9, to: 'c2_inn', tx: 7, ty: 7, dir: 'up' },
      { id: 'door_light', type: 'warp', x: 32, y: 3, to: 'c2_lighthouse', tx: 6, ty: 7, dir: 'up' },

      { id: 'anvil', type: 'block', x: 8, y: 10, sprite: 'anvil', script: 'c2_anvil' },
      { id: 'sign_port', type: 'sign', x: 19, y: 14, script: 'c2_sign_port' },
      { id: 'well', type: 'sign', x: 16, y: 15, script: 'c2_well' },
      { id: 'shrine', type: 'sign', x: 3, y: 16, script: 'c2_shrine' },

      { id: 'nun', type: 'npc', x: 3, y: 17, sprite: 'nun', dir: 'up', move: 'still', script: 'c2_talk_nun' },
      { id: 'child', type: 'npc', x: 16, y: 16, sprite: 'child', dir: 'down', move: 'wander', script: 'c2_talk_child' },
      { id: 'captain', type: 'npc', x: 20, y: 22, sprite: 'captain', dir: 'down', move: 'still', script: 'c2_talk_captain' },
      { id: 'sailor', type: 'npc', x: 10, y: 21, sprite: 'sailor', dir: 'down', move: 'still', script: 'c2_talk_sailor' },
      { id: 'fisher', type: 'npc', x: 25, y: 22, sprite: 'villager_f', dir: 'down', move: 'still', script: 'c2_talk_fisher' },
      { id: 'lili', type: 'npc', x: 26, y: 22, sprite: 'child', dir: 'left', move: 'still', script: 'c2_talk_lili_home', showIf: 'c2_girl_found' },
      { id: 'vm_road', type: 'npc', x: 9, y: 13, sprite: 'villager_m', dir: 'right', move: 'wander', script: 'c2_talk_vm_road' },
    ],
  },

  // 港口商铺「铁锚铺」15x9：左柜台杂货，右柜台武器防具（店主就是铁锚铺老板）
  c2_shop: {
    name: '铁锚铺',
    bgm: 'port',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwnwwwwwwwnwww',
      'wxX___w_____kXw',
      'w_____w_______w',
      'wccccc___cccccw',
      'w_____________w',
      'w_____________w',
      'wX___________xw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c2_town', tx: 5, ty: 10, dir: 'down' },
      { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c2_shop_items' },
      { id: 'smith', type: 'npc', x: 11, y: 3, sprite: 'villager_m', dir: 'down', move: 'still', script: 'c2_shop_arms' },
    ],
  },

  // 旅店「海鸥亭」15x9
  c2_inn: {
    name: '海鸥亭',
    bgm: 'port',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwwnwwwwwwnwww',
      'w_________B_B_w',
      'w_________B_B_w',
      'w_ccccc_______w',
      'w_____________w',
      'w_______XX____w',
      'wx___________xw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c2_town', tx: 23, ty: 10, dir: 'down' },
      { id: 'innkeeper', type: 'npc', x: 4, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c2_inn' },
      { id: 'sailor2', type: 'npc', x: 11, y: 5, sprite: 'sailor', dir: 'left', move: 'still', script: 'c2_talk_sailor2' },
      { id: 'table', type: 'sign', x: 8, y: 6, script: 'c2_inn_table' },
    ],
  },

  // 群星书院 21x13：门 (10,12)；院长 (10,3)；管理员隔着柜台 (3,7)
  c2_academy: {
    name: '群星书院',
    bgm: 'academy',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWW',
      'WkkkkkkkkkkkkkkkkkkkW',
      'W_P______ccc______P_W',
      'W_________t_________W',
      'W_kkkkk___t___kkkkk_W',
      'W_kkkkk___t___kkkkk_W',
      'W_________t_________W',
      'W_________t_________W',
      'Wccccc____t___kkkkk_W',
      'W_________t___kkkkk_W',
      'W_________t_________W',
      'W_________t_________W',
      'WWWWWWWWWWdWWWWWWWWWW',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 10, y: 12, to: 'c2_town', tx: 17, ty: 5, dir: 'down' },
      { id: 'dean', type: 'npc', x: 10, y: 3, sprite: 'elder', dir: 'down', move: 'still', script: 'c2_talk_dean' },
      { id: 'eileen', type: 'npc', x: 10, y: 5, sprite: 'eileen', dir: 'up', move: 'still', script: 'c2_academy_scene', hideIf: 'eileen_joined' },
      { id: 'librarian', type: 'npc', x: 3, y: 7, sprite: 'scholar', dir: 'down', move: 'still', script: 'c2_talk_librarian' },
      { id: 'student1', type: 'npc', x: 15, y: 7, sprite: 'scholar', dir: 'left', move: 'still', script: 'c2_talk_student1' },
      { id: 'student2', type: 'npc', x: 17, y: 11, sprite: 'villager_f', dir: 'up', move: 'still', script: 'c2_talk_student2' },
      { id: 'severin', type: 'npc', x: 6, y: 9, sprite: 'severin', dir: 'down', move: 'still', script: 'c2_talk_severin', showIf: 'c2_severin_free' },
      { id: 'shelf', type: 'sign', x: 4, y: 5, script: 'c2_shelf' },
      // 进门后第一步就触发艾琳与院长的争执
      ...range(1, 19).map((x) => ({ id: 'scene_' + x, type: 'trigger', x, y: 10, script: 'c2_academy_scene', hideIf: 'c2_met_eileen' })),
    ],
  },

  // 海灯 13x9（灯在顶层）：灯 L(6,1)；老海德 (2,3)
  c2_lighthouse: {
    name: '海灯',
    bgm: 'port',
    tiles: [
      'WWWWWWWWWWWWW',
      'W_____L_____W',
      'W___________W',
      'WB__________W',
      'WB_______x__W',
      'W___________W',
      'W__X______X_W',
      'W___________W',
      'WWWWWWdWWWWWW',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c2_town', tx: 32, ty: 4, dir: 'down' },
      { id: 'lamp', type: 'sign', x: 6, y: 1, script: 'c2_lamp_check' },
      { id: 'heid', type: 'npc', x: 2, y: 3, sprite: 'lightkeeper', dir: 'right', move: 'still', script: 'c2_talk_heid' },
      ...range(1, 11).map((x) => ({ id: 'heid_t' + x, type: 'trigger', x, y: 6, script: 'c2_heid_scene', showIf: 'eileen_joined', hideIf: 'c2_met_heid' })).filter((e) => e.x !== 3 && e.x !== 10),
    ],
  },

  // ==================================================================
  // 雾沼 40x30：南口 (20,29) → world；北端沉书塔塔基 Q(20,3)（封印叠在上面）
  // 东北角死胡同 (36~38, 2~4) 是支线「雾里的小莉」
  // ==================================================================
  c2_marsh: {
    name: '雾沼',
    bgm: 'marsh',
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTWWWWWWWTTTTTTTTTTTTTTTT',
      'TTvvvvvvv~vvvv~v,WWWWWWWvvvvvvvvvvvvvvTT',
      'Tvvv.vTvvvvvvvTvvWWWQWWWvTvvvvvvvvvvvv"T',
      'T.vvv~vvvvvvvv,,TvvvvvvvvTv,vvTvv~vvvv"T',
      'T,.~vvTv~vTv,vv.~vvvvvvvv~TvvvT~~~~v,vvT',
      'Tv.vvv~~~~~vv.vv~vvvvvv,Tvvv~vv~~~~~v,~T',
      'Tvvv.~~~~~~~vvvvvvvvvv,v.~vvvvvv~~~TvvvT',
      'Tvvv~~~~~~~~~v~v~,T,v....vvvvv.Tv~vvvvvT',
      'T,.Tv~~~~~~~~T,Tv,vTv,vvvvvvTvvvvvvvv,vT',
      'Tvv.vv~~~~~,,vT,v.vvvvvvvvvvv,,.~vv~v,vT',
      'TTvv,vvv~,vv~,v,vvTv.vv~~vvv,v~vvvvvT.vT',
      'T~,vvvvTTTvTvvv,v,vvvvvvv,T~~~~~~~vvv,vT',
      'T,vvvv,vvvv.~v.Tvvvv,vvvTv~~~~~~~~bTvTTT',
      'Tvv~vv,vv~vvTvvTv~Tvvvbvv~~~~~~~~~b~~vvT',
      'Tvv,vv.vvTvTv.vvvvvvvvvbvvbbbbbbbbbTv,~T',
      'Tvv~.vvTv~v.vvvTvvvvvTvvvvv~~~~~~~vvvvvT',
      'Tvvvvv,~,v,vv.bvvvvvv~vv..~vvv~vvvvvT,vT',
      'Tvv~vvvvvvvvbvvvv,.vv,v.vvTvvTvTvTvvvT~T',
      'T~Tvv.v~v~~~~~b~vv~v~,vv,T~vvvv~v,.vvv~T',
      'Tvv~v~vv~~~~~~b~~vvvvvv,vvvvvTT~v,vv,vvT',
      'Tvvvvvvvv~~~~~b~T,vvvv.vv~..~v,vvv.vv.vT',
      'Tvvvvvv.T,vv~~vvvv,vvv,vvv~~~~~vvvv~v~vT',
      'Tvv~vvv~TvvvvvvvT,vvvv,.v~~~~~~~TvvvvvvT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
    ],
    encounter: { steps: 20, groups: ['c2_g_marsh1', 'c2_g_marsh2', 'c2_g_marsh3', 'c2_g_marsh4'] },
    safe: [[19, 24, 21, 29]],
    dark: false,
    events: [
      { id: 'to_world', type: 'warp', x: 20, y: 29, to: 'world', tx: 14, ty: 37, dir: 'down' },
      { id: 'to_tower', type: 'warp', x: 20, y: 3, to: 'c2_dungeon1', tx: 15, ty: 22, dir: 'up' },
      { id: 'seal', type: 'block', x: 20, y: 3, sprite: 'seal', hideIf: 'c2_seal_open', script: 'c2_tower_seal' },
      { id: 'enter', type: 'trigger', x: 20, y: 26, script: 'c2_marsh_enter', once: true },
      { id: 'save', type: 'save', x: 23, y: 5 },
      { id: 'lili', type: 'npc', x: 38, y: 3, sprite: 'child', dir: 'left', move: 'still', script: 'c2_talk_lili', showIf: 'c2_q_lostgirl_on', hideIf: 'c2_girl_found' },
      { id: 'c2_chest_m1', type: 'chest', x: 5, y: 14, item: 'hi_herb', qty: 2 },
      { id: 'c2_chest_m2', type: 'chest', x: 27, y: 6, item: 'voice_leaf', qty: 3 },
      { id: 'c2_chest_m3', type: 'chest', x: 36, y: 2, gold: 300 },
      { id: 'c2_chest_m4', type: 'chest', x: 2, y: 21, item: 'c2_mat_scale', qty: 1 },
    ],
  },

  // ==================================================================
  // 沉书塔 1F 泥淹回廊 30x24：入口门 (15,23)；上楼 <(14,1)
  // 谜题 A：房间内部 x12~16 / y5~8，闸门 (14,4)，巨石 (13,7) → 压力板 (15,7)，门口 (14,9)
  //   解法：站到巨石左侧 (12,7)，向右推两格。
  // ==================================================================
  c2_dungeon1: {
    name: '沉书塔 1F 泥淹回廊',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWW<WWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WEEEEEEEEWWWEEEEEWWWEEEEEEEEEW',
      'WEkkEEkkEWWWEEEEEWWWEEEEEEkkEW',
      'WEEEEEEEEWWWEEEEEWWWEE~~EEEEEW',
      'WEvvEEEEEWWWEEEEEWWWEE~~EEEEEW',
      'WEEvEEEEEWWWWWEWWWWWEEEEEEEEEW',
      'WEEEEEEEEWWEEEEEEEEEEEEEEEEHEW',
      'WEEEEEEEEWWEEEEEEEWWEEEEEEEEEW',
      'WWWWEWWWWWWEEEEEEEWWWWWWWEWWWW',
      'WEEEEEEEEEEEHEEEHEEEEEEEEEEEEW',
      'WEHEEEEEEEEEEEEEEE~~~EEEEEEHEW',
      'WEEvvvvEEEEEEEEEEE~~~EEEEEEEEW',
      'WEEvvvvEEEEEEPEPEEEEEEEEEEEEEW',
      'WEEEEEEEEEEEEEEEEEEEEEvvvvvEEW',
      'WEEEEEEEE~~~EEEEEEEEEEvvvvvEEW',
      'WEEEEEEEE~~~EEEEEEEEEEvvvvvEEW',
      'WEkkEEEEEEEEEEEEEEEEEEEEEEEEEW',
      'WEEEEEEEEEEEEEEEEEEEEEEEEEkkEW',
      'WEEEEEEEEEEEEEEEEEEEEEEEEEEEEW',
      'WWWWWWWWWWWWWWWdWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 22, groups: ['c2_g_t1_1', 'c2_g_t1_2', 'c2_g_t1_3', 'c2_g_t1_4'] },
    safe: [[12, 5, 16, 8]],
    dark: false,
    events: [
      { id: 'to_marsh', type: 'warp', x: 15, y: 23, to: 'c2_marsh', tx: 20, ty: 4, dir: 'down' },
      { id: 'to_2f', type: 'warp', x: 14, y: 1, to: 'c2_dungeon2', tx: 15, ty: 18, dir: 'up' },
      { id: 'save', type: 'save', x: 17, y: 21 },
      { id: 'gate', type: 'block', x: 14, y: 4, sprite: 'gate', hideIf: 'c2_p1' },
      { id: 'rock', type: 'boulder', x: 13, y: 7, fixedIf: 'c2_p1' },
      { id: 'plate', type: 'plate', x: 15, y: 7, flag: 'c2_p1', latch: true, script: 'c2_p1_on' },
      { id: 'c2_tip_boulder', type: 'trigger', x: 14, y: 9, script: 'c2_tip_boulder', once: true },
      { id: 'stele', type: 'stele', x: 14, y: 16, skill: 'veil', hero: 'mira' },
      { id: 'tip_stele_a', type: 'trigger', x: 13, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'tip_stele_b', type: 'trigger', x: 14, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'tip_stele_c', type: 'trigger', x: 15, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'c2_chest_t1a', type: 'chest', x: 2, y: 10, item: 'tome_bolt', qty: 1 },
      { id: 'c2_chest_t1b', type: 'chest', x: 7, y: 5, item: 'c2_mat_scale', qty: 2 },
      { id: 'c2_chest_t1c', type: 'chest', x: 27, y: 5, item: 'c2_mat_bogwood', qty: 2 },
      { id: 'c2_chest_book1', type: 'chest', x: 28, y: 22, item: 'c2_book_1', qty: 1 },
      { id: 'c2_chest_t1d', type: 'chest', x: 1, y: 22, item: 'hi_herb', qty: 2 },
    ],
  },

  // ==================================================================
  // 沉书塔 2F 浸水书库 30x22（dark）：下楼 >(15,19)；上楼 <(25,2)
  // 谜题 B：中厅 x12~18 / y10~18，开关 S(15,12)
  //   西闸 (11,14) showIf c2_sluice；东闸 (19,14) hideIf c2_sluice；北闸 (15,9) hideIf c2_north_open
  //   西室：巨石 (5,13) → 板 (8,16)：从 (4,13) 向右推 3 格，再从 (8,12) 向下推 3 格
  //   东室：巨石 (24,12) → 板 (22,16)：从 (25,12) 向左推 2 格，再从 (22,11) 向下推 4 格
  //   赛弗林被困在西北角的墨池小室，墨封 (6,5)
  // ==================================================================
  c2_dungeon2: {
    name: '沉书塔 2F 浸水书库',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WW_kkkkkk____________kkk_<__WW',
      'WWeeeeee__________ee________WW',
      'WWe___ee__________ee________WW',
      'WWe_________________________WW',
      'WWe___ee__eee_______________WW',
      'WWeeeeee__eee_______________WW',
      'WW__________________________WW',
      'WWWWWWWWWWWWWWW_WWWWWWWWWWWWWW',
      'WWWWWWWWWWWW_k___k_WWWWWWWWWWW',
      'WWWkk______W_______W______kkWW',
      'WWW________W_______W________WW',
      'WWW________W_______W________WW',
      'WWW_________________________WW',
      'WWW________W_______W________WW',
      'WWW________W_______W_______~WW',
      'WWW______~~W_______W_______~WW',
      'WWWWWWWWWWWW_______WWWWWWWWWWW',
      'WWWWWWWWWWWWWWW>WWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 22, groups: ['c2_g_t2_1', 'c2_g_t2_2', 'c2_g_t2_3', 'c2_g_t2_4'] },
    safe: [[12, 10, 18, 18]],
    dark: true,
    events: [
      { id: 'to_1f', type: 'warp', x: 15, y: 19, to: 'c2_dungeon1', tx: 14, ty: 2, dir: 'down' },
      { id: 'to_3f', type: 'warp', x: 25, y: 2, to: 'c2_dungeon3', tx: 12, ty: 17, dir: 'up' },
      { id: 'save', type: 'save', x: 13, y: 17 },
      { id: 'sluice', type: 'switch', x: 15, y: 12, flag: 'c2_sluice', script: 'c2_sluice_flip' },
      { id: 'gate_w', type: 'block', x: 11, y: 14, sprite: 'gate', showIf: 'c2_sluice' },
      { id: 'gate_e', type: 'block', x: 19, y: 14, sprite: 'gate', hideIf: 'c2_sluice' },
      { id: 'gate_n', type: 'block', x: 15, y: 9, sprite: 'gate', hideIf: 'c2_north_open' },
      // 门洞挡石（巨石不能被推进 trigger 格）
      { id: 'stop_w1', type: 'trigger', x: 11, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_w2', type: 'trigger', x: 10, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_e1', type: 'trigger', x: 19, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_e2', type: 'trigger', x: 20, y: 14, script: 'c2_noop', once: true },
      { id: 'rock_w', type: 'boulder', x: 5, y: 13, fixedIf: 'c2_pw' },
      { id: 'plate_w', type: 'plate', x: 8, y: 16, flag: 'c2_pw', latch: true, script: 'c2_check_north' },
      { id: 'rock_e', type: 'boulder', x: 24, y: 12, fixedIf: 'c2_pe' },
      { id: 'plate_e', type: 'plate', x: 22, y: 16, flag: 'c2_pe', latch: true, script: 'c2_check_north' },
      { id: 'ink_seal', type: 'block', x: 6, y: 5, sprite: 'seal', hideIf: 'c2_severin_free', script: 'c2_severin_scene' },
      { id: 'severin', type: 'npc', x: 4, y: 5, sprite: 'severin', dir: 'right', move: 'still', script: 'c2_severin_scene', hideIf: 'c2_severin_free' },
      { id: 'c2_chest_t2a', type: 'chest', x: 27, y: 8, item: 'c2_mat_ink', qty: 3 },
      { id: 'c2_chest_book2', type: 'chest', x: 26, y: 16, item: 'c2_book_2', qty: 1 },
      { id: 'c2_chest_t2b', type: 'chest', x: 3, y: 17, item: 'ether_drop', qty: 2 },
      { id: 'c2_chest_t2c', type: 'chest', x: 2, y: 8, item: 'hi_herb', qty: 2 },
    ],
  },

  // ==================================================================
  // 沉书塔 3F 缄默之顶 25x20：下楼 >(12,18)；内门 (12,9)（守塔钥匙）；Boss 厅 x6~18 / y2~8
  // 隐藏小室：西侧走廊口 (4,14) 的巨石向左推三格，从 (2,13) 上去就是石碑「清心祷」
  // ==================================================================
  c2_dungeon3: {
    name: '沉书塔 3F 缄默之顶',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWEEEEEPhPEEEEEWWWWWW',
      'WWWWWWEEkkEEtEEkkEEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWEPEEEEtEEEEPEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWEPEEEEtEEEEPEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWWWWWWWEWWWWWWWWWWWW',
      'WWWWWEEEEEEEtEEEEEEEWWWWW',
      'WEEEWEkkEEEEtEEEEkkEWWWWW',
      'WEEEWEEEEEEEtEEEEEEEWEEkW',
      'WWEWWEEEEPEEtEEPEEEEWEEEW',
      'WEEEEEEEEEEEtEEEEEEEEEEEW',
      'WWWWWEPEEEEEtEEEEEPEWEEEW',
      'WWWWWEEEEEEEtEEEEEEEWEEEW',
      'WWWWWEEEEEEEtEEEEEEEWWWWW',
      'WWWWWWWWWWWW>WWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 24, groups: ['c2_g_t3_1', 'c2_g_t3_2', 'c2_g_t3_3'] },
    safe: [[6, 2, 18, 9]],
    dark: false,
    events: [
      { id: 'to_2f', type: 'warp', x: 12, y: 18, to: 'c2_dungeon2', tx: 25, ty: 3, dir: 'down' },
      { id: 'save', type: 'save', x: 16, y: 12 },
      { id: 'rubble', type: 'boulder', x: 4, y: 14 },
      { id: 'stele', type: 'stele', x: 2, y: 11, skill: 'clarity', hero: 'mira' },
      { id: 'inner_door', type: 'block', x: 12, y: 9, sprite: 'seal', hideIf: 'c2_inner_open', script: 'c2_inner_door' },
      { id: 'pre_boss', type: 'trigger', x: 12, y: 8, script: 'c2_pre_boss', once: true },
      ...range(6, 18).map((x) => ({ id: 'boss_t' + x, type: 'trigger', x, y: 6, script: 'c2_boss_event', hideIf: 'c2_boss_down' })),
      { id: 'greycrown', type: 'npc', x: 12, y: 3, sprite: 'greycrown', dir: 'down', move: 'still', script: 'c2_after_boss', showIf: 'c2_boss_down', hideIf: 'c2_greycrown_met' },
      { id: 'c2_chest_t3a', type: 'chest', x: 10, y: 10, item: 'voice_leaf', qty: 3 },
      { id: 'c2_chest_book3', type: 'chest', x: 22, y: 12, item: 'c2_book_3', qty: 1 },
      { id: 'c2_chest_t3b', type: 'chest', x: 22, y: 16, gold: 800 },
      { id: 'c2_chest_t3c', type: 'chest', x: 1, y: 12, item: 'revive_feather', qty: 2 },
    ],
  },
};

// ==================================================================
// 数值（STORY 第 8 节）：本章 Lv8→16。雾沼 8~11、1F 11~13、2F 13~15、Boss 15。
// 参考：Lv12 塞拉斯 atk≈61（潮钢剑），def≈38（鲨皮甲），HP≈221；米拉 mag≈42，mdf≈44。
// 敌人 HP 250~600，经验 120~180/只；一场约 2~3 只 → 每场 ~370 经验（单人全额）。
// ==================================================================
const skills = {
  // 敌人技能
  c2_tongue:     { name: '舌缠',     mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,   anim: 'hit',   desc: '' },
  c2_scale_dust: { name: '鳞粉',     mp: 0, target: 'enemies', type: 'mag',  power: 50,  element: null,   anim: 'dark',  status: 'silence', chance: 0.3, desc: '' },
  c2_reed_fang:  { name: '毒牙',     mp: 0, target: 'enemy',   type: 'phys', power: 120, element: null,   anim: 'slash', status: 'poison', chance: 0.4, desc: '' },
  c2_gnaw_word:  { name: '啃字',     mp: 0, target: 'enemy',   type: 'mag',  power: 90,  element: null,   anim: 'dark',  status: 'silence', chance: 0.4, desc: '' },
  c2_type_press: { name: '重压',     mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'hit',   desc: '' },
  c2_ink_flame:  { name: '墨焰',     mp: 0, target: 'enemy',   type: 'mag',  power: 140, element: 'dark', anim: 'dark',  desc: '' },
  c2_flutter:    { name: '翻页',     mp: 0, target: 'enemy',   type: 'mag',  power: 60,  element: null,   anim: 'slash', status: 'silence', chance: 0.4, desc: '' },
  // Boss 缄墨书灵
  c2_ink_tide:   { name: '墨潮',     mp: 0, target: 'enemies', type: 'mag',  power: 95,  element: 'dark', anim: 'dark',  desc: '' },
  c2_hush_page:  { name: '缄默之页', mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'silence', chance: 0.5, desc: '' },
  c2_bind_word:  { name: '封字',     mp: 0, target: 'enemy',   type: 'mag',  power: 150, element: null,   anim: 'dark',  status: 'silence', chance: 1.0, desc: '' },
  c2_paper_cut:  { name: '千页割',   mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'slash', desc: '' },
};

const items = {
  // ---- 关键道具 ----
  c2_seal_key:  { name: '备用钥匙', price: 0, type: 'key', desc: '赛弗林导师藏在研究室抽屉里的封印钥匙。' },
  c2_tower_key: { name: '守塔钥匙', price: 0, type: 'key', desc: '沉书塔顶层内门的钥匙。赛弗林交给艾琳的。' },
  c2_tide_core: { name: '潮心石',   price: 0, type: 'key', desc: '泛着潮蓝光芒的石头，可以代替星核点亮海灯。' },
  c2_book_1:    { name: '逾期的书·潮汐历法',   price: 0, type: 'key', desc: '一百年前借出的书。借书卡上盖着「塔内阅览」。' },
  c2_book_2:    { name: '逾期的书·星核与灯',   price: 0, type: 'key', desc: '一百年前借出的书。书页被水泡得发皱。' },
  c2_book_3:    { name: '逾期的书·守灯人名录', price: 0, type: 'key', desc: '一百年前借出的书。中间几页被墨涂掉了。' },
  // ---- 素材 ----
  c2_mat_scale:   { name: '潮鳞',   price: 30, type: 'material', desc: '青蓝色半透明的鱼鳞。锻造素材。' },
  c2_mat_bogwood: { name: '沼木心', price: 30, type: 'material', desc: '发黑的硬木芯，湿漉漉的。锻造素材。' },
  c2_mat_ink:     { name: '墨晶',   price: 40, type: 'material', desc: '墨水凝成的紫黑晶体。锻造素材。' },
  // ---- 武器（STORY 8.3 第 2 章列）----
  c2_tide_sword: { name: '潮钢剑',   price: 900, type: 'weapon', atk: 24, equip: ['silas'], desc: '港口铁匠用船锚钢打的剑，带着海水的蓝光。' },
  c2_tide_rod:   { name: '潮音杖',   price: 800, type: 'weapon', atk: 10, mag: 4, equip: ['mira'], desc: '杖头的海螺能听见潮声。魔力+4。' },
  c2_anchor_axe: { name: '锚斧',     price: 850, type: 'weapon', atk: 22, equip: ['bran'], desc: '用旧船锚改的斧子。布兰说「重心不错」。' },
  c2_ink_wand:   { name: '墨晶杖',   price: 1200, type: 'weapon', atk: 8, mag: 6, equip: ['eileen'], desc: '布兰用墨晶打的短杖。魔力+6。只能锻造。' },
  // ---- 防具 ----
  c2_shark_mail:   { name: '鲨皮甲',   price: 800, type: 'armor', def: 15, mdf: 5,  equip: ['silas'], desc: '鲨鱼皮鞣成的轻甲，不怕水。' },
  c2_scholar_robe: { name: '书院法袍', price: 750, type: 'armor', def: 9,  mdf: 14, equip: ['mira'], desc: '衣领缀着星形徽章的长袍。' },
  c2_tar_leather:  { name: '柏油皮甲', price: 850, type: 'armor', def: 17, mdf: 4,  equip: ['bran'], desc: '刷过柏油的厚皮甲，水手的最爱。' },
  c2_tide_cloak:   { name: '潮纹斗篷', price: 700, type: 'armor', def: 8,  mdf: 13, equip: ['eileen'], desc: '织着潮水纹样的深紫斗篷。' },
  // ---- 饰品（STORY 8.4）----
  c2_snakebone_charm: { name: '蛇骨护符', price: 600,  type: 'accessory', def: 2, immune: ['poison'],  desc: '苇影蛇骨磨成的护符。防止中毒，防御+2。' },
  c2_hush_earring:    { name: '静语耳坠', price: 1500, type: 'accessory', mdf: 4, immune: ['silence'], desc: '贝壳耳坠，戴着它嗓子不会被封住。防止沉默，魔防+4。' },
  c2_power_band:      { name: '力之腕环', price: 1000, type: 'accessory', atk: 6, desc: '潮鳞和沼木心编成的腕环。攻击+6。' },
};

// ==================================================================
// 敌人（STORY 4.6）
// ==================================================================
const enemies = {
  // 雾沼（Lv8~11）
  c2_bogfrog:   { name: '沼泥蛙', sprite: 'e_bogfrog', hp: 300, mp: 0, atk: 40, def: 22, mag: 15, mdf: 12, spd: 9,
                  exp: 120, gold: 60, drops: [['c2_mat_bogwood', 0.25]], weak: ['fire', 'thunder'], resist: [], skills: [['attack', 3], ['c2_tongue', 1]] },
  c2_fogmoth:   { name: '雾鳞蛾', sprite: 'e_fogmoth', hp: 240, mp: 0, atk: 30, def: 16, mag: 30, mdf: 20, spd: 14,
                  exp: 125, gold: 65, drops: [['voice_leaf', 0.3]], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_scale_dust', 2]] },
  c2_reedsnake: { name: '苇影蛇', sprite: 'e_reedsnake', hp: 260, mp: 0, atk: 42, def: 18, mag: 10, mdf: 14, spd: 20,
                  exp: 130, gold: 70, drops: [['c2_mat_scale', 0.25]], weak: ['ice'], resist: [], skills: [['attack', 2], ['c2_reed_fang', 1]] },
  // 沉书塔（Lv11~15）
  c2_bookworm:  { name: '蛀书蠹', sprite: 'e_bookworm', hp: 380, mp: 0, atk: 44, def: 26, mag: 40, mdf: 22, spd: 10,
                  exp: 145, gold: 85, drops: [['c2_mat_ink', 0.2]], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_gnaw_word', 1]] },
  c2_inkpuppet: { name: '活字傀儡', sprite: 'e_inkpuppet', hp: 520, mp: 0, atk: 52, def: 50, mag: 10, mdf: 18, spd: 8,
                  exp: 165, gold: 100, drops: [['c2_mat_ink', 0.3]], weak: ['thunder'], resist: ['ice'], skills: [['attack', 2], ['c2_type_press', 1]] },
  c2_inkghost:  { name: '浸墨幽魂', sprite: 'e_inkghost', hp: 450, mp: 0, atk: 30, def: 30, mag: 52, mdf: 36, spd: 13,
                  exp: 175, gold: 110, drops: [['ether_drop', 0.2]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 1], ['c2_ink_flame', 2]] },
  // Boss 战
  c2_flypage:   { name: '飞页', sprite: 'e_flypage', hp: 500, mp: 0, atk: 40, def: 30, mag: 45, mdf: 30, spd: 16,
                  exp: 150, gold: 60, drops: [], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_flutter', 1]] },
  // 缄墨书灵：教学点是沉默 + 元素共鸣（艾琳连放火系三次叠满）。
  // 实测（tools/play_ch2.js 的战斗机器人，Lv15 本章商店装备）：原案 HP7000 / 墨潮110 / 千页割170 胜率约 55%、120 秒以上；
  // 下调为 HP6000 / 95 / 160 后 10 战全胜、约 100~115 秒（会用共鸣和醒言叶的玩家会更快）。
  c2_tome_boss: { name: '缄墨书灵', sprite: 'boss_tome', hp: 6000, mp: 0, atk: 55, def: 45, mag: 60, mdf: 40, spd: 14,
                  exp: 2500, gold: 1500, drops: [], weak: ['fire'], resist: ['dark', 'ice'], immune: ['poison', 'silence'], boss: true,
                  skills: [['attack', 2], ['c2_ink_tide', 2], ['c2_hush_page', 2], ['c2_bind_word', 1], ['c2_paper_cut', 2]] },
};

const groups = {
  c2_g_marsh1: { enemies: ['c2_bogfrog', 'c2_bogfrog'], bg: 'marsh' },
  c2_g_marsh2: { enemies: ['c2_fogmoth', 'c2_reedsnake'], bg: 'marsh' },
  c2_g_marsh3: { enemies: ['c2_bogfrog', 'c2_fogmoth', 'c2_bogfrog'], bg: 'marsh' },
  c2_g_marsh4: { enemies: ['c2_reedsnake', 'c2_fogmoth', 'c2_reedsnake'], bg: 'marsh' },
  c2_g_t1_1: { enemies: ['c2_bookworm', 'c2_fogmoth'], bg: 'library' },
  c2_g_t1_2: { enemies: ['c2_inkpuppet', 'c2_fogmoth'], bg: 'library' },
  c2_g_t1_3: { enemies: ['c2_bookworm', 'c2_bookworm'], bg: 'library' },
  c2_g_t1_4: { enemies: ['c2_fogmoth', 'c2_bookworm', 'c2_fogmoth'], bg: 'library' },
  c2_g_t2_1: { enemies: ['c2_inkghost', 'c2_bookworm'], bg: 'library' },
  c2_g_t2_2: { enemies: ['c2_inkpuppet', 'c2_inkpuppet'], bg: 'library' },
  c2_g_t2_3: { enemies: ['c2_inkghost', 'c2_inkghost'], bg: 'library' },
  c2_g_t2_4: { enemies: ['c2_bookworm', 'c2_inkpuppet', 'c2_bookworm'], bg: 'library' },
  c2_g_t3_1: { enemies: ['c2_inkghost', 'c2_inkpuppet'], bg: 'library' },
  c2_g_t3_2: { enemies: ['c2_inkghost', 'c2_bookworm', 'c2_inkghost'], bg: 'library' },
  c2_g_t3_3: { enemies: ['c2_inkpuppet', 'c2_inkghost', 'c2_inkpuppet'], bg: 'library' },
  c2_g_boss: { enemies: ['c2_flypage', 'c2_tome_boss', 'c2_flypage'], bg: 'library', bgm: 'boss2' },
};

const shops = {
  c2_items: ['herb', 'hi_herb', 'ether_drop', 'antidote', 'voice_leaf', 'revive_feather', 'holy_water', 'repel_incense'],
  c2_arms: ['c2_tide_sword', 'c2_tide_rod', 'c2_anchor_axe', 'c2_shark_mail', 'c2_scholar_robe', 'c2_tar_leather', 'c2_tide_cloak', 'c2_snakebone_charm'],
  c2_books: ['tome_sleepmist', 'ether_drop', 'c2_hush_earring'],
};

const recipes = {
  c2_r_power_band: { result: 'c2_power_band', materials: { c2_mat_scale: 3, c2_mat_bogwood: 2 }, gold: 300 },
  c2_r_ink_wand: { result: 'c2_ink_wand', materials: { c2_mat_ink: 3, c2_mat_bogwood: 1 }, gold: 400 },
};

const quests = {
  c2_q_lostgirl: { name: '雾里的小莉', giver: '码头的渔妇', desc: '女儿小莉追着萤火虫跑进了雾沼。她喜欢往东北边的芦苇丛里钻。', start: 'c2_q_lostgirl_on', done: 'c2_q_lostgirl_done', reward: '静语耳坠、300 金币' },
  c2_q_books: { name: '逾期的三本书', giver: '书院管理员', desc: '一百年前借出的三本书还在沉书塔里，每层各有一本。', start: 'c2_q_books_on', done: 'c2_q_books_done', reward: '魔导书·眠雾、力之腕环' },
};

// STORY 2.3 定死的说话人 id：severin、lightkeeper、captain、dean；其余加 c2_ 前缀
const speakers = {
  severin: { name: '赛弗林导师', portrait: 'severin' },
  lightkeeper: { name: '老海德', portrait: 'lightkeeper' },
  captain: { name: '杜朗港务长' },
  dean: { name: '霍尔姆院长' },
  c2_librarian: { name: '书院管理员' },
  c2_student: { name: '书院学生' },
  c2_sailor: { name: '水手' },
  c2_fisher: { name: '渔妇' },
  c2_lili: { name: '小莉' },
  c2_child: { name: '港口的孩子' },
  c2_smith: { name: '铁锚铺老板' },
  c2_nun: { name: '港口修女' },
  c2_villager: { name: '港口居民' },
  c2_tome: { name: '缄墨书灵' },
};

// ==================================================================
// 脚本
// ==================================================================
const scripts = {
  c2_noop: [],

  // ---------------- C2-1 开场（scripts.js relight 末尾 goto 到这里） ----------------
  c2_start: [
    ['chapter', 2, '沉默的书页'],
    ['warp', 'home', 6, 5, 'up'],
    ['bgm', 'village'],
    ['say', 'sys', '——第二天清晨。'],
    ['say', 'keeper', '……哟，塞拉斯。\n别瞪着我，我又不是鬼。'],
    ['say', 'silas', '老爹！你能坐起来了？'],
    ['say', 'keeper', '半盏灯，撑到初雪应该没问题。\n剩下的，就看你们了。'],
    ['say', 'mira', '烧退了呢……可是不许逞强，\n喝完药再躺回去。'],
    ['say', 'keeper', '躺了这么多天，骨头都要生锈了。'],
    ['say', 'bran', '哈，跟我那把旧斧子一个毛病。'],
    ['say', 'sys', '柜子上放着一把孩童用的小木剑。\n剑柄被摸得发亮。'],
    ['say', 'silas', '老爹，那把小木剑……\n是我小时候玩的吗？我怎么不记得。'],
    ['say', 'keeper', '……不。那是……\n很久以前的东西了。'],
    ['wait', 30],
    ['say', 'keeper', '说正事。星核的事，\n去问东边潮鸣港的群星书院。'],
    ['say', 'keeper', '那群书呆子研究星核一百年了，\n总该知道点什么。'],
    ['say', 'keeper', '……还有。星冠城那边，别去。'],
    ['say', 'silas', '星冠城？为什么？'],
    ['say', 'keeper', '老头子的唠叨罢了。\n去吧，趁天还早。'],
    ['warp', 'village', 15, 11, 'up'],
    ['say', 'apprentice', '师父——！塞拉斯哥！米拉姐！\n等、等一下！'],
    ['say', 'apprentice', '魔像胸口那块黑石头碎了以后，\n我在碎渣里捡到了这个。'],
    ['say', 'sys', '托宾摊开手心。是一圈发黑的铁环，\n内侧刻着一把锤子和一颗七芒星。'],
    ['say', 'bran', '……！'],
    ['say', 'mira', '布兰先生？你的脸色……'],
    ['say', 'bran', '……这记号，我认得。'],
    ['say', 'silas', '是谁的？'],
    ['say', 'bran', '以后再说。\n托宾，这东西收好，别给别人看。'],
    ['set', 'bran_mark_seen'],
    ['say', 'apprentice', '师父要走了吗？那我也——'],
    ['say', 'bran', '你留下看铺子。\n村里的锅碗瓢盆还等着补呢。'],
    ['say', 'apprentice', '……是！我把炉火烧得旺旺的，\n等师父回来！'],
    ['say', 'bran', '对了。东边山口那块挡路的大石头，\n我今早顺手劈开了。'],
    ['say', 'silas', '……顺手？'],
    ['say', 'mira', '难怪天没亮就听见「咚咚」的声音。\n我还以为是打雷。'],
    ['tip', '塞拉斯的誓约槽：受到伤害或攻击命中时积累，蓄满后指令中会出现「誓约」，不消耗 MP 释放强力技能。'],
    ['set', 'c2_started'],
    ['notice', '晨风原野东侧的山口，通往外面的世界。'],
  ],
  c2_field_rock: [
    ['say', 'sys', '一块巨石挡住了东边的山口。'],
  ],

  // ---------------- C2-2 大地图 ----------------
  c2_tip_world: [
    ['tip', '这里是大地图。走到城镇或迷宫的图标上即可进入。大地图上不会遇到魔物。'],
  ],
  c2_enter_morning: [
    ['warp', 'field', 38, 11, 'left'],
  ],
  c2_enter_marsh: [
    ['warp', 'c2_marsh', 20, 28, 'up'],
  ],
  c2_enter_port: [
    ['warp', 'c2_town', 1, 13, 'right'],
    ['ifnot', 'c2_arrived', 'c2_port_arrive'],
  ],
  c2_north_ice: [
    ['say', 'sys', '浮冰封住了海岸。'],
  ],
  c2_pass_sealed: [
    ['say', 'sys', '灰色的雾墙挡住了山口。\n伸手进去，指尖冷得发麻。'],
  ],

  // ---------------- C2-3 进港 ----------------
  c2_port_arrive: [
    ['say', 'sys', '浓雾从海面漫上石板路。\n港口静得出奇，连海鸥都不叫。'],
    ['say', 'mira', '好大的雾……\n这里就是潮鸣港？'],
    ['say', 'bran', '船全拴在码头上。\n这么好的风，没人出海？'],
    ['say', 'c2_sailor', '出海？海灯灭了十天了，\n雾里已经撞沉了两条船。'],
    ['say', 'c2_sailor', '前两天夜里，我还看见几个灰衣人\n划着小船往西边的沼泽去了。'],
    ['say', 'silas', '灰衣人……'],
    ['say', 'silas', '先去北边的书院吧。\n老爹说，那里的人懂星核。'],
    ['set', 'c2_arrived'],
  ],

  // ---------------- C2-4 / C2-5 书院：艾琳 ----------------
  c2_academy_scene: [
    ['if', 'c2_met_eileen', 'c2_noop'],
    ['set', 'c2_met_eileen'],
    ['say', 'eileen', '赛弗林导师进塔已经七天了！\n七天！'],
    ['say', 'dean', '艾琳，沉书塔封了一百年。\n书院不会再派人去送死。'],
    ['say', 'eileen', '所以就派我一个人。\n我不算「人」，是吧？'],
    ['say', 'dean', '我不是那个意思……\n总之，申请驳回。'],
    ['say', 'eileen', '第三次驳回。按这个速度，\n等您批准，导师已经是标本了。'],
    ['say', 'dean', '艾琳！'],
    ['say', 'eileen', '……嗯？'],
    ['say', 'eileen', '你们身上，有星核的味道。'],
    ['say', 'silas', '味道？星核还有味道？'],
    ['say', 'eileen', '比喻。是共鸣。\n你们一进门，我的书就在发烫。'],
    ['say', 'mira', '我们从晨风村来。村里的星灯被人弄熄了，\n只拿回了半块星核。'],
    ['say', 'silas', '还有一个叫「灰冕」的人。\n我们想知道他到底想干什么。'],
    ['say', 'dean', '灰、灰冕……！\n书院里不谈这个名字。请回吧。'],
    ['say', 'eileen', '……出来说。'],
    ['wait', 20],
    ['say', 'eileen', '我叫艾琳，群星书院的研究员。\n导师赛弗林七天前进了沉书塔。'],
    ['say', 'eileen', '塔在西边的雾沼里，入口有封印。\n钥匙在我这儿——导师的备用钥匙。'],
    ['say', 'bran', '那你还等什么？'],
    ['say', 'eileen', '等一面盾牌。\n我是学者，不是盾牌。'],
    ['say', 'eileen', '交易：我带你们解开封印，\n你们帮我把导师找回来。'],
    ['say', 'eileen', '塔里的书，说不定写着\n你们想知道的事。'],
    ['say', 'silas', '成交。'],
    ['say', 'mira', '塞拉斯，你都不多问一句——'],
    ['say', 'silas', '她要救人，我们要答案。\n还要问什么？'],
    ['say', 'eileen', '……头脑简单。\n不过效率很高，我喜欢。'],
    ['say', 'bran', '哈哈！这丫头嘴上可不饶人。'],
    ['say', 'eileen', '丫头？我十九岁。\n按矮人的寿命折算，我比你成熟。'],
    ['say', 'bran', '……这是什么算法？'],
    ['join', 'eileen'],
    ['set', 'eileen_joined'],
    ['item', 'c2_seal_key', 1],
    ['tip', '艾琳的魔法来自魔导书：在「物品」中使用魔导书即可学会新魔法。'],
    ['tip', '元素共鸣：连续施放同一属性的魔法，每层威力 +20%，最多叠 3 层。换属性后层数重置。'],
    ['say', 'eileen', '出发之前，先陪我去一趟海灯。\n东边海角上。……我外公在那里。'],
  ],
  c2_talk_dean: [
    ['if', 'c2_done', 'c2_dean_after'],
    ['ifnot', 'eileen_joined', 'c2_academy_scene'],
    ['say', 'dean', '艾琳就……拜托你们了。\n那孩子什么事都一个人扛。'],
    ['say', 'eileen', '院长，我听得见。'],
    ['say', 'dean', '……我就是说给你听的。'],
  ],
  c2_dean_after: [
    ['say', 'dean', '海灯亮了，赛弗林也回来了。\n……书院欠你们一个人情。'],
    ['say', 'dean', '至于「灯契」那两个字……\n我老了，有些书，不敢翻。'],
  ],
  c2_talk_librarian: [
    ['say', 'c2_librarian', '这里是借阅处。\n要买点什么，还是……'],
    ['choice', '要做什么？', [['买东西', 'c2_books_shop'], ['逾期的书', 'c2_books_quest'], ['没事', null]]],
  ],
  c2_books_shop: [
    ['shop', 'c2_books'],
  ],
  c2_books_quest: [
    ['if', 'c2_q_books_done', 'c2_books_thanks'],
    ['if', 'c2_q_books_on', 'c2_books_check'],
    ['say', 'c2_librarian', '唉……沉书塔沉下去之前，\n有三本书被借走了，一直没还。'],
    ['say', 'c2_librarian', '逾期……一百年了。\n借书卡上写着「塔内阅览」。'],
    ['say', 'c2_librarian', '也就是说，书还在塔里。\n要是碰到了，帮我带回来好吗？'],
    ['say', 'eileen', '一百年的逾期罚金，按书院的规定，\n够买下半个港口了。'],
    ['say', 'c2_librarian', '罚、罚金就免了！\n借书的人早就不在了……'],
    ['set', 'c2_q_books_on'],
    ['tip', '接受的委托会记录在菜单的「任务」里。'],
  ],
  c2_books_check: [
    ['ifitem', 'c2_book_1', 1, 'c2_books_check2'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_check2: [
    ['ifitem', 'c2_book_2', 1, 'c2_books_check3'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_check3: [
    ['ifitem', 'c2_book_3', 1, 'c2_books_done'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_missing: [
    ['say', 'c2_librarian', '三本书，塔里每一层各一本。\n不急，都等了一百年了。'],
  ],
  c2_books_done: [
    ['say', 'c2_librarian', '三本都在！「潮汐历法」\n「星核与灯」「守灯人名录」……'],
    ['item', 'c2_book_1', -1, 1],
    ['item', 'c2_book_2', -1, 1],
    ['item', 'c2_book_3', -1, 1],
    ['say', 'c2_librarian', '奇怪。「守灯人名录」中间\n有几页被墨涂掉了。'],
    ['say', 'eileen', '……又是被抹掉的页。'],
    ['say', 'c2_librarian', '总之谢谢你们！这是书院的谢礼，\n本来是要卖钱的，别告诉院长。'],
    ['item', 'tome_sleepmist', 1],
    ['item', 'c2_power_band', 1],
    ['set', 'c2_q_books_done'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
  ],
  c2_books_thanks: [
    ['say', 'c2_librarian', '书已经修补好，放回书架了。\n这次，谁也别想再借出塔去。'],
  ],
  c2_talk_student1: [
    ['say', 'c2_student', '以前书院有个叫洛温的学长，\n什么书看一遍就记住。'],
    ['say', 'c2_student', '三年前，他突然就不见了。\n连一张字条都没留。'],
  ],
  c2_talk_student2: [
    ['if', 'eileen_joined', 'c2_student2_b'],
    ['say', 'c2_student', '艾琳前辈又跟院长吵起来了。\n这个月第三次了。'],
  ],
  c2_student2_b: [
    ['say', 'c2_student', '听说洛温学长以前带过艾琳前辈。\n那时候前辈可乖了，跟在后面抄笔记。'],
    ['say', 'eileen', '……我听得见。'],
    ['say', 'c2_student', '哇啊！前、前辈好！'],
  ],
  c2_talk_severin: [
    ['if', 'c2_done', 'c2_severin_after'],
    ['say', 'severin', '我回来翻书了。「灯契」……\n一定还有哪一页没被抹干净。'],
    ['say', 'severin', '艾琳，塔顶就交给你们了。\n记住：书灵怕火。'],
  ],
  c2_severin_after: [
    ['say', 'severin', '缄墨散了，被抹掉的字\n却没有回来。……奇怪的墨。'],
    ['say', 'severin', '艾琳，跟他们走吧。\n书院的书，等你回来再一起读。'],
  ],
  c2_shelf: [
    ['say', 'sys', '「星核概论」「灯的历史」「坠星考」……\n书脊上落满了灰。'],
  ],

  // ---------------- C2-6 海灯：老海德 ----------------
  c2_talk_heid: [
    ['if', 'c2_done', 'c2_heid_after'],
    ['if', 'c2_met_heid', 'c2_heid_again'],
    ['if', 'eileen_joined', 'c2_heid_scene'],
    ['say', 'sys', '白发的老人躺在床上，烧得迷迷糊糊。\n嘴里一直念着「灯」。'],
  ],
  c2_heid_scene: [
    ['if', 'c2_met_heid', 'c2_noop'],
    ['bgm', 'eileen'],
    ['say', 'eileen', '外公。我来了。'],
    ['say', 'lightkeeper', '……艾琳？咳……\n又熬夜了吧，马尾都扎歪了。'],
    ['say', 'eileen', '没有。……好吧，有一点。'],
    ['say', 'lightkeeper', '灯……灯还亮着吗……'],
    ['say', 'lightkeeper', '守灯人守了一辈子灯……\n灯一灭，人也……咳……'],
    ['say', 'silas', '（这句话……\n老爹也说过。一字不差。）'],
    ['say', 'mira', '……塞拉斯。'],
    ['say', 'eileen', '海灯灭的那天，他就倒下了。\n和我母亲那时候……一样。'],
    ['say', 'eileen', '我九岁那年，母亲是海灯的守灯人。\n她得了「灯病」，三天就走了。'],
    ['say', 'eileen', '谁也说不清病因。\n所以我进了书院。我想知道答案。'],
    ['say', 'mira', '艾琳……'],
    ['say', 'eileen', '别用那种表情看我。\n我说这些，不是为了让谁同情。'],
    ['say', 'eileen', '我是说——这不是巧合。\n灯和人之间，有什么东西连着。'],
    ['say', 'bran', '……'],
    ['say', 'lightkeeper', '艾琳……去吧。外公还撑得住。\n……带上围巾，沼泽冷。'],
    ['say', 'eileen', '……嗯。'],
    ['say', 'bran', '放心吧，老爷子。\n这丫头冻着了，我把胡子借她围。'],
    ['say', 'eileen', '……谢谢，不用了。'],
    ['set', 'c2_met_heid'],
    ['bgm', 'port'],
    ['notice', '沉书塔在西边雾沼的深处。'],
  ],
  c2_heid_again: [
    ['say', 'lightkeeper', '……咳。艾琳的围巾……\n带上了吗……'],
  ],
  c2_heid_after: [
    ['say', 'lightkeeper', '头不疼了，饭也吃得下了。\n艾琳那孩子……就拜托你们了。'],
    ['say', 'lightkeeper', '她嘴硬，心软。\n跟她母亲一模一样。'],
  ],
  c2_lamp_check: [
    ['if', 'c2_lamp_lit', 'c2_lamp_glow'],
    ['say', 'sys', '熄灭的海灯。\n巨大的灯罩里落满了灰。'],
  ],
  c2_lamp_glow: [
    ['say', 'sys', '海灯安静地亮着，\n青蓝色的光一直铺到海面上。'],
  ],

  // ---------------- C2-7 铁锚铺铁砧：锻造 ----------------
  c2_anvil: [
    ['if', 'c2_forge_intro', 'c2_anvil_forge'],
    ['ifnot', 'eileen_joined', 'c2_anvil_look'],
    ['say', 'c2_smith', '那铁砧？用吧用吧。\n海灯灭了以后，没人来修船了。'],
    ['say', 'bran', '好砧子。……就是缺个\n像样的锤子手。'],
    ['say', 'eileen', '你说的「像样」，\n是指你自己吧。'],
    ['say', 'bran', '不然呢？'],
    ['set', 'c2_forge_intro'],
    ['tip', '锻造：布兰在队伍中时，可以在铁砧用素材和金币打造商店买不到的装备。素材主要来自魔物掉落。'],
    ['goto', 'c2_anvil_forge'],
  ],
  c2_anvil_look: [
    ['say', 'sys', '铁锚铺门口的铁砧。\n砧面被锤得锃亮。'],
    ['ifnot', 'c2_arrived', 'c2_noop'],
    ['goto', 'c2_anvil_forge'],
  ],
  c2_anvil_forge: [
    ['forge'],
  ],

  // ---------------- 港口 NPC ----------------
  c2_shop_items: [
    ['say', 'merchant', '欢迎光临。醒言叶到货了，\n听说雾沼里有让人哑掉的飞蛾。'],
    ['shop', 'c2_items'],
  ],
  c2_shop_arms: [
    ['say', 'c2_smith', '铁锚铺，修船打铁卖兵器。\n灯灭以后，就只剩卖兵器了。'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
    ['shop', 'c2_arms'],
  ],
  c2_inn: [
    ['say', 'innkeeper', '欢迎来到海鸥亭。住一晚四十金币。\n雾大，被子给你们多加一床。'],
    ['inn', 40],
  ],
  c2_inn_table: [
    ['say', 'sys', '桌上摆着几杯没喝完的麦酒。\n水手们都没心思喝了。'],
  ],
  c2_talk_sailor: [
    ['if', 'c2_done', 'c2_sailor_after'],
    ['say', 'c2_sailor', '那些灰衣人划船的样子很怪，\n一点声音都没有。像鬼一样。'],
  ],
  c2_sailor_after: [
    ['say', 'c2_sailor', '雾散了！今晚就出海！\n……先睡一觉再说。'],
  ],
  c2_talk_sailor2: [
    ['say', 'c2_sailor', '没有海灯，雾里连自家的船头都看不见。\n我在这儿喝了三天闷酒了。'],
  ],
  c2_talk_captain: [
    ['if', 'c2_done', 'c2_captain_after'],
    ['say', 'captain', '我是港务长杜朗。\n海灯不亮，港口一条船也不许出。'],
    ['say', 'captain', '不是我心狠。\n雾里撞沉的船，我已经捞了两条了。'],
  ],
  c2_captain_after: [
    ['say', 'captain', '海灯亮了。\n……谢了，年轻人。'],
    ['say', 'captain', '港口欠你们的，我杜朗记着。\n哪天你们要出海，来找我。'],
  ],
  c2_talk_child: [
    ['if', 'c2_done', 'c2_child_after'],
    ['say', 'c2_child', '海灯是港口的眼睛。\n眼睛闭上了，船就找不到家了。'],
  ],
  c2_child_after: [
    ['say', 'c2_child', '海灯睁开眼睛了！\n我爸爸的船今晚就能回来！'],
  ],
  c2_talk_vm_road: [
    ['say', 'c2_villager', '书院的老学究们整天关着门看书。\n灯灭了，他们也只会翻书。'],
  ],
  c2_talk_nun: [
    ['say', 'c2_nun', '愿灯冠院的星光护佑你们。\n来，让我为你们祈祷。'],
    ['heal'],
    ['say', 'sys', '全员的体力和魔力都恢复了。'],
    ['say', 'c2_nun', '灯冠院的大人们一定会派人来的。\n……我们只要等着就好。'],
  ],
  c2_shrine: [
    ['say', 'sys', '海边的小祭坛。供着一盏没有点亮的油灯\n和几只风干的海星。'],
  ],
  c2_sign_port: [
    ['say', 'sys', '「潮鸣港」\n北：群星书院　东：海灯　南：码头'],
  ],
  c2_well: [
    ['say', 'sys', '井水有一点咸味。'],
  ],

  // ---------------- 支线：雾里的小莉 ----------------
  c2_talk_fisher: [
    ['if', 'c2_q_lostgirl_done', 'c2_fisher_thanks'],
    ['if', 'c2_girl_found', 'c2_fisher_reward'],
    ['if', 'c2_q_lostgirl_on', 'c2_fisher_wait'],
    ['say', 'c2_fisher', '求求你们……我女儿小莉追着萤火虫\n跑进了雾沼，到现在都没回来！'],
    ['say', 'c2_fisher', '她最喜欢往东北边的芦苇丛里钻……'],
    ['say', 'silas', '交给我们。'],
    ['set', 'c2_q_lostgirl_on'],
    ['tip', '接受的委托会记录在菜单的「任务」里。'],
  ],
  c2_fisher_wait: [
    ['say', 'c2_fisher', '雾沼东北边的芦苇丛……\n求你们了。'],
  ],
  c2_fisher_reward: [
    ['say', 'c2_lili', '妈妈！大胡子叔叔的肩膀可高了！'],
    ['say', 'c2_fisher', '小莉……！谢谢你们，谢谢……'],
    ['say', 'c2_fisher', '这对耳坠是我娘传下来的。戴着它，\n再大的雾也压不住嗓子。'],
    ['item', 'c2_hush_earring', 1],
    ['gold', 300],
    ['set', 'c2_q_lostgirl_done'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
  ],
  c2_fisher_thanks: [
    ['say', 'c2_fisher', '小莉现在一步都不肯离开我。\n……这样也好。'],
  ],
  c2_talk_lili: [
    ['say', 'c2_lili', '……呜……萤火虫，飞走了……'],
    ['say', 'mira', '你就是小莉吧？\n你妈妈在码头等你呢。'],
    ['say', 'c2_lili', '姐姐……我走不动了，\n腿陷进泥里了……'],
    ['say', 'bran', '来，上来。矮人的肩膀，\n可是全港口最稳的座位。'],
    ['say', 'c2_lili', '……哇，好高！'],
    ['set', 'c2_girl_found'],
    ['say', 'sys', '一行人把小莉送到了雾沼的出口。\n她一路都在数布兰的胡子辫。'],
  ],
  c2_talk_lili_home: [
    ['say', 'c2_lili', '大胡子叔叔，你的胡子辫\n一共有十二根！我数过了！'],
    ['say', 'bran', '……是十三根。'],
  ],

  // ---------------- C2-8 雾沼 ----------------
  c2_marsh_enter: [
    ['ifnot', 'eileen_joined', 'c2_marsh_enter_solo'],
    ['say', 'eileen', '注意。这片沼泽里有雾鳞蛾，\n吸进它的鳞粉，嗓子就发不出声。'],
    ['say', 'mira', '发不出声……那祈祷也……'],
    ['say', 'eileen', '对。被「沉默」了，你和我\n就只是两个拿着棍子的普通人。'],
    ['say', 'bran', '那正好，我从来不用咏唱。'],
    ['say', 'eileen', '所以你是全队最不怕沉默的人。\n恭喜，这是我第一次夸你。'],
    ['tip', '沉默：不能使用魔法类技能。醒言叶可以解除，战斗结束后也会自动解除。'],
  ],
  c2_marsh_enter_solo: [
    ['say', 'mira', '雾好浓……\n听说这里有让人发不出声的飞蛾。'],
    ['tip', '沉默：不能使用魔法类技能。醒言叶可以解除，战斗结束后也会自动解除。'],
  ],
  c2_tower_seal: [
    ['ifnot', 'eileen_joined', 'c2_seal_locked'],
    ['ifnot', 'c2_met_heid', 'c2_seal_heid_first'],
    ['say', 'sys', '沉在泥里的旧塔基上，\n浮着一圈淡紫色的符文。'],
    ['say', 'eileen', '导师的钥匙……封印还是温的。\n最近有人开过它。'],
    ['say', 'sys', '艾琳把钥匙按进封印的凹槽。\n符文一个接一个地熄灭了。'],
    ['se', 'holy'],
    ['flash', '#c0a0ff'],
    ['set', 'c2_seal_open'],
    ['say', 'eileen', '进去之后跟紧我。\n……我是说，我跟紧你们。'],
  ],
  c2_seal_locked: [
    ['say', 'sys', '沉在泥里的旧塔基上浮着一圈符文。\n怎么推都纹丝不动。'],
  ],
  c2_seal_heid_first: [
    ['say', 'eileen', '……先去海灯。拜托。\n进了塔，我不知道什么时候能出来。'],
  ],

  // ---------------- C2-9 沉书塔 1F ----------------
  c2_tip_boulder: [
    ['say', 'bran', '这块石头底下压着东西。\n地上那块板子，看着像机关。'],
    ['tip', '朝巨石方向走就能推动它。推错了的话，离开这张地图再回来，巨石就会复位。'],
  ],
  c2_p1_on: [
    ['se', 'ok'],
    ['notice', '远处传来闸门升起的声音。'],
  ],
  c2_tip_stele: [
    ['tip', '星图石碑：调查后米拉能读出刻在上面的祷文，学会新技能。注意角落里的石碑。'],
  ],

  // ---------------- C2-10 沉书塔 2F ----------------
  c2_sluice_flip: [
    ['se', 'ok'],
    ['tip', '开关可以反复拨动。观察哪些闸门会随之打开或关闭。'],
  ],
  c2_check_north: [
    ['ifnot', 'c2_pw', 'c2_noop'],
    ['ifnot', 'c2_pe', 'c2_noop'],
    ['set', 'c2_north_open'],
    ['shake', 20],
    ['notice', '北侧的水闸升起了。'],
  ],
  c2_severin_scene: [
    ['if', 'c2_severin_free', 'c2_noop'],
    ['say', 'eileen', '导师！'],
    ['say', 'severin', '……艾琳？咳，咳。\n先别过来，这墨会咬人。'],
    ['say', 'eileen', '我带了人。还有您的备用钥匙。\n……您说过不许我碰的那把。'],
    ['say', 'severin', '哈……我就知道\n你会翻我的抽屉。'],
    ['say', 'sys', '布兰抡起斧子劈向墨色的封膜。\n墨汁「嘶」地缩回了池子里。'],
    ['shake', 12],
    ['say', 'severin', '好斧子。我被困了七天，\n全靠嚼书页上的糨糊撑着。'],
    ['say', 'bran', '……书院的伙食这么差？'],
    ['say', 'severin', '说正事。七天前，\n有个穿黑袍的人来过这里。'],
    ['say', 'severin', '他什么都没拿。只是往缄墨里\n按进了一块黑石，然后问我——'],
    ['say', 'severin', '「书院还有没有人\n记得『灯契』这个词。」'],
    ['say', 'mira', '灯契？'],
    ['say', 'severin', '守灯人与灯订立的契约。\n一个很古老的词。'],
    ['say', 'severin', '可书院里每一本写过它的书，\n那一页都被抹掉了。'],
    ['say', 'eileen', '被谁？'],
    ['say', 'severin', '不知道。我只知道，抹掉它的墨，\n和塔顶那本「缄墨书」是同一种。'],
    ['say', 'severin', '塔顶的内门要用守塔钥匙。拿着。\n……艾琳，别逞强。'],
    ['item', 'c2_tower_key', 1],
    ['say', 'eileen', '我从来不逞强。\n我只是计算过风险。'],
    ['say', 'severin', '你算出来的风险，\n就没有一次低于七成。'],
    ['say', 'severin', '……保重。我先回港口，\n把被抹掉的那几页找回来。'],
    ['fadeout'],
    ['set', 'c2_severin_free'],
    ['wait', 30],
    ['fadein'],
    ['say', 'sys', '赛弗林导师扶着书架，\n慢慢走下了楼梯。'],
    ['say', 'eileen', '……谢谢你们。\n这句话，我只说一次。'],
    ['say', 'silas', '不客气。这句话，\n我可以说很多次。'],
    ['say', 'eileen', '……幼稚。'],
  ],

  // ---------------- C2-11 / C2-12 沉书塔 3F ----------------
  c2_inner_door: [
    ['ifitem', 'c2_tower_key', 1, 'c2_inner_open'],
    ['say', 'sys', '刻满封字的石门。\n门上有一个钥匙孔。'],
  ],
  c2_inner_open: [
    ['say', 'sys', '守塔钥匙转动了。\n封字一行行褪去，石门沉入地面。'],
    ['se', 'ok'],
    ['set', 'c2_inner_open'],
  ],
  c2_pre_boss: [
    ['say', 'sys', '空气凝住了。\n一页页书纸悬在半空，一动不动。'],
    ['say', 'mira', '好安静……连心跳声都听不见。'],
    ['say', 'eileen', '是缄墨在吞声音。\n……别怕。我会一直出声。'],
    ['say', 'bran', '那就好。你不说话，\n我还真不习惯。'],
  ],
  c2_boss_event: [
    ['if', 'c2_boss_down', 'c2_noop'],
    ['say', 'sys', '祭坛上摊着一本巨大的书。\n书页一张张翻动，却没有风。'],
    ['say', 'mira', '书脊上……是黑色的石头！\n和魔像胸口那块一样！'],
    ['say', 'c2_tome', '——嘘。'],
    ['shake', 30],
    ['say', 'c2_tome', '嘘——————————'],
    ['say', 'eileen', '它怕火！我连烧它三次，\n叠满共鸣，书页就是柴火！'],
    ['say', 'silas', '明白！其他的交给我们！'],
    ['battle', 'c2_g_boss'],
    ['set', 'c2_boss_down'],
    ['goto', 'c2_after_boss'],
  ],

  // ---------------- C2-13 灰冕 ----------------
  c2_after_boss: [
    ['if', 'c2_greycrown_met', 'c2_noop'],
    ['say', 'sys', '书灵化作漫天碎纸，簌簌飘落。\n祭坛上露出一块潮蓝色的石头。'],
    ['say', 'eileen', '潮心石……！书上说，\n它能代替星核点灯。'],
    ['item', 'c2_tide_core', 1],
    ['bgm', 'tension'],
    ['wait', 30],
    ['say', 'greycrown', '……做得不错。'],
    ['say', 'silas', '灰冕！'],
    ['say', 'bran', '这次别想跑！'],
    ['say', 'greycrown', '我不是来打架的。'],
    ['say', 'greycrown', '艾琳。\n……你长高了。'],
    ['say', 'sys', '艾琳僵在了原地。'],
    ['say', 'eileen', '……你……怎么会……'],
    ['say', 'greycrown', '潮心石太弱，撑不了几年。\n拿去吧，你外公需要它。'],
    ['say', 'greycrown', '还有你。'],
    ['say', 'greycrown', '你握剑的样子……\n很像一个人。'],
    ['say', 'silas', '什么意思？说清楚！'],
    ['flash', '#6040a0'],
    ['fadeout'],
    ['set', 'c2_greycrown_met'],
    ['wait', 30],
    ['fadein'],
    ['say', 'bran', '……又走了。\n这家伙是烟做的吗？'],
    ['say', 'mira', '艾琳？你还好吗？'],
    ['say', 'eileen', '……没事。回港口吧。\n外公在等。'],
    ['fadeout'],
    ['say', 'sys', '回去的路上，艾琳一句话也没有说。'],
    ['say', 'mira', '（……艾琳的手，在发抖。）'],
    ['warp', 'c2_lighthouse', 6, 2, 'up'],
    ['goto', 'c2_relight'],
  ],

  // ---------------- C2-14 海灯重燃 ----------------
  c2_relight: [
    ['say', 'eileen', '外公，我们回来了。'],
    ['say', 'sys', '艾琳把潮心石放进了灯芯。'],
    ['item', 'c2_tide_core', -1],
    ['wait', 30],
    ['flash', '#a0e0ff'],
    ['tile', 6, 1, 'l'],
    ['set', 'c2_lamp_lit'],
    ['bgm', 'eileen'],
    ['wait', 30],
    ['say', 'sys', '青蓝色的光从灯罩里漫出来，\n穿过窗子，一直照到海上。'],
    ['say', 'sys', '雾，慢慢地散了。'],
    ['say', 'lightkeeper', '……亮了啊。\n艾琳，是你点的吗？'],
    ['say', 'eileen', '是我们。……一起点的。'],
    ['say', 'lightkeeper', '好孩子……头不疼了。\n暖洋洋的。'],
    ['say', 'silas', '这下港口的船也能出海了。'],
    ['say', 'eileen', '塞拉斯。\n我跟你们走。'],
    ['say', 'silas', '欸？可你的导师已经救出来了——'],
    ['say', 'eileen', '那个人……\n我必须亲口问他。'],
    ['say', 'silas', '灰冕？你认识他？'],
    ['say', 'eileen', '……可能是我认错了。'],
    ['say', 'bran', '……'],
    ['say', 'mira', '那就一起去问吧。\n是「我们」。'],
    ['say', 'eileen', '……你们晨风村的人，\n说话都这么肉麻吗？'],
    ['say', 'bran', '习惯就好。我已经习惯了。'],
    ['set', 'c2_done'],
    ['wait', 40],
    ['goto', 'c2_end'],
  ],
  // C2-15：交接第三章（STORY 10.4）
  c2_end: [
    ['goto', 'c3_start'],
  ],
};

module.exports = { maps, scripts, skills, items, enemies, groups, shops, recipes, quests, speakers };
