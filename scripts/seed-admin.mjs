// Seeder super admin: npm run seed:admin
// Email, nama, dan kata sandi dibaca dari .env.local (SEED_ADMIN_*), tidak pernah ditulis di kode.
// Aman dijalankan ulang: akun yang sudah ada disetel ulang kata sandi dan hak aksesnya; MFA tidak diubah.
import { createClient } from "@supabase/supabase-js";

const fail = (message) => { console.error(message); process.exit(1); };
const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
const fullName = process.env.SEED_ADMIN_NAME?.trim() || "Super Admin";

if (!email?.includes("@")) fail("SEED_ADMIN_EMAIL belum diisi di .env.local.");
if (password.length < 12 || ![/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].every((re) => re.test(password)))
  fail("SEED_ADMIN_PASSWORD minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol.");

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data: list, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) fail(`Gagal membaca user: ${listError.message}`);
const existing = list.users.find((u) => u.email === email);

const { data, error } = existing
  ? await supabase.auth.admin.updateUserById(existing.id, { password, email_confirm: true })
  : await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
if (error) fail(`Gagal menyimpan akun: ${error.message}`);

const { error: profileError } = await supabase
  .from("user_profiles")
  .update({ full_name: fullName, role: "super_admin", clearance: "sangat_rahasia", front_access: ["politik", "bersenjata", "clandestine"], is_active: true })
  .eq("id", data.user.id);
if (profileError) fail(`Gagal menyetel hak akses: ${profileError.message}`);
console.log(`Super admin ${email} ${existing ? "diperbarui" : "dibuat"}.`);
