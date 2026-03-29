'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, Trash2, X } from 'lucide-react';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ company_name: '', contact_person: '', mobile: '', email: '', office_phone: '', address: '', emirate: '', country: 'UAE', vat_trn: '', notes: '' });

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiGet(`/customers?search=${search}&limit=100`);
      setCustomers(data.data || []);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiPut(`/customers/${editing}`, form);
        toast.success('Customer updated');
      } else {
        await apiPost('/customers', form);
        toast.success('Customer added');
      }
      setShowModal(false);
      setEditing(null);
      setForm({ company_name: '', contact_person: '', mobile: '', email: '', office_phone: '', address: '', emirate: '', country: 'UAE', vat_trn: '', notes: '' });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const handleEdit = (c) => {
    setForm(c);
    setEditing(c.id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this customer?')) return;
    try {
      await apiDelete(`/customers/${id}`);
      toast.success('Customer deleted');
      load();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Customers</h2>
          <p className="subtitle">Manage your customer database</p>
        </div>
        <button id="add-customer-btn" className="btn btn-primary" onClick={() => { setEditing(null); setForm({ company_name: '', contact_person: '', mobile: '', email: '', office_phone: '', address: '', emirate: '', country: 'UAE', vat_trn: '', notes: '' }); setShowModal(true); }}>
          <Plus size={18} /> Add Customer
        </button>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-bar" style={{ maxWidth: 400, flex: 1 }}>
              <Search size={18} color="#94a3b8" />
              <input id="customer-search" placeholder="Search customers..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Company</th><th>Contact</th><th>Mobile</th><th>Email</th><th>Emirate</th><th>TRN</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7}><div className="loading-state"><div className="spinner" /><span>Loading...</span></div></td></tr>
                ) : customers.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><h3>No customers found</h3><p>Add your first customer to get started</p></div></td></tr>
                ) : customers.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.company_name}</td>
                    <td>{c.contact_person}</td>
                    <td>{c.mobile}</td>
                    <td>{c.email}</td>
                    <td>{c.emirate}</td>
                    <td>{c.vat_trn}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(c)}><Edit2 size={14} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(c.id)}><Trash2 size={14} /></button>
                      </div>
                    </td>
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
            <div className="modal-header">
              <h3>{editing ? 'Edit Customer' : 'Add Customer'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group"><label>Company Name *</label><input className="form-control" value={form.company_name} onChange={e => setForm({...form, company_name: e.target.value})} required /></div>
                  <div className="form-group"><label>Contact Person *</label><input className="form-control" value={form.contact_person} onChange={e => setForm({...form, contact_person: e.target.value})} required /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>Mobile</label><input className="form-control" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} /></div>
                  <div className="form-group"><label>Email</label><input className="form-control" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label>Office Phone</label><input className="form-control" value={form.office_phone} onChange={e => setForm({...form, office_phone: e.target.value})} /></div>
                  <div className="form-group"><label>VAT/TRN</label><input className="form-control" value={form.vat_trn} onChange={e => setForm({...form, vat_trn: e.target.value})} /></div>
                </div>
                <div className="form-group"><label>Address</label><textarea className="form-control" value={form.address} onChange={e => setForm({...form, address: e.target.value})} /></div>
                <div className="form-row">
                  <div className="form-group"><label>Emirate</label>
                    <select className="form-control" value={form.emirate} onChange={e => setForm({...form, emirate: e.target.value})}>
                      <option value="">Select</option>
                      <option>Dubai</option><option>Abu Dhabi</option><option>Sharjah</option><option>Ajman</option>
                      <option>Ras Al Khaimah</option><option>Fujairah</option><option>Umm Al Quwain</option>
                    </select>
                  </div>
                  <div className="form-group"><label>Country</label><input className="form-control" value={form.country} onChange={e => setForm({...form, country: e.target.value})} /></div>
                </div>
                <div className="form-group"><label>Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
