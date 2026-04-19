'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut, apiDelete, getUser } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, ShieldAlert, X, Power, PowerOff } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'sales', phone: '', is_active: true });
  const [passwordForm, setPasswordForm] = useState({ password: '' });

  const currentUser = getUser();

  const load = async () => {
    setLoading(true);
    try {
      const [uData, eData] = await Promise.all([
        apiGet('/users'),
        apiGet('/employees')
      ]);
      setUsers(uData || []);
      setEmployees(eData || []);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(search.toLowerCase()) || 
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiPut(`/users/${editing}`, {
          name: form.name, email: form.email, role: form.role, phone: form.phone, is_active: form.is_active
        });
        toast.success('User updated');
      } else {
        await apiPost('/users', form);
        toast.success('User added');
      }
      setShowModal(false);
      setEditing(null);
      load();
    } catch (err) { toast.error(err.message); }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiPost(`/users/${selectedUser.id}/reset-password`, passwordForm);
      toast.success('Password reset successful');
      setShowPasswordModal(false);
      setSelectedUser(null);
    } catch (err) { toast.error(err.message); }
  };

  const handleEdit = (u) => {
    setForm({ name: u.name, email: u.email, role: u.role, phone: u.phone || '', is_active: u.is_active });
    setEditing(u.id);
    setShowModal(true);
  };

  const openPasswordReset = (u) => {
    setSelectedUser(u);
    setPasswordForm({ password: '' });
    setShowPasswordModal(true);
  };

  const handleToggleStatus = async (u) => {
    try {
      await apiPut(`/users/${u.id}`, {
        name: u.name, email: u.email, role: u.role, phone: u.phone, is_active: !u.is_active
      });
      toast.success(`User ${!u.is_active ? 'activated' : 'deactivated'}`);
      load();
    } catch (err) { toast.error(err.message); }
  };

  // Only allow admin
  if (currentUser?.role !== 'admin') {
    return <div className="empty-state" style={{marginTop: '100px'}}><h3>Access Denied</h3><p>You do not have permission to view this page.</p></div>;
  }

  const getRoleBadge = (role) => {
    if (role === 'admin') return <span className="badge" style={{background: '#e0d4f5', color: '#7c3aed'}}>Admin</span>;
    if (role === 'manager') return <span className="badge" style={{background: '#d1e8ff', color: '#0284c7'}}>Manager</span>;
    return <span className="badge" style={{background: '#c2f0e8', color: '#0891b2'}}>Sales</span>;
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>User Management</h2>
          <p className="subtitle">Manage system users, roles, and access</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setEditing(null); setForm({ name: '', email: '', password: '', role: 'sales', phone: '', is_active: true }); setShowModal(true); }}>
          <Plus size={18} /> Add User
        </button>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-bar" style={{ maxWidth: 400, flex: 1 }}>
              <Search size={18} color="#94a3b8" />
              <input placeholder="Search users by name or email..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Name</th><th>Email</th><th>Role</th><th>Phone</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6}><div className="loading-state"><div className="spinner" /><span>Loading...</span></div></td></tr>
                ) : filteredUsers.length === 0 ? (
                  <tr><td colSpan={6}><div className="empty-state"><h3>No users found</h3><p>Try a different search term</p></div></td></tr>
                ) : filteredUsers.map(u => (
                  <tr key={u.id} style={{ opacity: u.is_active ? 1 : 0.6 }}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{getRoleBadge(u.role)}</td>
                    <td>{u.phone || '-'}</td>
                    <td>
                      {u.is_active ? 
                        <span className="badge badge-approved">Active</span> : 
                        <span className="badge badge-rejected">Inactive</span>
                      }
                    </td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-ghost btn-sm" title="Edit User" onClick={() => handleEdit(u)}><Edit2 size={14} /></button>
                        <button className="btn btn-ghost btn-sm" title="Reset Password" onClick={() => openPasswordReset(u)}><ShieldAlert size={14} /></button>
                        <button className="btn btn-ghost btn-sm" title={u.is_active ? "Deactivate" : "Activate"} onClick={() => handleToggleStatus(u)}>
                          {u.is_active ? <PowerOff size={14} color="#e88b8b" /> : <Power size={14} color="#7bc8a4" />}
                        </button>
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
              <h3>{editing ? 'Edit User' : 'Add User'}</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {!editing && (
                  <div className="form-group" style={{ marginBottom: 16 }}>
                    <label>Link with Employee profile (Optional)</label>
                    <select className="form-control" onChange={(e) => {
                      const emp = employees.find(x => x.id == e.target.value);
                      if (emp) setForm({...form, name: emp.name, email: emp.email || '', phone: emp.mobile || ''});
                    }}>
                      <option value="">-- Select Employee --</option>
                      {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name} {emp.email ? `(${emp.email})` : ''}</option>)}
                    </select>
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group"><label>Name *</label><input className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
                  <div className="form-group"><label>Email *</label><input className="form-control" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required /></div>
                </div>
                {!editing && (
                  <div className="form-row">
                    <div className="form-group"><label>Password *</label><input className="form-control" type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required minLength={6} placeholder="Min 6 characters" /></div>
                  </div>
                )}
                <div className="form-row">
                  <div className="form-group"><label>Role *</label>
                    <select className="form-control" value={form.role} onChange={e => setForm({...form, role: e.target.value})} required>
                      <option value="sales">Sales (Own data only)</option>
                      <option value="manager">Manager (All data)</option>
                      <option value="admin">Admin (All data + User Mgmt)</option>
                    </select>
                  </div>
                  <div className="form-group"><label>Phone</label><input className="form-control" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} User</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPasswordModal && (
        <div className="modal-overlay" onClick={() => setShowPasswordModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: '400px'}}>
            <div className="modal-header">
              <h3>Reset Password for {selectedUser?.name}</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowPasswordModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handlePasswordSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>New Password *</label>
                  <input className="form-control" type="password" value={passwordForm.password} onChange={e => setPasswordForm({password: e.target.value})} required minLength={6} placeholder="Min 6 characters" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPasswordModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Reset Password</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
