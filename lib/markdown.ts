import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

// Tipos mínimos da árvore HAST, só o que os ajustes abaixo usam.
type Node = { type: string; value?: string; children?: Node[] };
type Element = Node & { type: "element"; tagName: string; properties: Record<string, unknown>; children: Node[] };

const isElement = (n: Node): n is Element => n.type === "element";
// `/caminho` sim, `//outro-site` não: o navegador abre o segundo como `https://outro-site`.
const SAFE_URL = /^(https?:|mailto:|#|\/(?!\/))/i;

const textOf = (node: Node): string => node.value ?? (node.children ?? []).map(textOf).join("");

const findAll = (node: Node, tagName: string): Element[] =>
  (node.children ?? []).flatMap((child) => [
    ...(isElement(child) && child.tagName === tagName ? [child] : []),
    ...findAll(child, tagName),
  ]);

/** "Tabela: Conceito, Exemplo": o nome da caixa vem dos títulos das colunas. */
const tableLabel = (table: Element) => {
  const columns = findAll(table, "th").map((th) => textOf(th).trim()).filter(Boolean);
  return columns.length ? `Tabela: ${columns.join(", ")}` : "Tabela";
};

/** Ajustes que o antigo componente react-markdown fazia: tabela com rolagem, caixa de seleção e links seguros. */
function adjust(node: Node) {
  if (!node.children) return;
  node.children = node.children.map((child) => {
    adjust(child);
    if (!isElement(child)) return child;
    if (child.tagName === "a" && typeof child.properties.href === "string" && !SAFE_URL.test(child.properties.href)) {
      child.properties.href = "";
    }
    if (child.tagName === "input" && child.properties.type === "checkbox") {
      child.properties.className = ["mr-2"];
    }
    // item de checklist: o texto do item vira o rótulo da caixa de seleção
    if (child.tagName === "li" && child.children.some((c) => isElement(c) && c.tagName === "input")) {
      child.children = [{ type: "element", tagName: "label", properties: {}, children: child.children } as Element];
    }
    if (child.tagName === "table") {
      // A caixa rola para o lado: com foco e nome, o teclado chega às colunas em qualquer navegador.
      const wrap: Element = {
        type: "element",
        tagName: "div",
        properties: { className: ["table-wrap"], role: "region", ariaLabel: tableLabel(child), tabIndex: 0 },
        children: [child],
      };
      return wrap;
    }
    return child;
  });
}

/** Tira os parágrafos de primeiro nível: para trechos curtos dentro de outro elemento (alternativas). */
function unwrapParagraphs(root: Node) {
  root.children = (root.children ?? []).flatMap((c) => (isElement(c) && c.tagName === "p" ? c.children : [c]));
}

const processor = (inline: boolean) =>
  unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(() => (tree: Node) => {
      adjust(tree);
      if (inline) unwrapParagraphs(tree);
    })
    .use(rehypeStringify);

const block = processor(false);
const inlineProcessor = processor(true);

/**
 * Converte Markdown (com GFM) em HTML. HTML bruto do texto não passa (é escapado),
 * então o resultado pode ir para `dangerouslySetInnerHTML`. Roda no servidor e no build.
 */
export function markdownToHtml(markdown: string, options: { inline?: boolean } = {}): string {
  if (options.inline) return String(inlineProcessor.processSync(escapeBlockStart(markdown)));
  return String(block.processSync(markdown));
}

/**
 * No modo inline, o começo do texto nunca abre bloco: a alternativa "7." virava uma lista
 * vazia começando em 7 (`<ol start="7"><li></li></ol>`), e "- x" ou "# x" virariam lista e título.
 */
function escapeBlockStart(markdown: string): string {
  return markdown.replace(
    /^(\s*)(?:(\d{1,9})([.)])(?=\s|$)|([-*+])(?=\s)|(#{1,6})(?=\s|$)|(>))/,
    (_, space: string, digits?: string, mark?: string, bullet?: string, hashes?: string, quote?: string) =>
      digits ? `${space}${digits}\\${mark}` : `${space}\\${bullet ?? hashes ?? quote}`,
  );
}
