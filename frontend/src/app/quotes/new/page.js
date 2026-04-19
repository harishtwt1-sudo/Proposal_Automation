'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiGet, apiPost } from '@/lib/api';
import toast from 'react-hot-toast';
import { Search, Plus, Trash2, FileText, Eye, Download, ChevronRight, X } from 'lucide-react';

export default function QuickQuotePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [templates, setTemplates] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [custSearch, setCustSearch] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Form state
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [items, setItems] = useState([]);
  const [terms, setTerms] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [validityDays, setValidityDays] = useState(30);
  const [preparedBy, setPreparedBy] = useState('');
  const [employees, setEmployees] = useState([]);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustForm, setNewCustForm] = useState({ company_name: '', contact_person: '', mobile: '', email: '' });

  useEffect(() => {
    Promise.all([
      apiGet('/templates'),
      apiGet('/products?limit=200&active=true'),
      apiGet('/customers?limit=100'),
      apiGet('/employees'),
    ]).then(([t, p, c, e]) => {
      setTemplates(t || []);
      setProducts(p.data || []);
      setCustomers(c.data || []);
      setEmployees(e || []);
    }).catch(err => toast.error(err.message));
  }, []);

  // Filter customers client-side for instant feedback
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
    setTerms(t.default_terms || '');
    setPaymentTerms(t.default_payment_terms || '');
    setValidityDays(t.default_validity_days || 30);
    setStep(2);
  };

  const addProduct = (p) => {
    const existing = items.find(i => i.product_id === p.id);
    if (existing) { toast.error('Product already added'); return; }
    setItems([...items, {
      product_id: p.id, product_name: p.name, product_code: p.product_code,
      description: p.description || p.name, quantity: 1, unit_price: parseFloat(p.default_price) || 0,
      discount_pct: 0, vat_rate: parseFloat(p.vat_rate) || 5,
      renewal_price: parseFloat(p.renewal_price) || 0,
    }]);
    toast.success('Added ' + p.name);
  };

  const updateItem = (idx, field, value) => {
    const newItems = [...items];
    newItems[idx][field] = value;
    setItems(newItems);
  };

  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const calcTotal = () => {
    let sub = 0, vat = 0, renewal = 0;
    items.forEach(i => {
      const base = i.quantity * i.unit_price * (1 - (i.discount_pct || 0) / 100);
      sub += base;
      vat += base * (i.vat_rate || 5) / 100;
      renewal += (i.renewal_price || 0) * i.quantity;
    });
    return { subtotal: sub.toFixed(2), vat: vat.toFixed(2), total: (sub + vat).toFixed(2), renewal: renewal.toFixed(2) };
  };

  const handleCreateCustomer = async () => {
    try {
      const c = await apiPost('/customers', { ...newCustForm, country: 'UAE' });
      setSelectedCustomer(c);
      setShowNewCustomer(false);
      toast.success('Customer created');
    } catch (err) { toast.error(err.message); }
  };

  const handleSubmit = async () => {
    if (!selectedCustomer) { toast.error('Please select a customer'); return; }
    if (items.length === 0) { toast.error('Add at least one product'); return; }

    setLoading(true);
    try {
      const today = new Date();
      const validity = new Date(today);
      validity.setDate(validity.getDate() + validityDays);

      const doc = await apiPost('/documents', {
        type: 'quotation',
        customer_id: selectedCustomer.id,
        template_id: selectedTemplate?.id,
        document_date: today.toISOString().split('T')[0],
        validity_date: validity.toISOString().split('T')[0],
        prepared_by: preparedBy,
        terms, payment_terms: paymentTerms, items,
        notes: JSON.stringify({ heading: selectedTemplate?.pdf_title || (selectedTemplate?.document_type === 'quotation' ? 'QUOTATION' : 'PROPOSAL') })
      });
      toast.success(`Quotation ${doc.document_number} created!`);
      router.push(`/documents/${doc.id}`);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  const totals = calcTotal();
  const filteredProducts = products.filter(p =>
    !prodSearch || p.name.toLowerCase().includes(prodSearch.toLowerCase()) || p.product_code.toLowerCase().includes(prodSearch.toLowerCase())
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>⚡ Quick Quote</h2>
          <p className="subtitle">Create a quotation in minutes</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[1, 2, 3, 4].map(s => (
            <div key={s} style={{
              width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: step >= s ? '#1a56db' : '#e2e8f0', color: step >= s ? '#fff' : '#64748b',
              fontSize: 13, fontWeight: 600, cursor: s < step ? 'pointer' : 'default',
            }} onClick={() => { if (s < step) setStep(s); }}>{s}</div>
          ))}
        </div>
      </div>

      <div className="page-body">
        {/* Step 1: Select Template */}
        {step === 1 && (
          <div className="card">
            <div className="card-header"><h3>Step 1: Select Template</h3></div>
            <div className="card-body">
              <div className="quick-actions">
                {templates.map(t => (
                  <button key={t.id} className="quick-action-btn" onClick={() => selectTemplate(t)}>
                    <div className="icon" style={{ background: t.is_favorite ? '#eff6ff' : '#f8fafc', color: '#1a56db' }}><FileText size={24} /></div>
                    <span className="label">{t.name}</span>
                    {t.category && <span style={{ fontSize: 11, color: '#94a3b8' }}>{t.category}</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Select Customer */}
        {step === 2 && (
          <div className="card">
            <div className="card-header">
              <h3>Step 2: Select Customer</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowNewCustomer(true)}><Plus size={14} /> New Customer</button>
            </div>
            <div className="card-body">
              {selectedCustomer ? (
                <div style={{ padding: 16, background: '#f0fdf4', borderRadius: 8, border: '1px solid #bbf7d0', marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong>{selectedCustomer.company_name}</strong>
                      <div style={{ fontSize: 13, color: '#64748b' }}>{selectedCustomer.contact_person} • {selectedCustomer.mobile} • {selectedCustomer.email}</div>
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSelectedCustomer(null)}>Change</button>
                  </div>
                </div>
              ) : null}

              <div className="search-bar" style={{ marginBottom: 16 }}>
                <Search size={18} color="#94a3b8" />
                <input placeholder="Search customers by name, email, phone..." value={custSearch} onChange={e => setCustSearch(e.target.value)} />
              </div>

              {filteredCustomers.length > 0 && !selectedCustomer && (
                <div className="table-wrapper">
                  <table>
                    <tbody>
                      {filteredCustomers.map(c => (
                        <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => { setSelectedCustomer(c); setStep(3); }}>
                          <td style={{ fontWeight: 600 }}>{c.company_name}</td>
                          <td>{c.contact_person}</td>
                          <td>{c.mobile}</td>
                          <td><ChevronRight size={16} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedCustomer && (
                <button className="btn btn-primary btn-lg" onClick={() => setStep(3)} style={{ marginTop: 12 }}>
                  Continue <ChevronRight size={18} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Add Products */}
        {step === 3 && (
          <div className="card">
            <div className="card-header"><h3>Step 3: Add Products</h3></div>
            <div className="card-body">
              <div className="search-bar" style={{ marginBottom: 16 }}>
                <Search size={18} color="#94a3b8" />
                <input placeholder="Search products..." value={prodSearch} onChange={e => setProdSearch(e.target.value)} />
              </div>

              {/* Product grid for quick add */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24, maxHeight: 200, overflowY: 'auto' }}>
                {filteredProducts.map(p => (
                  <button key={p.id} className="btn btn-secondary btn-sm" onClick={() => addProduct(p)} style={{ fontSize: 12 }}>
                    <Plus size={12} /> {p.product_code} - {p.name}
                  </button>
                ))}
              </div>

              {/* Items table */}
              {items.length > 0 && (
                <>
                  <div className="table-wrapper" style={{ marginBottom: 16 }}>
                    <table>
                      <thead>
                        <tr><th>#</th><th>Product</th><th>Qty</th><th>Price</th><th>Disc%</th><th>VAT%</th><th>Total</th><th>Renewal</th><th></th></tr>
                      </thead>
                      <tbody>
                        {items.map((item, idx) => {
                          const lt = item.quantity * item.unit_price * (1 - (item.discount_pct || 0) / 100);
                          return (
                            <tr key={idx}>
                              <td>{idx + 1}</td>
                              <td style={{ fontSize: 13 }}>{item.product_name}</td>
                              <td><input type="number" style={{ width: 60, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.quantity} min={1} onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)} /></td>
                              <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.unit_price} onChange={e => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} /></td>
                              <td><input type="number" style={{ width: 50, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.discount_pct} onChange={e => updateItem(idx, 'discount_pct', parseFloat(e.target.value) || 0)} /></td>
                              <td>{item.vat_rate}%</td>
                              <td style={{ fontWeight: 600 }}>{lt.toFixed(2)}</td>
                              <td><input type="number" step="0.01" style={{ width: 80, padding: 4, border: '1px solid #e2e8f0', borderRadius: 4 }} value={item.renewal_price} onChange={e => updateItem(idx, 'renewal_price', parseFloat(e.target.value) || 0)} /></td>
                              <td><button className="btn btn-ghost btn-sm" onClick={() => removeItem(idx)}><Trash2 size={14} /></button></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                    <div style={{ background: '#f8fafc', padding: 20, borderRadius: 12, minWidth: 250 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}><span>Subtotal:</span><span>AED {totals.subtotal}</span></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}><span>VAT:</span><span>AED {totals.vat}</span></div>
                      {parseFloat(totals.renewal) > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14, color: '#06b6d4' }}><span>Annual Renewal:</span><span>AED {totals.renewal}</span></div>}
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #1a56db', paddingTop: 8, fontSize: 18, fontWeight: 700, color: '#1a56db' }}><span>Total:</span><span>AED {totals.total}</span></div>
                    </div>
                  </div>

                  <button className="btn btn-primary btn-lg" onClick={() => setStep(4)}>Review & Submit <ChevronRight size={18} /></button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && (
          <div className="card">
            <div className="card-header"><h3>Step 4: Review & Create</h3></div>
            <div className="card-body">
              <div style={{ marginBottom: 20, maxWidth: 300 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 6 }}>Prepared By</label>
                <select className="form-control" value={preparedBy} onChange={e => setPreparedBy(e.target.value)}>
                  <option value="">Select Employee</option>
                  {employees.map(emp => <option key={emp.id} value={emp.name}>{emp.name}</option>)}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
                <div>
                  <h4 style={{ marginBottom: 8, color: '#64748b', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Customer</h4>
                  <p style={{ fontWeight: 600 }}>{selectedCustomer?.company_name}</p>
                  <p style={{ fontSize: 13, color: '#64748b' }}>{selectedCustomer?.contact_person} • {selectedCustomer?.mobile}</p>
                </div>
                <div>
                  <h4 style={{ marginBottom: 8, color: '#64748b', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Template</h4>
                  <p style={{ fontWeight: 600 }}>{selectedTemplate?.name}</p>
                  <p style={{ fontSize: 13, color: '#64748b' }}>Valid for {validityDays} days</p>
                </div>
              </div>

              <h4 style={{ marginBottom: 12, fontSize: 14 }}>Items ({items.length})</h4>
              <div className="table-wrapper" style={{ marginBottom: 24 }}>
                <table>
                  <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.product_name}</td>
                        <td>{item.quantity}</td>
                        <td>AED {Number(item.unit_price).toFixed(2)}</td>
                        <td style={{ fontWeight: 600 }}>AED {(item.quantity * item.unit_price * (1 - (item.discount_pct || 0) / 100)).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 24 }}>
                <div style={{ background: '#eff6ff', padding: 20, borderRadius: 12, minWidth: 250 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, color: '#1a56db' }}><span>Grand Total:</span><span>AED {totals.total}</span></div>
                </div>
              </div>
            </div>
            <div className="sticky-actions">
              <button className="btn btn-secondary" onClick={() => setStep(3)}>← Back</button>
              <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={loading}>
                {loading ? 'Creating...' : '✓ Create Quotation'}
              </button>
            </div>
          </div>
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
              <button className="btn btn-primary" onClick={handleCreateCustomer}>Add & Select</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
