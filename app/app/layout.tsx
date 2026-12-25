import { Nav } from "@/components/nav";
import { SaveFailedNotice } from "@/components/save-failed-notice";
import { UnreadableProgressNotice } from "@/components/unreadable-progress-notice";

/** O app (estudo, simulado, erros e progresso) mora em `/app`; a landing fica em `/`. */
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <>
      <Nav />
      <div className="md:pl-64">
        <main
          id="conteudo"
          className="enter pb-tab-bar mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:max-w-5xl lg:px-10 lg:pt-10"
        >
          <SaveFailedNotice />
          <UnreadableProgressNotice />
          {children}
        </main>
      </div>
    </>
  );
}
