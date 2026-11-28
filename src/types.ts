export type Role = 'Staff' | 'Manager';
export type Page = 'dashboard' | 'inventory' | 'products' | 'movements' | 'alerts' | 'orders' | 'forecasts';
export type Category = 'Chemical' | 'Biological' | 'Packaging' | 'General';
export interface User { id: string; name: string; email: string; role: Role }
export interface Product {
  id: string; name: string; sku: string; category: Category; unitPrice: number; description: string;
  reorderLevel: number; currentStock: number; stockStatus: 'Stable' | 'Low' | 'Critical';
  updatedAt: string; shelfIds: string[]; shelfCodes: string[];
}
export interface Shelf { id: string; code: string; capacity: number; currentCount: number; status: string }
export interface Movement {
  id: string; productId: string; productName: string; sku: string; movementType: 'StockIn' | 'StockOut';
  quantity: number; movementDate: string; description: string; recordedBy: string;
}
export interface Alert {
  id: string; productId: string; productName: string; sku: string; currentStock: number; reorderLevel: number;
  alertType: string; status: string; message: string; createdAt: string;
  suggestion: { id: string; suggestedQuantity: number; status: string } | null;
}
export interface Order {
  id: string; number: string; productId: string; productName: string; sku: string;
  quantity: number; unitPrice: number; status: 'Pending Approval' | 'Approved' | 'Rejected';
  orderDate: string; approvalDate: string | null; createdBy: string; reviewedBy: string | null;
}
export interface ForecastPoint {
  productId: string; productName: string; sku: string; weekStart: string; predictedDemand: number;
  methodUsed: string; movingAverageMae: number; exponentialSmoothingMae: number;
}
export interface ForecastReport {
  id: string; forecastDate: string; forecastPeriod: number; methodUsed: string; points: ForecastPoint[];
}
export interface Workspace {
  user: User; products: Product[]; shelves: Shelf[]; movements: Movement[]; alerts: Alert[];
  orders: Order[]; reports: ForecastReport[]; history: { weekStart: string; quantity: number }[]; syntheticData: boolean;
  archivedSkus?: string[];
}
export type ProductInput = Pick<Product, 'name' | 'sku' | 'category' | 'unitPrice' | 'description' | 'reorderLevel' | 'shelfIds'>;
export interface MovementInput { productId: string; movementType: 'StockIn' | 'StockOut'; quantity: number; description: string }
export interface OrderInput { productId: string; quantity: number }
export const categories: Category[] = ['Chemical', 'Biological', 'Packaging', 'General'];
