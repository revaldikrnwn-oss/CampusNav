USE campusnav;

UPDATE rooms
SET nama_ruangan = TRIM(
  CASE
    WHEN LOWER(RTRIM(nama_ruangan)) LIKE '% (perkiraan)' THEN
      LEFT(RTRIM(nama_ruangan), CHAR_LENGTH(RTRIM(nama_ruangan)) - CHAR_LENGTH(' (perkiraan)'))
    WHEN LOWER(RTRIM(nama_ruangan)) LIKE '% (parkiran)' THEN
      LEFT(RTRIM(nama_ruangan), CHAR_LENGTH(RTRIM(nama_ruangan)) - CHAR_LENGTH(' (parkiran)'))
  END
)
WHERE LOWER(RTRIM(nama_ruangan)) LIKE '% (perkiraan)'
   OR LOWER(RTRIM(nama_ruangan)) LIKE '% (parkiran)';
