"use client";
import { useState } from "react";
import { setName } from "@/lib/profile";
import { unlockAudio } from "@/lib/sound";

export function NameGate({
  title = "What should we call you?",
  cta = "Let's go",
  initial = "",
  onDone,
}: {
  title?: string;
  cta?: string;
  initial?: string;
  onDone?: () => void;
}) {
  const [value, setValue] = useState(initial);
  const valid = value.trim().length >= 1;
  return (
    <form
      className="flex flex-1 flex-col justify-center gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        unlockAudio();
        setName(value);
        onDone?.();
      }}
    >
      <h1 className="text-center text-3xl font-black">{title}</h1>
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={18}
        placeholder="Your nickname"
        aria-label="Nickname"
        className="rounded-2xl bg-white/10 px-5 py-4 text-center text-xl font-bold outline-none ring-2 ring-transparent placeholder:text-white/40 focus:ring-violet-400"
      />
      <button
        disabled={!valid}
        className="rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-4 text-lg font-black shadow-lg shadow-fuchsia-500/30 transition active:scale-[0.98] disabled:opacity-40"
      >
        {cta}
      </button>
    </form>
  );
}
