import { redirect } from "next/navigation";

export default function LegacyVerifyRedirectPage() {
  redirect("/verify");
}
