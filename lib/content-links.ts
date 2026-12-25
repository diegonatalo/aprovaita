/**
 * Links internos do conteúdo que não abrem direto uma tela do app. O endereço antigo (`/conteudo/...`)
 * e a barra no fim dependem de um redirecionamento do servidor, que não existe sem internet.
 * `topicKeys` são os tópicos que existem ("area/slug").
 */
export const brokenLinks = (markdown: string, topicKeys: ReadonlySet<string>): string[] =>
  [...markdown.matchAll(/\]\((\/[^)\s]*)/g)]
    .map(([, href]) => href)
    .filter((href) => {
      const path = href.split("#")[0];
      if (!/^\/app(\/|$)/.test(path) || path.endsWith("/")) return true;
      const topic = /^\/app\/conteudo\/([^/]+\/.+)$/.exec(path);
      return topic !== null && !topicKeys.has(topic[1]);
    });
