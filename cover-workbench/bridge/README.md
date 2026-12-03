# 封面工作台与 Skill 交接

## 当前 2.1 交接

标题策划页可导出 Skill 送审简报，导入经审读的确认板或有效凭证。已审读方案由用户选稿确认，凭证 JSON 可往返 Skill 与 A–C 网页。按 [执行与交接](../../execution/v2.1/README.md) 查阶段、校验、修订与放行条件。以下两套协议继续用于旧草稿和配方。

## 旧图文交接

浏览器点击「导出 Skill 交接」，得到当前主副标题、锁定状态、展示入口、画布、资产 ID、证据状态和可定位来源。已绑定的原图随 JSON 保存，SHA-256 用于完整性校验。

## 已安装包的接入

在运行当前 social-cover-studio 的会话提供完整交接 JSON。本次适配验证以本机可执行的 1.9.1 为准。它的 Task Input 和原生审查工具支持 A–C。

    python cover-workbench/bridge/cover.py intake cover.json --work local-intake
    python cover-workbench/bridge/cover.py return cover.json --work local-intake --skill /path/to/social-cover-studio --patch revised-copy.json --review review.json --out result.json

第一步提取摘要和原始 PNG／JPG／WebP，并提供 Skill 的任务输入与执行指令。按实际场景写修订稿和审读记录。revised-copy.json 只写需要替换的 main、sub、extra、cta。review.json 使用现有 Skill 的 cover_review 合同，另外在 copy_pair 中逐字绑定待审的 main、sub。未知事实、授权或阅读效果按实际状态保留。第二步调用已安装包的原生工具，把回执和修订装进返回文件，仍保留交接任务 ID 和原件。工作台导入后恢复画布和编辑字段。

工作台支持八平台的文本决策与排版。D–H 使用用户提供的 V2.0.3 或当前 A–H Skill 的指令路由。本机旧审查入口的自动返回限 A–C，原有 Skill 输出内容可继续独立制作和审读。当前云端、安装包和上传包的版本分别核对。适配器留在仓库，未覆盖安装目录。

## 旧版 A–C 文本审读

[新版工作台](https://wakazhangjiahuang.github.io/social-cover-private-kb/abc/) 的 A 页可导出标题送审文件。C 页打开「查看配方」也可对当前封面导出。送审使用 `social-cover-workbench-review/1`，记录任务、原案、证据位置和固定知识版本。导出本身保留对原案的修改权在用户手中。

用本机 MCP 的 `cover_review_request` 载入送审 JSON。按当前 Skill 的平台适配器及固定知识入口执行审读，填写工具返回的结果模板。返回状态使用 `NEEDS_REVIEW`、`BLOCKED` 或 `EDITORIAL_READY`。审读只输出意见和可选建议，用户可在 C 页点「导入审读结果」核对。C 页持久保存与作品绑定的交接，A 页交接保留在当前浏览器会话。重新确认前，回传的建议不会替换原案。

此协议负责 A–C 的文本审读。它与旧版 `social-cover-workbench/1` 图文交接分别使用各自入口。导出完整图层和原图使用 C 页「下载配方 JSON」。MCP 可检索正式的营销知识与视觉资产。A–H Skill 创作继续读取其固定知识文件，D–H 的创作、授权、图片工具与发布 QA 由 Skill 宿主执行。
