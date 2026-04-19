'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiGet, apiPost } from '@/lib/api';
import toast from 'react-hot-toast';
import { Search, Plus, Trash2, FileText, ChevronRight, X, Eye, EyeOff, Code, ArrowUp, ArrowDown } from 'lucide-react';
import dynamic from 'next/dynamic';
import 'react-quill-new/dist/quill.snow.css';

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
  { key: 'company_name', label: 'Company Name', group: 'Customer' },
  { key: 'contact_person', label: 'Contact Person', group: 'Customer' },
  { key: 'customer_email', label: 'Email', group: 'Customer' },
  { key: 'customer_mobile', label: 'Mobile', group: 'Customer' },
  { key: 'customer_address', label: 'Address', group: 'Customer' },
  { key: 'emirate', label: 'Emirate', group: 'Customer' },
  { key: 'vat_trn', label: 'VAT TRN', group: 'Customer' },
  { key: 'document_number', label: 'Doc Number', group: 'Document' },
  { key: 'document_date', label: 'Date', group: 'Document' },
  { key: 'validity_date', label: 'Valid Until', group: 'Document' },
  { key: 'prepared_by', label: 'Prepared By', group: 'Document' },
  { key: 'salesperson_name', label: 'Salesperson', group: 'Document' },
  { key: 'subtotal', label: 'Subtotal', group: 'Pricing' },
  { key: 'vat_total', label: 'VAT Total', group: 'Pricing' },
  { key: 'grand_total', label: 'Grand Total', group: 'Pricing' },
  { key: 'renewal_total', label: 'Renewal Total', group: 'Pricing' },
  { key: 'items_count', label: 'Items Count', group: 'Pricing' },
];

function PlaceholderToolbar({ onInsert }) {
  const [open, setOpen] = useState(false);
  const groups = [...new Set(PLACEHOLDERS.map(p => p.group))];
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)}
        style={{ fontSize: 11, gap: 4, color: '#6366f1' }}>
        <Code size={12} /> Placeholder
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', right: 0, zIndex: 100, background: '#fff',
          border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 25px rgba(0,0,0,0.12)',
          padding: 12, minWidth: 260, maxHeight: 280, overflowY: 'auto'
        }}>
          {groups.map(g => (
            <div key={g} style={{ marginBottom: 6 }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 }}>{g}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                {PLACEHOLDERS.filter(p => p.group === g).map(p => (
                  <button key={p.key} type="button" onClick={() => { onInsert(`{{${p.key}}}`); setOpen(false); }}
                    style={{
                      padding: '2px 6px', fontSize: 10, borderRadius: 3, border: '1px solid #e0e7ff',
                      background: '#eef2ff', color: '#4338ca', cursor: 'pointer', fontFamily: 'monospace'
                    }}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function replacePlaceholders(text, data) {
  if (!text) return '';
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const val = data[key];
    return val !== undefined && val !== null && val !== '' ? val : match;
  });
}

export default function FullProposalPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [custSearch, setCustSearch] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [items, setItems] = useState([]);
  const [sections, setSections] = useState([]);
  const [terms, setTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [validityDays, setValidityDays] = useState(30);
  const [preparedBy, setPreparedBy] = useState('');
  const [reference, setReference] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustForm, setNewCustForm] = useState({ company_name: '', contact_person: '', mobile: '', email: '' });

  const sectionRefs = useRef({});

  useEffect(() => {
    Promise.all([
      apiGet('/templates?type=proposal'),
      apiGet('/products?limit=200&active=true'),
      apiGet('/customers?limit=100'),
      apiGet('/employees'),
    ]).then(([t, p, c, e]) => {
      setTemplates(t || []);
      setProducts(p.data || []);
      setCustomers(c.data || []);
      setEmployees(e || []);
    });
  }, []);

  const filteredCustomers = custSearch.length > 0
    ? customers.filter(c =>
        c.company_name?.toLowerCase().includes(custSearch.toLowerCase()) ||
        c.contact_person?.toLowerCase().includes(custSearch.toLowerCase()) ||
        c.mobile?.includes(custSearch) ||
        c.email?.toLowerCase().includes(custSearch.toLowerCase())
      )
    : customers;

  const selectTemplate = (t) => {
    setSelectedTemplate(t);
    const secs = Array.isArray(t.sections) ? t.sections : (typeof t.sections === 'string' ? JSON.parse(t.sections || '[]') : []);
    setSections(secs);
    setTerms(t.default_terms || '');
    setPaymentTerms(t.default_payment_terms || '');
    setValidityDays(t.default_validity_days || 30);
  };

  const addProduct = (p) => {
    if (items.find(i => i.product_id === p.id)) { toast.error('Already added'); return; }
    setItems([...items, {
      product_id: p.id, product_name: p.name, product_code: p.product_code,
      description: p.description || p.name, quantity: 1, unit_price: parseFloat(p.default_price) || 0,
      discount_pct: 0, vat_rate: parseFloat(p.vat_rate) || 5,
      renewal_price: parseFloat(p.renewal_price) || 0,
    }]);
    toast.success('Added');
  };

  const updateItem = (idx, field, value) => { const n = [...items]; n[idx] = { ...n[idx], [field]: value }; setItems(n); };
  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const addSection = () => setSections([...sections, { title: '', content: '' }]);
  const removeSection = (idx) => setSections(sections.filter((_, i) => i !== idx));
  const updateSection = (idx, field, value) => {
    setSections(prev => {
      if (prev[idx][field] === value) return prev;
      const s = [...prev];
      s[idx] = { ...s[idx], [field]: value };
      return s;
    });
  };
  const moveSection = (idx, dir) => {
    const s = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= s.length) return;
    [s[idx], s[target]] = [s[target], s[idx]];
    setSections(s);
  };

  const insertPlaceholder = (idx, text) => {
    const quill = sectionRefs.current[idx]?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      const cursorPosition = range ? range.index : quill.getLength();
      quill.insertText(cursorPosition, text);
      quill.setSelection(cursorPosition + text.length);
    } else {
      updateSection(idx, 'content', sections[idx].content + text);
    }
  };

  const calcTotal = useCallback(() => {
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
  }, [items]);

  // Build live placeholder data
  const phData = {
    company_name: selectedCustomer?.company_name || '',
    contact_person: selectedCustomer?.contact_person || '',
    customer_email: selectedCustomer?.email || '',
    customer_mobile: selectedCustomer?.mobile || '',
    customer_address: selectedCustomer?.address || '',
    emirate: selectedCustomer?.emirate || '',
    vat_trn: selectedCustomer?.vat_trn || '',
    document_number: 'TW-PR-2026-XXXX',
    document_date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    validity_date: new Date(Date.now() + validityDays * 86400000).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    prepared_by: preparedBy || 'Current User',
    salesperson_name: 'Current User',
    ...calcTotal(),
    items_count: String(items.length),
    today: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    year: String(new Date().getFullYear()),
  };

  const handleSubmit = async () => {
    if (!selectedCustomer) { toast.error('Select a customer'); return; }
    setLoading(true);
    try {
      const today = new Date(); const v = new Date(today); v.setDate(v.getDate() + validityDays);
      const doc = await apiPost('/documents', {
        type: 'proposal', customer_id: selectedCustomer.id, template_id: selectedTemplate?.id,
        prepared_by: preparedBy, reference_number: reference,
        document_date: today.toISOString().split('T')[0], validity_date: v.toISOString().split('T')[0],
        terms, payment_terms: paymentTerms, sections, items,
        notes: JSON.stringify({ heading: selectedTemplate?.pdf_title || (selectedTemplate?.document_type === 'proposal' ? 'PROPOSAL' : 'QUOTATION') })
      });
      toast.success(`Proposal ${doc.document_number} created!`);
      router.push(`/documents/${doc.id}`);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  const totals = calcTotal();

  return (
    <>
      <div className="page-header">
        <div><h2>📋 Full Proposal</h2><p className="subtitle">Build a comprehensive proposal with editable sections & live preview</p></div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={() => setShowPreview(!showPreview)}>
            {showPreview ? <><EyeOff size={16} /> Editor</> : <><Eye size={16} /> Preview</>}
          </button>
        </div>
      </div>

      <div className="page-body">
        {/* Preview Mode */}
        {showPreview ? (
          <div style={{ maxWidth: 800, margin: '0 auto' }}>
            {/* Preview Header */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 30, marginBottom: 20, boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <h2 style={{ color: '#1a56db', fontSize: 22, marginBottom: 2 }}>TOUCHWORLD TECHNOLOGY LLC</h2>
                  <p style={{ color: '#888', fontSize: 12 }}>Dubai, United Arab Emirates</p>
                </div>
                <div style={{ background: '#1a56db', color: '#fff', padding: '8px 20px', borderRadius: 6, fontWeight: 700, fontSize: 14 }}>PROPOSAL</div>
              </div>

              <div style={{ borderTop: '2px solid #1a56db', paddingTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13 }}>
                <div><span style={{ color: '#64748b' }}>Date:</span> <strong>{phData.document_date}</strong></div>
                <div><span style={{ color: '#64748b' }}>Valid Until:</span> <strong>{phData.validity_date}</strong></div>
                <div><span style={{ color: '#64748b' }}>Prepared By:</span> <strong>{phData.prepared_by}</strong></div>
                <div><span style={{ color: '#64748b' }}>Reference:</span> <strong>{reference || '-'}</strong></div>
              </div>

              {/* Customer Block */}
              <div style={{ background: '#f0f7ff', borderRadius: 8, padding: 16, marginTop: 16, border: '1px solid #bfdbfe' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#1a56db', marginBottom: 4 }}>BILL TO</div>
                <strong style={{ fontSize: 15 }}>{phData.company_name || '(Select customer)'}</strong>
                <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>
                  {phData.contact_person} {phData.customer_mobile && `| ${phData.customer_mobile}`} {phData.customer_email && `| ${phData.customer_email}`}
                </div>
              </div>
            </div>

            {/* Preview Sections */}
            {sections.map((s, idx) => (
              <div key={idx} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <h3 style={{ color: '#1a56db', marginBottom: 8, fontSize: 16 }}>{s.title || `Section ${idx + 1}`}</h3>
                <div className="quill-content" style={{ color: '#333', fontSize: 13, lineHeight: 1.7 }}
                   dangerouslySetInnerHTML={{ __html: replacePlaceholders(s.content, phData) }} />
              </div>
            ))}

            {/* Preview Items */}
            {items.length > 0 && (
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, marginBottom: 16 }}>
                <h3 style={{ color: '#1a56db', marginBottom: 12, fontSize: 16 }}>Pricing</h3>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead><tr style={{ background: '#0f172a', color: '#fff' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>#</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Product</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>Qty</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Price</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total (AED)</th>
                  </tr></thead>
                  <tbody>
                    {items.map((it, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px 10px' }}>{idx + 1}</td>
                        <td style={{ padding: '8px 10px' }}>
                          <strong>{it.product_name}</strong>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, whiteSpace: 'pre-wrap' }}>{it.description}</div>
                        </td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>{it.quantity}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right' }}>{Number(it.unit_price).toFixed(2)}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600 }}>{(it.quantity * it.unit_price * (1 - (it.discount_pct || 0) / 100)).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ textAlign: 'right', marginTop: 12, paddingTop: 12, borderTop: '2px solid #1a56db', fontWeight: 700, fontSize: 18, color: '#1a56db' }}>
                  GRAND TOTAL: AED {totals.grand_total}
                </div>
              </div>
            )}

            {/* Preview Terms */}
            {terms && (
              <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, marginBottom: 16 }}>
                <h3 style={{ color: '#1a56db', marginBottom: 8, fontSize: 14 }}>Terms & Conditions</h3>
                <p style={{ whiteSpace: 'pre-wrap', color: '#555', fontSize: 12, lineHeight: 1.6 }}>{replacePlaceholders(terms, phData)}</p>
              </div>
            )}

            {/* Preview Signature */}
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 24, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40 }}>
              <div>
                <strong style={{ fontSize: 12 }}>For Touchworld Technology LLC</strong>
                <div style={{ borderBottom: '1px solid #ccc', height: 40, marginTop: 20 }} />
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Authorized Signature</div>
              </div>
              <div>
                <strong style={{ fontSize: 12 }}>Customer Acceptance</strong>
                <div style={{ borderBottom: '1px solid #ccc', height: 40, marginTop: 20 }} />
                <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Signature & Stamp</div>
              </div>
            </div>
          </div>
        ) : (
          /* Editor Mode */
          <>
            {/* Template + Customer Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
              {/* Template Selection */}
              <div className="card">
                <div className="card-header"><h3>Template</h3></div>
                <div className="card-body">
                  {selectedTemplate ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div><strong>{selectedTemplate.name}</strong><div style={{ fontSize: 12, color: '#64748b' }}>{selectedTemplate.category} • {Array.isArray(selectedTemplate.sections) ? selectedTemplate.sections.length : 0} sections</div></div>
                      <button className="btn btn-ghost btn-sm" onClick={() => setSelectedTemplate(null)}>Change</button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {templates.map(t => (
                        <button key={t.id} className="btn btn-secondary" onClick={() => selectTemplate(t)}><FileText size={14} /> {t.name}</button>
                      ))}
                      {templates.length === 0 && <p style={{ color: '#94a3b8', fontSize: 13 }}>No proposal templates. Create one in Templates page.</p>}
                    </div>
                  )}
                </div>
              </div>

              {/* Customer */}
              <div className="card">
                <div className="card-header">
                  <h3>Customer</h3>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowNewCustomer(true)}><Plus size={14} /> New</button>
                </div>
                <div className="card-body">
                  {selectedCustomer ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, background: '#f0fdf4', borderRadius: 8 }}>
                      <div><strong>{selectedCustomer.company_name}</strong><div style={{ fontSize: 12, color: '#64748b' }}>{selectedCustomer.contact_person} • {selectedCustomer.mobile}</div></div>
                      <button className="btn btn-ghost btn-sm" onClick={() => setSelectedCustomer(null)}>Change</button>
                    </div>
                  ) : (
                    <>
                      <div className="search-bar" style={{ marginBottom: 8 }}>
                        <Search size={16} color="#94a3b8" />
                        <input placeholder="Search customers..." value={custSearch} onChange={e => setCustSearch(e.target.value)} />
                      </div>
                      <div style={{ maxHeight: 150, overflowY: 'auto' }}>
                        {filteredCustomers.slice(0, 8).map(c => (
                          <div key={c.id} style={{ padding: '6px 8px', cursor: 'pointer', borderBottom: '1px solid #f8fafc', fontSize: 13 }} onClick={() => setSelectedCustomer(c)}>
                            <strong>{c.company_name}</strong> — {c.contact_person}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Meta fields */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-body">
                <div className="form-row">
                  <div className="form-group"><label>Prepared By</label>
                    <select className="form-control" value={preparedBy} onChange={e => setPreparedBy(e.target.value)}>
                      <option value="">Select Employee</option>
                      {employees.map(emp => <option key={emp.id} value={emp.name}>{emp.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label>Reference</label><input className="form-control" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g., RFP-2026-001" /></div>
                  <div className="form-group"><label>Validity (days)</label><input className="form-control" type="number" value={validityDays ?? ''} onChange={e => setValidityDays(e.target.value === '' ? '' : parseInt(e.target.value))} /></div>
                </div>
              </div>
            </div>

            {/* Proposal Sections - Editable */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-header">
                <h3>Proposal Sections</h3>
                <button className="btn btn-secondary btn-sm" onClick={addSection}><Plus size={14} /> Add Section</button>
              </div>
              <div className="card-body">
                {sections.length === 0 && (
                  <p style={{ color: '#94a3b8', textAlign: 'center', padding: 20 }}>
                    Select a template to load sections, or add custom ones. Use <code style={{ background: '#f1f5f9', padding: '1px 4px', borderRadius: 3 }}>{'{{company_name}}'}</code> placeholders for dynamic content.
                  </p>
                )}
                {sections.map((s, idx) => (
                  <div key={idx} style={{
                    marginBottom: 14, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden',
                    background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, minWidth: 20 }}>§{idx + 1}</span>
                      <input className="form-control" style={{ fontWeight: 600, fontSize: 14, border: 'none', background: 'transparent', padding: '4px 0' }}
                        placeholder="Section Title" value={s.title} onChange={e => updateSection(idx, 'title', e.target.value)} />
                      <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveSection(idx, -1)} disabled={idx === 0}><ArrowUp size={12} /></button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveSection(idx, 1)} disabled={idx === sections.length - 1}><ArrowDown size={12} /></button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeSection(idx)} style={{ color: '#ef4444' }}><Trash2 size={12} /></button>
                      </div>
                    </div>
                    <div style={{ padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                        <PlaceholderToolbar onInsert={(text) => insertPlaceholder(idx, text)} />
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
                      {/* Live Preview of resolved content */}
                      {s.content && s.content.includes('{{') && (
                        <div style={{ marginTop: 8, padding: 10, background: '#f8fafc', borderRadius: 6, border: '1px dashed #d1d5db' }}>
                          <div style={{ fontSize: 10, fontWeight: 600, color: '#6366f1', marginBottom: 4 }}>↳ Live Preview</div>
                          <div className="quill-content" style={{ fontSize: 12, color: '#333', lineHeight: 1.5 }}
                               dangerouslySetInnerHTML={{ __html: replacePlaceholders(s.content, phData) }} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Products / Pricing */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-header"><h3>Pricing</h3></div>
              <div className="card-body">
                <div className="search-bar" style={{ marginBottom: 12 }}>
                  <Search size={16} color="#94a3b8" />
                  <input placeholder="Search products..." value={prodSearch} onChange={e => setProdSearch(e.target.value)} />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16, maxHeight: 120, overflowY: 'auto' }}>
                  {products.filter(p => !prodSearch || p.name.toLowerCase().includes(prodSearch.toLowerCase()) || p.product_code.toLowerCase().includes(prodSearch.toLowerCase())).map(p => (
                    <button key={p.id} className="btn btn-secondary btn-sm" onClick={() => addProduct(p)} style={{ fontSize: 11 }}><Plus size={10} />{p.product_code}</button>
                  ))}
                </div>
                {items.length > 0 && (
                  <div className="table-wrapper">
                    <table>
                      <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Disc%</th><th>VAT%</th><th>Total</th><th>Renewal</th><th></th></tr></thead>
                      <tbody>
                        {items.map((it, idx) => {
                          const lt = it.quantity * it.unit_price * (1 - (it.discount_pct || 0) / 100);
                          return (
                            <tr key={idx} style={{ verticalAlign: 'top' }}>
                              <td style={{ fontSize: 13 }}>
                                <strong>{it.product_name}</strong>
                                <textarea 
                                  className="form-control" 
                                  style={{ marginTop: 6, minHeight: 50, fontSize: 11, padding: '4px 8px' }}
                                  value={it.description || ''}
                                  onChange={e => updateItem(idx, 'description', e.target.value)}
                                  placeholder="Product description (prints on PDF)"
                                />
                              </td>
                              <td><input type="number" style={{ width: 50, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={it.quantity} min={1} onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} /></td>
                              <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={it.unit_price} onChange={e => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} /></td>
                              <td><input type="number" style={{ width: 50, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={it.discount_pct} onChange={e => updateItem(idx, 'discount_pct', parseFloat(e.target.value) || 0)} /></td>
                              <td>{it.vat_rate}%</td>
                              <td style={{ fontWeight: 600 }}>{lt.toFixed(2)}</td>
                              <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={it.renewal_price} onChange={e => updateItem(idx, 'renewal_price', parseFloat(e.target.value) || 0)} /></td>
                              <td><button className="btn btn-ghost btn-sm" onClick={() => removeItem(idx)}><Trash2 size={14} /></button></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {items.length > 0 && (
                  <div style={{ textAlign: 'right', marginTop: 12, fontWeight: 700, fontSize: 18, color: '#1a56db' }}>
                    Grand Total: AED {totals.grand_total}
                  </div>
                )}
              </div>
            </div>

            {/* Terms */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-header"><h3>Terms & Conditions</h3></div>
              <div className="card-body">
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label>Terms</label>
                    <PlaceholderToolbar onInsert={(text) => setTerms(terms + text)} />
                  </div>
                  <textarea className="form-control" value={terms} onChange={e => setTerms(e.target.value)} style={{ minHeight: 120, fontSize: 13, lineHeight: 1.6 }} />
                </div>
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label>Payment Terms</label>
                    <PlaceholderToolbar onInsert={(text) => setPaymentTerms(paymentTerms + text)} />
                  </div>
                  <textarea className="form-control" value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} style={{ minHeight: 80, fontSize: 13 }} />
                </div>
              </div>
            </div>

            <div className="sticky-actions">
              <button className="btn btn-secondary" onClick={() => setShowPreview(true)}><Eye size={16} /> Preview PDF</button>
              <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={loading}>
                {loading ? 'Creating...' : '✓ Create Proposal'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* New Customer Modal */}
      {showNewCustomer && (
        <div className="modal-overlay" onClick={() => setShowNewCustomer(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3>Add Customer</h3><button className="btn btn-ghost btn-icon" onClick={() => setShowNewCustomer(false)}><X size={18} /></button></div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group"><label>Company *</label><input className="form-control" value={newCustForm.company_name} onChange={e => setNewCustForm({...newCustForm, company_name: e.target.value})} /></div>
                <div className="form-group"><label>Contact *</label><input className="form-control" value={newCustForm.contact_person} onChange={e => setNewCustForm({...newCustForm, contact_person: e.target.value})} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Mobile</label><input className="form-control" value={newCustForm.mobile} onChange={e => setNewCustForm({...newCustForm, mobile: e.target.value})} /></div>
                <div className="form-group"><label>Email</label><input className="form-control" value={newCustForm.email} onChange={e => setNewCustForm({...newCustForm, email: e.target.value})} /></div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowNewCustomer(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={async () => {
                try { const c = await apiPost('/customers', { ...newCustForm, country: 'UAE' }); setSelectedCustomer(c); setShowNewCustomer(false); setCustomers([...customers, c]); toast.success('Customer added'); }
                catch (err) { toast.error(err.message); }
              }}>Add & Select</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
