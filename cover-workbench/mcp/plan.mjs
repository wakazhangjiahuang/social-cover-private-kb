import {readFileSync} from "node:fs";
const {meta,evidence}=JSON.parse(readFileSync(0,"utf8"));
process.stdout.write(JSON.stringify({cards:[],assessment:"SOURCE_ANALYSIS_REQUIRED",
  brief:meta,evidence,instruction:"按 title-workflow.md 分析原件，在模型上下文生成三案，独立盲审后返回 social-cover-decision/2。"}));
