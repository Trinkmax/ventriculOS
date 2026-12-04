import { Link } from 'react-router'
import { useDocumentTitle } from '@/lib/hooks.ts'
import { Screen } from '@/shell/AppShell.tsx'
import { Tex } from '@/tex/Tex.tsx'

export function NotFoundScreen() {
  useDocumentTitle('No encontrado')
  return (
    <Screen title="No encontrado">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center lg:py-28">
        <Tex pose="ayuda" width={132} />
        <h2 className="text-xl">Esta página no existe</h2>
        <p className="text-ink-2">
          Puede ser un enlace viejo, o una medición que se borró. Tus datos siguen donde estaban.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn btn-action">
            Ir a Medir
          </Link>
          <Link to="/pacientes" className="btn btn-line">
            Ver pacientes
          </Link>
        </div>
      </div>
    </Screen>
  )
}
