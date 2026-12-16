-- Lampiran video laporan harian: naikkan batas bucket privat dari 10 MB ke 50 MB.
UPDATE storage.buckets SET file_size_limit = 52428800 WHERE id = 'attachments';
