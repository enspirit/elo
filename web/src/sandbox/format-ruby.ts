/**
 * Format Ruby code with simple indentation
 *
 * No browser-compatible Ruby formatter exists, so we do basic formatting
 * for arrow lambdas: ->(x) { body }.call(...), and for the object the helpers
 * of a program are defined on: Object.new.instance_eval { def ...; ->(_) { body } }
 */
export function formatRuby(code: string): string {
  // Insert newline after { in arrow lambdas
  let result = code.replace(/(->\([^)]*\)\s*\{)\s*/g, '$1\n');

  // The helpers on a line of their own, and the brace that closes them
  if (result.startsWith('Object.new.instance_eval {')) {
    result = result
      .replace(/^(Object\.new\.instance_eval \{) /, '$1\n')
      .replace(/; ->\(_\) \{\n/, ';\n->(_) {\n')
      .replace(/ \} \}(\.call\(nil\);)?$/, '\n}\n}$1');
  }

  // Insert newline before } (with optional .call)
  result = result.replace(/\s*\}(\.call\(|$)/g, '\n}$1');

  // Apply indentation
  const lines = result.split('\n');
  const formatted: string[] = [];
  let indent = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Decrease indent for lines starting with }
    if (trimmed.startsWith('}')) {
      indent = Math.max(0, indent - 1);
    }

    formatted.push('  '.repeat(indent) + trimmed);

    // Increase indent after arrow lambda opening
    if (/^(->\([^)]*\)|Object\.new\.instance_eval)\s*\{$/.test(trimmed)) {
      indent++;
    }
  }

  return formatted.join('\n');
}
