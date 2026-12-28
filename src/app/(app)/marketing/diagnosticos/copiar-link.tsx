"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui";

export function CopiarLink({ url }: { url: string }) {
  const [ok, setOk] = useState(false);
  return <Button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => setOk(true))}><Copy className="size-4" />{ok ? "Copiado!" : "Copiar link"}</Button>;
}
