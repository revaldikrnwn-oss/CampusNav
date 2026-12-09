ALTER TABLE users
  MODIFY role ENUM('super_admin','admin_sarpras','operator','user','Administrator')
  NOT NULL DEFAULT 'user';
