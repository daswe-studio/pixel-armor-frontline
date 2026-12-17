# 像素装甲战线 · Pixel Armor Frontline

驾驶六款现代主战坦克，在四季地图中与 AI 队友并肩作战。抢占中央据点，或穿过夜雾夺走敌方战旗。

![横屏触控游戏画面，左侧移动，右侧瞄准和开火](docs/battle.webp)

## 开始一局

点「开始游戏」按当前配置出击，或在「快速对战」中选择 3v3、5v5、8v8。支持据点争夺、团队歼灭、夺旗大战和闪电突袭。所有对手及队友均由本地 AI 控制。

| 平台 | 移动与开火 | 支援 |
| --- | --- | --- |
| 手机，建议横屏 | 左摇杆移动，右侧瞄准和开火 | 烟雾、炮击按钮 |
| 电脑 | WASD 移动，鼠标瞄准，左键或空格开火 | Q 烟雾，E 炮击 |

生涯、设置与战前配置保存在当前浏览器的 localStorage，键名前缀为 `paf2d_`。切换设备或清理站点数据前，请在生涯档案里导出存档。浏览器禁止持久存储时仅保留本次会话。Pillowfort 平台内的云存档不会自动迁移。

## 本地运行

使用 Node.js 20 或更高版本和 npm。在仓库根目录运行以下命令，打开 [本地游戏](http://127.0.0.1:8080/)。

```sh
npm ci
npm start
```

## 静态部署

运行 `npm run build`，将下列内容原样放入同一个独立站点目录。Liming Lab 建议路径为 `/games/pixel-armor-frontline/`。入口为 `index.html`，需通过 HTTP 或 HTTPS 打开。运行时无需 npm、CDN 或 Pillowfort。

- `index.html` 包含界面和样式
- `assets/` 包含完整的贴图、字体、音频与字体许可
- `dist/` 包含构建生成的游戏脚本和 Phaser 4.2.1
- `LICENSE` 和 `LICENSES.txt` 保留许可声明

游戏逻辑从 `src/main.ts` 启动。战场和 AI 见 `BattleScene.ts`、`aiSystem.ts`，生涯与存档见 `careerData.ts`、`platform.ts`。修改 TypeScript 后需重新构建。版本库不跟踪生成的 dist 目录。

## 来源与许可

Liming Lab · 向日葵 × 黎明 × 织光。初始原型由 Google Labs Pillowfort 辅助制作。按项目提供者说明，游戏美术及音频均由 AI 生成。

项目代码和自有游戏素材在贡献者拥有权利的范围内按 [MIT](LICENSE) 提供。Phaser 使用其[原始 MIT 许可](LICENSES.txt)。Silkscreen 和 Space Mono 字体遵循 [SIL OFL 1.1](assets/fonts/OFL.txt)。第三方商标及品牌名称归各自权利人所有。
