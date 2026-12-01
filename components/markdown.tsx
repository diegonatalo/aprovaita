import { RichText } from "./rich-text";
import { markdownToHtml } from "@/lib/markdown";

/**
 * Renderiza Markdown (explicações) no servidor. Tabelas ganham rolagem horizontal no celular.
 * Só em Server Components: o conversor não vai para o navegador. No cliente, use `RichText`
 * com o HTML pronto de `RenderedQuestion`.
 */
export const Markdown = ({
  children,
  className = "",
  inline = false,
}: {
  children: string;
  className?: string;
  /** Sem parágrafos: para trechos curtos dentro de outro elemento (alternativas). */
  inline?: boolean;
}) => <RichText html={markdownToHtml(children, { inline })} className={className} inline={inline} />;
