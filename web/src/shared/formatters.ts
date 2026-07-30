const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR')

export function formatCurrency(value: number | string | null | undefined) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? currencyFormatter.format(numericValue) : '—'
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return '—'
  }

  const civilDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)

  if (civilDate) {
    const [, year, month, day] = civilDate
    return `${day}/${month}/${year}`
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

export function formatPercent(value: number | string | null | undefined, fraction = false) {
  const numericValue = Number(value)

  if (!Number.isFinite(numericValue)) {
    return '—'
  }

  const percentage = fraction ? numericValue * 100 : numericValue
  return `${percentage.toFixed(1).replace('.', ',')}%`
}

export function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

export function formatCpf(value: string | null | undefined) {
  const digits = onlyDigits(value ?? '').slice(0, 11)

  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function shortId(value: string, length = 8) {
  return value.slice(0, length).toUpperCase()
}
