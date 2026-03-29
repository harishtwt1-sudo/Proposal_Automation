'use client';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import Link from 'next/link';
import { Search, FileText, Filter } from 'lucide-react';

export default function DocumentsPage() {
  const [docs, setDocs] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiGet(`/documents?search=${search}&type=${typeFilter}&status=${statusFilter}&limit=100`)
      .then(d => setDocs(d.data || []))
      .finally(() => setLoading(false));
  }, [search, typeFilter, statusFilter]);

  return (
    <>
      <div className="page-header">
        <div><h2>Documents</h2><p className="subtitle">All quotations, proposals, and renewals</p></div>
      </div>
      <div className="page-body">
        <div className="toolbar">
          <div className="toolbar-left">
            <div className="search-bar" style={{ maxWidth: 300, flex: 1 }}>
              <Search size={18} color="#94a3b8" />
              <input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="form-control" style={{ maxWidth: 160 }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
              <option value="">All Types</option>
              <option value="quotation">Quotations</option>
              <option value="proposal">Proposals</option>
              <option value="renewal">Renewals</option>
            </select>
            <select className="form-control" style={{ maxWidth: 180 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="draft">Draft</option>
              <option value="approval_required">Approval Required</option>
              <option value="approved">Approved</option>
              <option value="sent">Sent</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Doc #</th><th>Type</th><th>Customer</th><th>Total (AED)</th><th>Date</th><th>Status</th><th>Salesperson</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7}><div className="loading-state"><div className="spinner" /></div></td></tr>
                ) : docs.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><h3>No documents found</h3></div></td></tr>
                ) : docs.map(d => (
                  <tr key={d.id} style={{ cursor: 'pointer' }} onClick={() => window.location.href = `/documents/${d.id}`}>
                    <td style={{ fontWeight: 600, color: '#1a56db' }}>{d.document_number}</td>
                    <td><span style={{ textTransform: 'capitalize' }}>{d.type}</span></td>
                    <td>{d.company_name}</td>
                    <td style={{ fontWeight: 600 }}>{Number(d.grand_total).toFixed(2)}</td>
                    <td>{d.document_date ? new Date(d.document_date).toLocaleDateString('en-GB') : '-'}</td>
                    <td><span className={`badge badge-${d.status}`}>{d.status?.replace('_', ' ')}</span></td>
                    <td>{d.salesperson_name}</td>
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
