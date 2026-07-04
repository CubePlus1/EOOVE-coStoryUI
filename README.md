# EchoLog Frontend

EchoLog 是 EOOVE 的前端原型。当前版本实现的是“宇宙临时维修区”体验：用户在手机端抽取并微调角色，进入批次集结，随后看到整篇修复故事；展位大屏以立体书籍形式持续书写、自动翻页，也支持人工自由翻页。

## Tech Stack

- Vite 8
- React 19
- TypeScript 5
- Motion
- Lucide React
- Vitest

## Quick Start

```bash
npm install
npm run dev
```

默认 dev server 使用 Vite 的 `--host 0.0.0.0`，本机访问：

```text
http://localhost:5201/
```

如果没有指定端口，Vite 会使用可用端口。当前工作预览一般跑在 `5201`。

## Routes And Views

入口是单页应用，路由和视图由前端本地状态控制。

```text
/           手机抽卡流程
/#/screen   展位大屏
```

页面右上角有模式切换：

- `抽卡`：默认体验。展示随机角色卡，可改名、换标签、填写怪癖和邮箱。
- `大屏`：立体书籍大屏。文字逐页写入，满页后自动翻页，也可手动翻页。
- `终幕票`：当前角色的终幕票/纪念卡展示。

## Main Flows

### Phone Flow

手机端流程在 [src/App.tsx](src/App.tsx) 中实现：

1. `draw`：抽卡页，展示模板角色。
2. `gathering`：集结等待页，展示倒计时和同行者。
3. `story`：同页展示整篇修复报告和新宇宙规则。

提交角色时调用 mock 层的 `joinMockWorld()`。当批次人数达到目标，或倒计时归零后由 AI 居民补位，mock 会生成完整 story。

### Screen Flow

大屏在 `/#/screen` 进入。

大屏核心是 3D 书：

- `buildBookPages()` 将 stories 和 rules 拆成书页。
- 每张物理纸是一个 `screen-sheet`，包含 front/back 两面。
- `flipped` 表示已经翻过的纸张数量。
- 支持自动翻页、按钮翻页、点击书页边缘、滚轮、键盘 `←/→`、`PageUp/PageDown`、空格、`Home/End`。
- 书体和倾斜交互参考 `liunianzhi`：正文使用宋体体系，书写页使用楷体体系；鼠标移动时更新 `--tiltX` / `--tiltY`。

## Mock Data Contract

前端当前不依赖真实后端，临时服务状态在 [src/mock/story.ts](src/mock/story.ts)。

主要结构：

- `world`：`phase`、`repairCount`、`finaleTarget`
- `template`：抽卡模板
- `characters`：真人和 AI 居民
- `batches`：集结批次
- `stories`：整篇修复故事
- `rules`：宇宙规则账本

重要函数：

- `createMockWorld()`：创建初始世界。
- `joinMockWorld()`：用户入场，进入当前 batch。
- `getBatchStatus()`：读取集结状态。
- `tickMockWorld()`：推进倒计时、AI 补位、空场自转。

旧版 `acts`、`chapterOpening`、`fillCount` 等契约已经退役。

## Key Files

```text
src/App.tsx                       React UI, routes, phone flow, screen book
src/styles.css                    Global styles and 3D book rendering
src/mock/story.ts                 Frontend-only mock world engine
src/view-model/storyEntries.ts    Story/rule display view-model helpers
src/App.test.ts                   Book pagination and tilt tests
src/mock/story.test.ts            Mock world contract tests
src/view-model/storyEntries.test.ts
```

## Commands

```bash
npm test
npm run build
```

`npm run build` runs TypeScript build first, then Vite production build.

## Design Notes

- UI 文案只使用 EchoLog / 宇宙临时维修区相关表达。
- 前端不出现旧项目名或旧叙事词。
- 大屏必须能被远距离观看，核心信息集中在立体书和规则账本。
- 触摸设备不启用鼠标倾斜；桌面端鼠标移动会轻微调整书籍视角。
- 文字和按钮需要适配移动端，不依赖 hover 才能完成核心流程。

## Backend Boundary

本仓库当前前端使用 mock 数据演示 v3 交互。真实接口接入时，对应计划中的接口是：

```text
POST /api/join
GET  /api/batch/:batchId
GET  /api/story?after=<storyId>
```

打印代理、真实队列、SQLite、LLM 编织等属于后端范围，不在当前前端 README 覆盖实现细节。
