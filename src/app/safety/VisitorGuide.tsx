"use client";

import { useState } from "react";
import { FLOW, SOURCES } from "./content";

export default function VisitorGuide() {
  const [path, setPath] = useState(["start"]);
  const node = FLOW[path[path.length - 1]];
  const src = SOURCES[node.cite.src];

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <p aria-live="polite" className={`text-lg font-semibold ${node.emergency ? "text-red-700 dark:text-red-400" : "text-zinc-950 dark:text-zinc-50"}`}>
        {node.title}
      </p>
      {node.body && (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-zinc-700 dark:text-zinc-300">
          {node.body.map((b) => <li key={b}>{b}</li>)}
        </ul>
      )}
      {node.emergency && (
        <a href="tel:112" className="flex min-h-12 items-center justify-center rounded-lg bg-red-600 font-bold text-white hover:bg-red-700">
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
              className="min-h-12 rounded-lg border border-zinc-300 px-4 text-left font-medium text-zinc-900 hover:border-zinc-500 dark:border-zinc-700 dark:text-zinc-100 dark:hover:border-zinc-500"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-zinc-500">출처: {src.no} {src.title}{node.cite.at && ` ${node.cite.at}`}</p>
      {path.length > 1 && (
        <div className="flex gap-2">
          <button type="button" onClick={() => setPath(path.slice(0, -1))} className="min-h-11 rounded-lg px-3 text-sm text-zinc-600 underline dark:text-zinc-400">
            ← 이전
          </button>
          <button type="button" onClick={() => setPath(["start"])} className="min-h-11 rounded-lg px-3 text-sm text-zinc-600 underline dark:text-zinc-400">
            처음으로
          </button>
        </div>
      )}
    </div>
  );
}
