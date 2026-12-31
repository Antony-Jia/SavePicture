浏览器插件需求与技术设计文档：SnapCard（网页圆角分享卡片生成器）

本文档可直接作为 SPEC.md 交付给 AI Coding Agent 执行开发。请严格遵循文档中的技术选型、数据结构、CORS 处理机制与验收标准。

1. 项目概述

开发一款 Chrome 浏览器插件（Manifest V3），支持用户在浏览任意网页时，一键将当前页面提取并排版为高颜值、带圆角布局的分享卡片（风格参考 GitHub Open Graph 卡片与 X 平台信息流卡片），支持实时微调样式、一键复制高清 PNG 到剪贴板或下载本地，用于快速分享至 X、微博、微信等平台。

核心设计原则

⚬ 零后端依赖：全部提取、渲染与导出逻辑在浏览器本地完成。
⚬ 即点即用：通过 activeTab + 动态脚本注入提取数据，安装后无需刷新已有标签页即可使用。
⚬ 视觉保真：解决跨域图片（CORS）导致导出空白的问题，确保 2x/3x Retina 级别文字与圆角清晰度。

2. 功能需求规格（PRD）

2.1 交互入口与界面布局

⚬ 形态：Chrome Extension Popup（推荐弹窗尺寸 780px × 560px），零侵入宿主网页样式。
⚬ 双栏布局：
  ⚬ 左侧（约 62% 宽度）：卡片实时预览区（棋盘格透明底纹，方便预览透明圆角效果），下方常驻主操作栏：「复制图片」、「下载 PNG」、「重置样式」。
  ⚬ 右侧（约 38% 宽度）：样式与内容配置面板（支持滚动）。

2.2 多站点智能提取（Site Adapters）

点击插件图标时，自动识别当前 Tab URL，按优先级匹配适配器：

适配器	匹配规则	必选提取字段	降级策略
GitHub Repo	[github.com/](https://github.com/){owner}/{repo}	仓库 Owner 与 Repo 名、项目简介、作者头像、Stars、Forks、Issues、Contributors、底部语言占比色条	缺失统计项时自动隐藏对应图标，不显示 NaN 或 0 占位错误
X / Twitter	[x.com/*/status/](https://x.com/*/status/)* 或 [twitter.com/*/status/](https://twitter.com/*/status/)*	作者昵称、Handle (@xxx)、头像、推文正文、发布时间、首张配图（若有）	抓取失败时回退至 Generic 模式
Generic（通用兜底）	任意其他网页	页面标题（og:title > document.title）、简介（og:description > meta[description]）、封面图（og:image）、Favicon、域名与完整 URL	无封面图时自动切换为纯文字排版布局

2.3 卡片模板与自定义配置

1. 预设模板（Templates）：
  ⚬ GitHub 经典卡片：白底圆角、左文右头像、底部数据指标栏 + 语言占比色条，可选叠加类似 X 平台的左下角深色半透明标题胶囊条。
  ⚬ 社交精装卡片（Showcase）：在卡片外层包裹一层带渐变背景与柔和阴影的画布（Padding Canvas），适合直接发图。
  ⚬ 极简图文卡片：适配普通文章/博客，顶部或右侧展示 og:image，底部展示网站图标与来源域名。
2. 样式控制项：
  ⚬ 主题模式：浅色（Light）/ 深色（Dark）。
  ⚬ 背景设置：6~8 套预设渐变色、纯色、纯透明背景（仅保留卡片自身圆角）。
  ⚬ 几何参数：外边距 Padding 滑块（0px - 64px）、卡片圆角 Border Radius 滑块（0px - 32px）。
  ⚬ 宽高比：Auto（自适应）、1.91:1（标准 OG 比例）、16:9、4:3。
  ⚬ 元素开关：显示/隐藏统计指标、显示/隐藏底部来源胶囊条、显示/隐藏右下角当前页面二维码（QR Code）。
3. 内容微调：
  ⚬ 支持直接在右侧面板或预览区修改提取到的标题与简介文本（避免原网页标题过长或带无关后缀）。

2.4 导出与持久化

⚬ 一键复制：导出 PNG Blob 并写入系统剪贴板，成功后按钮显示 已复制 ✓ 状态（持续 2 秒）。
⚬ 下载图片：文件名格式为 snapcard-{domain}-{timestamp}.png，默认导出倍率 2x（支持切换 2x / 3x）。
⚬ 配置记忆：使用 chrome.storage.local 持久化用户的主题、背景、圆角、Padding 与导出倍率偏好。

3. 技术选型与架构设计

3.1 技术栈

⚬ 规范：Chrome Extension Manifest V3
⚬ 构建工具：Vite 5 + TypeScript（采用标准多入口配置构建 popup、background 与 extractor，避免第三方打包插件版本兼容性问题）
⚬ 前端框架：React 18 + Tailwind CSS 3
⚬ 图标库：lucide-react
⚬ DOM 转图片引擎：modern-screenshot（使用 domToBlob / domToPng，对现代 CSS 圆角、Flexbox、渐变、阴影还原度优于 html2canvas）
⚬ 二维码生成：qrcode.react（使用 QRCodeSVG 渲染，保证矢量高清）

3.2 权限配置（manifest.json）

{
  "manifest_version": 3,
  "name": "SnapCard - 网页圆角分享卡片",
  "version": "1.0.0",
  "permissions": [
    "activeTab",
    "scripting",
    "storage",
    "clipboardWrite"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "action": {
    "default_popup": "popup.html"
  },
  "background": {
    "service_worker": "background.js",
    "type": "module"
  }
}


说明：host_permissions: ["<all_urls>"] 仅用于在 Background Service Worker 中拉取目标网页的跨域图片（头像、og:image、Favicon）并转换为 Base64，以彻底规避 Canvas 跨域污染。

3.3 核心数据流

[用户点击插件图标]
       │
       ▼
[Popup 启动] ──(1) chrome.scripting.executeScript──▶ [当前 Tab 页面]
       ▲                                                    │
       │◀────────(2) 返回 ExtractedPageData JSON ───────────┘
       │
       ├──(3) 发送图片 URL 列表给 Background SW (FETCH_IMAGES)
       │         └── Background 使用 fetch() 拉取并转为 Base64 DataURL 返回
       │
       ▼
[React 渲染卡片预览] ──(用户调整样式/文案)──▶ [modern-screenshot domToBlob]
                                                     │
                                                     ├──▶ 写入 Clipboard
                                                     └──▶ 触发 <a> 下载 PNG


4. 核心工程难点与强制规范

Coding Agent 在实现时必须解决以下 4 个问题：

1. CORS 跨域图片处理（关键）
  ⚬ 禁止在卡片预览 DOM 中直接将外链 URL 渲染并尝试导出，这会导致 modern-screenshot 导出空白图片。
  ⚬ 必须实现：在 background.ts 中监听 chrome.runtime.onMessage，接收 { type: 'FETCH_IMAGE_BASE64', url: string }，通过 fetch(url) 获取 Blob 并用 FileReader（或 ArrayBuffer 转 Base64）返回 data:image/...;base64,...。若某张图片拉取失败，优雅降级为默认占位图标或隐藏图片槽位。
2. 透明圆角导出
  ⚬ 当用户选择「透明背景」时，外层画布容器背景色必须为 transparent，且调用 domToBlob(node, { scale, backgroundColor: null })。
  ⚬ 卡片本体容器需设置 overflow: hidden + border-radius，确保内部底部色条（如 GitHub 语言条）严格贴合圆角裁切。
3. 导出前资源就绪校验
  ⚬ 调用导出函数前，需等待 await document.fonts.ready 以及卡片内所有 <img> 加载完成，防止导出时出现字体回退或图片闪烁。
4. GitHub 页面提取细节
  ⚬ GitHub 使用 Turbo 局部刷新，DOM 结构可能动态变化。提取器需优先读取 <meta property="og:title">、<meta property="og:description"> 与页面中的 [href$="/stargazers"]、[href$="/forks"]、[href$="/issues"]、.Progress-item（提取 style.width 与 style.backgroundColor 还原底部语言色条）。

5. TypeScript 数据契约

请将以下类型定义放在 src/types/index.ts 中作为模块间通信的唯一标准：

export type SiteType = 'github' | 'twitter' | 'generic';

export interface LanguageBarItem {
  name: string;
  color: string;
  percentage: number; // 0 - 100
}

export interface GitHubExtra {
  owner: string;
  repo: string;
  stars?: string;
  forks?: string;
  issues?: string;
  contributors?: string;
  languages?: LanguageBarItem[];
}

export interface TwitterExtra {
  authorName: string;
  authorHandle: string;
  timestamp?: string;
  likes?: string;
  retweets?: string;
}

export interface ExtractedPageData {
  siteType: SiteType;
  url: string;
  domain: string;
  title: string;
  description: string;
  imageUrl?: string;      // 原始头像或 og:image URL
  imageBase64?: string;   // 经 Background 转换后的 Base64
  faviconUrl?: string;
  faviconBase64?: string;
  github?: GitHubExtra;
  twitter?: TwitterExtra;
}

export type TemplateId = 'github-classic' | 'social-showcase' | 'minimal';
export type AspectRatio = 'auto' | '1.91:1' | '16:9' | '4:3';

export interface CardStyleConfig {
  template: TemplateId;
  theme: 'light' | 'dark';
  backgroundType: 'gradient' | 'solid' | 'transparent';
  backgroundValue: string; // CSS background string
  padding: number;         // px, e.g. 0 - 64
  borderRadius: number;    // px, e.g. 0 - 32
  aspectRatio: AspectRatio;
  showMetrics: boolean;
  showUrlCapsule: boolean; // 类似 X 底部深色标题胶囊条
  showQrCode: boolean;
  exportScale: 2 | 3;
}


6. 建议目录结构

snapcard-extension/
├── public/
│   ├── manifest.json
│   └── icons/                 # 16, 48, 128px SVG/PNG 占位图标
├── src/
│   ├── background/
│   │   └── index.ts           # Service Worker：图片代理转 Base64
│   ├── extractors/
│   │   ├── index.ts           # 注入执行入口（供 executeScript 调用）
│   │   ├── github.ts          # GitHub 仓库解析器
│   │   ├── twitter.ts         # X/Twitter 解析器
│   │   └── generic.ts         # 通用 OG/Meta 解析器
│   ├── popup/
│   │   ├── main.tsx
│   │   ├── App.tsx            # 主界面（左侧预览 + 右侧配置）
│   │   ├── components/
│   │   │   ├── PreviewStage.tsx
│   │   │   ├── ControlPanel.tsx
│   │   │   └── templates/
│   │   │       ├── GitHubClassicCard.tsx
│   │   │       ├── SocialShowcaseCard.tsx
│   │   │       └── MinimalCard.tsx
│   │   └── utils/
│   │       ├── exportImage.ts # modern-screenshot 封装（复制/下载）
│   │       └── storage.ts     # chrome.storage.local 封装
│   ├── types/
│   │   └── index.ts
│   └── index.css              # Tailwind 入口
├── popup.html
├── vite.config.ts             # 配置 popup / background / extractor 打包输出
├── tailwind.config.js
└── package.json


7. 给 Agent 的分步执行指令与验收标准

请按以下顺序推进，每一步完成后自检通过再进入下一步：

1. 脚手架初始化：初始化 Vite + React + TypeScript + Tailwind 项目，配置 vite.config.ts 确保 npm run build 后 dist/ 目录可直接作为 Chrome 未打包扩展加载（包含正确的 manifest.json、popup.html、background.js、extractor.js）。
2. 后台图片代理与提取器实现：实现 background/index.ts 的 Base64 转换逻辑，以及 extractors/ 下的三个站点解析器。
3. 卡片模板与 UI 开发：优先高还原度实现 GitHubClassicCard（含圆角、右侧头像、底部指标行、语言占比色条及可选底部胶囊条），再完成 SocialShowcaseCard、MinimalCard 与右侧配置面板。
4. 导出与剪贴板集成：接入 modern-screenshot，实现 2x/3x 高清导出、剪贴板写入与错误提示（Toast）。

最终验收标准（Acceptance Criteria）

⚬ [ ] npm run build 零 TypeScript 报错、零构建错误。
⚬ [ ] 在 Chrome chrome://extensions 开启开发者模式并加载 dist/ 无 Manifest 警告。
⚬ [ ] 在任意 GitHub 公开仓库页面打开插件，能准确渲染仓库名、简介、头像、统计数据与语言色条，且头像在导出的 PNG 中正常显示（无空白/跨域报错）。
⚬ [ ] 在普通网页（如新闻、博客）打开插件，自动回退至通用模板并正常提取标题与 og:image。
⚬ [ ] 切换「透明背景 + 圆角 20px」后导出的 PNG 四角为真透明，无白边锯齿。
⚬ [ ] 点击「复制图片」后，可在任意输入框（如 X、微信、Notion）直接 Cmd+V / Ctrl+V 粘贴出高清图片。
⚬ [ ] 关闭并重新打开插件后，上次选中的背景、圆角与主题配置保持不变。


下面是一份可直接追加到刚才 SPEC.md 末尾的 AI 快速总结模块（需求与技术增量规范）。统一基于 OpenAI Chat Completions 协议 封装单套客户端，原生内置 OpenCode、OpenRouter 与 通用 OpenAI 兼容端点（含本地 Ollama / llama.cpp / vLLM 等）三种预设。

增量模块：AI 内容快速总结（OpenCode / OpenRouter / OpenAI 兼容）

本章节为 SPEC.md 的功能扩展模块。请 Coding Agent 在完成基础卡片生成后，按本规范接入 AI 总结能力。

8. 功能需求规格（AI 总结）

8.1 用户交互流程

1. 触发入口：在 Popup 右侧配置面板顶部增加 「✨ AI 总结」 按钮（旁设「设置」齿轮图标，首次未配置 API Key 时点击自动引导至模型设置页）。
2. 总结效果：
  ⚬ 点击后自动提取当前网页正文，调用配置的模型生成适合卡片展示的精炼文案。
  ⚬ 生成结果直接回填到卡片的标题（可选覆写）、精炼简介以及可选的 核心要点（2~3 条短标签 / Bullet）。
  ⚬ 提供 「还原原文」 按钮，随时一键切回网页原始提取内容。
3. 输出控制：
  ⚬ 目标语言：支持切换 跟随页面 / 简体中文 / English。
  ⚬ 总结风格：
    ⚬ 极简卡片（1~2 句话，≤ 80 中文字 / ≤ 160 英文字，适配 GitHub/OG 紧凑排版）
    ⚬ 要点提炼（1 句核心结论 + 2~3 条短要点，适配技术博客/长推文）
4. 模型配置面板（Settings Drawer）：
  ⚬ 服务商预设切换：OpenCode (Console)、OpenCode (Go)、OpenRouter、OpenAI 兼容（自定义）。
  ⚬ 核心字段：Base URL（选预设时自动填入，允许手动修改）、API Key（密码框，本地服务如 Ollama 允许留空）、Model ID（支持手动输入 + 点击 「拉取模型列表」 自动获取下拉选项）。
  ⚬ 连通性测试：提供 「测试连接」 按钮，发送极简测试请求并返回延迟（ms）或具体错误原因。
  ⚬ 安全提示：API Key 仅保存在本地 chrome.storage.local，不经过任何第三方中转服务器。

9. 正文提取增强（Extractor 升级）

为了给模型提供高质量上下文且控制 Token 消耗，需在 src/extractors/ 中新增 extractReadableContent()：

⚬ GitHub 仓库页：优先提取 article.markdown-body（README 正文）的前段核心描述与特性列表，叠加仓库 About 简介与 Topics 标签。
⚬ X / Twitter：提取主推文正文及同作者紧邻的 Thread 推文内容。
⚬ 通用网页：优先提取 <article>、<main> 或 [role="main"] 内的纯文本；若无上述语义标签，过滤 <script>、<style>、<nav>、<footer>、<aside> 后提取 document.body.innerText。
⚬ 长度截断：统一清洗多余空行并截断至 前 6,000 字符（约 2,000~3,000 Tokens），确保首字响应快、不触发小上下文模型报错。

10. 多服务商协议接入规范

三类服务商全部统一走 OpenAI Chat Completions 标准（POST {baseURL}/chat/completions），仅在默认地址、模型列表路径和附加请求头上做差异化封装：

服务商预设 (provider)	默认 Base URL	模型列表接口 (GET)	鉴权与特有 Header	备注
opencode (Console 按量/免费)	[https://opencode.ai/inference/openai/v1](https://opencode.ai/inference/openai/v1)	[https://opencode.ai/inference/v1/models](https://opencode.ai/inference/v1/models)	Authorization: Bearer {key}
x-opencode-session: {stableId}	兼容旧路径 [https://opencode.ai/zen/v1](https://opencode.ai/zen/v1)；所有文本模型均支持经 /chat/completions 自动转发
opencode-go (Go 订阅)	[https://opencode.ai/inference/go/openai/v1](https://opencode.ai/inference/go/openai/v1)	[https://opencode.ai/inference/v1/models](https://opencode.ai/inference/v1/models)	Authorization: Bearer {key}
x-opencode-session: {stableId}	强制要求携带稳定的 x-opencode-session 请求头
openrouter	[https://openrouter.ai/api/v1](https://openrouter.ai/api/v1)	[https://openrouter.ai/api/v1/models](https://openrouter.ai/api/v1/models)	Authorization: Bearer {key}
HTTP-Referer: [https://snapcard.local](https://snapcard.local)
X-Title: SnapCard	支持全量聚合模型，推荐透传 HTTP-Referer 与 X-Title
openai-compatible (自定义/本地)	用户自定义（默认占位 [https://api.openai.com/v1](https://api.openai.com/v1)）	{baseURL}/models	Authorization: Bearer {key}（当 key 非空时才附加）	兼容 OpenAI、DeepSeek、Kimi、阿里云百炼、Ollama (http://localhost:11434/v1)、llama.cpp / vLLM 等

11. 核心工程规范与避坑要求

Coding Agent 在实现 LLM 客户端时必须遵守以下规则：

1. 统一由 Background Service Worker 发起请求（规避 CORS）
  ⚬ 所有对 /chat/completions 和 /models 的 fetch 请求必须在 src/background/ 中执行，Popup 通过 chrome.runtime.sendMessage（或 chrome.runtime.connect 长连接支持流式状态）与其通信。
  ⚬ 这样可以彻底避免部分服务商或本地推理引擎（如 Ollama / llama.cpp）拦截 Origin: chrome-extension://... 导致的 CORS 报错。
2. OpenCode Session ID 生成与持久化
  ⚬ 插件初始化时生成一个 UUID 并持久化到 chrome.storage.local（或按当前 Tab URL 维度生成稳定 ID），在调用 opencode / opencode-go 时固定写入 x-opencode-session Header（既满足 Go 订阅的必选校验，也能命中 Console 的 Prompt Cache）。
3. 结构化 JSON 输出与容错解析
  ⚬ Prompt 明确要求模型仅返回合法 JSON 对象，不要包含多余解释文字：
    {
      "title": "精炼后的卡片标题（可选，若原标题已足够清晰则保留）",
      "summary": "1-2句高度凝练的核心价值总结，适合直接展示在分享卡片上",
      "highlights": ["要点1（≤15字）", "要点2（≤15字）"],
      "tags": ["标签1", "标签2"]
    }
    
  ⚬ 兼容性降级：默认不强行传 response_format: { type: "json_object" }（避免部分开源模型或网关直接报 400 Bad Request）；解析返回文本时，先用正则剥离可能的 Markdown 代码块包裹（```json ... ```）以及推理模型可能输出的 <think>...</think> 标签，再执行 JSON.parse()；若解析仍失败，直接将清洗后的纯文本回填到 summary 字段，保证功能绝不崩溃。
4. 超时与错误提示
  ⚬ 请求需配置 AbortController（默认超时 25s），并支持用户在加载中点击取消。
  ⚬ 针对 401（Key 无效）、404（Base URL 或模型名错误）、429（限流/余额不足）、Failed to fetch（网络或本地服务未启动）给出明确的中文可读提示。

12. 新增 TypeScript 数据契约

在 src/types/index.ts 中追加以下定义：

export type LlmProviderId =
  | 'opencode'
  | 'opencode-go'
  | 'openrouter'
  | 'openai-compatible';

export type SummaryLanguage = 'auto' | 'zh-CN' | 'en';
export type SummaryStyle = 'concise' | 'bullets';

export interface LlmConfig {
  provider: LlmProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  language: SummaryLanguage;
  style: SummaryStyle;
  overwriteTitle: boolean;
}

export interface AiSummaryResult {
  title?: string;
  summary: string;
  highlights?: string[];
  tags?: string[];
}

export interface ProviderPreset {
  id: LlmProviderId;
  label: string;
  defaultBaseUrl: string;
  modelsEndpoint: (baseUrl: string) => string;
  requiresApiKey: boolean;
  defaultModelPlaceholder: string;
}


并在 ExtractedPageData 中增加可选字段：

  bodyText?: string; // 清洗并截断至 6000 字符的页面正文，仅供 AI 总结使用


13. 目录结构增量

在原目录结构基础上新增以下文件：

src/
├── background/
│   ├── index.ts              # 路由：图片 Base64 代理 + LLM 总结 / 拉取模型 / 测试连接
│   └── llmClient.ts          # 统一 OpenAI-Compatible 客户端（含预设 Header 与容错解析）
├── shared/
│   └── llmPresets.ts         # OpenCode / OpenRouter / Custom 预设配置表
└── popup/
    └── components/
        ├── AiSummarizeBar.tsx # 「✨ AI 总结」触发条、风格/语言快捷切换、还原原文按钮
        └── LlmSettingsModal.tsx # 模型配置弹窗（预设切换、拉取模型、连通性测试）


14. 增量验收标准（Acceptance Criteria）

⚬ [ ] 切换 OpenCode (Console)、OpenCode (Go)、OpenRouter 时，Base URL 自动填充正确且允许用户二次编辑。
⚬ [ ] 调用 OpenCode / OpenCode Go 时，Network 请求中正确携带了非空且稳定的 x-opencode-session Header。
⚬ [ ] 调用 OpenRouter 时，正确携带 HTTP-Referer 与 X-Title Header。
⚬ [ ] 配置自定义 OpenAI 兼容 端点（含无 API Key 的本地 http://localhost:11434/v1）时，能正常拉取模型列表并完成总结，无 CORS 报错。
⚬ [ ] 当模型输出包含 <think>...</think> 或 Markdown 代码块时，能正确剥离并解析出 summary 与 highlights，平滑更新到左侧卡片预览中。
⚬ [ ] 点击「还原原文」后，卡片立即恢复至页面原始提取的标题与简介。