'use client';
import { useState, useEffect } from 'react';
import { apiPost } from '@/lib/api';
import { X, Send, Mail, Paperclip } from 'lucide-react';
import dynamic from 'next/dynamic';
import toast from 'react-hot-toast';
import 'react-quill-new/dist/quill.snow.css';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });

export default function SendEmailModal({ open, onClose, document, customer, onSent }) {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachPdf, setAttachPdf] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open || !document) return;
    setTo(customer?.email || '');
    setCc('');
    
    const docType = document.type || 'quote';
    const typeLabel = docType === 'quotation' ? 'Quotation' : docType === 'proposal' ? 'Proposal' : 'Document';
    
    setSubject(`${typeLabel} ${document.document_number} from Touchworld`);
    setBody(
      `<p>Dear ${customer?.contact_person || 'Customer'},</p>` +
      `<p><br></p>` +
      `<p>Please find attached ${typeLabel.toLowerCase()} <strong>${document.document_number}</strong> for your review.</p>` +
      `<p>Feel free to reach out with any questions.</p>` +
      `<p><br></p>` +
      `<p>Best regards,<br/>Touchworld</p>`
    );
    setAttachPdf(true);
  }, [open, document, customer]);

  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      ['link', 'clean']
    ]
  };

  async function handleSend(e) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiPost('/email/send', {
        documentId: document.id,
        to, cc: cc || undefined,
        subject,
        html: body,
        attachPdf
      });
      if (res.success) {
        toast.success('Email sent successfully');
        onSent?.();
        onClose();
      } else {
        toast.error(res.error || 'Failed to send email');
      }
    } catch (e) {
      toast.error(e.message || 'Failed to send email');
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 700, width: '100%' }}>
        <div className="modal-header" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Mail size={20} color="#1a56db" />
            <h3 style={{ margin: 0 }}>Send Document via Email</h3>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        
        <form onSubmit={handleSend}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label>To *</label>
                <input className="form-control" value={to} onChange={e => setTo(e.target.value)} required placeholder="recipient@example.com" />
              </div>
              <div className="form-group">
                <label>CC</label>
                <input className="form-control" value={cc} onChange={e => setCc(e.target.value)} placeholder="optional_cc@example.com" />
              </div>
            </div>

            <div className="form-group">
              <label>Subject *</label>
              <input className="form-control" value={subject} onChange={e => setSubject(e.target.value)} required />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Email Body (HTML) *</label>
              <div style={{ background: '#fff', borderRadius: 8 }}>
                <ReactQuill theme="snow" value={body} onChange={setBody} modules={quillModules} style={{ height: 260, paddingBottom: 42 }} />
              </div>
            </div>
          </div>
          
          <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0, fontWeight: 500, color: '#4b5563' }}>
                <input type="checkbox" checked={attachPdf} onChange={e => setAttachPdf(e.target.checked)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                <Paperclip size={16} color="#64748b" /> Attach generated PDF
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={sending}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={sending || !to || !subject || !body || body === '<p><br></p>'}>
                {sending ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Sending...
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Send size={16} /> Send Email
                  </span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
