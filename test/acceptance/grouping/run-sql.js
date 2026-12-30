// Evaluates every text of the SQL target and prints what each answers.
// Each text runs inside a function that catches its failure, so that one that
// fails does not end the others.
//   node run-sql.js <cases.json> <out.json>     (psql reads PG* from the environment)
const fs = require('fs');
const { spawnSync } = require('child_process');
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).sql;
const QUOTE = '$grouping$';
const texts = cases.flatMap((c) => [c.written, c.grouped]);
if (texts.some((text) => text.includes(QUOTE))) throw new Error('a text holds the quote of this script');
const script = `
CREATE FUNCTION pg_temp.answer(q text) RETURNS text AS $$
DECLARE r text;
BEGIN
  EXECUTE 'SELECT (' || q || ')::text' INTO r;
  RETURN 'value ' || coalesce(r, 'NULL');
EXCEPTION WHEN OTHERS THEN
  RETURN 'error ' || SQLSTATE;
END $$ LANGUAGE plpgsql;
${texts.map((text) => `SELECT pg_temp.answer(${QUOTE}${text}${QUOTE});`).join('\n')}
`;
const run = spawnSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
  input: script, encoding: 'utf8', maxBuffer: 1 << 28,
});
if (run.status !== 0) {
  process.stderr.write(run.stderr || String(run.error));
  process.exit(1);
}
const lines = run.stdout.split('\n').filter((line) => line !== '');
if (lines.length !== texts.length) throw new Error(`${texts.length} texts, ${lines.length} answers`);
fs.writeFileSync(process.argv[3], JSON.stringify(cases.map((_, i) => [lines[2 * i], lines[2 * i + 1]])));
