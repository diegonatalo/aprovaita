import { loadRenderedBank } from "@/lib/bank";

// Banco completo, gerado no build como arquivo estático. Simulado e revisão o baixam só quando
// precisam dos textos; assim o HTML dessas páginas (e o prefetch delas) não carrega as questões.
export function GET() {
  return Response.json(loadRenderedBank());
}
