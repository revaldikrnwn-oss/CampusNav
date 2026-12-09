USE campusnav;

SET @has_lecturer_column = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'schedules'
    AND COLUMN_NAME = 'nama_dosen'
);
SET @migration_sql = IF(
  @has_lecturer_column = 0,
  'ALTER TABLE schedules ADD COLUMN nama_dosen VARCHAR(150) DEFAULT NULL AFTER nama_mk',
  'SET @migration_noop = 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;
