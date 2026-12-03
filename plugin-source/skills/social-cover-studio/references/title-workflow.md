# 主副标题执行修复

## 从原件到三案
网页送审时 task 的受众、决定、选题与 body 绑定原件。模型发现需改绑定内容时回交修订理由，由网页以新修订送审。

用户提供正文、商品、服务说明或资料后，先原样读内容，提取有定位的可交付答案。再锁定谁正在什么情境做哪个决定，为什么现在要解决、做错的损失及看完可获得的判断。事实、用户报告、编辑推导与未知分别标注。

围绕同一个客户决定提出实质不同的入口。每个入口实际写成主副标题，再反查主标题的每个承诺、副标题每个新增承诺能否由原稿回答。副标题补方法、对象、条件、证据或观看回报。主标题承诺“第一条”需要优先级或排序依据，承诺“清单”需要具体可核项目，承诺“独享”需要使用规则。原稿只提及一个词，不等于交付了标题要求的答案。

候选记录 candidate_id / main / sub / angle / payoff / mechanism / visual，并补 customer_question（本方案回答的客户问题）、selection_reason（适合该问题的理由）、objection（最强反对意见）、response（依据原件接受或修改的处置）。内部可以多轮生成，最终提交三组通过审核且彼此有不同信息增量的方案。组数不足先在原资料范围内改承诺或换入口；还不足则标明具体缺的正文答案，保持待补证。不得把偏离当前决定的支线塞进第三组。

每条 promise_map 按 main/sub 原样引用 quote，说明 claim、asset_id、scope、fulfilled_at、answer_quote（实际正文答案）、source_quote（原件原句）。对应 asset 保存摘录 excerpt，task.body 保存本轮实际正文。主副标题均进入映射，补充事实同样登记。

## 先复述、再核原文、最后评分
完成候选后运行 deck 导出打乱顺序的真实主副标题，隐藏作者、排名、评分及推荐。由独立评审上下文或独立人工先读标题，写 audience_readback / payoff_readback / sub_delta。然后核本轮任务和原文，逐组判 task_fit / fulfillment / complementary，并指出 claim_boundary、reason，PASS 才能放行。评审按每对候选写 different_answer 和 reason，判 distinct 是否 PASS。同一个答案换句式的组合须退回重写。

评审必须实际执行。不能由创作者替评审填写、把 reviewer 字段当成独立证据。无独立评审执行能力时停在候选待审。哈希只能核对收到的审读结果与当前文字，不证明审读判断正确。

程序检查来源摘录、正文原句、完整主副映射、复审记录和成对差异后，再算编辑比较分。首选说明为何最适合眼前决定，何时备选更好，失去哪项证据就撤回推荐。推荐可以由评审修正。禁止根据规则拼接得分直接推荐。

## 数据和操作
format 为 social-cover-decision/2，原六关、review、确认凭证结构继续使用。新增 author_id、task.body。运行 stamp 后导出 deck。复审结果写到 semantic_review，含 reviewer_id（须不同于 author_id）、blind_first=true、reviewed_at、context_sha256、board_sha256。items 包含 candidate_id 及上述读后复述和三关判定。pairs 覆盖全部候选两两组合，包含 left/right、distinct、different_answer、reason。

每个候选保留原 review 的逐字标题、上下文和候选哈希、六关理由、五项编辑比较。所有分数在盲审之后填写。新语义复审与原 review 都通过才能提交确认。semantic_review 明示判定不通过时无需用户承担选劣稿，修订后重跑。

CLI
- stamp packet.json 计算上下文和候选校验值，返回 board_sha256。
- deck stamped.json 导出可供第一轮盲读的主副标题，随机显示。
- validate reviewed.json 核对本轮资料和实际审读回执。
- approve reviewed.json A01 仅在本轮用户明确选定后执行。

A 只做标题确认板。A+B 到用户选定前保持 reviewed。独立 B 接收已获准原文，同样核证据与主副兑现。旧版包只恢复草稿，复审后才能作为新确认稿。网页离线端负责收集原件、导出本轮简报及承接已审三案，正式策划由 Skill 的模型分析执行。用户不需要替系统写评分和证明。
