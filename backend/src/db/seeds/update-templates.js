// Quick update script to patch existing template sections with placeholders
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', '..', '..', 'touchworld.db');
console.log('DB path:', dbPath);
const sqlite = new Database(dbPath);

const gpsProposalSections = JSON.stringify([
  {
    title: 'Executive Summary',
    content: 'Dear {{contact_person}},\n\nThank you for the opportunity to present our GPS fleet tracking solution to {{company_name}}. Touchworld Technology LLC is a leading provider of fleet management solutions in the UAE, and we are confident our technology will help optimize your fleet operations, reduce costs, and improve driver safety.\n\nThis proposal is valid until {{validity_date}}.'
  },
  {
    title: 'Proposed Solution',
    content: 'We propose implementing our comprehensive GPS Fleet Management Platform for {{company_name}}, which includes:\n\n• Real-time vehicle tracking on web and mobile applications\n• Automated geo-fence zone management with entry/exit alerts\n• Speed monitoring and violation notifications\n• Fuel consumption analysis and reporting\n• Driver behavior scoring (harsh braking, acceleration, cornering)\n• Trip history with route replay\n• Comprehensive fleet analytics dashboard\n\nThe total investment for this solution is AED {{grand_total}} (inclusive of 5% VAT).'
  },
  {
    title: 'Features & Benefits',
    content: '✅ Real-time GPS tracking — web + mobile access 24/7\n✅ Geo-fence alerts — know when vehicles enter or leave designated areas\n✅ Speed violation alerts — instant notifications via SMS/email\n✅ Trip reports — detailed trip history with distance, duration, and stops\n✅ Fuel monitoring — track consumption and detect anomalies\n✅ Driver scoring — identify risky driving patterns\n✅ Maintenance alerts — scheduled service reminders per vehicle\n✅ 24/7 technical support — dedicated support line'
  },
  {
    title: 'Scope of Work',
    content: 'Phase 1: Setup & Installation\n1. Supply GPS tracking hardware ({{items_count}} units)\n2. Professional installation in {{company_name}} vehicles\n3. Platform configuration and customization\n\nPhase 2: Training & Go-Live\n4. Admin user training (2 hours on-site)\n5. Driver mobile app training\n6. Go-live with 48-hour monitoring period\n\nPhase 3: Ongoing Support\n7. 12 months platform subscription\n8. 12 months technical support\n9. Quarterly performance review meetings'
  },
  {
    title: 'Timeline',
    content: 'Upon acceptance and payment confirmation:\n\n• Hardware delivery: 2-3 business days\n• Installation: 3-5 business days\n• Training & Go-Live: 1-2 business days\n• Total project duration: ~2 weeks'
  }
]);

const dashProposalSections = JSON.stringify([
  {
    title: 'Executive Summary',
    content: 'Dear {{contact_person}},\n\nTouchworld Technology LLC proposes advanced dash camera solutions for {{company_name}} to enhance fleet safety, reduce accident liability, and monitor driver behavior in real-time.\n\nThe total investment is AED {{grand_total}} inclusive of VAT.'
  },
  {
    title: 'Proposed Solution',
    content: 'We recommend our AI-powered dash camera system with the following capabilities:\n\n• Full HD 1080p dual cameras (front + cabin)\n• AI-powered driver fatigue detection\n• Advanced Driver Assistance System (ADAS)\n• Real-time video streaming to management dashboard\n• Cloud storage with 30-day retention\n• Integration with GPS tracking platform\n\nOur solution covers {{items_count}} vehicles in your fleet.'
  },
  {
    title: 'Scope of Work',
    content: '1. Supply and deliver dash camera hardware\n2. Professional installation in {{company_name}} vehicles\n3. Cloud platform setup and configuration\n4. User training for managers and fleet supervisors\n5. 12 months cloud storage subscription\n6. 12 months technical support and warranty'
  }
]);

const webProposalSections = JSON.stringify([
  {
    title: 'Project Overview',
    content: 'Dear {{contact_person}},\n\nThank you for choosing Touchworld Technology LLC for your website development needs. We will design and develop a modern, responsive website for {{company_name}} that establishes a strong professional online presence.\n\nProject investment: AED {{grand_total}} inclusive of VAT.'
  },
  {
    title: 'Scope of Work',
    content: '1. Discovery & Planning — understanding {{company_name}}\'s brand, goals, and target audience\n2. UI/UX Design — modern, mobile-first design with 2 rounds of revisions\n3. Responsive Development — HTML5, CSS3, JavaScript\n4. Content Integration — text, images, and videos\n5. SEO Optimization — on-page SEO for Google ranking\n6. Testing & QA — cross-browser and mobile testing\n7. Deployment & Training — launch and 2-hour admin training'
  },
  {
    title: 'Timeline',
    content: 'Phase 1: Discovery & Design — 1 week\nPhase 2: Development — 2 weeks\nPhase 3: Content & Testing — 3-5 days\nPhase 4: Launch & Training — 1 day\n\nTotal: Approximately 3-4 weeks from project kickoff.'
  }
]);

const generalProposalSections = JSON.stringify([
  {
    title: 'Introduction',
    content: 'Dear {{contact_person}},\n\nThank you for the opportunity to present this proposal to {{company_name}}. Touchworld Technology LLC is committed to delivering high-quality technology solutions tailored to your specific needs.'
  },
  {
    title: 'Proposed Solution',
    content: 'Please describe the proposed solution for {{company_name}} here.\n\nTotal investment: AED {{grand_total}} (inclusive of 5% VAT).'
  },
  {
    title: 'Scope of Work',
    content: '1. [Define deliverable 1]\n2. [Define deliverable 2]\n3. [Define deliverable 3]\n4. Training and documentation\n5. Ongoing support'
  },
]);

// Update existing templates
try {
  const templates = sqlite.prepare('SELECT id, name FROM templates').all();
  
  for (const t of templates) {
    if (t.name.includes('GPS') && t.name.includes('Proposal')) {
      sqlite.prepare('UPDATE templates SET sections = ? WHERE id = ?').run(gpsProposalSections, t.id);
      console.log(`✅ Updated: ${t.name}`);
    } else if (t.name.includes('Dash') && t.name.includes('Proposal')) {
      sqlite.prepare('UPDATE templates SET sections = ? WHERE id = ?').run(dashProposalSections, t.id);
      console.log(`✅ Updated: ${t.name}`);
    } else if (t.name.includes('Website') && t.name.includes('Proposal')) {
      sqlite.prepare('UPDATE templates SET sections = ? WHERE id = ?').run(webProposalSections, t.id);
      console.log(`✅ Updated: ${t.name}`);
    } else if (t.name.includes('General') && t.name.includes('Proposal')) {
      sqlite.prepare('UPDATE templates SET sections = ? WHERE id = ?').run(generalProposalSections, t.id);
      console.log(`✅ Updated: ${t.name}`);
    }
  }
  
  console.log('\n✅ Template sections updated with {{placeholder}} syntax');
} catch (err) {
  console.error('Error:', err.message);
}
