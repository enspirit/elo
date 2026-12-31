/**
 * Format Ruby code with simple indentation
 *
 * No browser-compatible Ruby formatter exists, so we do basic formatting
 * for arrow lambdas: ->(x) { body }.call(...)
 */
export function formatRuby(code: string): string {
  // Insert newline after { in arrow lambdas
  let result = code.replace(/(->\([^)]*\)\s*\{)\s*/g, '$1\n');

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
    if (/^->\([^)]*\)\s*\{$/.test(trimmed)) {
      indent++;
    }
  }

  return formatted.join('\n');
}
