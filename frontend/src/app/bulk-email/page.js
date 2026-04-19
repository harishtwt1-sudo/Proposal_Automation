'use client';
import { useState, useEffect, useMemo } from 'react';
import { apiGet, apiPost } from '@/lib/api';
import toast from 'react-hot-toast';
import { Users, Mail, Send, CheckCircle, ChevronRight, ChevronLeft, Search } from 'lucide-react';
import dynamic from 'next/dynamic';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });
import 'react-quill-new/dist/quill.snow.css';

export default function BulkEmailPage() {
  const [step, setStep] = useState(1);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('<p>Dear {{company}},</p><p><br></p><p>Best regards,</p>');
  
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    apiGet('/customers?limit=1000') // Adjust as needed to get all targetable customers
      .then(res => setCustomers(res.data || []))
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c => 
      c.email && c.email.length > 0 &&
      (c.company_name.toLowerCase().includes(search.toLowerCase()) || 
       c.email.toLowerCase().includes(search.toLowerCase()))
    );
  }, [customers, search]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(new Set(filteredCustomers.map(c => c.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelect = (id) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const handleSend = async () => {
    if (selectedIds.size === 0) return toast.error('Please select at least one customer');
    if (!subject.trim()) return toast.error('Subject is required');
    if (!body.trim() || body === '<p><br></p>') return toast.error('Body is required');

    setSending(true);
    try {
      const res = await apiPost('/email/bulk', {
        customerIds: Array.from(selectedIds),
        subject,
        body
      });
      setResult(res);
      setStep(4);
      toast.success('Bulk email campaign completed');
    } catch (err) {
      toast.error(err.message || 'Failed to send bulk emails');
    } finally {
      setSending(false);
    }
  };

  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      ['link', 'clean']
    ]
  };

  const currentCustomersCount = selectedIds.size;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Bulk Email Campaign</h2>
          <p className="subtitle">Send personalized emails to multiple customers quickly</p>
        </div>
      </div>

      <div className="page-body">
        {/* Wizard Progress */}
        <div className="card" style={{ marginBottom: 24, padding: '24px 32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
            <div style={{ position: 'absolute', top: 12, left: 24, right: 24, height: 2, background: '#f1f5f9', zIndex: 0 }} />
            
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1, gap: 12 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: step >= 1 ? '#7c3aed' : '#e2e8f0', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>1</div>
              <span style={{ fontSize: 13, fontWeight: step >= 1 ? 600 : 400, color: step >= 1 ? '#1e293b' : '#94a3b8' }}>Select Recipients</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1, gap: 12 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: step >= 2 ? '#7c3aed' : '#e2e8f0', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>2</div>
              <span style={{ fontSize: 13, fontWeight: step >= 2 ? 600 : 400, color: step >= 2 ? '#1e293b' : '#94a3b8' }}>Compose Content</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1, gap: 12 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: step >= 3 ? '#7c3aed' : '#e2e8f0', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>3</div>
              <span style={{ fontSize: 13, fontWeight: step >= 3 ? 600 : 400, color: step >= 3 ? '#1e293b' : '#94a3b8' }}>Review & Send</span>
            </div>
          </div>
        </div>

        {/* Step 1: Customers */}
        {step === 1 && (
          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Users size={20} color="#7c3aed" />
                <h3 style={{ margin: 0 }}>Select Recipients</h3>
              </div>
              <span className="badge" style={{ background: '#f1f5f9', color: '#64748b' }}>{selectedIds.size} Selected</span>
            </div>
            <div className="card-body">
              <div className="search-bar" style={{ marginBottom: 16 }}>
                <Search size={18} color="#94a3b8" />
                <input placeholder="Search customers..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="table-wrapper" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>
                        <input type="checkbox" onChange={handleSelectAll} checked={filteredCustomers.length > 0 && selectedIds.size === filteredCustomers.length} />
                      </th>
                      <th>Company Name</th>
                      <th>Email</th>
                      <th>Contact Person</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={4}><div className="loading-state"><div className="spinner" /></div></td></tr>
                    ) : filteredCustomers.length === 0 ? (
                      <tr><td colSpan={4}><div className="empty-state"><p>No customers with emails found</p></div></td></tr>
                    ) : (
                      filteredCustomers.map(c => (
                        <tr key={c.id} onClick={() => handleSelect(c.id)} style={{ cursor: 'pointer', background: selectedIds.has(c.id) ? '#f8fafc' : 'transparent' }}>
                          <td>
                            <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => handleSelect(c.id)} onClick={e => e.stopPropagation()} />
                          </td>
                          <td style={{ fontWeight: 500, color: selectedIds.has(c.id) ? '#7c3aed' : 'inherit' }}>{c.company_name}</td>
                          <td>{c.email}</td>
                          <td>{c.contact_person || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => setStep(2)} disabled={selectedIds.size === 0}>
                Next: Compose Email <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Compose */}
        {step === 2 && (
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Mail size={20} color="#7c3aed" />
              <h3 style={{ margin: 0 }}>Compose Content</h3>
            </div>
            <div className="card-body">
              <div className="alert alert-info" style={{ marginBottom: 24, fontSize: 13 }}>
                <strong>Tip:</strong> Use merge tags to personalize your emails. Available tags: <code className="badge" style={{background: '#fff', border: '1px solid #e2e8f0'}}>{"{{company}}"}</code>
              </div>

              <div className="form-group">
                <label>Subject *</label>
                <input className="form-control" value={subject} onChange={e => setSubject(e.target.value)} placeholder="E.g., Payment Reminder for {{company}}" />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Email Body *</label>
                <div style={{ background: '#fff', borderRadius: 8 }}>
                  <ReactQuill theme="snow" value={body} onChange={setBody} modules={quillModules} style={{ height: 300, paddingBottom: 42 }} />
                </div>
              </div>
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setStep(1)}>
                <ChevronLeft size={16} /> Back
              </button>
              <button className="btn btn-primary" onClick={() => setStep(3)} disabled={!subject || !body || body === '<p><br></p>'}>
                Next: Review & Send <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && (
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Send size={20} color="#7c3aed" />
              <h3 style={{ margin: 0 }}>Review & Campaign Launch</h3>
            </div>
            <div className="card-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 32 }}>
                
                {/* Preview */}
                <div>
                  <h4 style={{ margin: '0 0 16px 0', fontSize: 14, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Email Preview</h4>
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, background: '#f8fafc' }}>
                    <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 4 }}>Subject</div>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>{subject.replace(/\{\{company\}\}/g, '[Destination Company]')}</div>
                    </div>
                    <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>Message Body</div>
                    <div 
                      style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0', minHeight: 150 }}
                      dangerouslySetInnerHTML={{ __html: body.replace(/\{\{company\}\}/g, '[Destination Company]') }}
                    />
                  </div>
                </div>

                {/* Summary */}
                <div>
                  <h4 style={{ margin: '0 0 16px 0', fontSize: 14, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Campaign Summary</h4>
                  <div style={{ background: '#f8fafc', borderRadius: 12, padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{ color: '#64748b' }}>Recipients</span>
                      <strong style={{ fontSize: 16 }}>{currentCustomersCount}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{ color: '#64748b' }}>Merge Tags</span>
                      <strong>{subject.includes('{{company}}') || body.includes('{{company}}') ? 'Yes' : 'No'}</strong>
                    </div>
                  </div>

                  <div className="alert" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', marginTop: 24, padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <CheckCircle color="#22c55e" size={20} style={{ flexShrink: 0 }} />
                      <div style={{ fontSize: 13, color: '#166534' }}>
                        <strong>Ready to Send!</strong>
                        <p style={{ margin: '4px 0 0 0' }}>Your campaign is configured correctly and ready to be dispatched.</p>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn btn-secondary" onClick={() => setStep(2)} disabled={sending}>
                <ChevronLeft size={16} /> Back
              </button>
              <button className="btn btn-primary" onClick={handleSend} disabled={sending} style={{ minWidth: 160 }}>
                {sending ? (
                   <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                     <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Sending...
                   </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Send size={16} /> Send {currentCustomersCount} Emails
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Results */}
        {step === 4 && result && (
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <CheckCircle size={20} color="#22c55e" />
              <h3 style={{ margin: 0 }}>Campaign Completed</h3>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: 24, marginBottom: 32 }}>
                <div style={{ flex: 1, background: '#f8fafc', padding: 24, borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: 36, fontWeight: 700, color: '#7c3aed' }}>{result.sent + result.failed}</div>
                  <div style={{ color: '#64748b', fontSize: 13, fontWeight: 600, textTransform: 'uppercase' }}>Processed</div>
                </div>
                <div style={{ flex: 1, background: '#f0fdf4', padding: 24, borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: 36, fontWeight: 700, color: '#22c55e' }}>{result.sent}</div>
                  <div style={{ color: '#166534', fontSize: 13, fontWeight: 600, textTransform: 'uppercase' }}>Sent Successfully</div>
                </div>
                <div style={{ flex: 1, background: '#fef2f2', padding: 24, borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: 36, fontWeight: 700, color: '#ef4444' }}>{result.failed}</div>
                  <div style={{ color: '#991b1b', fontSize: 13, fontWeight: 600, textTransform: 'uppercase' }}>Failed</div>
                </div>
              </div>

              {result.errors && result.errors.length > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 16px 0', fontSize: 14, color: '#64748b' }}>Error Details</h4>
                  <div className="table-wrapper">
                    <table>
                      <thead><tr><th>Company</th><th>Error Detail</th></tr></thead>
                      <tbody>
                        {result.errors.map((e, idx) => (
                          <tr key={idx}>
                            <td style={{ fontWeight: 500 }}>{e.company}</td>
                            <td style={{ color: '#ef4444' }}>{e.error}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => { setStep(1); setSelectedIds(new Set()); setResult(null); }}>
                Start New Campaign
              </button>
            </div>
          </div>
        )}

      </div>
    </>
  );
}
