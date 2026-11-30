import {runInNewContext} from "node:vm";
import {readFileSync} from "node:fs";

const data=JSON.parse(readFileSync(0,"utf8"));
const source=new URL("../authoring/",import.meta.url);
const logic=["decision-core.js","planning.js"].map(name=>readFileSync(new URL(name,source),"utf8")).join("\n");
const {meta,evidence,marketing,decision}=data;
const result=runInNewContext(logic+"\nplanTitleCandidates(meta,evidence);",{embedded:{marketing,decision},meta,evidence},{timeout:1000});
process.stdout.write(JSON.stringify(result));
