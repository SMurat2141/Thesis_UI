import { demo } from './demo';
import type { MovementInput, OrderInput, ProductInput, Role, User, Workspace } from './types';

const mode = import.meta.env.VITE_DATA_MODE || 'demo';
if (!['demo', 'api'].includes(mode)) throw new Error('VITE_DATA_MODE must be demo or api.');
export const isDemo = mode === 'demo';
let csrf: string | undefined;

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (method !== 'GET' && !csrf) csrf = (await request<{ token: string }>('/auth/csrf')).token;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method, credentials: 'include', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch { throw new Error('Cannot reach the API. Check that SIMS_API is running on port 5080.'); }
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') { csrf = undefined; throw new Error('UNAUTHENTICATED'); }
    if (response.status === 400) csrf = undefined;
    const error = await response.json().catch(() => ({})) as { detail?: string };
    throw new Error(error.detail || (response.status === 429 ? 'Too many sign-in attempts. Wait one minute.' : `Request failed (${response.status}).`));
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export const data = {
  async login(email: string, password: string, role: Role): Promise<User> {
    if (isDemo) return demo.login(role);
    const user = await request<User>('/auth/login', 'POST', { email, password });
    csrf = undefined;
    return user;
  },
  async logout() { if (isDemo) await demo.logout(); else await request('/auth/logout', 'POST'); csrf = undefined; },
  load: () => isDemo ? demo.load() : request<Workspace>('/workspace'),
  saveProduct: (input: ProductInput, id?: string) => isDemo ? demo.saveProduct(input, id) : request(`/products${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', input),
  archiveProduct: (id: string) => isDemo ? demo.archiveProduct(id) : request(`/products/${id}`, 'DELETE'),
  recordMovement: (input: MovementInput) => isDemo ? demo.recordMovement(input) : request('/movements', 'POST', input),
  createOrder: (input: OrderInput) => isDemo ? demo.createOrder(input) : request('/orders', 'POST', input),
  approveSuggestion: (id: string) => isDemo ? demo.approveSuggestion(id) : request(`/suggestions/${id}/approve`, 'POST', {}),
  reviewOrder: (id: string, decision: 'Approved' | 'Rejected') => isDemo ? demo.reviewOrder(id, decision) : request(`/orders/${id}/review`, 'POST', { decision }),
  reset: () => demo.reset(),
};
