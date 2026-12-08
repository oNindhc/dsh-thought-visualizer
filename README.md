# dsh-thought-visualizer

给 [DeepSeek Harness](https://github.com/deepseek-ai) 的 Web UI 加一个**会呼吸的 3D 液态球**，用它在助手「思考中」时替换掉原来那个扁平的小图标。

> 插件包名为 `@local/dsh-think-3d`，在 DSH 设置里显示为「3D 思考 / 3D thinking」。包名与仓库名不同不影响安装。

视觉引擎移植自我自己之前写的 CHRONOS WebUI（3D Todo Fullstack Template）—— 同一套 FBM 噪声球、四种程序化造型、相位过渡曲线和全部 GLSL 着色器。

<img width="2852" height="1422" alt="思考球整体界面" src="https://github.com/user-attachments/assets/45891e37-6cfe-4be9-a65f-7c68cf9d7274" />

> 动图受大小帧率问题演示不流畅，仅展示效果，动态随机，非固定动画。想看流畅效果请点下面的视频。

**静默状态**

<img width="398" height="328" alt="静默状态" src="https://github.com/user-attachments/assets/9beba537-48e6-4c7f-a5c0-3b5bfcd50f25" /> <img width="394" height="404" alt="静默状态（另一视角）" src="https://github.com/user-attachments/assets/85bd4a83-2f85-4ab4-806f-d47216f61480" />

**思考中状态**

<img width="392" height="402" alt="思考中状态" src="https://github.com/user-attachments/assets/d7560c02-4060-4186-9724-c8db4d2a0731" /> <img width="404" height="406" alt="思考中状态（另一视角）" src="https://github.com/user-attachments/assets/4ffedeba-8aca-4fe2-8538-44583d09691f" />

我比较喜欢形变这个体现，网格是对AI的束缚，思考中时更多的能量体挣脱网格，那些原本安静的能量会从网格的缝隙中猛烈突破，形态变得狂野、锐利、充满爆发力。
思考结束的瞬间，能量又会缓缓收拢，重新被网格包裹，回归平静。




[![点击播放 3D 思考球动效演示](docs/demo-cover.jpg)](docs/demo.mp4)

▶ **[播放完整动效演示（mp4，25 秒 / 2.5 MB）](docs/demo.mp4)** —— GitHub 不支持在 README 里内嵌视频，点击后会在文件页用浏览器原生播放器打开。

![效果演示 1](docs/demo-161443.gif)

![效果演示 2](docs/demo-161147.gif)

## 特性

- **思考联动** — 平时安静，进入生成后球体活跃起来，结束时 1.5 秒缓慢平复
- **鼠标跟随** — 球体跟随鼠标轻微偏转
- **四套配色** — glacier / mint / sunny / sakura，点击侧栏色块即时切换
- **只染球，不染界面** — 配色只作用于 3D 球，DSH 自身主题完全不受影响
- **流式输出零改动** — 只接管思考指示器，聊天流、折叠、滚动、流式追加全部保持原样

## 安装

### 从 GitHub 安装

在 DSH 里：

```
plugin_manager: install_bundle
  target: "github:oNindhc/dsh-thought-visualizer"
```

或者打开 **设置 → 插件 → 添加插件**，填入同一个 `github:` 地址。

### 从本地目录安装

```
plugin_manager: install_bundle
  target: "D:\\path\\to\\dsh-thought-visualizer"
```

安装完**刷新页面**（`Ctrl+Shift+R`）。更新版本后同样需要刷新。

## 使用

**侧栏底部**会出现一组控件：

| 控件 | 作用 |
|---|---|
| 4 个彩色方块 | 切换配色 |
| 风格按钮 | 切换造型（当前提供液滴 / 形变） |

选择会存进 `localStorage`，下次打开自动恢复。

**球出现在哪**：对话页「对话 / 轨迹」标签栏的正下方。空白的新会话页没有标签栏，因此不显示 —— 发送第一条消息后它就会淡入。

## 状态与节奏

| 阶段 | 触发 | 表现 |
|---|---|---|
| `idle` | 没有生成任务 | 缓慢流动，安静 |
| `thinking` | 检测到生成（700ms 防抖） | 湍流上升、轻微胀大、转速加快 |
| `settling` | 生成结束 | 1.5 秒缓慢平复 |
| → `idle` | 平复完成 | 回到安静 |

生成状态的判定基于 composer 的 `data-sending` 属性和停止方块图标 —— 这两个只属于「当前正在生成」，不会被历史消息污染。

## 参数

参数都集中在两个地方，改完重新构建即可。

`src/client-tail.js`：

```js
const DENSITY = 1.4        // 位移幅度
const TURBULENCE = 0.8     // 噪声强度（同时影响频率与幅度）
const SIZE = 280           // 舞台边长（px）
cameraZ: 5.98              // 相机距离，决定球在舞台里的占比
```

`src/think3d.js`：

```js
const SETTLE_SPEED = { thinking: 0.012, settling: 0.003, idle: 0.03 }
const SPHERE_SEGMENTS = 96      // 球面分段，别随意降低（见下）
const METAMORPH_DETAIL = 60
```

> **关于球的大小与分段**：球面的 fbm 噪声绕球一周约 23 个周期，需要约 4 个采样点/周期才能还原形状，所以 96 段基本是下限。想让球变小，**调 `cameraZ`（拉远相机），不要减分段** —— 减分段会把噪声形状塌成多边形，看着很怪。

## 二次开发

`client.js` 是构建产物，已经把 three.js 内联进去了。只有改 `src/` 下源码时才需要重新构建：

```bash
pnpm install     # 或 npm install
pnpm build       # 生成 client.js
```

构建脚本支持 `THREE_DIR` / `ESBUILD_DIR` 环境变量覆盖依赖位置（一般用不上）。

## 已知限制

- 只能显示在「对话 / 轨迹」标签栏存在的会话页；空白新会话不显示
- 造型目前只开放**液滴**和**形变**两种；`lattice`（晶格）和 `particles`（粒子）的实现仍在引擎里，但效果未调好，暂未放进选择器
- 需要浏览器支持 WebGL；不支持时会静默回退（球不显示，不影响 DSH 运行）
- 依赖 DSH 客户端的 slot 接口：`sidebar.footer.action`、`shell.overlay` 之外的 slot 变更可能导致需要适配

## 许可

插件代码：MIT。

内联的 three.js：MIT（版权声明保留在 `client.js` 顶部）。

3D 视觉引擎移植自作者本人的 CHRONOS WebUI，详见 [NOTICE](NOTICE)。
