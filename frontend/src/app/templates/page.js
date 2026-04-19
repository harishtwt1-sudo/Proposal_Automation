'use client';
import { useEffect, useState, useRef } from 'react';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Edit2, Copy, Trash2, Star, X, Code, Eye, ArrowUp, ArrowDown } from 'lucide-react';

import dynamic from 'next/dynamic';
import 'react-quill-new/dist/quill.snow.css';
const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });

// All available placeholders with descriptions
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
  { key: 'reference_number', label: 'Reference', group: 'Document' },
  { key: 'prepared_by', label: 'Prepared By', group: 'Document' },
  { key: 'salesperson_name', label: 'Salesperson', group: 'Document' },
  { key: 'subtotal', label: 'Subtotal', group: 'Pricing' },
  { key: 'vat_total', label: 'VAT Total', group: 'Pricing' },
  { key: 'grand_total', label: 'Grand Total', group: 'Pricing' },
  { key: 'renewal_total', label: 'Renewal Total', group: 'Pricing' },
  { key: 'items_count', label: 'Items Count', group: 'Pricing' },
  { key: 'today', label: 'Today', group: 'Meta' },
  { key: 'year', label: 'Year', group: 'Meta' },
];

function PlaceholderToolbar({ onInsert }) {
  const [open, setOpen] = useState(false);
  const groups = [...new Set(PLACEHOLDERS.map(p => p.group))];
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)}
        style={{ fontSize: 11, gap: 4, color: '#6366f1' }}>
        <Code size={12} /> Insert Placeholder
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, zIndex: 100, background: '#fff',
          border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 25px rgba(0,0,0,0.12)',
          padding: 12, minWidth: 280, maxHeight: 320, overflowY: 'auto'
        }}>
          {groups.map(g => (
            <div key={g} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{g}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {PLACEHOLDERS.filter(p => p.group === g).map(p => (
                  <button key={p.key} type="button" onClick={() => { onInsert(`{{${p.key}}}`); setOpen(false); }}
                    style={{
                      padding: '3px 8px', fontSize: 11, borderRadius: 4, border: '1px solid #e0e7ff',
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

const quillModules = {
  toolbar: [
    [{ 'header': [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
    ['link', 'image'],
    ['clean']
  ],
};

function SectionEditor({ sections, onChange }) {
  const quillRefs = useRef({});

  const add = () => onChange([...sections, { title: '', content: '' }]);
  const remove = (idx) => onChange(sections.filter((_, i) => i !== idx));
  const update = (idx, field, value) => {
    if (sections[idx] && sections[idx][field] === value) {
      return;
    }
    const s = [...sections];
    s[idx] = { ...s[idx], [field]: value };
    onChange(s);
  };
  const moveUp = (idx) => { if (idx === 0) return; const s = [...sections]; [s[idx - 1], s[idx]] = [s[idx], s[idx - 1]]; onChange(s); };
  const moveDown = (idx) => { if (idx === sections.length - 1) return; const s = [...sections]; [s[idx], s[idx + 1]] = [s[idx + 1], s[idx]]; onChange(s); };

  const insertAtCursor = (idx, text) => {
    const quill = quillRefs.current[idx]?.getEditor();
    if (quill) {
      const range = quill.getSelection();
      const cursorPosition = range ? range.index : quill.getLength();
      quill.insertText(cursorPosition, text);
      quill.setSelection(cursorPosition + text.length);
    } else {
      update(idx, 'content', sections[idx].content + text);
    }
  };

  return (
    <div>
      {sections.map((s, idx) => (
        <div key={idx} style={{
          marginBottom: 16, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden',
          background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          {/* Section Header */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
            background: '#f8fafc', borderBottom: '1px solid #e2e8f0'
          }}>
            <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, minWidth: 20 }}>§{idx + 1}</span>
            <input className="form-control" style={{ fontWeight: 600, fontSize: 14, border: 'none', background: 'transparent', padding: '4px 0' }}
              placeholder="Section Title (e.g., Executive Summary)"
              value={s.title} onChange={e => update(idx, 'title', e.target.value)} />
            <div style={{ display: 'flex', gap: 2 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveUp(idx)} disabled={idx === 0}><ArrowUp size={12} /></button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveDown(idx)} disabled={idx === sections.length - 1}><ArrowDown size={12} /></button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(idx)} style={{ color: '#ef4444' }}><Trash2 size={12} /></button>
            </div>
          </div>
          {/* Section Body */}
          <div style={{ padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>Content — use {'{{placeholder}}'} for dynamic values</span>
              <PlaceholderToolbar onInsert={(text) => insertAtCursor(idx, text)} />
            </div>
            <div style={{ background: '#fff' }}>
              <ReactQuill
                ref={el => quillRefs.current[idx] = el}
                theme="snow"
                modules={quillModules}
                value={s.content}
                onChange={val => update(idx, 'content', val)}
                style={{ height: 200, marginBottom: 40 }}
              />
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={add} style={{ width: '100%', padding: 12, border: '2px dashed #e2e8f0' }}>
        <Plus size={16} /> Add Section
      </button>
    </div>
  );
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activeTab, setActiveTab] = useState('details');
  const [form, setForm] = useState({ name: '', pdf_title: '', document_type: 'quotation', category: '', default_validity_days: 30, default_terms: '', default_payment_terms: '', sections: [], is_default: false, is_favorite: false });

  const load = () => {
    setLoading(true);
    apiGet('/templates').then(setTemplates).catch(err => toast.error(String(err))).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(false);
    setForm({ name: '', pdf_title: '', document_type: 'quotation', category: '', default_validity_days: 30, default_terms: '', default_payment_terms: '', sections: [{ title: '', content: '' }], is_default: false, is_favorite: false });
    setActiveTab('details');
    setShowModal(true);
  };

  const openEdit = (t) => {
    const sections = Array.isArray(t.sections) ? t.sections : (typeof t.sections === 'string' ? JSON.parse(t.sections || '[]') : []);
    setForm({ ...t, sections });
    setEditing(t.id);
    setActiveTab('details');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) { await apiPut(`/templates/${editing}`, form); toast.success('Updated'); }
      else { await apiPost('/templates', form); toast.success('Created'); }
      setShowModal(false); setEditing(null); load();
    } catch (err) { toast.error(err.message); }
  };

  const handleClone = async (id) => {
    try { await apiPost(`/templates/${id}/clone`); toast.success('Cloned'); load(); }
    catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Templates</h2><p className="subtitle">Create reusable templates with dynamic placeholders</p></div>
        <button className="btn btn-primary" onClick={openNew}><Plus size={16} /> New Template</button>
      </div>
      <div className="page-body">
        {/* Placeholder guide */}
        <div className="card" style={{ marginBottom: 20, background: '#fefce8', border: '1px solid #fef08a' }}>
          <div className="card-body" style={{ padding: '12px 16px' }}>
            <strong style={{ fontSize: 13, color: '#854d0e' }}>💡 Template Placeholders</strong>
            <p style={{ fontSize: 12, color: '#a16207', marginTop: 4 }}>
              Use <code style={{ background: '#fef9c3', padding: '1px 4px', borderRadius: 3, fontWeight: 600 }}>{'{{company_name}}'}</code>,
              <code style={{ background: '#fef9c3', padding: '1px 4px', borderRadius: 3, fontWeight: 600 }}> {'{{grand_total}}'}</code>,
              <code style={{ background: '#fef9c3', padding: '1px 4px', borderRadius: 3, fontWeight: 600 }}> {'{{document_date}}'}</code> etc. in sections and terms.
              They auto-fill when creating documents.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Name</th><th>Type</th><th>Category</th><th>Sections</th><th>Default</th><th>Favorite</th><th>Actions</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7}><div className="loading-state"><div className="spinner" /></div></td></tr>
                ) : templates.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><h3>No templates</h3><p>Create your first template</p></div></td></tr>
                ) : templates.map(t => (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td><span style={{
                      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
                      background: t.document_type === 'proposal' ? '#eff6ff' : t.document_type === 'renewal' ? '#f0fdf4' : '#fef3c7',
                      color: t.document_type === 'proposal' ? '#1d4ed8' : t.document_type === 'renewal' ? '#15803d' : '#b45309'
                    }}>{t.document_type}</span></td>
                    <td>{t.category}</td>
                    <td><span style={{ color: '#6366f1', fontWeight: 500 }}>{Array.isArray(t.sections) ? t.sections.length : 0} sections</span></td>
                    <td>{t.is_default ? '✓' : ''}</td>
                    <td>{t.is_favorite ? <Star size={14} color="#f59e0b" fill="#f59e0b" /> : ''}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(t)}><Edit2 size={14} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleClone(t.id)}><Copy size={14} /></button>
                        <button className="btn btn-ghost btn-sm" onClick={async () => { if (confirm('Delete?')) { await apiDelete(`/templates/${t.id}`); load(); }}}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Template Editor Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 900, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3>{editing ? 'Edit' : 'New'} Template</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            {/* Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', padding: '0 20px' }}>
              {[
                { id: 'details', label: 'Details' },
                { id: 'sections', label: `Sections (${form.sections.length})` },
                { id: 'terms', label: 'Terms & Payment' },
              ].map(tab => (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
                  style={{
                    padding: '10px 16px', fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
                    background: 'transparent', color: activeTab === tab.id ? '#1a56db' : '#64748b',
                    borderBottom: activeTab === tab.id ? '2px solid #1a56db' : '2px solid transparent'
                  }}>
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="modal-body" style={{ flex: 1, overflowY: 'auto' }}>
                {/* Details Tab */}
                {activeTab === 'details' && (
                  <>
                    <div className="form-row">
                      <div className="form-group"><label>Template Name *</label><input className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required placeholder="e.g., GPS Fleet Proposal" /></div>
                      <div className="form-group"><label>Title (Header on PDF) *</label>
                        <input className="form-control" value={form.pdf_title || ''} onChange={e => setForm({...form, pdf_title: e.target.value})} required placeholder="e.g., FLEET MANAGEMENT PROPOSAL" />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group"><label>Document Type *</label>
                        <select className="form-control" value={form.document_type} onChange={e => setForm({...form, document_type: e.target.value})}>
                          <option value="quotation">Quotation (QT)</option>
                          <option value="proposal">Proposal (PR)</option>
                          <option value="renewal">Renewal (RN)</option>
                        </select>
                      </div>
                      <div className="form-group"><label>Category</label><input className="form-control" value={form.category} onChange={e => setForm({...form, category: e.target.value})} placeholder="e.g., GPS Tracking, Dash Cameras" /></div>
                    </div>
                    <div className="form-row">
                      <div className="form-group"><label>Validity (days)</label><input className="form-control" type="number" value={form.default_validity_days ?? ''} onChange={e => setForm({...form, default_validity_days: e.target.value === '' ? '' : parseInt(e.target.value)})} /></div>
                    </div>
                    <div style={{ display: 'flex', gap: 20, marginTop: 8 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.is_default} onChange={e => setForm({...form, is_default: e.target.checked})} /> Default template for this type
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.is_favorite} onChange={e => setForm({...form, is_favorite: e.target.checked})} /> ⭐ Favorite
                      </label>
                    </div>
                  </>
                )}

                {/* Sections Tab */}
                {activeTab === 'sections' && (
                  <SectionEditor sections={form.sections} onChange={(sections) => setForm({...form, sections})} />
                )}

                {/* Terms Tab */}
                {activeTab === 'terms' && (
                  <>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label>Default Terms & Conditions</label>
                        <PlaceholderToolbar onInsert={(text) => setForm({...form, default_terms: form.default_terms + text})} />
                      </div>
                      <textarea className="form-control" value={form.default_terms} onChange={e => setForm({...form, default_terms: e.target.value})} style={{ minHeight: 160, fontFamily: "'Inter', sans-serif", fontSize: 13, lineHeight: 1.6 }} placeholder="Enter default terms and conditions..." />
                    </div>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label>Payment Terms</label>
                        <PlaceholderToolbar onInsert={(text) => setForm({...form, default_payment_terms: form.default_payment_terms + text})} />
                      </div>
                      <textarea className="form-control" value={form.default_payment_terms} onChange={e => setForm({...form, default_payment_terms: e.target.value})} style={{ minHeight: 120, fontFamily: "'Inter', sans-serif", fontSize: 13 }} placeholder="Enter payment terms..." />
                    </div>
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update Template' : 'Create Template'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
