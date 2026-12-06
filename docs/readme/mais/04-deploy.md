### 🌐 Deploy

O site é publicado na Vercel. Todas as páginas são geradas no build (sem servidor próprio), e as de conteúdo vêm de `generateStaticParams`.
A landing fica em `/` e o app em `/app`; os endereços antigos sem `/app` (`/conteudo/...`, `/simulado`...) redirecionam com 308 (`lib/redirects.ts`), então links e buscas antigas continuam valendo.
O endereço público fica em `lib/site.ts` (`https://aprovaita.vercel.app`); para outro domínio, defina `NEXT_PUBLIC_SITE_URL` no build. Ele alimenta o `sitemap.xml`, o `robots.txt` e os metadados.
