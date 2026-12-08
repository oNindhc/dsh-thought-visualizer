# dsh-think-3d

把 DSH 助手「思考中」的扁平图标换成一个会呼吸的 3D 液态球。

## 功能

- **思考联动**：平时安静，进入生成后球体活跃，结束时 1.5 秒缓慢平复
- **鼠标跟随**：球体跟随鼠标轻微偏转
- **四套配色**：glacier / mint / sunny / sakura，只作用于球体，不改 DSH 界面配色
- **侧栏控件**：设置 → 侧栏底部，切换配色与造型

## 显示位置

对话页「对话 / 轨迹」标签栏的正下方。空白新会话没有标签栏，因此不显示；发出第一条消息后淡入。

## 状态判定

生成状态取自 composer 的 `data-sending` 属性与停止方块图标 —— 两者都只属于「当前正在生成」，不会被历史消息轮次污染。

阶段：`idle` → （检测到生成，700ms 防抖）→ `thinking` → （生成结束）→ `settling`（1.5 秒）→ `idle`。

## 限制

- 空白新会话页不显示
- 造型只开放**液滴**与**形变**；晶格与粒子的实现在引擎内保留，但效果未调好，未放入选择器
- 需要 WebGL，不支持时不显示球体，DSH 其余功能不受影响

## 参数调整

参数集中在 `src/client-tail.js`（`DENSITY` / `TURBULENCE` / `SIZE` / `cameraZ`）与 `src/think3d.js`（`SETTLE_SPEED` / `SPHERE_SEGMENTS`）。

想让球变小请**拉远相机（`cameraZ`）而不是减少球面分段** —— 分段过低会让噪声形状塌成多边形。

修改后需要 `pnpm install && pnpm build` 重新生成 `client.js`。

## 许可

插件代码 MIT；内联 three.js 为 MIT（声明保留在 `client.js`）；视觉引擎移植自作者本人的 CHRONOS WebUI，见 NOTICE。
