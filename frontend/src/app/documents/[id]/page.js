'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import toast from 'react-hot-toast';
import { Download, Send, RefreshCw, Edit2, ArrowLeft, Save, X, Plus, Trash2, Eye, Code, Search, Mail } from 'lucide-react';
import dynamic from 'next/dynamic';
import 'react-quill-new/dist/quill.snow.css';
import SendEmailModal from './SendEmailModal';
import EmailHistory from './EmailHistory';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });

const quillModules = {
  toolbar: [
    [{ 'header': [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    ['link', 'image'],
    ['clean']
  ],
};

const PLACEHOLDERS = [
  { key: 'company_name', label: 'Company Name' },
  { key: 'contact_person', label: 'Contact Person' },
  { key: 'customer_email', label: 'Email' },
  { key: 'customer_mobile', label: 'Mobile' },
  { key: 'document_number', label: 'Doc Number' },
  { key: 'document_date', label: 'Date' },
  { key: 'grand_total', label: 'Grand Total' },
  { key: 'subtotal', label: 'Subtotal' },
  { key: 'vat_total', label: 'VAT Total' },
  { key: 'validity_date', label: 'Valid Until' },
  { key: 'prepared_by', label: 'Prepared By' },
  { key: 'year', label: 'Year' },
  { key: 'today', label: 'Today' },
];

function PlaceholderBar({ onInsert }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)} style={{ fontSize: 11, gap: 4, color: '#6366f1' }}>
        <Code size={12} /> Placeholder
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, zIndex: 100, background: '#fff',
          border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 25px rgba(0,0,0,0.12)',
          padding: 10, minWidth: 220, display: 'flex', flexWrap: 'wrap', gap: 4
        }}>
          {PLACEHOLDERS.map(p => (
            <button key={p.key} type="button" onClick={() => { onInsert(`{{${p.key}}}`); setOpen(false); }}
              style={{
                padding: '2px 6px', fontSize: 10, borderRadius: 3, border: '1px solid #e0e7ff',
                background: '#eef2ff', color: '#4338ca', cursor: 'pointer', fontFamily: 'monospace'
              }}>
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function replacePlaceholders(text, data) {
  if (!text) return '';
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => data[key] ?? match);
}

export default function DocumentViewPage() {
  const { id } = useParams();
  const router = useRouter();
  const [doc, setDoc] = useState(null);
  const [products, setProducts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [settings, setSettings] = useState({});
  const [prodSearch, setProdSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [genPdf, setGenPdf] = useState(false);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState('details');

  // Edit state
  const [editSections, setEditSections] = useState([]);
  const [editTerms, setEditTerms] = useState('');
  const [editPayTerms, setEditPayTerms] = useState('');
  const [editPreparedBy, setEditPreparedBy] = useState('');
  const [editReference, setEditReference] = useState('');
  const [customHeading, setCustomHeading] = useState('');
  const [editItems, setEditItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailRefreshKey, setEmailRefreshKey] = useState(0);

  const sectionRefs = useRef({});
  const previewRef = useRef(null);

  useEffect(() => {
    Promise.all([
      apiGet(`/documents/${id}`),
      apiGet('/products?limit=200&active=true'),
      apiGet('/settings'),
      apiGet('/employees')
    ]).then(([d, p, s, e]) => {
      setDoc(d);
      setProducts(p.data || []);
      setSettings(s || {});
      setEmployees(e || []);
      const secs = Array.isArray(d.sections) ? d.sections : (typeof d.sections === 'string' ? JSON.parse(d.sections || '[]') : []);
      setEditSections(secs);
      setEditTerms(d.terms || '');
      setEditPayTerms(d.payment_terms || '');
      setEditPreparedBy(d.prepared_by || '');
      setEditReference(d.reference_number || '');
      setEditItems(d.items || []);
      
      // Extract custom heading from notes if stored as JSON
      let heading = d.type === 'quotation' ? 'QUOTATION' : d.type === 'proposal' ? 'PROPOSAL' : 'RENEWAL';
      if (d.notes) {
        try { const parsed = JSON.parse(d.notes); if (parsed.heading) heading = parsed.heading; }
        catch(e) { /* ignore */ }
      }
      setCustomHeading(heading);
    })
    .catch(err => toast.error(err.message))
    .finally(() => setLoading(false));
  }, [id]);

  const calcTotal = useCallback((items) => {
    let sub = 0, vat = 0, renewal = 0;
    items.forEach(i => {
      const b = i.quantity * i.unit_price * (1 - (i.discount_pct || 0) / 100);
      sub += b; vat += b * (i.vat_rate || 5) / 100;
      renewal += (i.renewal_price || 0) * i.quantity;
    });
    return {
      subtotal: sub.toFixed(2), vat_total: vat.toFixed(2),
      grand_total: (sub + vat).toFixed(2), renewal_total: renewal.toFixed(2)
    };
  }, []);

  const buildPlaceholders = () => {
    if (!doc) return {};
    const today = new Date();
    // use editItems if editing, otherwise doc.items
    const activeItems = editing ? editItems : (doc.items || []);
    const totals = calcTotal(activeItems);

    return {
      company_name: doc.company_name || '',
      contact_person: doc.contact_person || '',
      customer_email: doc.customer_email || '',
      customer_mobile: doc.customer_mobile || '',
      customer_address: doc.customer_address || '',
      emirate: doc.emirate || '',
      vat_trn: doc.vat_trn || '',
      document_number: doc.document_number || '',
      document_date: doc.document_date ? new Date(doc.document_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '',
      validity_date: doc.validity_date ? new Date(doc.validity_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '',
      prepared_by: editPreparedBy || doc.prepared_by || '',
      salesperson_name: doc.salesperson_name || '',
      reference_number: editReference || doc.reference_number || '',
      subtotal: totals.subtotal,
      vat_total: totals.vat_total,
      grand_total: totals.grand_total,
      renewal_total: totals.renewal_total,
      items_count: String(activeItems.length),
      today: today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      year: String(today.getFullYear()),
    };
  };

  const handleSave = async () => {
    setSaving(true);
    const pd = {
      status: doc.status, terms: editTerms, payment_terms: editPayTerms,
      prepared_by: editPreparedBy, reference_number: editReference,
      sections: editSections, items: editItems,
      notes: JSON.stringify({ heading: customHeading }) // Save heading in notes JSON
    };
    try {
      await apiPut(`/documents/${id}`, pd);
      const updated = await apiGet(`/documents/${id}`);
      setDoc(updated);
      setEditing(false);
      toast.success('Document updated');
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const generatePdf = async () => {
    if (editing) await handleSave();
    // Switch to preview view briefly to ensure React renders the HTML into the ref
    if (view !== 'preview') {
        setView('preview');
        setTimeout(() => triggerPdfGeneration(), 300);
        return;
    }
    triggerPdfGeneration();
  };

  const triggerPdfGeneration = async () => {
    setGenPdf(true);
    try {
      const htmlBody = previewRef.current?.outerHTML;
      if (!htmlBody) throw new Error("Could not capture preview HTML");

      const result = await apiPost(`/documents/${id}/generate-pdf`, { htmlBody });
      toast.success('PDF generated!');
      window.open(`http://localhost:5000${result.url.startsWith('/') ? '' : '/'}${result.url}`, '_blank');
      
      const updated = await apiGet(`/documents/${id}`);
      setDoc(updated);
    } catch (err) { toast.error(err.message); }
    finally { setGenPdf(false); }
  };

  const markSent = async () => {
    try { await apiPost(`/documents/${id}/send`); toast.success('Marked as sent'); const u = await apiGet(`/documents/${id}`); setDoc(u); }
    catch (err) { toast.error(err.message); }
  };

  const createRenewal = async () => {
    try { const r = await apiPost(`/documents/${id}/renew`); toast.success('Renewal created!'); router.push(`/documents/${r.id}`); }
    catch (err) { toast.error(err.message); }
  };

  const updateStatus = async (status) => {
    try { await apiPut(`/documents/${id}`, { status }); toast.success(`Status: ${status}`); const u = await apiGet(`/documents/${id}`); setDoc(u); }
    catch (err) { toast.error(err.message); }
  };

  // Sections
  const addSection = () => setEditSections([...editSections, { title: '', content: '' }]);
  const removeSection = (idx) => setEditSections(editSections.filter((_, i) => i !== idx));
  const updateSection = (idx, field, val) => { const s = [...editSections]; s[idx] = { ...s[idx], [field]: val }; setEditSections(s); };

  const insertPlaceholderAtCursor = (idx, text) => {
    const quill = sectionRefs.current[idx]?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      const cursorPosition = range ? range.index : quill.getLength();
      quill.insertText(cursorPosition, text);
      quill.setSelection(cursorPosition + text.length);
    } else {
      updateSection(idx, 'content', editSections[idx].content + text);
    }
  };

  // Items
  const addProduct = (p) => {
    setEditItems([...editItems, {
      product_id: p.id, product_name: p.name, product_code: p.product_code,
      description: p.description || p.name, quantity: 1, unit_price: parseFloat(p.default_price) || 0,
      discount_pct: 0, vat_rate: parseFloat(p.vat_rate) || 5, renewal_price: parseFloat(p.renewal_price) || 0,
    }]);
    toast.success('Added');
  };
  const updateItem = (idx, field, value) => { const n = [...editItems]; n[idx] = { ...n[idx], [field]: value }; setEditItems(n); };
  const removeItem = (idx) => setEditItems(editItems.filter((_, i) => i !== idx));

  if (loading) return <div className="page-body"><div className="loading-state"><div className="spinner" /><span>Loading document...</span></div></div>;
  if (!doc) return <div className="page-body"><div className="empty-state"><h3>Document not found</h3></div></div>;

  const typeLabel = doc.type === 'quotation' ? 'Quotation' : doc.type === 'proposal' ? 'Proposal' : 'Renewal';
  const ph = buildPlaceholders();
  
  // Split items for preview
  const activeItems = editing ? editItems : (doc.items || []);
  const standardItems = activeItems; // Current display treats all as standard but marks renewal prices
  const renewalItems = activeItems.filter(i => i.renewal_price && i.renewal_price > 0);

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => router.back()}><ArrowLeft size={20} /></button>
          <div>
            <h2>{doc.document_number}</h2>
            <p className="subtitle">{typeLabel} • <span className={`badge badge-${doc.status}`}>{doc.status?.replace('_', ' ')}</span></p>
          </div>
        </div>
        <div className="btn-group">
          {!editing ? (
            <button className="btn btn-secondary" onClick={() => { setView('details'); setEditing(true); }}><Edit2 size={16} /> Edit Content</button>
          ) : (
            <>
              <button className="btn btn-ghost" onClick={() => { 
                setEditing(false); 
                setEditSections(Array.isArray(doc.sections) ? doc.sections : []); 
                setEditTerms(doc.terms || ''); 
                setEditPayTerms(doc.payment_terms || '');
                setEditItems(doc.items || []);
                setEditPreparedBy(doc.prepared_by || '');
                setEditReference(doc.reference_number || '');
              }}><X size={16} /> Cancel</button>
              <button className="btn btn-success" onClick={handleSave} disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save'}</button>
            </>
          )}
          <button className="btn btn-primary" onClick={generatePdf} disabled={genPdf}>
            <Download size={16} /> {genPdf ? 'Generating...' : 'Generate PDF'}
          </button>
          <button className="btn btn-secondary" onClick={() => setEmailOpen(true)}><Mail size={16} /> Send Email</button>
          {doc.status !== 'sent' && <button className="btn btn-success" onClick={markSent}><Send size={16} /> Mark Sent</button>}
          {['sent', 'won', 'approved'].includes(doc.status) && (
            <button className="btn btn-secondary" onClick={createRenewal}><RefreshCw size={16} /> Renew</button>
          )}
        </div>
      </div>

      <div className="page-body">
        {/* View Toggle */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 16, background: '#f1f5f9', borderRadius: 8, padding: 3, width: 'fit-content' }}>
          <button onClick={() => setView('details')} style={{
            padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: view === 'details' ? '#fff' : 'transparent', color: view === 'details' ? '#1a56db' : '#64748b',
            boxShadow: view === 'details' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
          }}>{editing ? 'Editor' : 'Details'}</button>
          <button onClick={() => setView('preview')} style={{
            padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: view === 'preview' ? '#fff' : 'transparent', color: view === 'preview' ? '#1a56db' : '#64748b',
            boxShadow: view === 'preview' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
          }}><Eye size={14} style={{ marginRight: 4 }} /> PDF Preview</button>
        </div>

        {view === 'preview' ? (
          /* ═══ PDF PREVIEW ═══ */
          <div style={{ maxWidth: 880, margin: '0 auto' }}>
            {/* The ref allows us to capture exactly this HTML to send to Puppeteer */}
            <div ref={previewRef} style={{ background: '#fff', padding: '10px 5px', minHeight: '800px' }}>
              
              {/* Preview Header Logo (hidden in PDF body via no-print since Puppeteer injects it into margin) */}
              {settings.header_logo && (
                <div className="no-print" style={{ marginBottom: 20, borderBottom: '1px solid #e2e8f0', paddingBottom: 16 }}>
                  <img src={settings.header_logo} alt="Header" style={{ height: 60, objectFit: 'contain' }} />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  {editing ? (
                    <input 
                      value={customHeading}
                      onChange={e => setCustomHeading(e.target.value)}
                      style={{ color: '#1a56db', fontSize: 24, fontWeight: 'bold', border: '1px dashed #ccc', padding: 4, background: 'transparent' }}
                    />
                  ) : (
                    <h2 style={{ color: '#1a56db', fontSize: 24, marginBottom: 2, textTransform: 'uppercase' }}>{customHeading}</h2>
                  )}
                </div>
                <div style={{ background: '#1a56db', color: '#fff', padding: '8px 20px', borderRadius: 6, fontWeight: 700, fontSize: 14 }}>
                  {typeLabel.toUpperCase()}
                </div>
              </div>

              <div style={{ borderTop: '2px solid #1a56db', marginTop: 12, paddingTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
                <div><span style={{ color: '#64748b' }}>Doc No:</span> <strong>{ph.document_number}</strong></div>
                <div><span style={{ color: '#64748b' }}>Date:</span> <strong>{ph.document_date}</strong></div>
                <div><span style={{ color: '#64748b' }}>Valid Until:</span> <strong>{ph.validity_date}</strong></div>
                <div><span style={{ color: '#64748b' }}>Prepared By:</span> <strong>{ph.prepared_by}</strong></div>
              </div>
              
              <div style={{ background: '#f0f7ff', borderRadius: 8, padding: 14, marginTop: 14, border: '1px solid #bfdbfe', pageBreakInside: 'avoid' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1a56db', marginBottom: 3 }}>BILL TO</div>
                <strong style={{ fontSize: 14 }}>{ph.company_name}</strong>
                <div style={{ fontSize: 12, color: '#555', marginTop: 3 }}>{ph.contact_person} {ph.customer_mobile && `| ${ph.customer_mobile}`} {ph.customer_email && `| ${ph.customer_email}`}</div>
                {ph.vat_trn && <div style={{ fontSize: 12, marginTop: 3 }}><strong>TRN:</strong> {ph.vat_trn}</div>}
              </div>

              {/* Sections Preview BEFORE items */}
              {editSections.map((s, idx) => (
                <div key={idx} style={{ marginTop: 24, paddingBottom: 12 }}>
                  <h3 style={{ color: '#1a56db', marginBottom: 8, fontSize: 15, pageBreakAfter: 'avoid' }}>{s.title}</h3>
                  <div className="quill-content" style={{ color: '#333', fontSize: 13, lineHeight: 1.7 }}
                       dangerouslySetInnerHTML={{ __html: replacePlaceholders(s.content, ph) }} />
                </div>
              ))}

              {/* Initial Items Preview */}
              {standardItems.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ color: '#1a56db', marginBottom: 12, fontSize: 15, pageBreakAfter: 'avoid' }}>Items & Investment</h3>
                  <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                    <thead><tr style={{ background: '#0f172a', color: '#fff' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>#</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Description</th>
                      <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qty</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Unit Price</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total</th>
                    </tr></thead>
                    <tbody>
                      {standardItems.map((item, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? '#fff' : '#f8fafc', pageBreakInside: 'avoid', verticalAlign: 'top' }}>
                          <td style={{ padding: '8px 10px' }}>{idx + 1}</td>
                          <td style={{ padding: '8px 10px' }}>
                            <strong>{item.product_name}</strong>
                            <div style={{ fontSize: 11, color: '#555', marginTop: 4, whiteSpace: 'pre-wrap' }}>{item.description}</div>
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>{item.quantity}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right' }}>{Number(item.unit_price).toFixed(2)}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600 }}>{Number((item.quantity * item.unit_price) * (1 - (item.discount_pct || 0)/100)).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, pageBreakInside: 'avoid' }}>
                    <div style={{ minWidth: 200 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}><span>Subtotal:</span><span>AED {ph.subtotal}</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}><span>VAT (5%):</span><span>AED {ph.vat_total}</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #1a56db', paddingTop: 6, fontSize: 16, fontWeight: 700, color: '#1a56db' }}><span>TOTAL INVESTMENT:</span><span>AED {ph.grand_total}</span></div>
                    </div>
                  </div>
                </div>
              )}

              {/* Renewal Items Preview */}
              {renewalItems.length > 0 && (
                <div style={{ marginTop: 32 }}>
                  <h3 style={{ color: '#06b6d4', marginBottom: 12, fontSize: 15, pageBreakAfter: 'avoid' }}>Annual Renewals & Subscriptions</h3>
                  <p style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>The following items represent recurring annual charges commencing after the first year.</p>
                  <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                    <thead><tr style={{ background: '#f8fafc', color: '#0f172a', borderBottom: '2px solid #06b6d4' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>#</th>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Description</th>
                      <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qty</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Renewal Price</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Annual Total</th>
                    </tr></thead>
                    <tbody>
                      {renewalItems.map((item, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', pageBreakInside: 'avoid', verticalAlign: 'top' }}>
                          <td style={{ padding: '8px 10px' }}>{idx + 1}</td>
                          <td style={{ padding: '8px 10px' }}>
                            <strong>{item.product_name}</strong>
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>{item.quantity}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right' }}>{Number(item.renewal_price).toFixed(2)}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600 }}>{Number(item.quantity * item.renewal_price).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, pageBreakInside: 'avoid' }}>
                    <div style={{ minWidth: 200 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #06b6d4', paddingTop: 6, fontSize: 15, fontWeight: 700, color: '#06b6d4' }}><span>RENEWAL TOTAL:</span><span>AED {ph.renewal_total}</span></div>
                    </div>
                  </div>
                </div>
              )}

              {/* Terms Preview */}
              {editTerms && (
                <div style={{ marginTop: 24, pageBreakInside: 'avoid' }}>
                  <h3 style={{ color: '#1a56db', marginBottom: 8, fontSize: 14 }}>Terms & Conditions</h3>
                  <div className="quill-content" style={{ color: '#555', fontSize: 12, lineHeight: 1.6 }}
                       dangerouslySetInnerHTML={{ __html: replacePlaceholders(editTerms, ph).replace(/\n/g, '<br/>') }} />
                </div>
              )}
              {editPayTerms && (
                <div style={{ marginTop: 24, pageBreakInside: 'avoid' }}>
                  <h3 style={{ color: '#1a56db', marginBottom: 8, fontSize: 14 }}>Payment Terms</h3>
                  <div className="quill-content" style={{ color: '#555', fontSize: 12, lineHeight: 1.6 }}
                       dangerouslySetInnerHTML={{ __html: replacePlaceholders(editPayTerms, ph).replace(/\n/g, '<br/>') }} />
                </div>
              )}

              {/* Signature Preview */}
              <div style={{ marginTop: 40, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, pageBreakInside: 'avoid' }}>
                <div>
                  <strong style={{ fontSize: 12 }}>For {settings.company_name || 'Touchworld Technology LLC'}</strong>
                  <div style={{ borderBottom: '1px solid #ccc', height: 50, marginTop: 20 }} />
                  <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Authorized Signature</div>
                </div>
                <div>
                  <strong style={{ fontSize: 12 }}>Customer Acceptance</strong>
                  <div style={{ borderBottom: '1px solid #ccc', height: 50, marginTop: 20 }} />
                  <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Signature & Stamp</div>
                </div>
              </div>

              {/* Preview Footer Logo */}
              {settings.footer_logo && (
                <div className="no-print" style={{ marginTop: 40, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                  <img src={settings.footer_logo} alt="Footer" style={{ height: 40, objectFit: 'contain' }} />
                </div>
              )}

            </div>
          </div>
        ) : (
          /* ═══ DETAILS & EDIT ═══ */
          <>
            {/* Customer + Document Info */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
              <div className="card">
                <div className="card-header"><h3>Customer</h3></div>
                <div className="card-body">
                  <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{doc.company_name}</p>
                  <p style={{ color: '#64748b', fontSize: 14 }}>{doc.contact_person}</p>
                  <p style={{ color: '#64748b', fontSize: 13 }}>{doc.customer_mobile} • {doc.customer_email}</p>
                  <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 8 }}>{doc.customer_address} {doc.emirate} {doc.country}</p>
                  {doc.vat_trn && <p style={{ fontSize: 13 }}>TRN: {doc.vat_trn}</p>}
                </div>
              </div>
              <div className="card">
                <div className="card-header"><h3>Details</h3></div>
                <div className="card-body" style={{ fontSize: 14 }}>
                  {editing ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div className="form-group"><label style={{ fontSize: 12 }}>Prepared By</label>
                        <select className="form-control" value={editPreparedBy} onChange={e => setEditPreparedBy(e.target.value)}>
                          <option value="">Select Employee</option>
                          {employees.map(emp => <option key={emp.id} value={emp.name}>{emp.name}</option>)}
                        </select>
                      </div>
                      <div className="form-group"><label style={{ fontSize: 12 }}>Reference</label><input className="form-control" value={editReference} onChange={e => setEditReference(e.target.value)} /></div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div><span style={{ color: '#64748b' }}>Date:</span> {doc.document_date ? new Date(doc.document_date).toLocaleDateString('en-GB') : '-'}</div>
                      <div><span style={{ color: '#64748b' }}>Valid Until:</span> {doc.validity_date ? new Date(doc.validity_date).toLocaleDateString('en-GB') : '-'}</div>
                      <div><span style={{ color: '#64748b' }}>Prepared By:</span> {doc.prepared_by || '-'}</div>
                      <div><span style={{ color: '#64748b' }}>Salesperson:</span> {doc.salesperson_name}</div>
                      <div><span style={{ color: '#64748b' }}>Ref:</span> {doc.reference_number || '-'}</div>
                      <div><span style={{ color: '#64748b' }}>Template:</span> {doc.template_name || '-'}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header"><h3>Items</h3></div>
              <div className="card-body">
                {editing && (
                  <div className="search-bar" style={{ marginBottom: 16 }}>
                    <Search size={16} color="#94a3b8" />
                    <input placeholder="Search products..." value={prodSearch} onChange={e => setProdSearch(e.target.value)} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, maxHeight: 120, overflowY: 'auto' }}>
                      {products.filter(p => !prodSearch || p.name.toLowerCase().includes(prodSearch.toLowerCase())).slice(0, 10).map(p => (
                        <button key={p.id} className="btn btn-secondary btn-sm" onClick={() => addProduct(p)} style={{ fontSize: 11 }}><Plus size={10} />{p.product_code}</button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="table-wrapper">
                  <table>
                    <thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Price</th><th>Disc%</th><th>VAT%</th><th>Total</th><th>Renewal</th>{editing && <th></th>}</tr></thead>
                    <tbody>
                      {activeItems.map((item, idx) => {
                        const lt = item.quantity * item.unit_price * (1 - (item.discount_pct || 0) / 100);
                        return editing ? (
                          <tr key={idx} style={{ verticalAlign: 'top' }}>
                            <td style={{ paddingTop: 10 }}>{idx + 1}</td>
                            <td style={{ fontSize: 13 }}>
                              <strong>{item.product_name}</strong>
                              <textarea 
                                className="form-control" 
                                style={{ marginTop: 6, minHeight: 50, fontSize: 11, padding: '4px 8px' }}
                                value={item.description || ''}
                                onChange={e => updateItem(idx, 'description', e.target.value)}
                                placeholder="Product description..."
                              />
                            </td>
                            <td><input type="number" style={{ width: 50, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.quantity} min={1} onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} /></td>
                            <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} /></td>
                            <td><input type="number" style={{ width: 50, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.discount_pct} onChange={e => updateItem(idx, 'discount_pct', parseFloat(e.target.value) || 0)} /></td>
                            <td>{item.vat_rate}%</td>
                            <td style={{ fontWeight: 600 }}>{lt.toFixed(2)}</td>
                            <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.renewal_price} onChange={e => updateItem(idx, 'renewal_price', parseFloat(e.target.value) || 0)} /></td>
                            <td><button className="btn btn-ghost btn-sm" onClick={() => removeItem(idx)}><Trash2 size={14} /></button></td>
                          </tr>
                        ) : (
                          <tr key={idx}>
                            <td>{idx + 1}</td>
                            <td style={{ fontWeight: 500 }}>
                              {item.product_name}
                              <div style={{ fontSize: 11, color: '#64748b' }}>{item.description}</div>
                            </td>
                            <td>{item.quantity}</td>
                            <td>{Number(item.unit_price).toFixed(2)}</td>
                            <td>{item.discount_pct > 0 ? item.discount_pct + '%' : '-'}</td>
                            <td>{item.vat_rate}%</td>
                            <td style={{ fontWeight: 600 }}>{Number(lt).toFixed(2)}</td>
                            <td>{Number((item.renewal_price || 0) * item.quantity).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div style={{ padding: 20, display: 'flex', justifyContent: 'flex-end' }}>
                  <div style={{ minWidth: 260 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}><span>Subtotal:</span><span>AED {ph.subtotal}</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}><span>VAT:</span><span>AED {ph.vat_total}</span></div>
                    {ph.renewal_total > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14, color: '#06b6d4' }}><span>Annual Renewal:</span><span>AED {ph.renewal_total}</span></div>}
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #1a56db', paddingTop: 8, fontSize: 20, fontWeight: 700, color: '#1a56db' }}><span>Grand Total:</span><span>AED {ph.grand_total}</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sections */}
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <h3>{editing ? 'Edit Sections' : 'Proposal Sections'}</h3>
                {editing && <button className="btn btn-secondary btn-sm" onClick={addSection}><Plus size={14} /> Add Section</button>}
              </div>
              <div className="card-body">
                {editing ? (
                  editSections.length === 0 ? (
                    <p style={{ color: '#94a3b8', textAlign: 'center', padding: 16 }}>No sections. Click "Add Section" to create one with placeholders.</p>
                  ) : editSections.map((s, idx) => (
                    <div key={idx} style={{ marginBottom: 14, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>§{idx + 1}</span>
                        <input className="form-control" style={{ fontWeight: 600, fontSize: 14, border: 'none', background: 'transparent', padding: '4px 0' }}
                          placeholder="Section Title" value={s.title} onChange={e => updateSection(idx, 'title', e.target.value)} />
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeSection(idx)} style={{ color: '#ef4444' }}><Trash2 size={12} /></button>
                      </div>
                      <div style={{ padding: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                          <PlaceholderBar onInsert={(text) => insertPlaceholderAtCursor(idx, text)} />
                        </div>
                        <div style={{ background: '#fff' }}>
                          <ReactQuill
                            ref={el => sectionRefs.current[idx] = el}
                            theme="snow"
                            modules={quillModules}
                            value={s.content}
                            onChange={val => updateSection(idx, 'content', val)}
                            style={{ height: 200, marginBottom: 40 }}
                          />
                        </div>
                        {s.content && s.content.includes('{{') && (
                          <div style={{ marginTop: 6, padding: 8, background: '#f8fafc', borderRadius: 6, border: '1px dashed #d1d5db' }}>
                            <div style={{ fontSize: 10, fontWeight: 600, color: '#6366f1', marginBottom: 3 }}>↳ Preview</div>
                            <div className="quill-content" style={{ fontSize: 12, color: '#333' }}
                                 dangerouslySetInnerHTML={{ __html: replacePlaceholders(s.content, ph) }} />
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  editSections.length > 0 ? editSections.map((s, idx) => (
                    <div key={idx} style={{ marginBottom: 16 }}>
                      <h4 style={{ color: '#1a56db', marginBottom: 8 }}>{s.title}</h4>
                      <div className="quill-content" style={{ color: '#4b5563', fontSize: 14, lineHeight: 1.6 }}
                           dangerouslySetInnerHTML={{ __html: replacePlaceholders(s.content, ph) }} />
                    </div>
                  )) : <p style={{ color: '#94a3b8', textAlign: 'center', padding: 16 }}>No sections</p>
                )}
              </div>
            </div>

            {/* Terms */}
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header"><h3>Terms & Conditions</h3></div>
              <div className="card-body">
                {editing ? (
                  <>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label>Terms</label>
                        <PlaceholderBar onInsert={(text) => setEditTerms(editTerms + text)} />
                      </div>
                      <textarea className="form-control" value={editTerms} onChange={e => setEditTerms(e.target.value)} style={{ minHeight: 120, fontSize: 13, lineHeight: 1.6 }} />
                    </div>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label>Payment Terms</label>
                        <PlaceholderBar onInsert={(text) => setEditPayTerms(editPayTerms + text)} />
                      </div>
                      <textarea className="form-control" value={editPayTerms} onChange={e => setEditPayTerms(e.target.value)} style={{ minHeight: 80, fontSize: 13 }} />
                    </div>
                  </>
                ) : (
                  <>
                    {editTerms ? <p style={{ whiteSpace: 'pre-wrap', color: '#4b5563', fontSize: 14, marginBottom: 12 }}>{replacePlaceholders(editTerms, ph)}</p> : <p style={{ color: '#94a3b8' }}>No terms set</p>}
                    {editPayTerms && (
                      <>
                        <h4 style={{ marginTop: 12, color: '#333', fontSize: 14 }}>Payment Terms</h4>
                        <p style={{ whiteSpace: 'pre-wrap', color: '#4b5563', fontSize: 14 }}>{replacePlaceholders(editPayTerms, ph)}</p>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Status Actions */}
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header"><h3>Update Status</h3></div>
              <div className="card-body">
                <div className="btn-group">
                  {['draft', 'ready', 'sent', 'won', 'lost', 'expired'].map(s => (
                    <button key={s} className={`btn btn-sm ${doc.status === s ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => updateStatus(s)} disabled={doc.status === s}>
                      {s.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
        <EmailHistory documentId={doc?.id} refreshKey={emailRefreshKey} />
      </div>
      <SendEmailModal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        document={doc}
        customer={{ email: doc?.customer_email, contact_person: doc?.contact_person }}
        onSent={() => setEmailRefreshKey(k => k + 1)}
      />
    </>
  );
}
