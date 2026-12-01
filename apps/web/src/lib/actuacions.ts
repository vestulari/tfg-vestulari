// Petites ajudes per mostrar les actuacions.

// "Actuen 4 persones", "Actua 1 persona" o "Encara no actua ningú"
export function textPersones(n: number): string {
  if (n === 0) return 'Encara no actua ningú'
  return n === 1 ? 'Actua 1 persona' : `Actuen ${n} persones`
}
