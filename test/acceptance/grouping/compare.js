// A tree written by the constructors answers what the same tree answers fully
// parenthesised. See generate.js.
//   node compare.js <cases.json> <target>=<answers.json> ...
const fs = require('fs');
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let failed = 0;
for (const arg of process.argv.slice(3)) {
  const [target, file] = arg.split('=');
  const answers = JSON.parse(fs.readFileSync(file, 'utf8'));
  const mine = cases[target];
  if (answers.length !== mine.length) {
    console.log(`  ✗ ${target}: ${mine.length} trees, ${answers.length} answers`);
    failed++;
    continue;
  }
  const wrong = [];
  const distinct = new Set();
  let values = 0;
  answers.forEach(([written, grouped], i) => {
    if (written !== grouped) wrong.push({ ...mine[i], answers: written, grouping: grouped });
    if (mine[i].written !== mine[i].grouped) distinct.add(mine[i].written);
    if (grouped.startsWith('value')) values++;
  });
  // What this can see: a tree whose two texts differ, and that answers a value.
  // Without enough of them a pass means nothing was looked at.
  if (values < mine.length / 10) {
    console.log(`  ✗ ${target}: only ${values} of ${mine.length} trees answer a value`);
    failed++;
  }
  for (const w of wrong.slice(0, 12)) {
    console.log(`  ✗ ${target}  ${w.name}\n      written  ${w.written}   answers ${w.answers}\n      grouped  ${w.grouped}   answers ${w.grouping}`);
  }
  if (wrong.length > 12) console.log(`  … and ${wrong.length - 12} more`);
  if (wrong.length > 0) failed++;
  else console.log(`  ✓ ${target}: ${mine.length} trees, ${values} answering a value, each as its fully parenthesised form`);
}
process.exit(failed > 0 ? 1 : 0);
