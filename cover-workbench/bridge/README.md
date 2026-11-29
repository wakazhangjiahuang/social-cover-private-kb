# 封面工作台与 Skill 交接

浏览器点击「导出 Skill 交接」，得到当前主副标题、锁定状态、展示入口、画布、资产 ID、证据状态和可定位来源。已绑定的原图随 JSON 保存，SHA-256 用于完整性校验。

## 已安装包的接入

在运行当前 social-cover-studio 的会话提供完整交接 JSON。本次适配验证以本机可执行的 1.9.1 为准。它的 Task Input 和原生审查工具支持 A–C。

    python cover-workbench/bridge/cover.py intake cover.json --work local-intake
    python cover-workbench/bridge/cover.py return cover.json --work local-intake --skill /path/to/social-cover-studio --patch revised-copy.json --review review.json --out result.json

第一步提取摘要和原始 PNG／JPG／WebP，并提供 Skill 的任务输入与执行指令。按实际场景写修订稿和审读记录。revised-copy.json 只写需要替换的 main、sub、extra、cta。review.json 使用现有 Skill 的 cover_review 合同，另外在 copy_pair 中逐字绑定待审的 main、sub。未知事实、授权或阅读效果按实际状态保留。第二步调用已安装包的原生工具，把回执和修订装进返回文件，仍保留交接任务 ID 和原件。工作台导入后恢复画布和编辑字段。

工作台支持八平台的文本决策与排版。D–H 使用用户提供的 V2.0.3 或当前 A–H Skill 的指令路由。本机旧审查入口的自动返回限 A–C，原有 Skill 输出内容可继续独立制作和审读。当前云端、安装包和上传包的版本分别核对。适配器留在仓库，未覆盖安装目录。
