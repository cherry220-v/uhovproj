export function randomChoice<T>(items: T[]): T | undefined {
  if (items === undefined) return undefined;
  if (items.length === 0) return undefined;
  const index = Math.floor(Math.random() * items.length);
  return items[index];
}

export function pluralRu(n: number, one: string, few: string, many: string): string {
    const mod100 = Math.abs(n) % 100;
    const mod10 = mod100 % 10;
    if (mod100 > 10 && mod100 < 20) return many;
    if (mod10 > 1 && mod10 < 5) return few;
    if (mod10 === 1) return one;
    return many;
}

export function moneyWord(n: number): string {
    return pluralRu(n, 'монета', 'монеты', 'монет');
}

export interface SPos {
  x: number,
  y: number,
  width?: number,
  height?: number
};