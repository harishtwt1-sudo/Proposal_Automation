function getOwnershipFilter(user, tableAlias = '') {
  // If user is admin or manager, they see everything
  if (user.role === 'admin' || user.role === 'manager') {
    return {
      sql: '',
      param: null
    };
  }

  // Sales user sees only what they created
  const prefix = tableAlias ? `${tableAlias}.` : '';
  return {
    sql: `${prefix}created_by = $`, // The parameter index needs to be appended
    param: user.id
  };
}

module.exports = { getOwnershipFilter };
