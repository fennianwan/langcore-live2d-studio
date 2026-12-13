# 哈吉米 Live2D · 公开测试版

![哈吉米角色预览](./avatar.png)

这是一个 **37 层角色素材与绑定的测试版本**，用来展示「Gemini 生成素材包 → Codex 使用素材完成最终构建」的流程。当前效果仅代表本次测试，并非制作精度上限；更精细版本未包含在本次发布中。

## 原项目与制作分工

本项目基于 **语核 LangCore Live2D Studio**，原作者 / 上游维护者为 **Misakago 及项目贡献者**：

- 原项目：https://github.com/Misakago/langcore-live2d-studio
- 原工作台：https://langcore-live2d-studio.togetherconsider.workers.dev/
- 本 fork：https://github.com/fennianwan/langcore-live2d-studio

原项目提供 WebGL2 渲染、变形、物理、面捕和工作台等基础能力。本次新增哈吉米的素材与角色包配置。

1. **Gemini / Nano Banana 3**：生成角色图像和分层素材包。
2. **Codex**：读取素材包，完成图层组织、绑定配置、角色接入和最终构建。
3. **语核 LangCore 引擎**：在浏览器中驱动角色，并提供交互和本地面捕。

发布者的制作说明：本次按免费版测试效果展示；Gemini Free 版本生图也是「香蕉 3 / Nano Banana 3」，Pro 模型主要更擅长理解需求和执行复杂任务。

## 体验与本地运行

在线加载本 fork 的角色包：

https://langcore-live2d-studio.togetherconsider.workers.dev/?pkg=fennianwan/langcore-live2d-studio

```sh
git clone https://github.com/fennianwan/langcore-live2d-studio.git
cd langcore-live2d-studio
npm ci
npm run dev
```

打开终端显示的地址并加 `?char=hajimi`。在角色选择器的 `local` 分组中也可选择哈吉米。开启面捕后允许摄像头访问，即可测试表情、视线与口型驱动。

## 文件与复用

- `public/characters/hajimi/parts/`：37 张透明 PNG 图层。
- `public/characters/hajimi/rig.json`：schema 2 绑定数据。
- `public/characters/hajimi/pack.json`：供 GitHub 扩展包加载的清单。
- `src/characters/hajimi/pack.json`：本地 Studio 的角色配置。
- 仓库根目录 `langcore.json`：在线加载入口。

## 许可

**哈吉米素材无需署名，可自由使用、修改、分发及商用：CC0-1.0。** 详见 [LICENSE.md](./LICENSE.md)。

引擎代码继续遵守 [AGPL-3.0-only](../../../LICENSE)，原项目来源及许可声明予以保留。其他角色、美术和品牌资源继续遵循其各自许可。本 fork 的哈吉米素材许可不会更改这些授权。
