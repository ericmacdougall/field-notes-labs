"use strict";
const { scenarios,caseLabels }=require("./src/core.js");
const name=process.argv[2];
if (name&&!Object.hasOwn(caseLabels,name)) {
  console.error("Choose a case: "+Object.keys(caseLabels).join(", "));
  process.exit(2);
}
for(const key of name?[name]:["valid","bad-trailer","north-old","north-new","south","missing-flag","premature","matched","conflict","late","reordered"]){
  const {label,summary,stages}=scenarios(key);
  console.log("\n"+label+"\n"+JSON.stringify(summary));
  for(const step of stages) console.log(step.label+" → "+step.status);
}
