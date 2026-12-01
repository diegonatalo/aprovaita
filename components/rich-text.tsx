/** Mostra HTML já convertido de Markdown no servidor (sem HTML bruto do texto, ver `markdownToHtml`). */
export const RichText = ({
  html,
  className = "",
  inline = false,
}: {
  html: string;
  className?: string;
  /** Em `<span>`: para trechos curtos dentro de outro elemento (alternativas). */
  inline?: boolean;
}) => {
  const Root = inline ? "span" : "div";
  return <Root className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};
