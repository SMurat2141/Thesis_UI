import { useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from './components';
import { categories } from './types';
import type { MovementInput, OrderInput, Product, ProductInput, Workspace } from './types';

function Actions({ busy, onClose, label }: { busy: boolean; onClose: () => void; label: string }) {
  return <div className="dialog-actions"><button type="button" className="button" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : label}<Icon name="chevron-right" size={15} /></button></div>;
}

export function ProductForm({ workspace, product, busy, onSave, onClose }: {
  workspace: Workspace; product?: Product; busy: boolean; onSave: (input: ProductInput) => void; onClose: () => void;
}) {
  const [input, setInput] = useState<ProductInput>(product ? { ...product } : {
    name: '', sku: '', category: 'General', description: '', unitPrice: 0, reorderLevel: 20, shelfIds: [],
  });
  const field = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => setInput(previous => ({ ...previous, [key]: value }));
  return <form onSubmit={event => { event.preventDefault(); onSave(input); }}><div className="form-body">
    <label>Product name<input autoFocus required maxLength={160} value={input.name} onChange={event => field('name', event.target.value)} placeholder="e.g. Nitrile gloves" /></label>
    <div className="form-grid"><label>SKU<input required maxLength={40} value={input.sku} onChange={event => field('sku', event.target.value)} placeholder="SIM-0019" /></label>
      <label>Category<select value={input.category} onChange={event => field('category', event.target.value as ProductInput['category'])}>{categories.map(category => <option key={category}>{category}</option>)}</select></label></div>
    <div className="form-grid"><label>Unit price<input required type="number" min="0" max="999999999" step="0.01" value={input.unitPrice} onChange={event => field('unitPrice', Number(event.target.value))} /></label>
      <label>Reorder threshold<input required type="number" min="0" max="1000000" step="1" value={input.reorderLevel} onChange={event => field('reorderLevel', Number(event.target.value))} /></label></div>
    <label>Description<textarea maxLength={1000} rows={3} value={input.description} onChange={event => field('description', event.target.value)} placeholder="Optional product notes" /></label>
    <fieldset><legend>Shelf assignments <span className="muted">· optional</span></legend><div className="shelf-choices">{workspace.shelves.map(shelf => <label key={shelf.id} className="checkbox-label"><input type="checkbox" checked={input.shelfIds.includes(shelf.id)} onChange={event => field('shelfIds', event.target.checked ? [...input.shelfIds, shelf.id] : input.shelfIds.filter(id => id !== shelf.id))} />{shelf.code}<small>{shelf.currentCount}/{shelf.capacity}</small></label>)}</div></fieldset>
    <p className="form-hint"><Icon name="information" size={15} />Stock quantities change through stock movements.</p>
  </div><Actions busy={busy} onClose={onClose} label={product ? 'Save changes' : 'Create product'} /></form>;
}

export function MovementForm({ workspace, product, busy, onSave, onClose }: {
  workspace: Workspace; product?: Product; busy: boolean; onSave: (input: MovementInput) => void; onClose: () => void;
}) {
  const [input, setInput] = useState<MovementInput>({ productId: product?.id ?? workspace.products[0]?.id ?? '', movementType: 'StockIn', quantity: 1, description: '' });
  const selected = workspace.products.find(product => product.id === input.productId);
  return <form onSubmit={event => { event.preventDefault(); onSave(input); }}><div className="form-body">
    <label>Product<select autoFocus required value={input.productId} onChange={event => setInput({ ...input, productId: event.target.value })}>{workspace.products.map(product => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}</select></label>
    {selected && <div className="balance-preview"><span>Current stock</span><strong>{selected.currentStock.toLocaleString()} <small>units</small></strong></div>}
    <div className="form-grid"><label>Movement type<select value={input.movementType} onChange={event => setInput({ ...input, movementType: event.target.value as MovementInput['movementType'] })}><option value="StockIn">Stock in</option><option value="StockOut">Stock out</option></select></label>
      <label>Quantity<input required type="number" min="1" max={input.movementType === 'StockOut' ? selected?.currentStock ?? 0 : 1000000} step="1" value={input.quantity} onChange={event => setInput({ ...input, quantity: Number(event.target.value) })} /></label></div>
    <label>Notes<textarea rows={3} maxLength={1000} value={input.description} onChange={event => setInput({ ...input, description: event.target.value })} placeholder="Delivery reference or reason for movement" /></label>
    <p className="form-hint"><Icon name="information" size={15} />The balance and movement history are saved together.</p>
  </div><Actions busy={busy} onClose={onClose} label="Record movement" /></form>;
}

export function OrderForm({ workspace, product, busy, onSave, onClose }: {
  workspace: Workspace; product?: Product; busy: boolean; onSave: (input: OrderInput) => void; onClose: () => void;
}) {
  const eligible = workspace.products.filter(product => workspace.alerts.some(alert => alert.productId === product.id));
  const [input, setInput] = useState<OrderInput>({ productId: product?.id ?? eligible[0]?.id ?? '', quantity: product ? Math.max(1, product.reorderLevel * 3 - product.currentStock) : 50 });
  return <form onSubmit={(event: FormEvent) => { event.preventDefault(); onSave(input); }}><div className="form-body">
    <label>Product with an active alert<select autoFocus required value={input.productId} onChange={event => setInput({ ...input, productId: event.target.value })}>{eligible.map(product => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}</select></label>
    <label>Order quantity<input required type="number" min="1" max="1000000" step="1" value={input.quantity} onChange={event => setInput({ ...input, quantity: Number(event.target.value) })} /></label>
    <p className="form-hint"><Icon name="pending" size={15} />The order will await Manager approval. Receiving stock is a separate stock-in movement.</p>
  </div><Actions busy={busy || eligible.length === 0} onClose={onClose} label="Submit for approval" /></form>;
}
