-- Pendaftaran dengan persetujuan admin.
-- Akun baru dari jalur mana pun (halaman Daftar, Studio, API) NONAKTIF sampai super admin mengaktifkannya.
-- approved_at kosong = belum pernah disetujui; membedakan pendaftar baru dari akun yang dinonaktifkan.
ALTER TABLE public.user_profiles ADD COLUMN approved_at TIMESTAMPTZ;
UPDATE public.user_profiles SET approved_at = created_at;
ALTER TABLE public.user_profiles ALTER COLUMN is_active SET DEFAULT false;

CREATE OR REPLACE FUNCTION public.set_approved_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.is_active AND NEW.approved_at IS NULL THEN
    NEW.approved_at = now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_approved_at
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_approved_at();

-- Tim pilihan pendaftar ikut tersimpan bersama profil (satu transaksi). Nilai di luar enum diabaikan.
-- Peran, clearance, front, dan status aktif TIDAK PERNAH diambil dari metadata pendaftar.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.user_profiles (id, full_name, team_cluster)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    (SELECT t FROM unnest(enum_range(NULL::public.source_type)) AS t WHERE t::text = NEW.raw_user_meta_data ->> 'team_cluster')
  );
  RETURN NEW;
END;
$$;
