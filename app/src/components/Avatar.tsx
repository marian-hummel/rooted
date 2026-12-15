// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Colorful placeholder pictures for people without a photo – without any files and without
// foreign servers: the person's ID always gives the same face (skin tone, hairstyle, hair
// color, clothes, background, sometimes glasses or a beard).
// Real photos will come from file storage later; this picture stays the fallback.

const SKIN = ["#f6d9c0", "#f2c9a5", "#e0a97c", "#c68a5b", "#9a6340", "#6f4529"];
const HAIR = ["#2b1d14", "#5a3a22", "#8d5524", "#c9a05b", "#b23a2a", "#222831", "#d9d4cc", "#7a4b8e"];
const BACKGROUND = ["#fde2e4", "#e2ece9", "#dfe7fd", "#fff1e6", "#e9e2fd", "#d8f3dc", "#fcefc7", "#d0f0fd", "#ffd6e0", "#e6f4ea"];
const CLOTHES = ["#4f6d7a", "#9bb7c4", "#e07a5f", "#81b29a", "#f2cc8f", "#3d405b", "#8e7dbe", "#5c8d89", "#d1495b", "#edae49"];

/** Small, stable hash (FNV-1a) – no randomness, always the same result. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
// `^` gives a signed number; `>>> 0` makes it positive again, otherwise the index would
// sometimes be negative and the color would be missing.
const pick = (list: string[], h: number, shift: number): string =>
  list[(((h >>> shift) ^ (h >>> (shift + 7))) >>> 0) % list.length] ?? "#cccccc";

function Hairstyle({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 0: // short
      return <path d="M32 42c0-14 8-22 18-22s18 8 18 22c-4-8-10-11-18-11s-14 3-18 11z" fill={color} />;
    case 1: // long (behind the head)
      return <path d="M30 46c-2-18 6-28 20-28s22 10 20 28v24c-4 0-6-2-6-6V44H36v20c0 4-2 6-6 6z" fill={color} />;
    case 2: // bun
      return (
        <>
          <circle cx="50" cy="19" r="8" fill={color} />
          <path d="M32 42c0-14 8-20 18-20s18 6 18 20c-4-8-10-11-18-11s-14 3-18 11z" fill={color} />
        </>
      );
    case 3: // curly
      return (
        <>
          {[[33, 36], [39, 27], [50, 23], [61, 27], [67, 36]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="8" fill={color} />
          ))}
        </>
      );
    case 4: // side parting
      return <path d="M31 46c-1-17 8-26 20-26 11 0 18 7 18 20-6-6-14-8-23-8-6 0-10 5-15 14z" fill={color} />;
    default: // bald
      return null;
  }
}

export default function Avatar({ id }: { id: string }) {
  const h = hash(String(id));
  const skin = pick(SKIN, h, 0);
  const hair = pick(HAIR, h, 3);
  const style = (h >>> 5) % 6;
  const hasBeard = style !== 1 && ((h >>> 11) % 7 === 0);
  const hasGlasses = (h >>> 14) % 4 === 0;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect width="100" height="100" fill={pick(BACKGROUND, h, 8)} />
      {style === 1 && <Hairstyle style={1} color={hair} />}
      <path d="M8 100c0-21 18-31 42-31s42 10 42 31z" fill={pick(CLOTHES, h, 17)} />
      <rect x="43" y="58" width="14" height="14" rx="5" fill={skin} />
      <ellipse cx="50" cy="45" rx="17" ry="20" fill={skin} />
      {hasBeard && <path d="M34 48c2 14 8 19 16 19s14-5 16-19c-4 6-9 9-16 9s-12-3-16-9z" fill={hair} />}
      {style !== 1 && <Hairstyle style={style} color={hair} />}
      {style === 1 && <path d="M33 40c4-6 10-9 17-9s13 3 17 9c-6-3-11-4-17-4s-11 1-17 4z" fill={hair} />}
      <circle cx="43" cy="46" r="1.9" fill="#2b2b2b" />
      <circle cx="57" cy="46" r="1.9" fill="#2b2b2b" />
      <path d="M44 54q6 5 12 0" fill="none" stroke="#7a3b2e" strokeWidth="1.8" strokeLinecap="round" />
      {hasGlasses && (
        <g fill="none" stroke="#2b2b2b" strokeWidth="1.5">
          <circle cx="43" cy="46" r="5.2" />
          <circle cx="57" cy="46" r="5.2" />
          <path d="M48.2 46h3.6" />
        </g>
      )}
    </svg>
  );
}
