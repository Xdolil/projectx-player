// © 2026 Dolil — ProjectX Player (MIT)
// Une rangée de boutons dont un seul est actif (choix d'une valeur).
export default function Choix<T extends string | number>({ valeur, options, onChoix }: { valeur: T; options: [T, string][]; onChoix: (v: T) => void }) {
  return (
    <div className="choix">
      {options.map(([v, texte]) => (
        <button key={String(v)} className={`onglet ${v === valeur ? "actif" : ""}`} onClick={() => onChoix(v)}>
          {texte}
        </button>
      ))}
    </div>
  );
}
