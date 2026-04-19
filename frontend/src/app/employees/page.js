'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, Trash2, X, Briefcase } from 'lucide-react';

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', designation: '', mobile: '', email: '' });

  const load = async () => {
    setLoading(true);
    try {
      // The backend gets all active employees at / or /all gives everything. 
      // We will just use the standard / endpoints. The user is logged in as admin if they manage this.
      const data = await apiGet(`/employees/all`);
      
      // Filter by search in frontend simply
      let filtered = data || [];
      if (search.trim() !== '') {
        const s = search.toLowerCase();
        filtered = filtered.filter(e => 
          (e.name || '').toLowerCase().includes(s) || 
          (e.designation || '').toLowerCase().includes(s) ||
          (e.email || '').toLowerCase().includes(s)
        );
      }
      setEmployees(filtered);
    } catch (err) { toast.error(String(err)); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiPut(`/employees/${editing}`, form);
        toast.success('Employee updated');
      } else {
        await apiPost('/employees', form);
        toast.success('Employee added');
      }
      setShowModal(false);
      setEditing(null);
      setForm({ name: '', designation: '', mobile: '', email: '' });
      load();
    } catch (err) { toast.error(err.message); }
  };

  const handleEdit = (c) => {
    setForm(c);
    setEditing(c.id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Deactivate this employee? They will no longer appear in the Prepared By dropdowns.')) return;
    try {
      await apiDelete(`/employees/${id}`);
      toast.success('Employee deactivated');
      load();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Employee Masters</h2>
          <p className="subtitle">Manage employees for document generation and sales</p>
        </div>
        <button id="add-employee-btn" className="btn btn-primary" onClick={() => { setEditing(null); setForm({ name: '', designation: '', mobile: '', email: '' }); setShowModal(true); }}>
          <Plus size={18} /> Add Employee
        </button>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-bar" style={{ maxWidth: 400, flex: 1 }}>
              <Search size={18} color="#94a3b8" />
              <input id="employee-search" placeholder="Search employees..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Status</th><th>Name</th><th>Designation</th><th>Mobile</th><th>Email</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6}><div className="loading-state"><div className="spinner" /><span>Loading...</span></div></td></tr>
                ) : employees.length === 0 ? (
                  <tr><td colSpan={6}><div className="empty-state"><h3>No employees found</h3><p>Add your first employee to get started</p></div></td></tr>
                ) : employees.map(e => (
                  <tr key={e.id}>
                    <td>
                      {e.is_active ? 
                        <span style={{color: '#10b981', fontWeight: 600, fontSize: 12, background: '#ecfdf5', padding: '2px 8px', borderRadius: 4}}>Active</span> : 
                        <span style={{color: '#ef4444', fontWeight: 600, fontSize: 12, background: '#fef2f2', padding: '2px 8px', borderRadius: 4}}>Inactive</span>
                      }
                    </td>
                    <td style={{ fontWeight: 600 }}>{e.name}</td>
                    <td>{e.designation}</td>
                    <td>{e.mobile}</td>
                    <td>{e.email}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(e)}><Edit2 size={14} /></button>
                        {e.is_active === 1 && <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(e.id)}><Trash2 size={14} /></button>}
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
              <h3>{editing ? 'Edit Employee' : 'Add Employee'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group"><label>Full Name *</label><input className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required placeholder="e.g. John Doe" /></div>
                <div className="form-group"><label>Designation</label><input className="form-control" value={form.designation} onChange={e => setForm({...form, designation: e.target.value})} placeholder="e.g. Sales Manager" /></div>
                
                <div className="form-row">
                  <div className="form-group"><label>Mobile</label><input className="form-control" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} placeholder="+971 50 XXXXXXX" /></div>
                  <div className="form-group"><label>Email</label><input className="form-control" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
                </div>
                
                {editing && (
                  <div className="form-group" style={{ marginTop: 12 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.is_active === 1} onChange={e => setForm({...form, is_active: e.target.checked ? 1 : 0})} />
                      Active (Visible in dropdowns)
                    </label>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
