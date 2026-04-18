'use client';
import { useState, useEffect } from 'react';

export default function SendEmailModal({ open, onClose, document, customer, onSent }) {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachPdf, setAttachPdf] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !document) return;
    setTo(customer?.email || '');
    setCc('');
    const typeLabel = document.type === 'quote' ? 'Quotation' : 'Proposal';
    setSubject(`${typeLabel} ${document.document_number} from Touchworld`);
    setBody(
      `<p>Dear ${customer?.contact_person || 'Customer'},</p>` +
      `<p>Please find attached ${typeLabel.toLowerCase()} <strong>${document.document_number}</strong> for your review.</p>` +
      `<p>Feel free to reach out with any questions.</p>` +
      `<p>Best regards,<br/>Touchworld</p>`
    );
    setAttachPdf(true);
    setError('');
  }, [open, document, customer]);

  async function handleSend() {
    setSending(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/email/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          documentId: document.id,
          to, cc: cc || undefined,
          subject,
          html: body,
          attachPdf
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Send failed');
      } else {
        onSent?.();
        onClose();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
      <div style={{ background: 'white', padding: 24, borderRadius: 8, width: 600, maxWidth: '90vw' }}>
        <h2 style={{ marginTop: 0 }}>Send document by email</h2>
        {error && <div style={{ color: 'red', marginBottom: 12 }}>{error}</div>}
        <label>To<br/>
          <input value={to} onChange={e => setTo(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>CC<br/>
          <input value={cc} onChange={e => setCc(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>Subject<br/>
          <input value={subject} onChange={e => setSubject(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>Body (HTML)<br/>
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={10} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>
          <input type="checkbox" checked={attachPdf} onChange={e => setAttachPdf(e.target.checked)} />
          {' '}Attach generated PDF
        </label>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onClose} disabled={sending}>Cancel</button>
          <button onClick={handleSend} disabled={sending || !to || !subject}>
            {sending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
