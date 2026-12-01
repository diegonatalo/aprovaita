import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

// Tipos mínimos da árvore HAST, só o que os ajustes abaixo usam.
type Node = { type: string; children?: Node[] };
type Element = Node & { type: "element"; tagName: string; properties: Record<string, unknown>; children: Node[] };

const isElement = (n: Node): n is Element => n.type === "element";
const SAFE_URL = /^(https?:|mailto:|#|\/)/i;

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
    if (child.tagName === "table") {
      const wrap: Element = { type: "element", tagName: "div", properties: { className: ["table-wrap"] }, children: [child] };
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
  return String((options.inline ? inlineProcessor : block).processSync(markdown));
}
