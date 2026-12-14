# 仇远双形态 · 公开测试版

![仇远](../bamboo_sage/avatar.png) ![Kobe 形态](../bamboo_sage_kobe/avatar.png)

仇远普通形态（40 层）与 Kobe 形态（28 层），按哈吉米测试版的方式公开。本次只发布测试素材与对应功能，更精细版本未包含在内。

## 体验与操作

- **[仇远普通形态](https://fennianwan.github.io/langcore-live2d-studio/?char=bamboo_sage)**
- **[Kobe 默认电眼](https://fennianwan.github.io/langcore-live2d-studio/?char=bamboo_sage_kobe)**
- **[源码仓库](https://github.com/fennianwan/langcore-live2d-studio)**

点击「切换形态」或按 **F**，在普通形态与 Kobe 形态之间切换。

进入 Kobe 后，**电眼默认开启**，无需按住鼠标。未开启面捕时，灼烧落点跟随鼠标或触控位置；主动开启面捕后，改为跟随视线，检测不到人脸时暂停。可点「关闭电眼」停止，切回 Kobe 时恢复默认开启。开启面捕需要自行点击按钮和允许摄像头访问。

道具中可开启「照片遮罩」，激光起点会跟随遮罩双眼；**Shift + 拖动**可在电眼开启时平移桌面画面，手机仍支持缩放与拖动。

## 制作流程与来源

**Gemini / Nano Banana 3 生成素材包 → Codex 整理素材、绑定并完成最终构建 → 语核 LangCore 引擎运行。**

基础项目为 **[Misakago / 语核 LangCore Live2D Studio](https://github.com/Misakago/langcore-live2d-studio)**。它提供 WebGL2 渲染、变形、物理、面捕及工作台；本 fork 增加双形态切换、默认电眼、视线灼烧和角色素材。

沿用发布者的制作说明：本次是免费版流程的测试效果；Gemini Free 生图也是「香蕉 3 / Nano Banana 3」，Pro 模型主要更擅长理解需求和执行复杂任务。此测试版本不代表制作精度上限。

## 本地运行

```sh
git clone https://github.com/fennianwan/langcore-live2d-studio.git
cd langcore-live2d-studio
npm ci
npm run dev
```

打开终端显示的地址，加上 `?char=bamboo_sage` 或 `?char=bamboo_sage_kobe`。

## 扩展包兼容

仓库根目录的 `langcore.json` 包含哈吉米与仇远两个形态。可通过支持该协议的 Studio 用 `?pkg=fennianwan/langcore-live2d-studio` 加载素材。

**默认电眼与 F 切换属于本 fork 新增功能。** 上游工作台若未实现 `forms` / `laserEyes` 字段，仍可选择并显示角色，但不会自动具备这些效果；体验完整功能请使用上方本 fork 工作台。

## 许可

- 两个形态的原创素材与新建绑定配置：**CC0-1.0，无需署名，可修改、分发及商用**。详见各形态 [LICENSE.md](./LICENSE.md)。CC0 不授予第三方肖像、商标等权利。
- 引擎及本次代码修改：**AGPL-3.0-only**，保留原项目来源与许可。
- 其他角色、第三方资源和品牌标识仍遵循各自许可。
