'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { CheckCircle, XCircle } from 'lucide-react';

export default function ApprovalsPage() {
  const router = useRouter();
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiGet('/approvals').then(setApprovals).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleAction = async (docId, action) => {
    const comment = action === 'reject' ? prompt('Rejection reason:') : '';
    if (action === 'reject' && comment === null) return;
    try {
      await apiPost(`/approvals/${docId}/${action}`, { comment });
      toast.success(action === 'approve' ? 'Approved!' : 'Rejected');
      load();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Approvals</h2><p className="subtitle">Review documents requiring approval</p></div>
      </div>
      <div className="page-body">
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Doc #</th><th>Type</th><th>Customer</th><th>Total (AED)</th><th>Salesperson</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7}><div className="loading-state"><div className="spinner" /></div></td></tr>
                ) : approvals.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><h3>No pending approvals</h3><p>Documents requiring approval will appear here</p></div></td></tr>
                ) : approvals.map(d => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600, color: '#1a56db', cursor: 'pointer' }} onClick={() => router.push(`/documents/${d.id}`)}>{d.document_number}</td>
                    <td style={{ textTransform: 'capitalize' }}>{d.type}</td>
                    <td>{d.company_name}</td>
                    <td style={{ fontWeight: 600 }}>{Number(d.grand_total).toFixed(2)}</td>
                    <td>{d.salesperson_name}</td>
                    <td>{d.document_date ? new Date(d.document_date).toLocaleDateString('en-GB') : '-'}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-success btn-sm" onClick={() => handleAction(d.id, 'approve')}><CheckCircle size={14} /> Approve</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleAction(d.id, 'reject')}><XCircle size={14} /> Reject</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
