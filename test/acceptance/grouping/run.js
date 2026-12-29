// Evaluates every text of one target and prints what each answers.
//   node run.js <cases.json> <out.json>
const fs = require('fs');
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).js;
const answer = (text) => {
  try { return 'value ' + JSON.stringify((0, eval)(`(${text})`)); }
  catch (e) { return 'error ' + e.constructor.name; }
};
fs.writeFileSync(process.argv[3], JSON.stringify(cases.map((c) => [answer(c.written), answer(c.grouped)])));
