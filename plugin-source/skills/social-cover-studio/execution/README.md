# 封面执行与交接｜2.1.1

Skill 和 A–C 工作台共用 `social-cover-decision/2`、`manifest.json`、四赛道检索与相同校验器。锁定平台入口、任务、赛道、原件、主副标题和正文兑现路径。视觉资产继续使用原固定快照。网页的资产构建标记与双方的执行知识哈希分别显示。

## 使用

- A 交实际文案的确认板，通常是三组和一个首选。合格组不足三组时登记缺口，保留实际通过组。
- A+B 先完成审读，再由用户选择编号。已确认凭证可导入 B 或传给 Skill。语义、证据、入口或锁字修改使用同一任务的新修订。
- B 独立用于用户已明确批准文字的任务。网页另有排版草稿入口，草稿文件名可识别。上传获准的实物图、画面或图层。示例与视觉参考不充当事实证据。
- 旧送审包和图层配方保留原本入口。旧结果只作为草稿或参考，不能充当新版确认凭证。

## 同一合同

`task_id + revision + phase_mode + domain_id + platform_mode + surface + task + assets + locked_copy + knowledge_ref` 计算 `context_sha256`。候选包含 `candidate_id`、原样 `main/sub`、`angle/payoff/mechanism/visual`、`promise_map[]` 和 `review`。每条承诺指明 `layer`、`claim`、`scope`、`asset_id`、`fulfilled_at`。审读记录保存原样文字、上下文哈希、复述、来源、六道判据和 0–4 分编辑依据。评分按 25/20/25/20/10 加权，只计算通过硬门的候选。首选记录适用理由、备选何时胜出和撤回条件。

`decision_status: reviewed` 表示待用户确认。`approved` 另带 `candidate_id`、`approval_origin`、`approved_at` 和由校验器计算的完整凭证哈希。哈希用于一致性与漂移检测。审读身份和确认来源是操作方声明，需要审计时核聊天记录或审批记录。不同设备接收时以当前任务及已知最高修订比对。

在 Skill 内使用附带脚本或在本库执行：

```sh
node execution/v2.1/decision-cli.cjs retrieve ai-video C search
node execution/v2.1/decision-cli.cjs stamp task.json
node execution/v2.1/decision-cli.cjs validate reviewed.json
node execution/v2.1/decision-cli.cjs approve reviewed.json A01
```

`stamp` 给上下文计算哈希。审读者对该哈希的原样候选填写记录。`approve` 在收到用户明确选稿后运行。只有确认匹配的候选可进入正式 B。验收另记图面证据、文件回读、实机裁切与发布效果。

## 知识索引

当前执行规则由本目录 `manifest.json` 唯一登记。平台规则从固定 V2.0 适配器按入口读取，四轨按客户要做的决定读取对应 JSON。V5.1 提供文字职责，V4/V5/V6 与早期 QA 仅供回放。225 标题、225 钩子与 10 公式用于构思。按 `asset_id + ref + sha + source_pointer + used_for` 记录资料如何改变一个候选、否决项或画面。

网页只投影执行清单中许可公开的摘要字段。模拟用例使用独立编写的材料。获准原件按本轮输入引用。

标题执行按 [主副标题工作流](title-workflow.md) 逐步产生候选与独立审读回执。旧版通过记录需复审后迁移。
