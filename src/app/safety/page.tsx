import type { Metadata } from "next";
import Link from "next/link";
import VisitorGuide from "./VisitorGuide";
import {
  FORMS,
  LOCKDOWN,
  LOCKDOWN_BROADCAST,
  ROLES,
  SOURCES,
  STUDENT_GUIDE,
  VISITOR_RULES,
  type Cite,
} from "./content";

export const metadata: Metadata = {
  title: "학교 안전관리 안내",
  description: "외부인 출입 관리와 무단 침입·흉기 난동 대응 안내 (시제품)",
};

// Tailwind는 정적 클래스만 생성하므로 역할별 색을 문자열 그대로 둔다.
const ROLE_STYLE: Record<string, { bar: string; badge: string }> = {
  chief: { bar: "border-l-slate-700 dark:border-l-slate-300", badge: "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900" },
  negotiation: { bar: "border-l-sky-700 dark:border-l-sky-400", badge: "bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-900" },
  broadcast: { bar: "border-l-amber-700 dark:border-l-amber-400", badge: "bg-amber-700 text-white dark:bg-amber-400 dark:text-slate-900" },
  firstaid: { bar: "border-l-emerald-700 dark:border-l-emerald-400", badge: "bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-900" },
  students: { bar: "border-l-indigo-700 dark:border-l-indigo-400", badge: "bg-indigo-700 text-white dark:bg-indigo-400 dark:text-slate-900" },
};

const NAV = [
  ["emergency", "긴급 대응"],
  ["roles", "역할별 할 일"],
  ["visitor", "출입 판단"],
  ["student", "학생 지도"],
  ["rules", "출입 수칙"],
  ["forms", "서식"],
  ["sources", "참고 자료"],
] as const;

const focus = "focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sky-600";
const card = "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

function Source({ cite }: { cite: Cite }) {
  const s = SOURCES[cite.src];
  return (
    <p className="text-xs text-slate-500 dark:text-slate-400">
      출처: {s.no} {s.title}
      {cite.at && ` ${cite.at}`}
    </p>
  );
}

function Heading({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 id={`${id}-h`} className="text-xl font-bold text-slate-900 dark:text-slate-50">{children}</h2>
      {sub && <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">{sub}</p>}
    </div>
  );
}

function AlertIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  );
}

function CallButton({ num, tone }: { num: string; tone: "red" | "orange" }) {
  const color = tone === "red" ? "bg-red-700 hover:bg-red-800" : "bg-orange-700 hover:bg-orange-800";
  return (
    <a href={`tel:${num}`} className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl ${color} text-lg font-bold text-white transition-colors ${focus}`}>
      <PhoneIcon />
      {num} 신고
    </a>
  );
}

export default function SafetyPage() {
  return (
    <div className="flex flex-1 flex-col bg-slate-50 pb-24 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-slate-900 text-white dark:bg-slate-900">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-6 sm:px-8">
          <Link href="/" className={`self-start text-sm text-slate-300 underline-offset-4 hover:underline ${focus}`}>← 홈</Link>
          <p className="text-sm font-semibold text-sky-300">메타버스 초등학교(가상) · 교직원용</p>
          <h1 className="text-3xl font-bold tracking-tight">학교 안전관리 안내</h1>
          <p className="text-[15px] leading-relaxed text-slate-300">외부인 출입 관리와 무단 침입·흉기 난동 대응</p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-6 sm:px-8">
        <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          시제품입니다. 실제 대응은 소속 학교의 매뉴얼과 교육청 지침을 따르세요. 역할 배정은 학교 여건에 따라 바뀔 수 있습니다.
        </p>

        <nav aria-label="이 페이지의 섹션">
          <ul className="flex flex-wrap gap-2">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className={`flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:border-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500 ${focus}`}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section id="emergency" aria-labelledby="emergency-h" className="flex scroll-mt-4 flex-col gap-4 rounded-2xl border-2 border-red-700 bg-red-50 p-5 dark:border-red-500 dark:bg-red-950/50">
          <h2 id="emergency-h" className="flex items-center gap-2 text-xl font-bold text-red-800 dark:text-red-300">
            <AlertIcon />
            무단 침입·흉기 난동 발생 시
          </h2>
          <div className="flex gap-3">
            <CallButton num="112" tone="red" />
            <CallButton num="119" tone="orange" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-red-800 dark:text-red-300">락다운 방송 문구</p>
            <blockquote className="rounded-xl bg-white p-4 text-[17px] font-medium leading-relaxed text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100">
              “{LOCKDOWN_BROADCAST}”
            </blockquote>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-red-800 dark:text-red-300">락다운이란</p>
            <p className="leading-relaxed text-slate-800 dark:text-slate-200">{LOCKDOWN}을 말합니다.</p>
          </div>
          <a href="#roles" className={`self-start font-semibold text-red-800 underline underline-offset-4 dark:text-red-300 ${focus}`}>내 역할의 할 일 보기 ↓</a>
          <Source cite={{ src: "manual", at: "2쪽" }} />
        </section>

        <section id="roles" aria-labelledby="roles-h" className="flex scroll-mt-4 flex-col gap-4">
          <Heading id="roles" sub="경찰관이 도착하기 전까지 학생과 교직원을 보호하기 위한 역할입니다. 내 역할을 눌러 펼치세요.">
            역할별 할 일
          </Heading>
          <div className="flex flex-col gap-3">
            {ROLES.map((r) => {
              const st = ROLE_STYLE[r.id];
              return (
                <details key={r.id} className={`group ${card} border-l-[6px] ${st.bar}`}>
                  <summary className={`flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-5 [&::-webkit-details-marker]:hidden ${focus}`}>
                    <span className="flex flex-1 flex-col gap-0.5">
                      <span className="text-lg font-bold text-slate-900 dark:text-slate-50">{r.name}</span>
                      <span className="text-sm text-slate-600 dark:text-slate-400">{r.members}</span>
                    </span>
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                  </summary>
                  <div className="flex flex-col gap-4 px-5 pb-5">
                    <p className="rounded-lg bg-slate-100 p-3 text-[15px] font-medium leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-200">{r.mission}</p>
                    <ol className="flex flex-col gap-3">
                      {r.steps.map((s, i) => (
                        <li key={s} className="flex gap-3">
                          <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.badge}`}>{i + 1}</span>
                          <span className="leading-relaxed text-slate-800 dark:text-slate-200">{s}</span>
                        </li>
                      ))}
                    </ol>
                    <Source cite={r.cite} />
                    {r.extra && (
                      <div className="flex flex-col gap-1 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
                        <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200"><strong>보충</strong> {r.extra.text}</p>
                        <Source cite={r.extra.cite} />
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </section>

        <section id="visitor" aria-labelledby="visitor-h" className="flex scroll-mt-4 flex-col gap-4">
          <Heading id="visitor" sub="질문에 답하면 해야 할 조치를 알려 줍니다. 입력한 내용은 저장되지 않습니다.">
            방문자 출입 판단 도우미
          </Heading>
          <VisitorGuide />
        </section>

        <section id="student" aria-labelledby="student-h" className="flex scroll-mt-4 flex-col gap-4">
          <Heading id="student" sub="학생에게 가르칠 무단 침입 대응 요령입니다.">학생 지도용 행동요령</Heading>
          <div className={`${card} p-5`}>
            <ul className="flex flex-col gap-3">
              {STUDENT_GUIDE.map((s) => (
                <li key={s} className="flex gap-3 leading-relaxed text-slate-800 dark:text-slate-200">
                  <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-700 dark:bg-sky-400" />
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-4"><Source cite={{ src: "studentGuide", at: "79쪽" }} /></div>
          </div>
        </section>

        <section id="rules" aria-labelledby="rules-h" className="flex scroll-mt-4 flex-col gap-4">
          <Heading id="rules">방문객 출입 수칙</Heading>
          <ul className={`${card} flex flex-col divide-y divide-slate-200 dark:divide-slate-800`}>
            {VISITOR_RULES.map((r) => (
              <li key={r.text} className="flex flex-col gap-1 p-4">
                <span className="leading-relaxed text-slate-800 dark:text-slate-200">{r.text}</span>
                <Source cite={r.cite} />
              </li>
            ))}
          </ul>
        </section>

        <section id="forms" aria-labelledby="forms-h" className="flex scroll-mt-4 flex-col gap-4">
          <Heading id="forms" sub="가이드라인의 별지 서식입니다. PDF는 새 창에서 열려 바로 인쇄할 수 있고, 한글은 고쳐 쓸 수 있는 파일(hwpx)로 내려받아집니다. 학교명(○○학교)은 비어 있으니 학교명을 적어 쓰세요. 소속 학교의 양식이 따로 있으면 그것을 우선 사용하세요.">필요한 서식</Heading>
          <ul className={`${card} flex flex-col divide-y divide-slate-200 dark:divide-slate-800`}>
            {FORMS.map((f, i) => (
              <li key={f.no} className="flex items-center gap-3 p-4">
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-50">
                    {f.name} <span className="whitespace-nowrap text-sm font-normal text-slate-500 dark:text-slate-400">{f.no}</span>
                  </span>
                  <span className="text-[15px] text-slate-600 dark:text-slate-400">{f.when}</span>
                </span>
                <span className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  <a
                    href={`/forms/form-${i + 1}.pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${f.no} ${f.name} PDF 열기 (새 창)`}
                    className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-800 transition-colors hover:border-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400 dark:hover:bg-slate-800 ${focus}`}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
                    PDF
                  </a>
                  <a
                    href={`/forms/form-${i + 1}.hwpx`}
                    aria-label={`${f.no} ${f.name} 한글(hwpx) 파일 내려받기`}
                    className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-800 transition-colors hover:border-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-sky-400 dark:hover:bg-slate-800 ${focus}`}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
                    한글
                  </a>
                </span>
              </li>
            ))}
          </ul>
          <Source cite={{ src: "guideline", at: "별지 제1~8호" }} />
        </section>

        <section id="sources" aria-labelledby="sources-h" className="flex scroll-mt-4 flex-col gap-3">
          <Heading id="sources">참고 자료</Heading>
          <ul className="flex flex-col gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {Object.values(SOURCES).map((s) => (
              <li key={s.no}>
                {s.no}{" "}
                {"url" in s ? (
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-4 ${focus}`}>{s.title}</a>
                ) : s.title}{" "}
                — {s.by}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-2xl gap-3">
          <CallButton num="112" tone="red" />
          <CallButton num="119" tone="orange" />
        </div>
      </div>
    </div>
  );
}
