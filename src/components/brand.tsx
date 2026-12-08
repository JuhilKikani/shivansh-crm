import { Blend } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="brand"><span className="brand-mark"><Blend size={22} /></span>{!compact && <span><strong>Shivansh CRM</strong></span>}</span>;
}
