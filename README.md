# 晨灯物语 Demo（微信小游戏）

原创世界观的 16-bit 风格 JRPG，采用 ATB 半即时战斗，横屏。

## 运行
- **微信开发者工具**：导入本目录（项目类型选小游戏，AppID 先用「测试号」或游客模式）。
- **浏览器预览**：先运行 `node tools/build_web.js`，再用浏览器打开 `web/index.html`。
  - 键盘操作：方向键/WASD 移动，Z/空格/回车 确认，X 取消 / 按住跑步，Esc/M 打开菜单。
  - 调试跳转示例：`web/index.html#new&party=silas,mira,bran&lv=8&battle=boss_golem&step=120`

## 检查
- `node tools/check_data.js`：校验剧情、地图和数值数据。
- `node tools/check_sprites.js`：校验像素图。
- `node tools/smoke.js`：自动化冒烟测试，覆盖开场、所有战斗、菜单、所有脚本和地图行走。

## 目录
- `js/core`：渲染、输入、协程、图块表
- `js/scenes`：标题、地图、战斗
- `js/ui`：窗口控件、菜单、商店
- `js/systems`：存档状态、脚本解释器、广告
- `js/data`：sprites（美术）、db / maps / scripts（策划）
- `images/portraits/<speakerId>.png`：对话头像（可选，用 Gemini 生成，提示词见 `docs/portrait_prompts.md`）

## 上线前
1. 注册**小游戏** AppID，替换 `project.config.json` 里的 `appid`。
2. 开通流量主，创建激励视频广告位，把 adUnitId 填进 `js/systems/ads.js` 的 `CONFIG.adUnitId`。
3. 准备软著等资质（按微信小游戏审核要求）。
