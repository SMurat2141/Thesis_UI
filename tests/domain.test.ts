import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, estimate, exponentialSmoothing, movingAverage, nextStock, stockStatus, weekStart } from '../src/domain.ts';
import { demo } from '../src/demo.ts';

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true });
Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true });

test('stock calculations reject invalid quantities and preserve a non-negative balance', () => {
  assert.equal(nextStock(10, 'StockIn', 5), 15);
  assert.equal(nextStock(10, 'StockOut', 10), 0);
  for (const quantity of [-1, 0, 1.5, NaN, Infinity, 1000001]) assert.throws(() => nextStock(10, 'StockIn', quantity));
  assert.throws(() => nextStock(10, 'StockOut', 11));
  assert.throws(() => nextStock(10, 'invalid', 1));
});

test('status boundaries include equality at the reorder threshold', () => {
  assert.equal(stockStatus(0, 0), 'Critical');
  assert.equal(stockStatus(20, 20), 'Low');
  assert.equal(stockStatus(21, 20), 'Stable');
});

test('forecasts handle constant, zero, and insufficient histories', () => {
  assert.equal(movingAverage([1, 2, 3, 6, 7, 8, 9]), 7.5);
  assert.equal(exponentialSmoothing([10, 20]), 13);
  const result = estimate(Array(12).fill(12));
  assert.equal(result.predictedDemand, 12);
  assert.equal(result.movingAverageMae, 0);
  assert.equal(estimate(Array(12).fill(0)).predictedDemand, 0);
  assert.throws(() => estimate([1, 2, 3]));
  assert.throws(() => exponentialSmoothing([1, 2], 0));
});

test('rolling forecast errors use only observations before the validation point', () => {
  const values = [10, 10, 10, 10, 10, 10, 10, 100];
  assert.equal(estimate(values).movingAverageMae, 22.5);
  assert.equal(estimate(values).exponentialSmoothingMae, 22.5);
});

test('week boundaries use Monday UTC', () => {
  assert.equal(weekStart(new Date('2026-11-28T23:00:00Z')).toISOString(), '2026-11-23T00:00:00.000Z');
});

test('CSV export quotes cells and neutralizes spreadsheet formulas', () => {
  assert.equal(csvCell('a"b,c'), '"a""b,c"');
  assert.equal(csvCell('=SUM(A1)'), '"\'=SUM(A1)"');
});

test('demo workflows preserve inventory, roles, orders, and archive history', async () => {
  await assert.rejects(demo.load, /UNAUTHENTICATED/);
  await demo.login('Manager');
  let workspace = await demo.load();
  assert.equal(workspace.products.length, 18);
  assert.equal(workspace.history.length, 8);
  assert.equal(workspace.reports[0].points.length, 72);
  const raw = JSON.parse(localStorage.getItem('sims.demo.workspace.v1')!);
  for (const product of workspace.products) {
    const balance = raw.movements.filter((movement: { productId: string }) => movement.productId === product.id)
      .reduce((total: number, movement: { movementType: string; quantity: number }) => total + (movement.movementType === 'StockIn' ? movement.quantity : -movement.quantity), 0);
    assert.equal(balance, product.currentStock, 'synthetic stock ledger balances');
  }
  await assert.rejects(() => demo.recordMovement({ productId: workspace.products[0].id, movementType: 'StockIn', quantity: 1, description: '' }), /Staff/);
  const order = workspace.orders.find(order => order.status === 'Pending Approval')!;
  const originalStock = workspace.products.find(product => product.id === order.productId)!.currentStock;
  await demo.reviewOrder(order.id, 'Approved');
  workspace = await demo.load();
  assert.equal(workspace.products.find(product => product.id === order.productId)!.currentStock, originalStock, 'approval does not receive goods');
  await assert.rejects(() => demo.reviewOrder(order.id, 'Rejected'), /no longer/);
  await demo.login('Staff');
  workspace = await demo.load();
  assert.equal(workspace.reports.length, 0, 'Staff cannot read forecast reports');
  await assert.rejects(() => demo.reviewOrder(order.id, 'Approved'), /Manager/);
  const replenishmentAlert = workspace.alerts.find(alert => !workspace.orders.some(order => order.productId === alert.productId && order.status === 'Pending Approval'))!;
  await demo.approveSuggestion(replenishmentAlert.suggestion!.id);
  await assert.rejects(() => demo.approveSuggestion(replenishmentAlert.suggestion!.id), /no longer/);
  const product = workspace.products.find(product => product.currentStock > 0)!;
  await assert.rejects(() => demo.recordMovement({ productId: product.id, movementType: 'StockOut', quantity: product.currentStock + 1, description: '' }), /available/);
  assert.equal((await demo.load()).products.find(item => item.id === product.id)!.currentStock, product.currentStock, 'invalid movement leaves the balance unchanged');
  await demo.recordMovement({ productId: product.id, movementType: 'StockIn', quantity: 3, description: 'Test receipt' });
  assert.equal((await demo.load()).products.find(item => item.id === product.id)!.currentStock, product.currentStock + 3);
  const input = { name: 'Test item', sku: 'TEST-NEW', category: 'General' as const, unitPrice: 1.25, description: '', reorderLevel: 10, shelfIds: [] };
  await demo.saveProduct(input);
  workspace = await demo.load();
  const created = workspace.products.find(product => product.sku === input.sku)!;
  assert.equal(created.currentStock, 0);
  await assert.rejects(() => demo.saveProduct(input), /SKU/);
  await demo.archiveProduct(created.id);
  await assert.rejects(() => demo.saveProduct(input), /SKU/);
  assert.equal((await demo.load()).products.length, 18);
  await demo.logout();
  await assert.rejects(demo.load, /UNAUTHENTICATED/);
});
