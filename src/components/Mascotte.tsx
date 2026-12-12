// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  Mascotte : le logo ProjectX Player avec deux yeux qui suivent la souris.
// =====================================================================
import { useEffect, useRef } from "react";

type Props = { taille?: number; miroir?: boolean; className?: string };

export default function Mascotte({ taille = 200, miroir = false, className = "" }: Props) {
  const racine = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bouger = (e: MouseEvent) => {
      racine.current?.querySelectorAll<HTMLElement>(".pupille").forEach((pupille) => {
        const oeil = pupille.parentElement!.getBoundingClientRect();
        const angle = Math.atan2(e.clientY - (oeil.top + oeil.height / 2), e.clientX - (oeil.left + oeil.width / 2));
        const rayon = oeil.width * 0.22;
        // Mascotte retournée (miroir) : l'axe horizontal est inversé, on compense.
        const dx = Math.cos(angle) * rayon * (miroir ? -1 : 1);
        pupille.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${Math.sin(angle) * rayon}px))`;
      });
    };
    window.addEventListener("mousemove", bouger);
    return () => window.removeEventListener("mousemove", bouger);
  }, [miroir]);

  return (
    <div
      ref={racine}
      className={`mascotte ${className}`}
      style={{ width: taille, height: taille, transform: miroir ? "scaleX(-1)" : undefined }}
    >
      <img src="/logo.png" alt="" draggable={false} />
      <span className="oeil" style={{ left: "27%", top: "23%" }}><span className="pupille" /></span>
      <span className="oeil" style={{ left: "45%", top: "23%" }}><span className="pupille" /></span>
      <span className="ombre-sol" />
    </div>
  );
}
