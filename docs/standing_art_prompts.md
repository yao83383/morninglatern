# 《晨灯物语》主角立绘 —— Gemini（Agy）生成指南

游戏中地图和战斗用的是 Q 版像素小人，菜单、状态界面和对话框则显示**精美的手绘立绘**，参考 90 年代末 JRPG 官方插画那种"像素游戏 + 优美立绘"的组合。下面四位主角的造型是重新设计过的，以这份文档为准；像素小人之后会按立绘重画。

## 一、交付规格
| 项目 | 要求 |
|---|---|
| 全身立绘 | `images/standing/<id>.png`，**透明背景 PNG**，竖构图约 **1024×1536**，人物完整入画（头顶到脚底），脚底离画面下边留约 3% |
| 对话头像（可选） | `images/portraits/<id>.png`，**512×512**，胸像。如果不单独生成，游戏会按 `js/data/art.js` 里设置的裁剪框，从全身立绘中自动裁出头像 |
| id | `silas`、`mira`、`bran`、`eileen` |
| 一致性 | 四张图请用**同一段风格说明**生成，同一个对话里依次生成，保持画风统一 |

> 先生成一张全身立绘，满意后再说"保持完全相同的人物设计，生成胸像特写"，这样头像和立绘就能保持一致。

## 二、统一风格说明（每条提示词前面都要加上）

**中文：**
> 原创角色的日式 RPG 官方角色立绘，90 年代末经典 JRPG 设定集的画风：修长优雅的人体比例（约 7 头身，不是 Q 版），细腻流畅的线条，柔和的赛璐璐上色配水彩质感的阴影，色彩沉稳典雅、略带一点褪色感。人物全身站姿，动作有张力但不夸张，衣摆和头发有被晨风吹动的动势。光源来自左前方的清晨阳光，轮廓带一圈暖金色光边。**透明背景**，不要文字、边框、水印、Logo，不要其他人物。原创设计，不要模仿任何现有游戏或动漫中的具体角色。

**English:**
> Official character art for an original Japanese RPG, in the style of a late-1990s classic JRPG artbook: elegant, slender proportions (about 7 heads tall, NOT chibi), delicate flowing linework, soft cel shading with watercolor-like shadows, a refined, slightly muted palette. Full-body standing pose with dynamic but natural tension; hair and clothing gently swept by a morning breeze. Key light is early morning sunlight from the front-left with a warm golden rim light along the silhouette. **Transparent background**, no text, frame, watermark or logo, no other characters. Original design, do not imitate any specific existing game or anime character.

## 三、四位主角（新设计）

### silas — 塞拉斯（17 岁，剑士，守灯人的养子）
**标志物**：一条长长的**琥珀色围巾**在风里飘，腰间挂着一盏**黄铜小提灯**。
**主色**：深蓝 + 琥珀金

**中文：**
> 17 岁少年剑士，身材精瘦结实。棕红色短发，有点乱，额前几缕翘起；琥珀色眼睛，眼神坚定、带点莽撞的冲劲，嘴角带着不服输的笑。穿深蓝色高领短外套，外套下摆开衩，袖口卷起，袖口和领口滚着磨旧的金线；黑色贴身长裤，棕色短靴，护腿上绑着皮带。脖子上围一条长长的琥珀色围巾，被风吹向身后。腰带左侧挂一盏巴掌大的黄铜提灯，灯里有一点暖光。右手握一把单手长剑，剑格做成提灯的造型，剑尖斜指地面；左手攥拳。姿势：半侧身，重心在前脚，像正要迈步出发。

**English:**
> A 17-year-old swordsman, lean and athletic. Short, messy reddish-brown hair with a few strands sticking up; amber eyes, determined and a little reckless, a stubborn half-smile. He wears a deep-blue high-collared short coat with split tails and rolled sleeves, worn gold piping at cuffs and collar; black fitted trousers, brown short boots with leather-strapped greaves. A long amber scarf around his neck streams behind him in the wind. A palm-sized brass lantern with a warm glow hangs from the left side of his belt. His right hand holds a one-handed longsword whose crossguard is shaped like a little lantern, tip angled toward the ground; left hand clenched. Pose: half-turned, weight on the front foot, as if about to set off.

### mira — 米拉（16 岁，祈祷师）
**标志物**：手持**银色铃杖**（顶端是一个八角星圈，下面挂一串小铃铛）；斗篷内衬绣着**星图**。
**主色**：白 + 天青 + 金

**中文：**
> 16 岁见习祈祷师，身形纤细。金色长发编成一条松松的长侧辫，垂到腰间，鬓边别着一枚银色八角星发饰；蓝绿色眼睛，神情温柔沉静，但下巴微微抬起，透着倔强。穿白色和天青色叠层的祈祷长袍，前襟系着金色细绳，裙摆过膝、随风扬起；肩上披一件短披风，外侧白色，内衬是深蓝底上用银线绣的星图（星座连线清晰可见），风吹起披风时能看到这面内衬。手持一根和她差不多高的细长银杖，杖头是一个八角星圈，下面挂着一串小铃铛。姿势：双手轻握铃杖，杖身斜靠在身前，微微侧头，像在倾听星星的声音。

**English:**
> A 16-year-old novice prayer-priestess, slender. Long golden hair in a loose side braid down to her waist, a silver eight-pointed star hair ornament by her temple; blue-green eyes, gentle and calm, chin slightly raised with quiet stubbornness. She wears layered white and sky-blue prayer robes tied at the front with thin gold cords, the knee-length skirt lifting in the breeze; a short shoulder cape, white outside, lined with deep navy embroidered in silver with a star chart (clear constellation lines), visible as the wind lifts it. She holds a slender silver staff as tall as herself, topped with an eight-pointed star ring hung with a cluster of small bells. Pose: both hands lightly on the staff angled in front of her, head tilted slightly as if listening to the stars.

### bran — 布兰（42 岁，矮人斧战士 / 铁匠）
**标志物**：**一把带锤背的单刃大斧**（斧刃上透着锻火的橙光），**编成两股、套着铁环的红胡子**，额头上的铁匠护目镜。
**主色**：铁锈红 + 皮革棕 + 锻火橙

**中文：**
> 42 岁矮人，身高只到人类胸口，但肩宽背厚、肌肉结实（矮人比例，不是 Q 版）。红褐色浓密大胡子编成两股粗辫，每股用两个铁环束住；头顶光秃，两侧留着短硬的红发；粗眉，鼻子大而发红，小而锐利的灰色眼睛，眼角有笑纹，咧嘴大笑。额头上推着一副黄铜框的铁匠护目镜。穿铁锈红短袖上衣，外面是厚皮围裙，围裙上有几处烧焦的痕迹，腰间挂着钳子、小锤等工具；粗壮的前臂上有旧烫伤疤；铁头厚靴。右肩扛着一把比他还长的大斧：单刃，斧背是锤头，斧刃的锻纹透出一点锻火般的橙光。姿势：左手叉腰，豪爽地站着。

**English:**
> A 42-year-old dwarf, chest-high to a human but broad-shouldered and powerfully built (dwarf proportions, NOT chibi). A thick reddish-brown beard braided into two heavy plaits, each bound with two iron rings; bald on top with short, bristly red hair on the sides; bushy brows, a big ruddy nose, small sharp grey eyes with laugh lines, a wide hearty grin. Brass-rimmed smith's goggles pushed up on his forehead. He wears a rust-red short-sleeved shirt under a heavy leather apron with a few scorch marks, tongs and a small hammer hanging at his belt; old burn scars on his thick forearms; iron-capped boots. Over his right shoulder rests a great axe longer than he is tall: single-bladed with a hammer head on the back, its forge-patterned edge faintly glowing ember orange. Pose: left fist on his hip, standing proud and jovial.

### eileen — 艾琳（19 岁，魔法师 / 学者）
**标志物**：**银白高马尾 + 紫色发带**；腰间用细链挂着一本**魔导书**；身边环绕着**红、蓝、金三颗小元素光球**（火、冰、雷的共鸣）。
**主色**：深紫 + 银白 + 蓝宝石

**中文：**
> 19 岁女魔法师兼学者，身材修长。银白色长发扎成利落的高马尾，用深紫色发带系住，发尾垂到背中；紫灰色眼睛，眼神聪明锐利，嘴角带着一点自信又带点讽刺的笑。穿深紫色短斗篷，领口立起，用金色扣环固定；里面是白色衬衫配深灰收腰马甲，下身是及膝百褶裙和深色长筒靴；左腰用一条细银链挂着一本厚魔导书，书皮上有发光的符文。右手握一根小臂长的短杖，杖头镶一颗蓝宝石；身边环绕着三颗小光球，分别是红（火）、蓝（冰）、金（雷），拖着细细的光尾。姿势：短杖指向前方，像正在吟唱咒语，斗篷被魔力和晨风掀起。

**English:**
> A 19-year-old mage and scholar, tall and slender. Silver-white long hair in a neat high ponytail tied with a deep-violet ribbon, the ends reaching mid-back; violet-grey eyes, sharp and clever, a confident, slightly wry smile. She wears a deep-violet short cloak with a raised collar fastened by gold clasps, over a white blouse and a dark grey fitted vest, a knee-length pleated skirt and dark tall boots; a thick grimoire with glowing runes hangs from her left hip on a fine silver chain. Her right hand holds a forearm-length wand tipped with a sapphire; three small elemental orbs, red (fire), blue (ice) and gold (thunder), orbit her with thin trails of light. Pose: pointing the wand forward mid-incantation, cloak lifted by magic and the morning breeze.

## 四、拿到图片之后
1. 把图片放到 `images/standing/<id>.png`（头像可选，放到 `images/portraits/<id>.png`）。
2. 在开发者工具里重新编译，游戏会自动使用：
   - **状态界面**：右侧显示大幅全身立绘；
   - **对话框和菜单**：显示头像，没有单独头像时自动从立绘裁剪。
3. 如果自动裁剪的头像位置不准，调整 `js/data/art.js` 里的 `face: [x, y, size]`（按图片宽度的比例，0~1）。
4. 告诉我图片已经放好，美术成员会按立绘重画像素小人（行走图和战斗图），让两者的造型一致。

## 五、注意
- 透明背景很重要。如果 Gemini 生成的是纯色背景，请让它"移除背景，输出透明 PNG"，或者用抠图工具处理。
- 包体限制：4 张立绘加起来最好不超过 2MB。必要时压缩成 8 位 PNG，或者把尺寸降到 768×1152。
