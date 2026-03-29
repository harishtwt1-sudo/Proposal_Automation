const { body } = require('express-validator');

const loginValidator = [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];

const customerValidator = [
  body('company_name').notEmpty().withMessage('Company name required'),
  body('contact_person').notEmpty().withMessage('Contact person required'),
  body('email').optional().isEmail().withMessage('Valid email required'),
];

const productValidator = [
  body('product_code').notEmpty().withMessage('Product code required'),
  body('name').notEmpty().withMessage('Product name required'),
  body('default_price').isNumeric().withMessage('Default price must be numeric'),
];

const documentValidator = [
  body('type').isIn(['quotation', 'proposal', 'renewal']).withMessage('Invalid document type'),
  body('customer_id').isUUID().withMessage('Valid customer ID required'),
];

const templateValidator = [
  body('name').notEmpty().withMessage('Template name required'),
  body('document_type').isIn(['quotation', 'proposal', 'renewal']).withMessage('Invalid document type'),
];

module.exports = {
  loginValidator,
  customerValidator,
  productValidator,
  documentValidator,
  templateValidator,
};
