export function requiredString(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function positiveNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function positiveInteger(value: unknown) {
  return Number.isInteger(value) && Number(value) > 0;
}
