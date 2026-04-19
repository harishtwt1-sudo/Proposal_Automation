'use client';
import { useState } from 'react';
import { apiPut } from '@/lib/api';
import toast from 'react-hot-toast';

export default function PasswordChange() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      return toast.error('New password must be at least 6 characters');
    }

    setLoading(true);
    try {
      await apiPut('/users/me/password', { currentPassword, newPassword });
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header"><h3>Change Password</h3></div>
      <div className="card-body">
        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ maxWidth: '400px' }}>
            <label>Current Password</label>
            <input 
              className="form-control" 
              type="password" 
              value={currentPassword} 
              onChange={e => setCurrentPassword(e.target.value)} 
              required 
            />
          </div>
          <div className="form-group" style={{ maxWidth: '400px' }}>
            <label>New Password</label>
            <input 
              className="form-control" 
              type="password" 
              value={newPassword} 
              onChange={e => setNewPassword(e.target.value)} 
              placeholder="Min 6 characters"
              required 
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
