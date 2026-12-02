"use client";

import { useState } from "react";
import { FLOW, SOURCES } from "./content";

const focus = "focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sky-600";

export default function VisitorGuide() {
  const [path, setPath] = useState(["start"]);
  const node = FLOW[path[path.length - 1]];
  const src = SOURCES[node.cite.src];
  const end = !node.options;

  return (
    <div
      className={`flex flex-col gap-4 rounded-2xl border p-5 shadow-sm ${
        node.emergency
          ? "border-red-700 bg-red-50 dark:border-red-500 dark:bg-red-950/50"
          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      }`}
    >
      <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
        {path.length}단계{end && " · 결과"}
      </p>
      <p aria-live="polite" className={`text-lg font-bold leading-snug ${node.emergency ? "text-red-800 dark:text-red-300" : "text-slate-900 dark:text-slate-50"}`}>
        {node.title}
      </p>
      {node.body && (
        <ul className="flex flex-col gap-2">
          {node.body.map((b) => (
            <li key={b} className="flex gap-3 leading-relaxed text-slate-800 dark:text-slate-200">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
              {b}
            </li>
          ))}
        </ul>
      )}
      {node.emergency && (
        <a href="tel:112" className={`flex min-h-12 items-center justify-center rounded-xl bg-red-700 text-lg font-bold text-white transition-colors hover:bg-red-800 ${focus}`}>
          112 신고
        </a>
      )}
      {node.options && (
        <div className="flex flex-col gap-2">
          {node.options.map((o) => (
            <button
              key={o.to + o.label}
              type="button"
              onClick={() => setPath([...path, o.to])}
              className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-left font-semibold text-slate-900 transition-colors hover:border-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-sky-400 dark:hover:bg-slate-800 ${focus}`}
            >
              {o.label}
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">출처: {src.no} {src.title}{node.cite.at && ` ${node.cite.at}`}</p>
      {path.length > 1 && (
        <div className="flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <button type="button" onClick={() => setPath(path.slice(0, -1))} className={`min-h-11 cursor-pointer rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${focus}`}>
            ← 이전
          </button>
          <button type="button" onClick={() => setPath(["start"])} className={`min-h-11 cursor-pointer rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${focus}`}>
            처음으로
          </button>
        </div>
      )}
    </div>
  );
}
