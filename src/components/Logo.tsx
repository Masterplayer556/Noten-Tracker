/** Schriftzug "Noten" mit dem App-Zeichen (Notengraph, siehe design/app-icon.svg) */
export function Logo({ big }: { big?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold ${big ? 'text-4xl' : 'text-xl'}`}>
      <img
        src={`${import.meta.env.BASE_URL}favicon.svg`}
        alt=""
        className={big ? 'h-11 w-11' : 'h-8 w-8'}
      />
      <span className="marker">Noten</span>
    </span>
  )
}
