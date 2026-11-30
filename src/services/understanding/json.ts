/**
 * Extracts the first balanced JSON object from model output, tolerating code fences,
 * leading prose and trailing commentary that small on-device models often add.
 */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim()
  try {
    return JSON.parse(trimmed) as unknown
  } catch {
    // fall through to scanning
  }
  const start = trimmed.indexOf('{')
  if (start === -1) throw new SyntaxError('No JSON object in model output')
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < trimmed.length; i++) {
    const ch = trimmed[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        const candidate = trimmed.slice(start, i + 1)
        return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1')) as unknown
      }
    }
  }
  throw new SyntaxError('Unterminated JSON object in model output')
}
