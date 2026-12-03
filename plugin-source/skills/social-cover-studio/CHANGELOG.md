# 2.1.0

- 新增三组标题确认板、A/A+B/B 独立路由与跨端确认凭证。
- 四赛道执行层和网页投影以共同 Manifest 固定。
- 逐图校对锁字、像素、格式与哈希。

# Changelog

## 2.0.0 — 2026-11-27
- 从 A/B/C 三平台扩展为 A–H 八个独立平台适配器，增加闲鱼、淘宝/天猫、抖音商城、抖音电商直播和淘宝直播。
- 新增 platform + surface 双层路由；营销表达类型与注意力入口分层。
- 建立四级文本合同：主标题、副标题、可选补充文案、可选 CTA；增加 visual proof 与 promise map。
- 将通用决策迁移为六阶段工作链、三道总关口、失败回退与独立验证。
- A/B/C 保留 V5.1 12/18 可见字素簇默认预算；D–H 不继承该预算。
- 修正旧 Locator 指向 xhs-content-private-kb 的错误；改用 social-cover-private-kb 固定基线 + V2.0 Overlay。
- GitHub 采用只追加、逻辑归档和哈希校验；不删除旧资产。
- 真实平台预览、盲读和发布后效果仍需按状态分别验证，不虚报通过。

## 1.5.0 — 2026-11-01
- A/B/C 三平台策略、平台来源登记、28 条跨平台回归用例。

## 2.0.1 — 2026-11-27
- 固定 GitHub V2.0 additive overlay 的 Manifest commit 与 SHA256；移除 PENDING 占位符。
- 修正知识定位为 base snapshot + overlay 双层读取，未命中时仅 A/B/C 可退回基础快照，D–H 标记 BLOCKED/UNKNOWN。

## 2.0.2 — 2026-11-27
- 更新 GitHub V2.0 overlay 的实际 Manifest/Inventory SHA256 与固定 commit；同步修订测试报告。
- 依据 GitHub 回读的真实 UTF-8 字节数和 SHA256 重建 Overlay Inventory，修正初始登记误差。

## 2.0.3 — 2026-11-27
- 修正测试报告中的插件版本记录，确保报告版本与实际发布版本一致。

## 2.0.4 — 2026-11-27
- 修正 V2.0 基础快照定位：使用仓库原始 Locator 指定的 Manifest commit `45c1f613861e4b7abfc3acd690e5719a0b54f5dd` 与已核验 SHA256。
- 同步 V2.0 Overlay Manifest/Inventory 的继承关系、固定 commit 与 SHA256；插件内 Locator 与 GitHub `config/knowledge-locator-v2.0.json` 对齐。
- 补充真实回归测试范围和未执行的宿主端/实机验证边界。

## 2.0.5 — 2026-11-27
- 移除知识定位器中容易误导的可变分支字段，统一使用不可变 Git commit 读取 Overlay。
- 更新根仓库入口说明，明确基础快照 A/B/C 与当前 V2.0 A–H 执行层的关系。
- 更新 Overlay README、Manifest、Inventory 和插件 Locator 的固定版本链。

## 2.0.6 — 2026-11-27
- 修正 V2.0 README 的 SHA256，并重新计算 Overlay Manifest/Inventory 的 SHA256。
- 插件 Locator 更新为最终固定 Overlay commit `3c4629f9b314bccf9c382ab235d77fa7ee97db5d`，与 GitHub 配置一致。
