'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiGet, getUser } from '@/lib/api';
import Link from 'next/link';
import {
  FileText, Users, Package, Zap, FileCheck, RefreshCw,
  CheckCircle, AlertTriangle, TrendingUp, Clock
} from 'lucide-react';

export default function Dashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUserLocal] = useState(null);

  useEffect(() => {
    const u = getUser();
    if (!u) { router.push('/login'); return; }
    setUserLocal(u);
    apiGet('/reports/summary')
      .then(setSummary)
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (!user) return null;

  const docStats = summary?.documents || [];
  const getDocCount = (type) => {
    const d = docStats.find(s => s.type === type);
    return d ? parseInt(d.count) : 0;
  };
  const getDocTotal = (type) => {
    const d = docStats.find(s => s.type === type);
    return d ? parseFloat(d.total || 0).toFixed(0) : '0';
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Welcome back, {user?.name?.split(' ')[0]} 👋</h2>
          <p className="subtitle">Here's what's happening with your sales pipeline</p>
        </div>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon blue"><FileText size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : getDocCount('quotation')}</div>
              <div className="stat-label">Quotations</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><FileCheck size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : getDocCount('proposal')}</div>
              <div className="stat-label">Proposals</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon amber"><AlertTriangle size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : summary?.pending_approvals || 0}</div>
              <div className="stat-label">Pending Approvals</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon cyan"><RefreshCw size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : summary?.renewals_due_30_days || 0}</div>
              <div className="stat-label">Renewals Due (30d)</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue"><Users size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : summary?.total_customers || 0}</div>
              <div className="stat-label">Customers</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><Package size={24} /></div>
            <div>
              <div className="stat-value">{loading ? '-' : summary?.active_products || 0}</div>
              <div className="stat-label">Active Products</div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h3>⚡ Quick Actions</h3>
          </div>
          <div className="card-body">
            <div className="quick-actions">
              <button className="quick-action-btn" onClick={() => router.push('/quotes/new')}>
                <div className="icon" style={{ background: '#eff6ff', color: '#1a56db' }}><Zap size={24} /></div>
                <span className="label">New Quick Quote</span>
              </button>
              <button className="quick-action-btn" onClick={() => router.push('/proposals/new')}>
                <div className="icon" style={{ background: '#ecfdf5', color: '#10b981' }}><FileCheck size={24} /></div>
                <span className="label">New Proposal</span>
              </button>
              <button className="quick-action-btn" onClick={() => router.push('/renewals')}>
                <div className="icon" style={{ background: '#ecfeff', color: '#06b6d4' }}><RefreshCw size={24} /></div>
                <span className="label">Renewal Quote</span>
              </button>
              <button className="quick-action-btn" onClick={() => router.push('/customers')}>
                <div className="icon" style={{ background: '#fef3c7', color: '#f59e0b' }}><Users size={24} /></div>
                <span className="label">Add Customer</span>
              </button>
              <button className="quick-action-btn" onClick={() => router.push('/products')}>
                <div className="icon" style={{ background: '#ede9fe', color: '#7c3aed' }}><Package size={24} /></div>
                <span className="label">Product Catalog</span>
              </button>
              <button className="quick-action-btn" onClick={() => router.push('/approvals')}>
                <div className="icon" style={{ background: '#fef2f2', color: '#ef4444' }}><CheckCircle size={24} /></div>
                <span className="label">Approvals</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
