'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { RefreshCw, Clock, AlertTriangle } from 'lucide-react';

export default function RenewalsPage() {
  const router = useRouter();
  const [renewals, setRenewals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet('/reports/renewals').then(setRenewals).catch(err => toast.error(err.message)).finally(() => setLoading(false));
  }, []);

  const createRenewal = async (docId) => {
    try {
      const renewal = await apiPost(`/documents/${docId}/renew`);
      toast.success('Renewal created!');
      router.push(`/documents/${renewal.id}`);
    } catch (err) { toast.error(err.message); }
  };

  const getDaysUntil = (date) => {
    if (!date) return null;
    const d = Math.ceil((new Date(date) - new Date()) / (1000 * 60 * 60 * 24));
    return d;
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Renewals</h2><p className="subtitle">Track and create renewal quotations</p></div>
      </div>
      <div className="page-body">
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Doc #</th><th>Customer</th><th>Total (AED)</th><th>Valid Until</th><th>Days Left</th><th>Salesperson</th><th>Actions</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7}><div className="loading-state"><div className="spinner" /></div></td></tr>
                ) : renewals.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><h3>No renewals due</h3><p>Quotations nearing expiry will appear here</p></div></td></tr>
                ) : renewals.map(d => {
                  const days = getDaysUntil(d.validity_date);
                  return (
                    <tr key={d.id}>
                      <td style={{ fontWeight: 600, color: '#1a56db', cursor: 'pointer' }} onClick={() => router.push(`/documents/${d.id}`)}>{d.document_number}</td>
                      <td>{d.company_name}</td>
                      <td style={{ fontWeight: 600 }}>{Number(d.grand_total).toFixed(2)}</td>
                      <td>{d.validity_date ? new Date(d.validity_date).toLocaleDateString('en-GB') : '-'}</td>
                      <td>
                        {days !== null && (
                          <span style={{ color: days <= 7 ? '#ef4444' : days <= 30 ? '#f59e0b' : '#10b981', fontWeight: 600 }}>
                            {days <= 0 ? 'Expired' : `${days} days`}
                          </span>
                        )}
                      </td>
                      <td>{d.salesperson_name}</td>
                      <td>
                        <button className="btn btn-primary btn-sm" onClick={() => createRenewal(d.id)}>
                          <RefreshCw size={14} /> Renew
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
