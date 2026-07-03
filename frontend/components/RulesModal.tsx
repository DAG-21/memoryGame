"use client";

const RULES = [
  { icon: "🎯", title: "Find a match", text: "Flip two cards on your turn. Match them and you score a pair." },
  { icon: "🔁", title: "Go again", text: "Match a pair and (by default) you keep your turn." },
  { icon: "⚠️", title: "Penalty", text: "Flip a second card that doesn't match and you take a penalty. Hit the penalty limit and you lose instantly." },
  { icon: "🛡️", title: "Play it safe", text: "After your first flip, you can pass your turn instead of risking a penalty." },
  { icon: "🏆", title: "Win", text: "Whoever has the most pairs when the board clears wins — or the opponent wins if you hit the penalty limit first." },
];

export default function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0c071c]/72 p-6 backdrop-blur-md">
      <div className="duel-panel max-h-[90vh] w-full max-w-[460px] overflow-y-auto bg-[#1e163afa] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.5)] sm:p-[30px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="m-0 text-xl font-bold">🃏 Welcome to Memory Duel</h2>
          <button
            onClick={onClose}
            className="h-8 w-8 flex-none rounded-[10px] bg-white/10 text-lg text-[#B7AFD6] hover:bg-white/20"
          >
            ✕
          </button>
        </div>
        <p className="mb-5 text-[15px] text-[#B7AFD6]">
          Two players, one board. Take turns flipping cards to find matching pairs — but a wrong guess costs you.
        </p>
        <ul className="mb-6 space-y-3">
          {RULES.map((r) => (
            <li key={r.title} className="flex items-start gap-2.5 text-sm text-[#D7D2EE]">
              <span className="flex-none leading-none">{r.icon}</span>
              <span>
                <strong className="font-semibold text-white">{r.title}</strong> — {r.text}
              </span>
            </li>
          ))}
        </ul>
        <button onClick={onClose} className="duel-btn-primary w-full rounded-2xl py-3.5 text-base font-bold">
          Got it, let&apos;s play →
        </button>
      </div>
    </div>
  );
}
