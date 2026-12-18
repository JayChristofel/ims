-- audit_trigger_fn mengubah kolom id menjadi UUID, sedangkan baris penyesuaian peran bawaan memakai id
-- seperti 'viewer'. Perubahan peran sudah dicatat aplikasi (logAudit, resource_type 'app_roles'),
-- jadi trigger audit generik dilepas dari tabel ini saja. Fungsi audit lama tidak diubah.
DROP TRIGGER IF EXISTS audit_app_roles ON public.app_roles;
