# GitHub 知识治理｜2.1.1 执行入口

唯一仓库 `wakazhangjiahuang/social-cover-private-kb`。运行先从 `assets/knowledge-locator.json` 校验 2.1.1 执行 Manifest 和选中条目，再定向读取固定的 V2.0 平台层和基线视觉资产。

## 检索
1. 校验 2.1.1 执行 Manifest，按客户决定、平台和展示位选当前域。
2. 用到平台与基础资产时核对对应固定 ref、Manifest/Inventory 和选中文件。
3. 按平台、surface、任务和资产类型定向读取，不扫描全仓。
4. 校验被选文件 SHA；记录 ID、来源、版本、用途和状态。
5. 无匹配/哈希不符/规则过期时标 UNKNOWN/BLOCKED。

## 非破坏式维护
不删除、不覆盖原始资料/原始图/Prompt/工作簿/历史规则；不批量移动破坏引用的文件。历史版本以 `historical_only`、`superseded_by`、`default_retrieval=false` 逻辑归档。新资料只新增路径、唯一 ID、来源、SHA、Manifest Overlay、Inventory Overlay 和回归测试。

## 资料状态
`current_rule`、`official_source`、`user_approved_reference`、`editorial_reference`、`candidate_requires_evidence`、`performance_verified`、`negative_regression`、`historical_only`、`unknown_needs_recheck`。
