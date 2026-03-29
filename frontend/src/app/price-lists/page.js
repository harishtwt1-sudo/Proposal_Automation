'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiUpload } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Upload, X } from 'lucide-react';

export default function PriceListsPage() {
  const [priceLists, setPriceLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ product_id: '', effective_date: new Date().toISOString().split('T')[0], standard_price: '', renewal_price: '', discount_threshold: '', approval_trigger_price: '', notes: '' });

  const load = () => { setLoading(true); apiGet('/price-lists').then(setPriceLists).finally(() => setLoading(false)); };
  useEffect(() => { load(); apiGet('/products?limit=500').then(d => setProducts(d.data || [])); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try { await apiPost('/price-lists', form); toast.success('Price list added'); setShowModal(false); load(); }
    catch (err) { toast.error(err.message); }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    const fileInput = e.target.querySelector('input[type=file]');
    if (!fileInput?.files[0]) return;
    const fd = new FormData(); fd.append('file', fileInput.files[0]); fd.append('mode', 'append');
    try { const r = await apiUpload('/price-lists/import', fd); toast.success(`Imported ${r.imported} price entries`); setShowImport(false); load(); }
    catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Price Lists</h2><p className="subtitle">Manage product pricing with version history</p></div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={() => setShowImport(true)}><Upload size={16} /> Import</button>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={16} /> Add Price</button>
        </div>
      </div>
      <div className="page-body">
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Product</th><th>Code</th><th>Effective Date</th><th>Standard (AED)</th><th>Renewal (AED)</th><th>Disc %</th><th>Approval Trigger</th><th>Version</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8}><div className="loading-state"><div className="spinner" /></div></td></tr>
                ) : priceLists.length === 0 ? (
                  <tr><td colSpan={8}><div className="empty-state"><h3>No price lists</h3></div></td></tr>
                ) : priceLists.map(pl => (
                  <tr key={pl.id}>
                    <td style={{ fontWeight: 500 }}>{pl.product_name}</td>
                    <td><code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>{pl.product_code}</code></td>
                    <td>{new Date(pl.effective_date).toLocaleDateString('en-GB')}</td>
                    <td style={{ fontWeight: 600 }}>{Number(pl.standard_price).toFixed(2)}</td>
                    <td>{Number(pl.renewal_price).toFixed(2)}</td>
                    <td>{pl.discount_threshold}%</td>
                    <td>{Number(pl.approval_trigger_price).toFixed(2)}</td>
                    <td><span className="badge badge-ready">v{pl.version}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3>Add Price Entry</h3><button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button></div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group"><label>Product *</label>
                  <select className="form-control" value={form.product_id} onChange={e => setForm({...form, product_id: e.target.value})} required>
                    <option value="">Select product</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.product_code} - {p.name}</option>)}
                  </select>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>Effective Date</label><input className="form-control" type="date" value={form.effective_date} onChange={e => setForm({...form, effective_date: e.target.value})} /></div>
                  <div className="form-group"><label>Standard Price</label><input className="form-control" type="number" step="0.01" value={form.standard_price} onChange={e => setForm({...form, standard_price: e.target.value})} /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>Renewal Price</label><input className="form-control" type="number" step="0.01" value={form.renewal_price} onChange={e => setForm({...form, renewal_price: e.target.value})} /></div>
                  <div className="form-group"><label>Discount Threshold (%)</label><input className="form-control" type="number" step="0.01" value={form.discount_threshold} onChange={e => setForm({...form, discount_threshold: e.target.value})} /></div>
                </div>
                <div className="form-group"><label>Approval Trigger Price</label><input className="form-control" type="number" step="0.01" value={form.approval_trigger_price} onChange={e => setForm({...form, approval_trigger_price: e.target.value})} /></div>
                <div className="form-group"><label>Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
              </div>
              <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button><button type="submit" className="btn btn-primary">Add</button></div>
            </form>
          </div>
        </div>
      )}

      {showImport && (
        <div className="modal-overlay" onClick={() => setShowImport(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3>Import Price List</h3><button className="btn btn-ghost btn-icon" onClick={() => setShowImport(false)}><X size={18} /></button></div>
            <form onSubmit={handleImport}>
              <div className="modal-body">
                <p style={{ marginBottom: 16, color: '#64748b', fontSize: 14 }}>Upload CSV/Excel with columns: product_code, effective_date, standard_price, renewal_price, discount_threshold, approval_trigger_price</p>
                <input type="file" className="form-control" accept=".csv,.xlsx,.xls" required />
              </div>
              <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setShowImport(false)}>Cancel</button><button type="submit" className="btn btn-primary">Import</button></div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
