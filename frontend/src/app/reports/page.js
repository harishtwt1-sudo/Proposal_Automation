'use client';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import toast from 'react-hot-toast';
import { BarChart3, TrendingUp, FileText } from 'lucide-react';

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiGet('/reports/summary'), apiGet('/reports/revenue')])
      .then(([s, r]) => { setSummary(s); setRevenue(r); })
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-body"><div className="loading-state"><div className="spinner" /><span>Loading reports...</span></div></div>;

  return (
    <>
      <div className="page-header">
        <div><h2>Reports</h2><p className="subtitle">Business analytics and insights</p></div>
      </div>
      <div className="page-body">
        {/* Summary Stats */}
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          {(summary?.documents || []).map(d => (
            <div key={d.type} className="stat-card">
              <div className="stat-icon blue"><FileText size={24} /></div>
              <div>
                <div className="stat-value">{d.count}</div>
                <div className="stat-label" style={{ textTransform: 'capitalize' }}>{d.type}s</div>
                <div style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>AED {Number(d.total || 0).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Revenue by Salesperson */}
          <div className="card">
            <div className="card-header"><h3>Revenue by Salesperson</h3></div>
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Salesperson</th><th>Docs</th><th>Total (AED)</th></tr></thead>
                <tbody>
                  {(revenue?.by_salesperson || []).map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 500 }}>{r.salesperson || 'Unknown'}</td>
                      <td>{r.count}</td>
                      <td style={{ fontWeight: 600 }}>{Number(r.total || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!revenue?.by_salesperson || revenue.by_salesperson.length === 0) && (
                    <tr><td colSpan={3} style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>No data yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Revenue by Category */}
          <div className="card">
            <div className="card-header"><h3>Revenue by Category</h3></div>
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Category</th><th>Docs</th><th>Total (AED)</th></tr></thead>
                <tbody>
                  {(revenue?.by_category || []).map((r, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 500 }}>{r.category || 'Uncategorized'}</td>
                      <td>{r.doc_count}</td>
                      <td style={{ fontWeight: 600 }}>{Number(r.total || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!revenue?.by_category || revenue.by_category.length === 0) && (
                    <tr><td colSpan={3} style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>No data yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
