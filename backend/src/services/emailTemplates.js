function escape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function approvalRequestEmail({ documentNumber, preparedBy, grandTotal, appUrl }) {
  const total = Number(grandTotal || 0).toFixed(2);
  const link = appUrl ? `<p><a href="${escape(appUrl)}">Open document</a></p>` : '';
  return {
    subject: `Approval requested: ${documentNumber}`,
    html: `
      <p>A document is awaiting your approval.</p>
      <ul>
        <li><strong>Document:</strong> ${escape(documentNumber)}</li>
        <li><strong>Prepared by:</strong> ${escape(preparedBy)}</li>
        <li><strong>Grand total:</strong> ${total}</li>
      </ul>
      ${link}
    `.trim()
  };
}

function approvalDecisionEmail({ documentNumber, decision, approverName, comment, appUrl }) {
  const verb = decision === 'approved' ? 'approved' : 'rejected';
  const link = appUrl ? `<p><a href="${escape(appUrl)}">Open document</a></p>` : '';
  return {
    subject: `Document ${verb}: ${documentNumber}`,
    html: `
      <p>Your document <strong>${escape(documentNumber)}</strong> has been
      <strong>${verb}</strong> by ${escape(approverName)}.</p>
      ${comment ? `<p><em>Comment:</em> ${escape(comment)}</p>` : ''}
      ${link}
    `.trim()
  };
}

module.exports = { approvalRequestEmail, approvalDecisionEmail };
