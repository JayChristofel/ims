import { redirect } from "next/navigation";

// proxy.ts mengarahkan user yang belum login ke /login; selebihnya masuk dashboard.
export default function Home() {
  redirect("/dashboard");
}
