import type { Product } from './types.ts';

export const stockStatus = (stock: number, threshold: number): Product['stockStatus'] =>
  stock === 0 ? 'Critical' : stock <= threshold ? 'Low' : 'Stable';

export function nextStock(stock: number, type: string, quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1_000_000)
    throw new Error('Quantity must be a whole number from 1 to 1,000,000.');
  if (type !== 'StockIn' && type !== 'StockOut') throw new Error('Choose stock in or stock out.');
  const next = stock + (type === 'StockIn' ? quantity : -quantity);
  if (next < 0) throw new Error('Stock out cannot exceed the available quantity.');
  if (next > 10_000_000) throw new Error('Maximum product balance is 10,000,000 units.');
  return next;
}

export function movingAverage(values: number[], window = 4): number {
  const recent = values.slice(-window);
  return recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
}

export function exponentialSmoothing(values: number[], alpha = 0.3): number {
  if (alpha <= 0 || alpha > 1) throw new Error('Alpha must be greater than zero and at most one.');
  return values.slice(1).reduce((level, value) => alpha * value + (1 - alpha) * level, values[0] ?? 0);
}

export function estimate(values: number[]) {
  if (values.length < 8) throw new Error('At least eight complete weeks are required.');
  const errors = [movingAverage, exponentialSmoothing].map(predict => {
    let error = 0;
    for (let i = values.length - 4; i < values.length; i++) error += Math.abs(predict(values.slice(0, i)) - values[i]);
    return error / 4;
  });
  const useAverage = errors[0] <= errors[1];
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    predictedDemand: round(Math.max(0, (useAverage ? movingAverage : exponentialSmoothing)(values))),
    methodUsed: useAverage ? 'MovingAverage' : 'ExponentialSmoothing',
    movingAverageMae: round(errors[0]), exponentialSmoothingMae: round(errors[1]),
  };
}

export function weekStart(value: Date): Date {
  const day = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day;
}

export function csvCell(value: unknown): string {
  let cell = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}
