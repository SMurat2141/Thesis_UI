import type { Alert, Movement, MovementInput, Order, OrderInput, Product, ProductInput, Role, User, Workspace } from './types.ts';
import { categories } from './types.ts';
import { estimate, nextStock, stockStatus, weekStart } from './domain.ts';

const storageKey = 'sims.demo.workspace.v1';
const userKey = 'sims.demo.role.v1';
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
export const demoUsers: Record<Role, User> = {
  Manager: { id: 'demo-manager', name: 'Alex Morgan', email: 'manager@sims.local', role: 'Manager' },
  Staff: { id: 'demo-staff', name: 'Jamie Chen', email: 'staff@sims.local', role: 'Staff' },
};

export function reconcile(workspace: Workspace) {
  workspace.products.forEach(product => {
    product.stockStatus = stockStatus(product.currentStock, product.reorderLevel);
    product.shelfCodes = workspace.shelves.filter(shelf => product.shelfIds.includes(shelf.id)).map(shelf => shelf.code);
  });
  workspace.shelves.forEach(shelf => {
    shelf.currentCount = workspace.products.filter(product => product.shelfIds.includes(shelf.id)).length;
    shelf.status = shelf.currentCount === 0 ? 'Empty' : shelf.currentCount >= shelf.capacity ? 'Full' : 'Available';
  });
  const active: Alert[] = [];
  workspace.products.filter(product => product.currentStock <= product.reorderLevel).forEach(product => {
    const existing = workspace.alerts.find(alert => alert.productId === product.id);
    const alert: Alert = existing ?? { id: id(), productId: product.id, productName: product.name, sku: product.sku,
      currentStock: product.currentStock, reorderLevel: product.reorderLevel, alertType: '', status: 'Active', message: '', createdAt: now(),
      suggestion: { id: id(), suggestedQuantity: 1, status: 'Pending' } };
    Object.assign(alert, { productName: product.name, sku: product.sku, currentStock: product.currentStock, reorderLevel: product.reorderLevel,
      alertType: product.currentStock === 0 ? 'OutOfStock' : 'LowStock',
      message: `${product.name} has ${product.currentStock} units; reorder threshold is ${product.reorderLevel}.` });
    if (alert.suggestion?.status === 'Pending') alert.suggestion.suggestedQuantity = Math.max(1, product.reorderLevel * 3 - product.currentStock);
    active.push(alert);
  });
  workspace.alerts = active.sort((a, b) => a.currentStock - b.currentStock);
}

function createWorkspace(): Workspace {
  let randomState = 28662;
  const random = () => { randomState = (randomState * 1664525 + 1013904223) >>> 0; return randomState / 4294967296; };
  const names = ['Nitrile gloves', 'Buffer solution', 'Cryogenic vials', 'Shipping cartons', 'Safety goggles', 'Sterile pipettes',
    'Isopropyl alcohol', 'Foam inserts', 'Laboratory labels', 'Sample tubes', 'Sealing tape', 'Cleaning concentrate',
    'Insulated containers', 'Microfiber wipes', 'Culture plates', 'Packing envelopes', 'Measuring cylinders', 'pH indicator strips'];
  const shelves = ['AM-001', 'AM-002', 'CH-001', 'BI-001', 'PK-001', 'PK-002'].map(code => ({ id: id(), code, capacity: 12, currentCount: 0, status: 'Empty' }));
  const workspace: Workspace = { user: demoUsers.Manager, products: [], shelves, movements: [], alerts: [], orders: [], reports: [], history: [], syntheticData: true };
  const monday = weekStart(new Date());
  const firstWeek = new Date(monday.getTime() - 26 * 7 * 86400000);
  const historyTotals = Array<number>(26).fill(0);
  const points: Workspace['reports'][number]['points'] = [];
  const currentDay = new Date().toISOString().slice(0, 10);
  names.forEach((name, index) => {
    const product: Product = { id: id(), name, sku: `SIM-${String(index + 1).padStart(4, '0')}`, category: categories[index % 4],
      unitPrice: Math.round((4 + index * 3.27) * 100) / 100, description: 'Synthetic product for thesis development and evaluation.',
      reorderLevel: 20 + index % 4 * 10, currentStock: 0, stockStatus: 'Stable', updatedAt: now(),
      shelfIds: [shelves[index % shelves.length].id], shelfCodes: [] };
    if (index % 5 === 0) product.shelfIds.push(shelves[(index + 1) % shelves.length].id);
    workspace.products.push(product);
    const record = (type: 'StockIn' | 'StockOut', quantity: number, at: string, description: string) => {
      product.currentStock += type === 'StockIn' ? quantity : -quantity;
      workspace.movements.push({ id: id(), productId: product.id, productName: name, sku: product.sku, movementType: type,
        quantity, movementDate: at, description, recordedBy: demoUsers.Staff.name });
    };
    record('StockIn', 180, firstWeek.toISOString(), 'Synthetic opening balance');
    const weeklyValues = Array<number>(26).fill(0);
    for (let dayIndex = 0; ; dayIndex++) {
      const day = new Date(firstWeek.getTime() + dayIndex * 86400000);
      if (day.toISOString().slice(0, 10) >= currentDay) break;
      const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6;
      const quantity = Math.max(1, Math.round((3 + index % 6 + Math.floor(random() * 5)) * (weekend ? 0.4 : 1) * (1 + dayIndex / 500)));
      if (product.currentStock < quantity + 20) record('StockIn', 160, new Date(day.getTime() + 7 * 3600000).toISOString(), 'Synthetic replenishment');
      record('StockOut', quantity, new Date(day.getTime() + 12 * 3600000).toISOString(), 'Synthetic demand history');
      if (dayIndex < 26 * 7) { weeklyValues[Math.floor(dayIndex / 7)] += quantity; historyTotals[Math.floor(dayIndex / 7)] += quantity; }
    }
    const target = [2, 6].includes(index) ? 0 : index % 4 === 0 ? 5 + index : 90 + index * 5;
    const delta = target - product.currentStock;
    if (delta) record(delta > 0 ? 'StockIn' : 'StockOut', Math.abs(delta), now(), 'Synthetic closing balance');
    const forecast = estimate(weeklyValues);
    for (let week = 0; week < 4; week++) points.push({ productId: product.id, productName: name, sku: product.sku,
      weekStart: new Date(monday.getTime() + week * 7 * 86400000).toISOString(), ...forecast });
  });
  workspace.history = historyTotals.slice(-8).map((quantity, index) => ({ quantity, weekStart: new Date(monday.getTime() - (8 - index) * 7 * 86400000).toISOString() }));
  workspace.movements.sort((a, b) => b.movementDate.localeCompare(a.movementDate));
  workspace.reports = [{ id: id(), forecastDate: now(), forecastPeriod: 4, methodUsed: 'BestFit', points }];
  reconcile(workspace);
  workspace.alerts.slice(0, 3).forEach(alert => {
    const product = workspace.products.find(product => product.id === alert.productId)!;
    workspace.orders.push(makeOrder({ ...workspace, user: demoUsers.Staff }, product, alert.suggestion!.suggestedQuantity));
  });
  const approved = makeOrder({ ...workspace, user: demoUsers.Staff }, workspace.products[1], 80);
  approved.status = 'Approved'; approved.reviewedBy = demoUsers.Manager.name; approved.approvalDate = now();
  workspace.orders.push(approved);
  return workspace;
}

function makeOrder(workspace: Workspace, product: Product, quantity: number): Order {
  return { id: id(), number: `PO-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${id().slice(0, 6).toUpperCase()}`,
    productId: product.id, productName: product.name, sku: product.sku, quantity, unitPrice: product.unitPrice,
    status: 'Pending Approval', orderDate: now(), approvalDate: null, createdBy: workspace.user.name, reviewedBy: null };
}

function read(): Workspace {
  const stored = localStorage.getItem(storageKey);
  const workspace = stored ? JSON.parse(stored) as Workspace : createWorkspace();
  workspace.user = demoUsers[(sessionStorage.getItem(userKey) as Role) || 'Manager'];
  return workspace;
}
function write(workspace: Workspace) {
  reconcile(workspace);
  localStorage.setItem(storageKey, JSON.stringify(workspace));
}
function requireStaff(workspace: Workspace) {
  if (workspace.user.role !== 'Staff') throw new Error('This action is available to Staff. Switch demo roles to try it.');
}

export const demo = {
  async login(role: Role) { sessionStorage.setItem(userKey, role); return demoUsers[role]; },
  async logout() { sessionStorage.removeItem(userKey); },
  async load(): Promise<Workspace> {
    if (!sessionStorage.getItem(userKey)) throw new Error('UNAUTHENTICATED');
    const workspace = read(); write(workspace);
    const view = structuredClone(workspace);
    view.movements = view.movements.slice(0, 200);
    if (view.user.role !== 'Manager') view.reports = [];
    return view;
  },
  async saveProduct(input: ProductInput, productId?: string) {
    const workspace = read();
    if (!input.name.trim() || input.name.length > 160 || !input.sku.trim() || input.sku.length > 40 || !categories.includes(input.category)
      || !Number.isFinite(input.unitPrice) || input.unitPrice < 0 || input.unitPrice > 999999999
      || !Number.isInteger(input.reorderLevel) || input.reorderLevel < 0 || input.reorderLevel > 1000000 || input.description.length > 1000)
      throw new Error('Check the product fields. Prices and thresholds must be non-negative.');
    const sku = input.sku.trim().toUpperCase();
    if (workspace.products.some(product => product.sku === sku && product.id !== productId) || workspace.archivedSkus?.includes(sku)) throw new Error('This SKU is already in use, including archived products.');
    input.shelfIds = [...new Set(input.shelfIds)];
    for (const shelfId of input.shelfIds) {
      const shelf = workspace.shelves.find(shelf => shelf.id === shelfId);
      if (!shelf) throw new Error('Shelf not found.');
      if (workspace.products.filter(product => product.id !== productId && product.shelfIds.includes(shelfId)).length >= shelf.capacity)
        throw new Error(`${shelf.code} has no free product slots.`);
    }
    if (productId && !workspace.products.some(product => product.id === productId)) throw new Error('Product not found.');
    const product = workspace.products.find(product => product.id === productId) ?? { id: id(), currentStock: 0, stockStatus: 'Critical', shelfCodes: [] } as unknown as Product;
    Object.assign(product, input, { name: input.name.trim(), sku, unitPrice: Math.round(input.unitPrice * 100) / 100, updatedAt: now() });
    if (!productId) workspace.products.unshift(product);
    write(workspace);
  },
  async archiveProduct(productId: string) {
    const workspace = read();
    const product = workspace.products.find(product => product.id === productId);
    if (!product) throw new Error('Product not found.');
    if (product.currentStock !== 0) throw new Error('Record remaining stock out before archiving this product.');
    if (workspace.orders.some(order => order.productId === productId && order.status === 'Pending Approval')) throw new Error('Review pending orders before archiving.');
    workspace.archivedSkus = [...(workspace.archivedSkus ?? []), product.sku];
    workspace.products = workspace.products.filter(product => product.id !== productId);
    write(workspace);
  },
  async recordMovement(input: MovementInput) {
    const workspace = read(); requireStaff(workspace);
    const product = workspace.products.find(product => product.id === input.productId);
    if (!product) throw new Error('Product not found.');
    if (input.description.length > 1000) throw new Error('Description is too long.');
    product.currentStock = nextStock(product.currentStock, input.movementType, input.quantity);
    product.updatedAt = now();
    workspace.movements.unshift({ ...input, id: id(), productName: product.name, sku: product.sku,
      movementDate: now(), recordedBy: workspace.user.name });
    write(workspace);
  },
  async createOrder(input: OrderInput) {
    const workspace = read(); requireStaff(workspace);
    const product = workspace.products.find(product => product.id === input.productId);
    if (!product || !workspace.alerts.some(alert => alert.productId === input.productId)) throw new Error('An active stock alert is required.');
    if (!Number.isInteger(input.quantity) || input.quantity <= 0 || input.quantity > 1000000) throw new Error('Enter a whole quantity from 1 to 1,000,000.');
    if (workspace.orders.some(order => order.productId === input.productId && order.status === 'Pending Approval')) throw new Error('An order is already awaiting review.');
    workspace.orders.unshift(makeOrder(workspace, product, input.quantity)); write(workspace);
  },
  async approveSuggestion(suggestionId: string) {
    const workspace = read(); requireStaff(workspace);
    const alert = workspace.alerts.find(alert => alert.suggestion?.id === suggestionId);
    if (!alert?.suggestion || alert.suggestion.status !== 'Pending') throw new Error('This suggestion is no longer available.');
    if (workspace.orders.some(order => order.productId === alert.productId && order.status === 'Pending Approval')) throw new Error('An order is already awaiting review.');
    const product = workspace.products.find(product => product.id === alert.productId)!;
    workspace.orders.unshift(makeOrder(workspace, product, alert.suggestion.suggestedQuantity));
    alert.suggestion.status = 'Approved'; write(workspace);
  },
  async reviewOrder(orderId: string, decision: 'Approved' | 'Rejected') {
    const workspace = read();
    if (workspace.user.role !== 'Manager') throw new Error('Only a Manager can review purchase orders.');
    const order = workspace.orders.find(order => order.id === orderId);
    if (!order || order.status !== 'Pending Approval') throw new Error('This order is no longer awaiting approval.');
    order.status = decision; order.reviewedBy = workspace.user.name; order.approvalDate = now(); write(workspace);
  },
  async reset() { localStorage.removeItem(storageKey); },
};
