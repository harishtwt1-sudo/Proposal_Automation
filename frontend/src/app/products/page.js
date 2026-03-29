'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiDelete, apiUpload } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, Trash2, Copy, Upload, Download, X } from 'lucide-react';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const emptyForm = { product_code: '', name: '', category_id: '', description: '', default_price: '', standard_ref_price: '', vat_rate: '5', unit: 'Unit', contract_type: '', first_year_price: '', renewal_price: '', is_addon: false, notes: '' };

  const load = async () => {
    setLoading(true);
    try {
      const [pData, cData] = await Promise.all([
        apiGet(`/products?search=${search}&category=${catFilter}&limit=200`),
        apiGet('/products/categories'),
      ]);
      setProducts(pData.data || []);
      setCategories(cData || []);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search, catFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const body = { ...form, default_price: parseFloat(form.default_price) || 0, standard_ref_price: parseFloat(form.standard_ref_price || form.default_price) || 0, vat_rate: parseFloat(form.vat_rate) || 5, first_year_price: parseFloat(form.first_year_price || form.default_price) || 0, renewal_price: parseFloat(form.renewal_price) || 0 };
      if (editing) { await apiPut(`/products/${editing}`, body); toast.success('Product updated'); }
      else { await apiPost('/products', body); toast.success('Product added'); }
      setShowModal(false); setEditing(null); load();
    } catch (err) { toast.error(err.message); }
  };

  const handleDuplicate = async (id) => {
    try { await apiPost(`/products/${id}/duplicate`); toast.success('Product duplicated'); load(); }
    catch (err) { toast.error(err.message); }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    const fileInput = e.target.querySelector('input[type=file]');
    if (!fileInput?.files[0]) return;
    const fd = new FormData();
    fd.append('file', fileInput.files[0]);
    fd.append('mode', 'append');
    try {
      const result = await apiUpload('/products/import', fd);
      toast.success(`Imported ${result.imported} of ${result.total} products`);
      if (result.errors?.length > 0) toast.error(`${result.errors.length} rows had errors`);
      setShowImport(false); load();
    } catch (err) { toast.error(err.message); }
  };

  const handleExport = async () => {
    try {
      const data = await apiGet('/products/export');
      const csv = [Object.keys(data[0]).join(','), ...data.map(r => Object.values(r).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'products.csv'; a.click();
      toast.success('Export downloaded');
    } catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Product Catalog</h2><p className="subtitle">Manage your products and services</p></div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={() => setShowImport(true)}><Upload size={16} /> Import</button>
          <button className="btn btn-secondary" onClick={handleExport}><Download size={16} /> Export</button>
          <button id="add-product-btn" className="btn btn-primary" onClick={() => { setEditing(null); setForm(emptyForm); setShowModal(true); }}><Plus size={16} /> Add Product</button>
        </div>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-bar" style={{ maxWidth: 350, flex: 1 }}>
              <Search size={18} color="#94a3b8" />
              <input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="form-control" style={{ maxWidth: 200 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>Code</th><th>Product Name</th><th>Category</th><th>Price (AED)</th><th>Renewal</th><th>VAT</th><th>Type</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={9}><div className="loading-state"><div className="spinner" /><span>Loading...</span></div></td></tr>
                ) : products.length === 0 ? (
                  <tr><td colSpan={9}><div className="empty-state"><h3>No products found</h3><p>Add products or import from CSV/Excel</p></div></td></tr>
                ) : products.map(p => (
                  <tr key={p.id}>
                    <td><code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>{p.product_code}</code></td>
                    <td style={{ fontWeight: 500 }}>{p.name}</td>
                    <td>{p.category_name}</td>
                    <td style={{ fontWeight: 600 }}>{Number(p.default_price).toFixed(2)}</td>
                    <td>{Number(p.renewal_price).toFixed(2)}</td>
                    <td>{p.vat_rate}%</td>
                    <td>{p.contract_type}</td>
                    <td><span className={`badge ${p.is_active ? 'badge-approved' : 'badge-draft'}`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-ghost btn-sm" onClick={() => { setForm(p); setEditing(p.id); setShowModal(true); }}><Edit2 size={14} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDuplicate(p.id)}><Copy size={14} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={async () => { if (confirm('Deactivate product?')) { await apiDelete(`/products/${p.id}`); load(); }}}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <h3>{editing ? 'Edit Product' : 'Add Product'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group"><label>Product Code *</label><input className="form-control" value={form.product_code} onChange={e => setForm({...form, product_code: e.target.value})} required /></div>
                  <div className="form-group"><label>Product Name *</label><input className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>Category</label>
                    <select className="form-control" value={form.category_id || ''} onChange={e => setForm({...form, category_id: e.target.value})}>
                      <option value="">Select</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Unit</label><input className="form-control" value={form.unit} onChange={e => setForm({...form, unit: e.target.value})} /></div>
                </div>
                <div className="form-group"><label>Description</label><textarea className="form-control" value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
                <div className="form-row">
                  <div className="form-group"><label>Default Price (AED) *</label><input className="form-control" type="number" step="0.01" value={form.default_price} onChange={e => setForm({...form, default_price: e.target.value})} required /></div>
                  <div className="form-group"><label>Standard Ref Price</label><input className="form-control" type="number" step="0.01" value={form.standard_ref_price} onChange={e => setForm({...form, standard_ref_price: e.target.value})} /></div>
                  <div className="form-group"><label>VAT Rate (%)</label><input className="form-control" type="number" step="0.01" value={form.vat_rate} onChange={e => setForm({...form, vat_rate: e.target.value})} /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>1st Year Price</label><input className="form-control" type="number" step="0.01" value={form.first_year_price} onChange={e => setForm({...form, first_year_price: e.target.value})} /></div>
                  <div className="form-group"><label>Renewal Price</label><input className="form-control" type="number" step="0.01" value={form.renewal_price} onChange={e => setForm({...form, renewal_price: e.target.value})} /></div>
                  <div className="form-group"><label>Contract Type</label><input className="form-control" value={form.contract_type} onChange={e => setForm({...form, contract_type: e.target.value})} /></div>
                </div>
                <div className="form-group">
                  <label><input type="checkbox" checked={form.is_addon} onChange={e => setForm({...form, is_addon: e.target.checked})} /> Optional Add-on</label>
                </div>
                <div className="form-group"><label>Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Product</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div className="modal-overlay" onClick={() => setShowImport(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Import Products</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowImport(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleImport}>
              <div className="modal-body">
                <p style={{ marginBottom: 16, color: '#64748b', fontSize: 14 }}>Upload a CSV or Excel file with product data. Required columns: product_code, name, default_price</p>
                <div className="form-group">
                  <label>File (CSV or Excel)</label>
                  <input type="file" className="form-control" accept=".csv,.xlsx,.xls" required />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowImport(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary"><Upload size={16} /> Import</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
