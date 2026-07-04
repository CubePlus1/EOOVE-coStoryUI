# EchoLog Frontend

EchoLog 是 EOOVE 的前端原型。当前版本实现 v4“黑客松里的黑客松”：观众在手机端提交一个 idea，AI 队伍会认领、开发、跑偏、路演；展位大屏保留立体书籍翻页体验，但书页内容全部使用 ASCII UI 面板呈现赛况。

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
npm run dev -- --port 5201
```

如果 `5201` 被占用，换成任意可用端口：

```bash
npm run dev -- --port 5202
```

## Routes And Views

入口是单页应用，路由和视图由前端本地状态控制。

```text
/           手机端 idea 投递与追踪
/#/screen   展位大屏
```

页面右上角有模式切换：

- `投idea`：默认体验。输入 30 字以内 idea，可选投资人署名和邮箱。
- `大屏`：立体书籍大屏。ASCII UI 书页逐行写入，自动翻页，也可手动翻页。
- `证书`：当前 idea 的参赛证书预览。

## Main Flows

### Phone Flow

手机端流程在 [src/App.tsx](src/App.tsx) 中实现：

1. `submit`：投 idea 页，展示当前届数、阶段和输入防线。
2. `accepted`：受理页，展示受理编号。
3. `tracking`：追踪页，展示受理、被议论、被认领、开发中、路演、名次时间线。

提交 idea 时调用 mock 层的 `submitIdeaMockWorld()`。mock tick 会把新 idea 分配给队伍，并生成走廊八卦、当前形态、进度和 bug。

### Screen Flow

大屏在 `/#/screen` 进入。

大屏核心仍是 3D 书：

- `buildBookPages()` 从 hackathon world 生成 ASCII UI 书页。
- 每张物理纸是一个 `screen-sheet`，包含 front/back 两面。
- `flipped` 表示已经翻过的纸张数量。
- 支持自动翻页、按钮翻页、点击书页边缘、滚轮、键盘 `←/→`、`PageUp/PageDown`、空格、`Home/End`。
- 书籍倾斜交互保留：桌面端鼠标移动会更新 `--tiltX` / `--tiltY`，触摸设备不启用倾斜。

## Mock Data Contract

前端当前不依赖真实后端，临时服务状态在 [src/mock/story.ts](src/mock/story.ts)。

主要结构：

- `edition`：届数、阶段、阶段剩余时间。
- `agents`：AI 参赛者和评委。
- `teams`：AI 队伍、项目形态、进度、当前 bug。
- `ideas`：观众提交的 idea、受理编号、状态、追踪信息。
- `events`：大屏和追踪页使用的赛况事件流。

重要函数：

- `createMockWorld()`：创建初始黑客松世界。
- `submitIdeaMockWorld()`：受理 idea，并返回 `ideaId` 与 `receiptNo`。
- `getIdeaStatus()`：读取手机追踪页状态。
- `tickMockWorld()`：推进 mock 世界，生成认领、八卦、进度、bug。

## Key Files

```text
src/App.tsx                       React UI, routes, phone flow, screen book
src/styles.css                    Global styles and 3D ASCII book rendering
src/mock/story.ts                 Frontend-only mock hackathon engine
src/view-model/storyEntries.ts    Timeline, edition digest, ASCII page helpers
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

- 手机端不创建角色，观众唯一输入是 idea。
- 大屏不是地图视图；本前端按当前需求保留书籍翻页，并把书内内容统一为 ASCII UI 面板。
- ASCII 风格参考 `danikaze/ascii-ui` 的终端面板语言，但不引入旧依赖。
- 前端只使用 EchoLog 相关表达，不暴露旧叙事词。
- 触摸目标不小于 44px，核心流程不依赖 hover。

## Backend Boundary

本仓库当前只做前端 mock。真实接口接入时，对应 v4 计划中的接口是：

```text
POST /api/idea
GET  /api/idea/:id
GET  /api/world?after=<eventId>
```

SQLite、LLM 调度、打印队列、邮件发送、主持人控制等属于后端范围，不在当前前端实现内。
