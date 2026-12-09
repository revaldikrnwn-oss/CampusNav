function normalizeRole(role) {
  if (typeof role !== 'string') return role;
  const normalized = role.trim().toLowerCase();
  if (['administrator', 'super admin', 'superadmin'].includes(normalized)) {
    return 'super_admin';
  }
  if (['admin', 'admin sarpras', 'admin-sarpras'].includes(normalized)) {
    return 'admin_sarpras';
  }
  return normalized;
}

module.exports = { normalizeRole };
