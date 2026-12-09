import type { Metadata } from "next";
import { ReviewApp } from "@/components/review-app";
import { loadBank } from "@/lib/bank";

export const metadata: Metadata = { title: "Caderno de erros", alternates: { canonical: "/app/revisao" } };

export default function ReviewPage() {
  const { info } = loadBank();
  return <ReviewApp info={info} />;
}
