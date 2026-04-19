'use client';
import { useEffect, useState } from 'react';
import EmailSettings from './EmailSettings';
import PasswordChange from './PasswordChange';
import { apiGet, apiPut, getUser } from '@/lib/api';
import toast from 'react-hot-toast';
import { Save } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const currentUser = getUser();

  useEffect(() => {
    apiGet('/settings').then(setSettings).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    try { await apiPut('/settings', settings); toast.success('Settings saved'); }
    catch (err) { toast.error(err.message); }
  };

  const handleImageUpload = (key, e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSettings({ ...settings, [key]: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  if (loading) return <div className="page-body"><div className="loading-state"><div className="spinner" /></div></div>;

  const fields = [
    { key: 'company_name', label: 'Company Name' },
    { key: 'company_address', label: 'Company Address' },
    { key: 'company_phone', label: 'Company Phone' },
    { key: 'company_email', label: 'Company Email' },
    { key: 'company_website', label: 'Company Website' },
    { key: 'default_vat_rate', label: 'Default VAT Rate (%)' },
    { key: 'default_currency', label: 'Default Currency' },
    { key: 'default_validity_days', label: 'Default Validity (days)' },
  ];

  return (
    <>
      <div className="page-header">
        <div><h2>Settings</h2><p className="subtitle">Configure your application globally</p></div>
        <button className="btn btn-primary" onClick={handleSave}><Save size={16} /> Save Settings</button>
      </div>
      <div className="page-body" style={{ display: 'grid', gridTemplateColumns: 'revert', gap: 20 }}>
        
        <PasswordChange />

        {currentUser?.role === 'admin' && (
          <>
            <div className="card">
              <div className="card-header"><h3>Company Branding (PDFs)</h3></div>
              <div className="card-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div className="form-group">
                  <label>Header Logo</label>
                  {settings.header_logo && <img src={settings.header_logo} alt="Header" style={{ display: 'block', maxHeight: 60, marginBottom: 10, objectFit: 'contain' }} />}
                  <input type="file" accept="image/*" onChange={(e) => handleImageUpload('header_logo', e)} />
                </div>
                <div className="form-group">
                  <label>Footer Logo</label>
                  {settings.footer_logo && <img src={settings.footer_logo} alt="Footer" style={{ display: 'block', maxHeight: 60, marginBottom: 10, objectFit: 'contain' }} />}
                  <input type="file" accept="image/*" onChange={(e) => handleImageUpload('footer_logo', e)} />
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3>Company Details</h3></div>
              <div className="card-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {fields.map(f => (
                  <div className="form-group" key={f.key} style={{ marginBottom: 0 }}>
                    <label>{f.label}</label>
                    <input className="form-control" value={settings[f.key] || ''} onChange={e => setSettings({...settings, [f.key]: e.target.value})} />
                  </div>
                ))}
              </div>
            </div>

            <EmailSettings />

            <div className="card">
              <div className="card-header"><h3>Integrations</h3></div>
              <div className="card-body">
                <div className="form-group">
                  <label>Telegram Bot Token</label>
                  <input className="form-control" placeholder="Set in .env file on server" disabled />
                  <span style={{ fontSize: 12, color: '#94a3b8', marginTop: 4, display: 'block' }}>Configure TELEGRAM_BOT_TOKEN in the backend .env file</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
