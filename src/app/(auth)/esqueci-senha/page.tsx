import { mailEnabled } from "@/lib/mail";
import { ForgotForm } from "./forgot-form";

export const metadata = { title: "Recuperar senha" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <ForgotForm mail={mailEnabled()} />;
}
