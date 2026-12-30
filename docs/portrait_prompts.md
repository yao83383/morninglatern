# 《晨灯物语》对话头像生成提示词（Gemini）

## 文件命名
- 路径：`images/portraits/<speakerId>.png`，`speakerId` 与 `js/data/db.js` 中 `speakers` 的 key 相同。
- 需要头像的角色：`silas`、`mira`、`bran`、`elder`、`keeper`、`greycrown`、`apprentice`。
- 其他说话人（sys、nun、merchant、smith、innkeeper、villager_m、villager_f、child、golem）没有头像，不用生成。
- 尺寸：96×96 或 128×128 PNG，全套统一用同一种尺寸。

## 统一风格说明（每条提示词前都要加上）

**中文：**
> 16-bit 像素风 JRPG 对话头像，SFC/超任时代的风格。胸像构图，正面略偏 3/4 侧，人物占画面约 80%，头顶和肩膀留少量空间。清晰的 1px 深色轮廓线，有限调色板（每个角色约 16~24 色），手工点阵质感，用 2~3 阶色块表现明暗，不要渐变、不要抗锯齿、不要模糊。光源来自左上方。背景为单一纯色，不要图案、文字、边框和水印。原创角色设计，不要模仿任何现有游戏或动漫角色。输出 128×128 PNG（或 96×96），像素对齐。

**English:**
> 16-bit pixel art JRPG dialogue portrait in the style of the Super Famicom / SNES era. Bust shot (head and shoulders), facing front turned slightly to a 3/4 view, the character fills about 80% of the frame with a little headroom. Crisp 1-pixel dark outline, limited palette (about 16-24 colors per character), hand-placed pixel clusters, 2-3 step cel shading, no gradients, no anti-aliasing, no blur. Light comes from the upper left. Flat solid-color background with no pattern, text, frame or watermark. Original character design that does not imitate any existing game or anime character. Output a 128x128 PNG (or 96x96), pixel-perfect.

**建议背景色**（方便和对话框区分，也方便抠图）：主角三人用暗蓝灰 `#2a3350`，NPC 用暗绿灰 `#2f3d33`，灰冕用近黑紫 `#1a1424`。

---

## silas — 塞拉斯（主角，17 岁，剑士）
地图行走图：棕红短发，蓝色上衣。

**中文：**
> 17 岁少年剑士，棕红色短发，略显凌乱，额前几缕碎发翘起。浓眉，琥珀色眼睛，眼神坚定，带一点冲劲，嘴角紧抿，像是正要开口反驳。穿深蓝色短上衣，有简单的布质护肩，领口系一根浅棕色皮绳，左肩露出背后剑柄的一角。脸颊有一道浅浅的擦伤。整体给人正直、热血、有点莽撞的感觉。背景纯色 #2a3350。

**English:**
> A 17-year-old swordsman boy with short, slightly messy reddish-brown hair and a few strands sticking up over his forehead. Thick eyebrows, amber eyes, a determined and slightly reckless look, lips pressed together as if about to argue back. He wears a dark blue short tunic with simple cloth shoulder guards and a light brown leather cord at the collar; the hilt of a sword on his back peeks over his left shoulder. A faint scratch on one cheek. Earnest, hot-blooded, a little rash. Solid background #2a3350.

## mira — 米拉（16 岁，祈祷师 / 见习修女）
地图行走图：金发，白蓝修女服。

**中文：**
> 16 岁见习修女，金色长发编成一条松松的侧辫，从白色头巾下垂到胸前。蓝绿色眼睛，眉眼温柔，但下巴微微抬起，透着倔强。穿白底蓝边的见习修女服，领口是蓝色方领，胸前挂一枚小小的银色八角星吊坠。表情是浅浅的微笑。温柔、坚定、可靠。背景纯色 #2a3350。

**English:**
> A 16-year-old novice nun with long golden hair in a loose side braid falling over her chest from beneath a white head veil. Blue-green eyes, a gentle face with her chin slightly raised to show quiet stubbornness. She wears a white novice habit with blue trim and a square blue collar, with a small silver eight-pointed star pendant on her chest. A soft, slight smile. Kind, resolute, dependable. Solid background #2a3350.

## bran — 布兰（42 岁，矮人斧战士 / 流浪铁匠）
地图行走图：红胡子矮人。

**中文：**
> 42 岁矮人铁匠兼斧战士，宽脸，红褐色浓密大胡子编成两股粗辫，用铁环扎着。头顶光秃，两侧留着短硬的红发。粗眉，鼻子大而发红，小而锐利的灰色眼睛，眼角有笑纹。额头上推着一副铁匠护目镜。穿深棕色皮围裙，下面是铁锈红上衣，肩宽背厚，右肩扛着一把战斧的斧柄（只露出一部分）。表情是爽朗的咧嘴笑。豪爽、粗犷、重情义。背景纯色 #2a3350。

**English:**
> A 42-year-old dwarf blacksmith and axe warrior with a broad face and a thick reddish-brown beard braided into two heavy plaits bound with iron rings. Bald on top with short, bristly red hair on the sides. Bushy brows, a big ruddy nose, small sharp grey eyes with laugh lines. A pair of smith's goggles pushed up on his forehead. He wears a dark brown leather apron over a rust-red shirt, very broad shoulders, the haft of a war axe resting on his right shoulder (only partly visible). A hearty, open grin. Boisterous, rugged, loyal. Solid background #2a3350.

## elder — 奥德村长
地图行走图：白胡子，绿袍。

**中文：**
> 70 岁左右的老村长，白色长胡须垂到胸口，白眉浓密，头发稀疏后梳。眼神慈祥但带着忧虑，眉头微皱。穿墨绿色长袍，领口有暗金色刺绣边，外披一条褐色披肩。手拄的木杖顶端从画面下缘露出一点。稳重、慈祥、操心。背景纯色 #2f3d33。

**English:**
> An elderly village chief around 70 with a long white beard reaching his chest, thick white eyebrows and thin hair combed back. Kind eyes clouded with worry, brow slightly furrowed. He wears a deep green robe with dull gold embroidered trim at the collar and a brown shawl over his shoulders; the top of a wooden staff peeks in from the bottom edge. Steady, warm, careworn. Solid background #2f3d33.

## keeper — 老格林（守灯人，塞拉斯的养父，病中）
地图行走图：灰发老人。

**中文：**
> 60 多岁的老守灯人，灰白色乱发，留短短的灰胡茬，脸颊消瘦，面色苍白带病容，额头有汗。眼睛半睁，目光仍然温和而有神，嘴角带着一丝倔强的笑。穿褪色的灰褐色旧睡衣，外搭一件打着补丁的深色毛线外套，肩上搭着一条毯子。病弱但不服老，一个爱着养子的父亲。背景纯色 #2f3d33。

**English:**
> A lamp keeper in his 60s with unkempt grey-white hair, short grey stubble, hollow cheeks and a pale, feverish complexion with a sheen of sweat on his brow. Half-open eyes that are still warm and bright, with a stubborn little smile at the corner of his mouth. He wears faded grey-brown nightclothes under a patched dark knitted cardigan, with a blanket draped over his shoulders. Frail but unbowed, a father who loves his adopted son. Solid background #2f3d33.

## greycrown — 灰冕（反派，身份不明的黑袍人）
地图行走图：黑袍兜帽，灰色冠饰。

**中文：**
> 身份不明的神秘人，身披厚重的黑色长袍，兜帽压得很低，脸几乎全部隐在阴影中，只能看到下巴的轮廓和一抹淡淡的嘴唇线条，以及阴影里两点冷冷的灰白色眼光。兜帽外戴着一圈灰色的金属冠饰，形状像几根细长、残缺的尖刺，表面暗哑无光。领口别着一枚黑色多面晶石胸针，晶石内透出一丝暗紫色的光。冷静、疏离、压迫感强。不要露出完整面孔。背景纯色 #1a1424。

**English:**
> A mysterious figure of unknown identity in a heavy black robe, the hood pulled low so the face is almost entirely lost in shadow; only the line of the jaw, a faint trace of thin lips, and two cold grey-white glints of eyes are visible in the darkness. Over the hood sits a circlet of dull grey metal shaped like a few thin, broken spikes. At the collar is a brooch of faceted black crystal with a faint dark-violet glow inside. Calm, distant, oppressive. Do not show the full face. Solid background #1a1424.

## apprentice — 托宾（布兰的徒弟）
地图行走图：apprentice。

**中文：**
> 14 岁左右的铁匠学徒少年，乱蓬蓬的沙褐色短发，脸上和鼻尖沾着煤灰，大大的棕色眼睛，眼眶微红，像是刚哭过又强撑着露出笑。头上系一条旧的橙色头巾，穿灰色粗布衣和磨旧的小号皮围裙。瘦小、机灵、有点胆小但很忠心。背景纯色 #2f3d33。

**English:**
> A blacksmith's apprentice boy around 14 with shaggy sandy-brown short hair, soot smudges on his face and nose tip, big brown eyes with slightly reddened rims as if he has just cried but is putting on a brave smile. An old orange headband, a grey rough-cloth shirt and a worn, undersized leather apron. Small, quick-witted, a bit timid but very loyal. Solid background #2f3d33.

---

## 交付检查
1. 文件名与 speaker id 完全一致（小写），放在 `images/portraits/`。
2. 统一尺寸，背景为纯色（如果引擎需要透明背景，可以按背景色抠图）。
3. 发色、服装颜色要和 `js/data/sprites.js` 里对应 chars 行走图的调色板一致，美术同事定稿后如有色差，以行走图为准微调。
