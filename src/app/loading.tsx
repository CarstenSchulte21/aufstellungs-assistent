import { headers } from "next/headers";
import Ladeansicht from "@/components/Ladeansicht";
import { istAppStart } from "@/lib/appstart";

// Next shows this while a page loads its data.
export default function Loading() {
  const h = headers();
  return <Ladeansicht appStart={istAppStart(h.get("referer"), h.get("host"))} />;
}
