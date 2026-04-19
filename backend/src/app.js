const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const env = require('./config/env');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const customerRoutes = require('./routes/customers');
const productRoutes = require('./routes/products');
const priceListRoutes = require('./routes/priceLists');
const templateRoutes = require('./routes/templates');
const documentRoutes = require('./routes/documents');
const approvalRoutes = require('./routes/approvals');
const reportRoutes = require('./routes/reports');
const settingsRoutes = require('./routes/settings');
const employeeRoutes = require('./routes/employees');
const emailRoutes = require('./routes/email');

const app = express();

// Security
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: function(origin, callback) { callback(null, true); }, credentials: true }));

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500 });
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files for PDFs and uploads
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use('/pdfs', express.static(path.join(__dirname, '..', 'pdfs')));

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/price-lists', priceListRoutes);
app.use('/api/v1/templates', templateRoutes);
app.use('/api/v1/documents', documentRoutes);
app.use('/api/v1/approvals', approvalRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/email', emailRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Error handler
app.use(errorHandler);

module.exports = app;
