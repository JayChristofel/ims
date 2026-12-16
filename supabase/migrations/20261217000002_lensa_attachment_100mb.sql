-- Lampiran Anteseden sampai 100 MB (server sendiri). Batas per jenis tetap ditegakkan di API.
UPDATE storage.buckets SET file_size_limit = 104857600 WHERE id = 'attachments';
