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

function Source({ cite }: { cite: Cite }) {
  const s = SOURCES[cite.src];
  return (
    <p className="text-xs text-zinc-500">
      출처: {s.no} {s.title}
      {cite.at && ` ${cite.at}`}
    </p>
  );
}

const h2 = "text-xl font-bold text-zinc-950 dark:text-zinc-50";
const card = "rounded-xl border border-zinc-200 p-5 dark:border-zinc-800";

export default function SafetyPage() {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 dark:bg-black">
      <main className="flex w-full max-w-2xl flex-1 flex-col gap-12 px-4 py-10 sm:px-10 sm:py-16">
        <header className="flex flex-col gap-3">
          <Link href="/" className="text-sm text-zinc-600 underline dark:text-zinc-400">← 홈</Link>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">학교 안전관리 안내</h1>
          <p className="text-zinc-600 dark:text-zinc-400">메타버스 초등학교(가상) · 교직원용 · 외부인 출입 관리와 무단 침입 대응</p>
          <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            시제품입니다. 실제 대응은 소속 학교의 매뉴얼과 교육청 지침을 따르세요. 역할 배정은 학교 여건에 따라 바뀔 수 있습니다.
          </p>
        </header>

        <section aria-labelledby="emergency" className="flex flex-col gap-4 rounded-xl border-2 border-red-600 bg-red-50 p-5 dark:bg-red-950/40">
          <h2 id="emergency" className="text-xl font-bold text-red-700 dark:text-red-400">🚨 무단 침입·흉기 난동 발생 시</h2>
          <div className="grid grid-cols-2 gap-3">
            <a href="tel:112" className="flex min-h-14 items-center justify-center rounded-lg bg-red-600 text-lg font-bold text-white hover:bg-red-700">112 신고</a>
            <a href="tel:119" className="flex min-h-14 items-center justify-center rounded-lg bg-orange-600 text-lg font-bold text-white hover:bg-orange-700">119 신고</a>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-zinc-950 dark:text-zinc-50">락다운 방송 문구</p>
            <p className="rounded-lg bg-white p-3 text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">“{LOCKDOWN_BROADCAST}”</p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-zinc-950 dark:text-zinc-50">락다운이란</p>
            <p className="text-zinc-800 dark:text-zinc-200">{LOCKDOWN}을 말합니다.</p>
          </div>
          <a href="#roles" className="font-medium text-red-700 underline dark:text-red-400">내 역할의 할 일 보기 ↓</a>
          <Source cite={{ src: "manual", at: "2쪽" }} />
        </section>

        <section id="roles" aria-labelledby="roles-h" className="flex flex-col gap-4">
          <h2 id="roles-h" className={h2}>역할별 할 일</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">경찰관이 도착하기 전까지 학생과 교직원을 보호하기 위한 역할입니다. 내 역할을 눌러 펼치세요.</p>
          <div className="flex flex-col gap-3">
            {ROLES.map((r) => (
              <details key={r.id} className={`${card} group`}>
                <summary className="flex min-h-11 cursor-pointer flex-col justify-center gap-0.5">
                  <span className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">{r.name}</span>
                  <span className="text-sm text-zinc-500">{r.members}</span>
                </summary>
                <div className="mt-4 flex flex-col gap-3">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{r.mission}</p>
                  <ol className="flex list-decimal flex-col gap-2 pl-6 text-zinc-800 dark:text-zinc-200">
                    {r.steps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                  <Source cite={r.cite} />
                  {r.extra && (
                    <div className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-900">
                      <p className="text-sm text-zinc-800 dark:text-zinc-200">보충: {r.extra.text}</p>
                      <Source cite={r.extra.cite} />
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="visitor-h" className="flex flex-col gap-4">
          <h2 id="visitor-h" className={h2}>방문자 출입 판단 도우미</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">질문에 답하면 해야 할 조치를 알려 줍니다. 입력한 내용은 저장되지 않습니다.</p>
          <VisitorGuide />
        </section>

        <section aria-labelledby="student-h" className="flex flex-col gap-4">
          <h2 id="student-h" className={h2}>학생 지도용 행동요령</h2>
          <div className={card}>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-zinc-800 dark:text-zinc-200">
              {STUDENT_GUIDE.map((s) => <li key={s}>{s}</li>)}
            </ul>
            <div className="mt-3"><Source cite={{ src: "studentGuide", at: "79쪽" }} /></div>
          </div>
        </section>

        <section aria-labelledby="rules-h" className="flex flex-col gap-4">
          <h2 id="rules-h" className={h2}>방문객 출입 수칙</h2>
          <ul className={`${card} flex flex-col gap-3`}>
            {VISITOR_RULES.map((r) => (
              <li key={r.text} className="flex flex-col gap-0.5">
                <span className="text-zinc-800 dark:text-zinc-200">{r.text}</span>
                <Source cite={r.cite} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="forms-h" className="flex flex-col gap-4">
          <h2 id="forms-h" className={h2}>필요한 서식</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">서식 양식은 학교마다 다르므로 소속 학교의 양식을 사용하세요.</p>
          <ul className={`${card} flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800`}>
            {FORMS.map((f) => (
              <li key={f.no} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
                <span className="font-medium text-zinc-950 dark:text-zinc-50">{f.name} <span className="text-sm font-normal text-zinc-500">({f.no})</span></span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">{f.when}</span>
              </li>
            ))}
          </ul>
          <Source cite={{ src: "guideline", at: "별지 제1~8호" }} />
        </section>

        <section aria-labelledby="sources-h" className="flex flex-col gap-3">
          <h2 id="sources-h" className={h2}>참고 자료</h2>
          <ul className="flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            {Object.values(SOURCES).map((s) => (
              <li key={s.no}>
                {s.no} {"url" in s ? (
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.title}</a>
                ) : s.title} — {s.by}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
