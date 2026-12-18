import { useEffect, useState } from "react";

export type Tier = "S" | "M" | "L";

export function tierFor(width: number): Tier {
  if (width < 480) return "S";
  if (width < 900) return "M";
  return "L";
}

export function useLayoutTier(): Tier {
  const [tier, setTier] = useState<Tier>(() => tierFor(window.innerWidth));
  useEffect(() => {
    const on = () => setTier(tierFor(window.innerWidth));
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return tier;
}
