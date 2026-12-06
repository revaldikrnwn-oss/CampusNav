function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Kode atau data unik sudah digunakan.' });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: 'Data terkait tidak ditemukan atau masih digunakan.' });
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message
  });
}

module.exports = errorHandler;
