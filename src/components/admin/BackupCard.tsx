import { Download, FileUp, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { useConfirm } from '@/components/ui/dialog'
import { Button, Card, CardHeader } from '@/components/ui/primitives'
import { useAction, useServices } from '@/hooks/useApp'
import type { ParsedBackup } from '@/services/historySettingsBackup'
import { api } from '@/api/client'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import { downloadFile, formatDateTime } from '@/utils/browser'
import { Notice } from './AdminKit'

type Loaded =
  | (Extract<ParsedBackup, { ok: true }> & { fileName: string; kind: 'catalog' })
  | { kind: 'full'; fileName: string; raw: unknown; exportedAt: string; counts: Array<[string, number]> }

/** Copia completa del servidor (ver server/respaldo.ts): trae ventas, cajas, stock y fotos. */
function parseFull(json: unknown, fileName: string): Loaded | null {
  const r = json as { app?: string; tipo?: string; exportedAt?: string; tablas?: Record<string, unknown[]> } | null
  if (!r || r.app !== 'alma-sana' || r.tipo !== 'completa' || !r.tablas) return null
  const n = (k: string) => (Array.isArray(r.tablas![k]) ? r.tablas![k]!.length : 0)
  return {
    kind: 'full',
    fileName,
    raw: json,
    exportedAt: r.exportedAt ?? '',
    counts: [
      ['Productos', n('productos')],
      ['Fotos', n('imagenes')],
      ['Proveedores', n('proveedores')],
      ['Ventas', n('ventas')],
      ['Cajas', n('cajas')],
      ['Cálculos en el historial', n('calculos')],
    ],
  }
}

/** Exportar e importar la copia de seguridad completa (JSON). */
export function BackupCard() {
  const services = useServices()
  const confirm = useConfirm()
  const run = useAction()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)

  const [exporting, setExporting] = useState(false)
  const onExport = async () => {
    const day = new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD en hora local
    if (LOCAL_DATA) {
      downloadFile(`alma-sana-copia-${day}.json`, JSON.stringify(services.backup.exportBackup(), null, 2), 'application/json')
      return
    }
    setExporting(true)
    await run(async () => {
      const full = await api<unknown>('GET', '/respaldo')
      downloadFile(`alma-sana-copia-completa-${day}.json`, JSON.stringify(full), 'application/json')
    }, 'Copia descargada. Guardala en un lugar seguro (por ejemplo, un pendrive o tu correo).')
    setExporting(false)
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setLoaded(null)
    setError(null)
    if (!file) return
    try {
      const text = await file.text()
      const full = LOCAL_DATA ? null : parseFull(JSON.parse(text), file.name)
      if (full) {
        setLoaded(full)
        return
      }
      const result = services.backup.parseBackup(text)
      if (result.ok) setLoaded({ ...result, fileName: file.name, kind: 'catalog' })
      else setError(result.error)
    } catch {
      setError('No se pudo leer el archivo.')
    }
  }

  const onRestore = async () => {
    if (!loaded) return
    const ok = await confirm({
      title: '¿Reemplazar todos los datos?',
      description: (
        <>
          {loaded.kind === 'full' ? (
            <p>
              Se van a <strong className="font-medium text-ink">borrar todos los datos actuales</strong> (catálogo, fotos, ventas, cajas,
              stock, historial y configuración) y se reemplazan por los de la copia. Los PIN no cambian.
            </p>
          ) : (
            <p>
              Es una copia del catálogo: se reemplazan tipos, opciones, presentaciones, proveedores, productos, historial y
              configuración. <strong className="font-medium text-ink">Las ventas y cajas no se tocan.</strong>
            </p>
          )}
          <p className="mt-2">El cambio afecta a todos los dispositivos que usan la aplicación y no se puede deshacer.</p>
        </>
      ),
      confirmLabel: 'Reemplazar datos',
    })
    if (!ok) return
    setRestoring(true)
    if (loaded.kind === 'full') {
      const done = await run(() => api('POST', '/respaldo/restaurar', loaded.raw), 'Copia restaurada. Recargando…')
      setRestoring(false)
      if (done) window.setTimeout(() => window.location.reload(), 800)
      return
    }
    const done = await run(() => services.backup.restore(loaded.backup), 'Copia restaurada. Los datos ya están actualizados.')
    setRestoring(false)
    if (done) setLoaded(null)
  }

  const s = loaded?.kind === 'catalog' ? loaded.summary : null
  const exportedAt = loaded?.kind === 'full' ? loaded.exportedAt : s?.exportedAt
  const rows: Array<[string, number]> = loaded?.kind === 'full' ? loaded.counts : s
    ? [
        ['Tipos de producto', s.productTypes],
        ['Opciones comerciales', s.options],
        ['Presentaciones', s.presentations],
        ['Proveedores', s.suppliers],
        ['Productos', s.products],
        ['Cálculos en el historial', s.history],
      ]
    : []

  return (
    <Card>
      <CardHeader title="Copia de seguridad" description="Guardá todos los datos en un archivo, o recuperalos desde una copia anterior." />
      <div className="flex flex-col gap-5 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13.5px] font-medium">Exportar</p>
            <p className="text-[12.5px] text-muted">
              {LOCAL_DATA
                ? 'Descarga un archivo con todo: catálogo, productos, historial y configuración.'
                : 'Descarga un archivo con todo: catálogo, fotos, ventas, cajas, stock, historial y configuración.'}
            </p>
          </div>
          <Button onClick={() => void onExport()} disabled={exporting}>
            <Download /> {exporting ? 'Preparando…' : 'Descargar copia'}
          </Button>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13.5px] font-medium">Restaurar</p>
            <p className="text-[12.5px] text-muted">Reemplaza todos los datos por los de un archivo de copia. Antes, descargá una copia de lo actual.</p>
          </div>
          <Button onClick={() => inputRef.current?.click()}>
            <Upload /> Elegir archivo
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Archivo de copia de seguridad"
            onChange={(e) => void onFile(e)}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800 ring-1 ring-red-200 ring-inset">
            {error}
          </p>
        )}

        {loaded && (
          <div className="rounded-lg border border-line" aria-live="polite">
            <div className="flex items-start gap-3 border-b border-line px-4 py-3">
              <FileUp className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium">{loaded.fileName}</p>
                <p className="text-[12.5px] text-muted">
                  {loaded.kind === 'full' ? 'Copia completa' : 'Copia del catálogo'}
                  {exportedAt ? ` del ${formatDateTime(exportedAt)}` : ''}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 px-4 py-3 sm:grid-cols-3">
              {rows.map(([label, n]) => (
                <div key={label}>
                  <dt className="text-[12px] text-muted">{label}</dt>
                  <dd className="tnum text-[15px] font-semibold">{n}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
              <Notice tone="warning">
                Restaurar reemplaza <strong className="font-medium">todos</strong> los datos en <strong className="font-medium">todos los dispositivos</strong>.
                Te recomendamos descargar primero una copia de lo que tenés hoy.
              </Notice>
              <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={() => setLoaded(null)}>Cancelar</Button>
                <Button onClick={() => void onExport()} disabled={exporting}>
                  <Download /> Descargar copia actual
                </Button>
                <Button variant="danger" onClick={() => void onRestore()} disabled={restoring}>
                  {restoring ? 'Restaurando…' : 'Restaurar esta copia'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
