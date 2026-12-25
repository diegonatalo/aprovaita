import { loadBankIndex } from "@/lib/bank";
import { EXAM } from "@/lib/exam";
import { mockExamSize } from "@/lib/mock-exam";

/** Textos da landing (`/`). As seções ficam em `components/landing/`. */

const { portugues, matematica, legislacao, especificos } = EXAM.distribution;
/** Quantas questões reais o banco tem para um simulado (menos que a prova enquanto faltar alguma). */
const realQuestions = mockExamSize(loadBankIndex().index, "exam");
const realExam =
  realQuestions < EXAM.totalQuestions
    ? `O de questões reais da VUNESP tem ${realQuestions} por enquanto`
    : `O de questões reais da VUNESP também tem ${realQuestions}`;

export const HERO = {
  kicker: `${EXAM.position} · ${EXAM.exam}`,
  title: "Estude para o concurso da Câmara de Itanhaém num lugar só.",
  subtitle: `Todo o conteúdo do edital organizado em tópicos, com explicação e questões comentadas, simulados no tempo da prova e um caderno com tudo o que você errou.`,
  note: "Grátis, sem cadastro e funciona no celular, até sem internet.",
};

export type Step = { title: string; text: string };

export const STEPS: Step[] = [
  {
    title: "Estude por tópico",
    text: "Português, Matemática, Legislação e Específicos, cada tópico com resumo e questões para fixar.",
  },
  {
    title: "Treine no tempo da prova",
    text: `O simulado autoral tem ${EXAM.totalQuestions} questões em ${EXAM.durationMinutes / 60} horas, como a prova: ${portugues} de Português, ${matematica} de Matemática, ${legislacao} de Legislação e ${especificos} de Específicos.`,
  },
  {
    title: "Revise o que errou",
    text: "Cada erro vai para o caderno de erros, e o painel de progresso sugere o que estudar em seguida.",
  },
];

export type FeatureIcon = "book" | "exam" | "review" | "chart" | "offline" | "backup";

export type Feature = { icon: FeatureIcon; title: string; text: string };

export const FEATURES: Feature[] = [
  {
    icon: "book",
    title: "Conteúdo do edital",
    text: "Os tópicos do edital explicados em linguagem direta, com questões comentadas em cada um.",
  },
  {
    icon: "exam",
    title: "Simulados cronometrados",
    text: `O simulado de questões autorais tem ${EXAM.totalQuestions} questões, como a prova. ${realExam}. A correção sai na hora.`,
  },
  {
    icon: "review",
    title: "Caderno de erros",
    text: "As questões que você errou ficam guardadas para refazer até acertar.",
  },
  {
    icon: "chart",
    title: "Progresso por área",
    text: "Veja quanto do edital já estudou, seu desempenho por área e o próximo tópico sugerido.",
  },
  {
    icon: "offline",
    title: "Funciona offline",
    text: "Depois da primeira visita, simulados, caderno de erros, progresso e os tópicos que você já abriu funcionam sem sinal.",
  },
  {
    icon: "backup",
    title: "Backup do progresso",
    text: "Exporte o progresso num arquivo para guardar ou continuar em outro aparelho.",
  },
];

export type Screenshot = { light: string; dark: string; alt: string };

/** Prints gerados por `e2e/screenshots.spec.ts` (nunca à mão). */
export const SCREENSHOT: Screenshot = {
  light: "/landing/inicio-claro.webp",
  dark: "/landing/inicio-escuro.webp",
  alt: "Tela inicial do Aprova Ita com a contagem para a prova, o progresso geral e as áreas de estudo.",
};

export type Faq = { question: string; answer: string };

export const FAQ: Faq[] = [
  { question: "É grátis?", answer: "É. Não tem plano pago, cadastro nem anúncio." },
  {
    question: "Onde fica o meu progresso?",
    answer: "Só no seu navegador. Nada do que você estuda ou responde vai para um servidor.",
  },
  {
    question: "Como levo o progresso para o celular?",
    answer: "Em Progresso, exporte o backup num aparelho e importe no outro.",
  },
  {
    question: "É oficial?",
    answer:
      "Não. É um material de estudo independente, sem ligação com a Câmara nem com a VUNESP. Confira sempre o edital oficial.",
  },
];

export type Photo = { src: string; alt: string };

/** Foto do Unsplash (licença livre), guardada em `public/landing/`. */
export const PHOTO: Photo = { src: "/landing/estudo.webp", alt: "Mão escrevendo num caderno aberto com uma caneta laranja." };

/** Fatos da prova, lidos de `lib/exam.ts` (fonte única dos parâmetros). */
export const EXAM_FACTS = [
  `${EXAM.totalQuestions} questões`,
  `${EXAM.durationMinutes / 60} horas de prova`,
  EXAM.exam,
  `Nota mínima ${EXAM.cutoffScore}`,
];
