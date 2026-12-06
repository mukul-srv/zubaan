import { INTERPRETATION_SCHEMA } from './prompt'

type Prop = { type: string | readonly string[]; enum?: readonly unknown[]; items?: { type: string } }

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

/** Problems found when checking `value` against INTERPRETATION_SCHEMA (the strict subset it uses). Empty = valid. */
export function schemaErrors(value: unknown): string[] {
  if (typeOf(value) !== 'object') return ['not an object']
  const obj = value as Record<string, unknown>
  const props = INTERPRETATION_SCHEMA.properties as Record<string, Prop>
  const errors: string[] = []
  for (const key of INTERPRETATION_SCHEMA.required) if (!(key in obj)) errors.push(`missing ${key}`)
  for (const key of Object.keys(obj)) if (!(key in props)) errors.push(`unexpected ${key}`)
  for (const [key, prop] of Object.entries(props)) {
    if (!(key in obj)) continue
    const v = obj[key]
    const types = Array.isArray(prop.type) ? prop.type : [prop.type]
    if (!types.includes(typeOf(v))) errors.push(`${key}: ${typeOf(v)} is not ${types.join('|')}`)
    else if (prop.enum && !prop.enum.includes(v)) errors.push(`${key}: ${String(v)} not in enum`)
    else if (prop.items && Array.isArray(v) && v.some((x) => typeOf(x) !== prop.items?.type)) errors.push(`${key}: bad item`)
  }
  return errors
}
