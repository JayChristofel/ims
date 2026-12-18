-- Kolom app_roles.permissions digantikan tabel app_role_permissions (migrasi 20261218000002).
-- Dijalankan setelah versi aplikasi yang membaca tabel relasi terpasang. Isinya sudah disalin.
ALTER TABLE public.app_roles DROP COLUMN IF EXISTS permissions;
