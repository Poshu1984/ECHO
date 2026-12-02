// Responsive brand images: the same pictures in a few widths (WebP), so a
// phone downloads a small file and a high-density screen still gets a sharp
// one. The original PNG stays as `src` for any browser without WebP.
// Width/height are the originals' so the browser reserves space (no jump).

export const MASCOT_WIDTHS = [160, 320, 480];
export const LINEUP_WIDTHS = [320, 640, 960];
const WHO = new Set(["koto", "pip", "nami"]);
const LOOKS = new Set(["hello", "focus", "celebrate"]);

const srcSet = (name, widths) => widths.map((w) => `/brand/mascots/sized/${name}-${w}.webp ${w}w`).join(", ");

export function mascotImg(who, look = "hello", sizes = "132px") {
  const w = WHO.has(who) ? who : "koto";
  const l = LOOKS.has(look) ? look : "hello";
  const name = `${w}-${l}`;
  return { src: `/brand/mascots/${name}.png`, srcSet: srcSet(name, MASCOT_WIDTHS), sizes, width: 720, height: 810 };
}

export function lineupImg(sizes = "(max-width: 400px) 86vw, 320px") {
  return { src: "/brand/mascots/lingostep-lineup.png", srcSet: srcSet("lingostep-lineup", LINEUP_WIDTHS), sizes, width: 1920, height: 810 };
}
