/** MFA wajib secara bawaan; hanya mati bila LENSA_MFA=0 (dibaca saat runtime, tidak perlu build ulang). */
export const mfaRequired = (): boolean => process.env.LENSA_MFA !== "0";
