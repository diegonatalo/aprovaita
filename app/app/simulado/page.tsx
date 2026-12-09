import type { Metadata } from "next";
import { MockExamApp } from "@/components/mock-exam-app";
import { loadBankIndex } from "@/lib/bank";

export const metadata: Metadata = { title: "Simulados", alternates: { canonical: "/app/simulado" } };

export default function MockExamPage() {
  const { index, info } = loadBankIndex();
  return <MockExamApp index={index} info={info} />;
}
