import { createBaseRegistry } from '../src/content/index';
import { validateRegistry } from '../src/content/validate';

const registry = createBaseRegistry();
const issues = validateRegistry(registry);
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');
const c = registry.counts;
console.log(`内容包：${registry.packRefs.map((p) => `${p.id}@${p.version}`).join(', ')}`);
console.log(`规模：${c.groups} 类人群 · ${c.sectors} 个部门 · ${c.lawGroups} 组法律/${c.laws} 项（分阶排序） · ${c.techBranches} 分支/${c.techs} 科技 · ${c.events} 事件 · ${c.tools} 工具 · ${c.policies} 政策 · ${c.promises} 施政承诺`);
for (const w of warnings) console.warn(`WARN  ${w.message}`);
for (const e of errors) console.error(`ERROR ${e.message}`);
if (errors.length) {
  console.error(`内容校验失败（${errors.length} 项）`);
  process.exit(1);
}
console.log('内容校验通过');