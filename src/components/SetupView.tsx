import { startDemo } from '../data/demo'

/** Wird gezeigt, wenn die Supabase-Werte fehlen (.env bzw. GitHub-Secrets). Die Demo geht trotzdem. */
export function SetupView() {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="sheet margin-rule max-w-lg space-y-3 py-6 pr-6 pl-11">
        <h1 className="text-2xl font-extrabold">
          <span className="marker">Fast fertig</span>
        </h1>
        <p>Die App weiss noch nicht, mit welchem Supabase-Projekt sie sprechen soll.</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            <strong>Am Computer:</strong> Datei <code>.env.example</code> kopieren, Kopie <code>.env</code> nennen und die Project URL und den
            Publishable Key eintragen. Danach <code>npm run dev</code> neu starten.
          </li>
          <li>
            <strong>Auf GitHub Pages:</strong> Im Repository unter Settings → Secrets and variables → Actions die Secrets{' '}
            <code>VITE_SUPABASE_URL</code> und <code>VITE_SUPABASE_ANON_KEY</code> anlegen und den Workflow „Veröffentlichen“ neu starten.
          </li>
        </ol>
        <p className="muted text-sm">Schritt für Schritt erklärt im README.</p>
        <div className="border-t border-(--line) pt-4">
          <p className="text-sm font-semibold">Nur ausprobieren? Die Demo läuft ohne Login mit Beispielnoten.</p>
          <button className="btn-primary mt-3" onClick={startDemo}>
            Demo starten
          </button>
        </div>
      </div>
    </div>
  )
}
