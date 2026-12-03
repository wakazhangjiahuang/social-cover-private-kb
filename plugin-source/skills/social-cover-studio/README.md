# social-cover-studio v2.1.0

一个 Skill、八个独立平台适配器：A 抖音、B 微信视频号、C 小红书、D 闲鱼、E 淘宝/天猫、F 抖音商城、G 抖音电商直播、H 淘宝直播。

## 核心升级
- 平台与展示入口双层路由；内容发现、交易货架、直播入口分开。
- 每个平台多类型营销表达库，按用户任务动态选型。
- 四级文本：主标题、副标题、可选补充文案、可选 CTA；主画面承载真实证据。
- 营销表达类型与注意力入口分层；交易场景增加品类/方案与具体商品两轮竞争。
- 六阶段生产链、三道不可互相补偿的质量关口、失败回退。
- GitHub 固定快照 + V2.0 Overlay；不删除原始资产，不使用 floating main 回退。

## 资源
- `SKILL.md`：核心执行协议。
- `references/platform-mode-router.md`：A–H 路由和 surface 字段。
- `references/platform-modes/`：八个平台独立适配器。
- `references/copy-architecture-v2.md`：四级文本契约。
- `references/workflow-v2.md`：六阶段工作链和门禁。
- `references/knowledge-governance-v2.md`：GitHub 固定版本、检索和非破坏式维护。
- `references/platform-source-registry-v2.json`：官方来源、算法公开边界和证据等级。
- `references/qa-contract-v2.json`：硬门禁、状态与验收。
- `assets/knowledge-locator.json`：V2.0 GitHub Overlay 定位。
- `evals/`：平台路由、文本契约、证据和负向回归用例。

## 未声称已验证
本版本不声称八个平台完整实时规格、目标用户盲读、发布器实机预览、真实账号发布效果或 CTR 已验证。对应状态需按实际执行记录。

当前交接、域检索和固定知识入口见 [执行与交接](execution/README.md)。
