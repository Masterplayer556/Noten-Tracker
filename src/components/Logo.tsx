/** Schriftzug "Noten" mit kleinem Stempel-Zeichen */
export function Logo({ big }: { big?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold ${big ? 'text-4xl' : 'text-xl'}`}>
      <span
        aria-hidden
        className={`stamp ink-accent ${big ? 'h-11 w-11 text-2xl' : 'h-8 w-8 text-base'}`}
        style={{ borderRadius: big ? 10 : 7 }}
      >
        6
      </span>
      <span className="marker">Noten</span>
    </span>
  )
}
