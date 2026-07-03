import { initials, playerGradient } from "@/lib/theme";

export default function Avatar({
  id,
  name,
  size = 40,
  ring = false,
}: {
  id: string;
  name: string;
  size?: number;
  ring?: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-display font-semibold text-white shadow-lg ${
        ring ? "ring-4 ring-white/80" : ""
      }`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: playerGradient(id),
        boxShadow: `0 4px 14px -2px ${playerGradient(id).match(/#[0-9a-f]{6}/i)?.[0] ?? "#000"}66`,
      }}
      title={name}
    >
      {initials(name)}
    </div>
  );
}
