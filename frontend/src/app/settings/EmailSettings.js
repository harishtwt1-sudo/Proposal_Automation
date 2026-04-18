'use client';
import { useEffect, useState } from 'react';

const FIELDS_BY_PROVIDER = {
  smtp: ['email_smtp_host', 'email_smtp_port', 'email_smtp_user', 'email_smtp_pass', 'email_smtp_secure'],
  sendgrid: ['email_sendgrid_api_key'],
  resend: ['email_resend_api_key']
};

const LABELS = {
  email_smtp_host: 'SMTP host',
  email_smtp_port: 'SMTP port',
  email_smtp_user: 'SMTP username',
  email_smtp_pass: 'SMTP password',
  email_smtp_secure: 'SMTP secure (true/false)',
  email_sendgrid_api_key: 'SendGrid API key',
  email_resend_api_key: 'Resend API key'
};

export default function EmailSettings() {
  const [values, setValues] = useState({
    email_provider: 'smtp',
    email_from_name: '',
    email_from_address: ''
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [testTo, setTestTo] = useState('');

  const api = process.env.NEXT_PUBLIC_API_URL;
  const token = () => (typeof window !== 'undefined' ? localStorage.getItem('token') : '');

  useEffect(() => {
    (async () => {
      const res = await fetch(`${api}/api/v1/settings`, { headers: { Authorization: `Bearer ${token()}` } });
      const data = await res.json();
      setValues(v => ({ ...v, ...data }));
    })();
  }, [api]);

  function set(k, v) { setValues(s => ({ ...s, [k]: v })); }

  async function save() {
    setSaving(true); setStatus('');
    try {
      const provider = values.email_provider;
      const keysToSave = ['email_provider', 'email_from_name', 'email_from_address', ...FIELDS_BY_PROVIDER[provider]];
      const payload = {};
      keysToSave.forEach(k => { payload[k] = values[k] ?? ''; });
      const res = await fetch(`${api}/api/v1/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus('Saved.');
    } catch (e) { setStatus('Save failed: ' + e.message); }
    finally { setSaving(false); }
  }

  async function sendTest() {
    setStatus('Sending test…');
    const res = await fetch(`${api}/api/v1/email/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ to: testTo })
    });
    const data = await res.json();
    setStatus(data.success ? 'Test email sent.' : 'Test failed: ' + (data.error || 'unknown'));
  }

  const providerFields = FIELDS_BY_PROVIDER[values.email_provider] || [];

  return (
    <div className="card">
      <div className="card-header"><h3>Email</h3></div>
      <div className="card-body">
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>
          Secret fields (passwords and API keys) are masked after saving. Leave them as <code>****</code> to keep the stored value.
        </p>

        <div className="form-group">
          <label>Provider</label>
          <select className="form-control" value={values.email_provider} onChange={e => set('email_provider', e.target.value)}>
            <option value="smtp">SMTP</option>
            <option value="sendgrid">SendGrid</option>
            <option value="resend">Resend</option>
          </select>
        </div>

        <div className="form-group">
          <label>From name</label>
          <input className="form-control" value={values.email_from_name || ''} onChange={e => set('email_from_name', e.target.value)} />
        </div>

        <div className="form-group">
          <label>From address</label>
          <input className="form-control" value={values.email_from_address || ''} onChange={e => set('email_from_address', e.target.value)} />
        </div>

        {providerFields.map(f => (
          <div key={f} className="form-group">
            <label>{LABELS[f]}</label>
            <input
              className="form-control"
              type={/pass|key/i.test(f) ? 'password' : 'text'}
              value={values[f] || ''}
              onChange={e => set(f, e.target.value)}
            />
          </div>
        ))}

        <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>

        <hr style={{ margin: '24px 0' }}/>

        <h4 style={{ marginTop: 0 }}>Send test email</h4>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="form-control" placeholder="recipient@example.com" value={testTo} onChange={e => setTestTo(e.target.value)} />
          <button className="btn btn-secondary" onClick={sendTest} disabled={!testTo}>Send test</button>
        </div>

        {status && <div style={{ marginTop: 12, fontSize: 13 }}>{status}</div>}
      </div>
    </div>
  );
}
