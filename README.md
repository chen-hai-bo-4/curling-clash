# Curling Clash V3 — 冰壶对决

![Best Curling Game](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![Rank](https://make.fun/badge/best-curling-game-20261228-2125/chen-hai-bo-4/curling-clash/rank.svg)
![Reward](https://make.fun/badge/best-curling-game-20261228-2125/chen-hai-bo-4/curling-clash/reward.svg)

参赛级 2D 冰壶对战游戏（[**Best Curling Game**](https://make.fun/c/best-curling-game-20261228-2125) on make.fun）。纯原生 HTML5 Canvas + WebAudio，**零外部请求、零依赖**，离线双击即玩。

## 运行

直接用浏览器打开 `game/index.html` 即可（无需服务器、无需构建）。

## 玩法

- **目标**：8 壶/局（每队 4 壶）多局对抗，局末大本营内比对手更靠近圆心的壶每只得 1 分，总分高者胜。
- **FGZ 自由防守区**：每局前 5 壶不得击落对手未进大本营的占位壶（违例壶被移除、防守壶复原）。
- **Hammer（后手）**：得分方下一局让出后手；空局后手保留。

### 操作（键盘 + 鼠标）

| 操作 | 效果 |
| --- | --- |
| 鼠标移动 | 方向瞄准（实时虚线预测弧线） |
| 按住左键 / 松开 | 力度蓄力 / 投壶 |
| A / D 或滚轮 | 施加左 / 右旋转（产生弧线） |
| 投出后按住空格或左键 | 扫冰：降低摩擦、拉直弧线 |
| C / M / R | 切换镜头 / 静音 / 重开 |

### AI 对手

蒙特卡洛选球：对 draw / guard / takeout 等候选投掷注入执行误差做批量离线物理模拟，按局面评估函数（得分期望 + 圆心控制 + 防守价值）择优。三档难度 = 采样规模。附 **AI 对 AI 观战模式**。

## 视觉与转播氛围

程序化冰面纹理与流动反光、三赛道氛围、壶体花岗岩渐变 + 阴影高光、碰撞冰屑粒子、扫冰粒子、预测弧线、广角 / 跟壶 / 大本营三镜头自动调度、LIVE 角标 + 下三档信息条、顶部记分板、终场胜利动画 + 彩带。

## 目录结构

```
curling-clash-v3/
├── game/
│   ├── index.html      # 入口，直接可玩
│   ├── css/style.css   # 转播风 UI
│   └── js/
│       ├── physics.js  # 摩擦/弧线/扫冰/碰撞/计分/FGZ
│       ├── ai.js       # 蒙特卡洛选球
│       ├── render.js   # 冰面/壶体/粒子/多镜头渲染
│       ├── input.js    # 键鼠输入
│       ├── ui.js       # 计分板/结算/胜利动画
│       ├── audio.js    # WebAudio 程序化音效
│       └── main.js     # 状态机与主循环
├── screenshots/        # 4 张 1280x800 JPG 截图
├── main.ts             # Node 22 打包脚本（game/+screenshots/ → output/，buildDossier 生成 dossier.json）
├── vendor/             # makefun-game.ts（赛事方后补）
└── LICENSE             # MIT
```

## 打包

```bash
node main.ts   # 需要 Node 22+；输出目录默认 /output，可用环境变量 MAKEFUN_OUTPUT_DIR 覆盖
```

`main.ts` 使用赛事官方 `vendor/makefun-game.ts` 的 `buildDossier(outputDir, caps)` 生成 `output/dossier.json`。

## 自测

`game/index.html?autotest=1` 进入 AI 对 AI 自动对局（2 局快速模式），结束时 `document.title` 为 `TEST:PASS` / `TEST:FAIL`，结果存于 `window.__TEST.result`。

## License

MIT
