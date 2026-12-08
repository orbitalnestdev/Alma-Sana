import { Download, FileUp, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { useConfirm } from '@/components/ui/dialog'
import { Button, Card, CardHeader } from '@/components/ui/primitives'
import { useAction, useServices } from '@/hooks/useApp'
import type { ParsedBackup } from '@/services/historySettingsBackup'
import { downloadFile, formatDateTime } from '@/utils/browser'
import { Notice } from './AdminKit'

type Loaded = Extract<ParsedBackup, { ok: true }> & { fileName: string }

/** Exportar e importar la copia de seguridad completa (JSON). */
export function BackupCard() {
  const services = useServices()
  const confirm = useConfirm()
  const run = useAction()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)

  const onExport = () => {
    const backup = services.backup.exportBackup()
    const day = new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD en hora local
    downloadFile(`alma-sana-copia-${day}.json`, JSON.stringify(backup, null, 2), 'application/json')
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setLoaded(null)
    setError(null)
    if (!file) return
    try {
      const result = services.backup.parseBackup(await file.text())
      if (result.ok) setLoaded({ ...result, fileName: file.name })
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
          <p>
            Se van a <strong className="font-medium text-ink">borrar todos los datos actuales</strong> (tipos, opciones, presentaciones,
            proveedores, productos, historial y configuración) y se reemplazan por los de la copia.
          </p>
          <p className="mt-2">El cambio afecta a todos los dispositivos que usan la aplicación y no se puede deshacer.</p>
        </>
      ),
      confirmLabel: 'Reemplazar datos',
    })
    if (!ok) return
    setRestoring(true)
    const done = await run(() => services.backup.restore(loaded.backup), 'Copia restaurada. Los datos ya están actualizados.')
    setRestoring(false)
    if (done) setLoaded(null)
  }

  const s = loaded?.summary
  const rows: Array<[string, number]> = s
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
            <p className="text-[12.5px] text-muted">Descarga un archivo con todo: catálogo, productos, historial y configuración.</p>
          </div>
          <Button onClick={onExport}>
            <Download /> Descargar copia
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

        {loaded && s && (
          <div className="rounded-lg border border-line" aria-live="polite">
            <div className="flex items-start gap-3 border-b border-line px-4 py-3">
              <FileUp className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium">{loaded.fileName}</p>
                <p className="text-[12.5px] text-muted">Copia del {formatDateTime(s.exportedAt)}</p>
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
                <Button onClick={onExport}>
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
