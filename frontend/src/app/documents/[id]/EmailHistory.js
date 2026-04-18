'use client';
import { useEffect, useState } from 'react';

export default function EmailHistory({ documentId, refreshKey }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/email/documents/${documentId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!cancelled) setRows(Array.isArray(data) ? data : []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (documentId) load();
    return () => { cancelled = true; };
  }, [documentId, refreshKey]);

  if (!documentId) return null;
  return (
    <section style={{ marginTop: 24 }}>
      <h3>Email history</h3>
      {loading && <div>Loading…</div>}
      {!loading && rows.length === 0 && <div>No emails sent yet.</div>}
      {rows.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="left">When</th>
              <th align="left">To</th>
              <th align="left">Subject</th>
              <th align="left">Status</th>
              <th align="left">Error</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.to_address}</td>
                <td>{r.subject}</td>
                <td style={{ color: r.status === 'sent' ? 'green' : 'red' }}>{r.status}</td>
                <td>{r.error_message || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
