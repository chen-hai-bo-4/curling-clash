# Curling Clash V2 · 冰壶对决

![Best Curling Game](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![Rank](https://make.fun/badge/best-curling-game-20261228-2125/chen-hai-bo-4/curling-clash/rank.svg)
![Reward](https://make.fun/badge/best-curling-game-20261228-2125/chen-hai-bo-4/curling-clash/reward.svg)

一款完全离线可玩、零外部依赖的俯视角冰壶竞技游戏，面向 [**Best Curling Game**](https://make.fun/c/best-curling-game-20261228-2125) 比赛打造（[make.fun](https://make.fun)）。
A polished, top-down curling game crafted for **Best Curling Game** on make.fun — 100% static, offline-first, zero build step.

- **离线即开即玩**：直接用浏览器双击打开 `game/index.html` 即可游玩（经典 `<script src>` 多文件结构，兼容 `file://`，无网络请求、无外部字体或 CDN、无打包步骤）。
- **纯静态多文件架构**：`physics / render / input / ai / score / ui / audio / config / utils / main` 模块职责清晰。

---

## 游戏特色 Features

- **俯视冰道全景 + 大本营特写镜头**
  - 完整冰道：12ft / 8ft / 4ft / Button 同心圆环、掷线（Hog Line）、圆心线（Tee Line）、底线（Back Line）、中线（Center Line）、边线与起踏器（Hack）。
  - 冰面冰粒斑点纹理、渐变光泽、刷冰痕迹、花岗岩壶体高光与贴地阴影、扫冰动画刷与冰雾粒子、碰撞震动与漂浮字幕。
  - 电视转播级 **HOUSE CAM 特写面板**：实时显示距离圆心连线与尺寸、当前得分壶金圈高亮，支持点击/悬停特写精准瞄准。
  - 三种镜头模式：**冰道全景 / 跟随镜头 / 大本营视角**，支持滚轮缩放与 1x / 2x / 3x 比赛倍速。
- **完整真实物理与投壶控制**
  - 方向（鼠标指向瞄准 + 键盘微调）、力度（线性映射滑行距离滑块 + 掷线/圆心/底线刻度 + 5 个战术预设档位）、旋转（左旋/直球/右旋）。
  - 弧线物理：冰壶在减速末段弧线明显加大（低速度高侧拐）；高速击打近乎直线。
  - 扫冰（Sweeping）：按住空格、鼠标或扫冰键（也可快速晃动鼠标）减少摩擦约 12%、多滑约 2 米并略微收直线路。
  - 动量守恒弹性碰撞与切向摩擦传递：支持双飞（Double Take-out）、击打走球（Hit & Roll）、冻结贴壶（Freeze）、绕壶进营（Draw around guards）。
  - 基于同一物理引擎的**实时预测轨迹线**：显示旋转弯道、预计落点、首次碰撞目标高亮与碰撞后折线。
- **官方计分与赛制**
  - 多局对抗（2 / 4 / 8 局可选，平局自动进入**加赛局 Extra End**；每队 4 / 6 / 8 壶可选）。
  - 单局计分：最靠近圆心的队伍得分，每颗比对方最近壶更靠近圆心且在大本营内/擦线的壶得 1 分。
  - **后手权 Hammer**：拥有后手一方最后投壶；得分方下一局交出后手，空局后手不变；记分板实时显示后手 `H` 标识。
  - **掷线规则**：未完全越过前掷线且未碰到其他壶的壶被移除（Hogged）；碰边线或越过底线的壶立即移出。
  - **自由防守区 Free Guard Zone (FGZ)**：前 4 壶（8 壶制前 5 壶）内不得将对方保护区占位壶击出，否则本壶无效、恢复原位并给出提示。
- **智能 AI 对手（新秀 / 职业 / 大师 三档）**
  - 基于蒙特卡洛物理推演的选球：真正模拟几十到上百条候选球路（进营、绕壶弧线进营、中路占位、击打出双飞、击打走球、冻结），结合局势评估函数（后手价值、得分期望、占位价值、末局紧迫度）择优出壶。
  - AI 会自主决策**扫冰策略**（短壶救球补扫），并按难度施加拟人出壶误差，既有挑战又允许玩家逆转。

---

## 操作说明 Controls

| 操作 Action | 按键 / 鼠标 |
| --- | --- |
| 瞄准（方向） | 鼠标在冰面或右侧 House 特写移动/点击；`←` / `→` 微调 |
| 选择旋转 | `A` 左旋 · `S` 直球 · `D` 右旋（或 `1` / `2` / `3`） |
| 调整力度 | 力度滑块、5 个预设按钮（占位/进营/轻击/击打/猛击）、`↑` / `↓` |
| 投壶 | 点击「投出冰壶」按钮或按 `Enter`；或按住 `空格` / 长按冰面蓄力后松开 |
| 扫冰 | 冰壶滑行时按住 `空格` / 鼠标左键 / 左侧扫冰按钮，或快速左右晃动鼠标 |
| 切换视角 | `V` 或舞台上方「冰道全景 / 跟随镜头 / 大本营视角」按钮 |
| 缩放画面 | 鼠标滚轮，或舞台上方 `+` / `−` / `1:1` 按钮 |
| 倍速 / 音效 / 帮助 | `F` 切换倍速，`M` 开关音效，`H`（或 `?`）打开规则说明，`Esc` 关闭弹窗 |

---

## 本地游玩 Local Play

直接在现代浏览器（Chrome / Edge / Firefox / Safari）中打开：

```text
game/index.html
```

无需服务器、无需安装依赖、无需构建。打包分发可运行：

```bash
node main.ts
# 也可用环境变量指定输出目录（默认 /output）：
# MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

`main.ts` 使用 Node 22 标准库（`node:fs`、`node:path`、`node:url`）与官方 `vendor/makefun-game.ts`：
1. 将 `game/` 和 `screenshots/` 干净拷贝到 `/output`（先清理目标子目录，不残留旧文件）；
2. 当 `screenshots/` 中有图片时，直接调用官方 `buildDossier` 生成含封面图的 `/output/dossier.json`；
3. 当前按需求保持 `screenshots/` 为空目录（官方 `buildDossier` 在零截图时会拒绝出包），此时 `main.ts` 用 vendor 导出的同套接口组装结构一致的 `makefun/dossier/v1`（`images: []`，全部源码完整收录）。放入截图后重跑 `node main.ts` 即自动走原生 `buildDossier`。

---

## 目录结构 Repository Structure

```text
.
├── game/
│   ├── index.html          # 离线入口页面（经典 script 标签引用各模块）
│   ├── css/
│   │   └── style.css       # 界面、记分板、弹窗、响应式布局样式
│   └── js/
│       ├── config.js       # 场地尺寸、物理参数、预设力度、难度参数
│       ├── utils.js        # 数学工具、随机数、格式化函数
│       ├── score.js        # 大本营判定、局末计分、Hammer 后手、FGZ 规则
│       ├── physics.js      # 摩擦/旋转弧线物理、碰撞、边界移除、轨迹模拟与查表
│       ├── ai.js           # 基于物理推演的 AI 战术决策与扫冰规划
│       ├── audio.js        # Web Audio 程序化合成音效（滑行、碰撞、哨音、欢呼）
│       ├── input.js        # 鼠标、触摸、键盘输入与蓄力/扫冰/晃鼠标检测
│       ├── render.js       # Canvas 2D 冰面、圆环、花岗岩壶、特写镜头与粒子渲染
│       ├── ui.js           # 记分板、状态栏、战术提示、实况流与结算面板
│       └── main.js         # 游戏状态机、固定步长循环与多局流程管理
├── screenshots/            # 比赛截图（先保留空目录，截图后续放入）
├── vendor/
│   └── makefun-game.ts     # 官方 vendor 文件（从 E:\muse-game\vendor 原样复制，未改动）
├── main.ts                 # Node 22 打包脚本：拷贝 game/、screenshots/ 并生成 dossier.json
├── LICENSE                 # MIT License
└── README.md               # 项目说明与徽章
```

## License

[MIT](./LICENSE)
