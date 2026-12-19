// Silueta d'una persona, plena. La fan servir les llistes de perfils (intèrprets i persones d'una actuació).

// La mida i el color els posa qui la fa servir, amb className
export default function IconaPersona({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="11" r="8.5" fill="currentColor" />
      <path d="M5 38 V33 a10 10 0 0 1 10 -10 H25 a10 10 0 0 1 10 10 V38 Z" fill="currentColor" />
    </svg>
  );
}
