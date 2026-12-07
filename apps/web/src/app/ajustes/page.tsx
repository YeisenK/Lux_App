'use client';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { AccountSettingsGroup } from '@/components/account/AccountSettingsGroup';
import { DailySettings } from '@/components/DailySettings';
import { PrayerSettings } from '@/components/prayer/PrayerSettings';
import { Banner, MoreInfo, SETTINGS_ICONS, ScreenHeader, SettingsGroup, SettingsRow, Tabs, ThemePicker, Toggle } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { SimpleModeSwitch } from '@/components/simple/SimpleModeSwitch';
import { StorageUsage } from '@/components/StorageUsage';
import { WidgetStyleSettings } from '@/components/WidgetStyleSettings';
import { useVersions } from '@/hooks/useBible';
import { useSettings } from '@/hooks/useSettings';
import { exportBackup, hasEncryptedDiary, importBackup } from '@/lib/backup';
import { DiaryExportOption, DiaryRestoreDialog, NO_DIARY_EXPORT, diaryExportPassword, type DiaryExportChoice } from '@/components/diary/DiaryBackup';
import { getDb } from '@/lib/db';
import { clearAll } from '@/lib/personal';
import { type UserSettings, DEFAULT_SETTINGS } from '@/lib/settings';
import { downloadText } from '@/lib/share';

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return <Tabs variant="segmented" semantics="filter" fill label={label} value={value} onChange={onChange} options={options.map((o) => ({ value: o.id, label: o.label }))} />;
}

const THEME_NAME: Record<UserSettings['theme'], string> = { black: 'Negro', dark: 'Azul noche', graphite: 'Grafito', light: 'Claro', sepia: 'Sepia', system: 'Sistema' };
const MARGIN_NAME: Record<UserSettings['margin'], string> = { narrow: 'Estrechos', normal: 'Normales', wide: 'Amplios' };
const MODE_NAME: Record<UserSettings['readingMode'], string> = { chapter: 'Capítulo', verse: 'Versículo', continuous: 'Continuo' };

export default function Page() {
  const { settings: s, update } = useSettings();
  const versions = useVersions();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [wipe, setWipe] = useState(false);
  const [wipePacks, setWipePacks] = useState(false);
  const [usageKey, setUsageKey] = useState(0);
  const [withBookFiles, setWithBookFiles] = useState(false);
  const [diaryChoice, setDiaryChoice] = useState<DiaryExportChoice>(NO_DIARY_EXPORT);
  const [restoreText, setRestoreText] = useState<string | null>(null);
  const [restoreErr, setRestoreErr] = useState<string | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  const toggleParallel = (code: string) => {
    const on = s.parallelVersions.includes(code);
    update({ parallelVersions: on ? s.parallelVersions.filter((c) => c !== code) : [...s.parallelVersions, code].slice(0, 4) });
  };

  async function doExport() {
    const diaryPassword = diaryExportPassword(diaryChoice);
    if (diaryPassword === null) {
      setMsg({ ok: false, text: 'Para incluir el diario, escribe la misma contraseña dos veces (mínimo 8 caracteres).' });
      return;
    }
    const b = await exportBackup(getDb(), { includeBookFiles: withBookFiles, diaryPassword });
    try {
      const how = await downloadText(`biblia-copia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(b, null, 2));
      setMsg({ ok: true, text: how === 'shared' ? 'Copia de seguridad lista: elige dónde guardarla.' : 'Copia de seguridad descargada.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'No se pudo exportar' });
    }
  }
  async function applyImport(text: string, diaryPassword?: string) {
    const r = await importBackup(getDb(), text, { diaryPassword });
    await qc.invalidateQueries();
    const stored = await getDb().settings.get('main');
    if (stored) update(stored.value);
    const diaryNote = r.diarySkipped ? ' El diario no se restauró (no se indicó contraseña).' : r.diaryEntries ? `, ${r.diaryEntries} entradas del diario` : '';
    setMsg({ ok: true, text: `Importado: ${r.bookmarks} marcadores, ${r.history} entradas de historial${r.position ? ', posición de lectura' : ''}${r.settings ? ', ajustes' : ''}${r.repositories ? `, ${r.repositories} repositorios` : ''}${r.dailyFavorites || r.dailyHistory ? `, ${r.dailyFavorites} favoritos y ${r.dailyHistory} días del versículo` : ''}${r.books || r.annotations ? `, ${r.books} libros importados y ${r.annotations} anotaciones` : ''}${diaryNote}.` });
  }
  async function doImport(file: File) {
    try {
      const text = await file.text();
      if (hasEncryptedDiary(text)) {
        setRestoreErr(null);
        setRestoreText(text);
        return;
      }
      await applyImport(text);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'No se pudo importar' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }
  async function doRestoreWithPassword(password: string | undefined) {
    if (!restoreText) return;
    setRestoreBusy(true);
    setRestoreErr(null);
    try {
      await applyImport(restoreText, password);
      setRestoreText(null);
    } catch (e) {
      setRestoreErr(e instanceof Error ? e.message : 'No se pudo importar');
    } finally {
      setRestoreBusy(false);
    }
  }
  async function doWipe() {
    await clearAll(getDb(), { packs: wipePacks });
    try {
      localStorage.clear();
    } catch {
      /* ignorar */
    }
    update(DEFAULT_SETTINGS as UserSettings);
    await qc.invalidateQueries();
    setWipe(false);
    setUsageKey((k) => k + 1);
    setMsg({ ok: true, text: 'Datos borrados.' });
  }

  return (
    <div className="mx-auto max-w-read">
      <ScreenHeader back="/mas/" title="Ajustes" subtitle="Apariencia, lectura, oración y tus datos. Todo se guarda en este dispositivo." />
      <AccountSettingsGroup />

      <SettingsGroup id="ap" title="Apariencia y lectura" flush>
        <SettingsRow icon={SETTINGS_ICONS.theme} label="Tema" value={THEME_NAME[s.theme]}>
          <div className="pb-1 pt-2"><ThemePicker value={s.theme} onChange={(theme) => update({ theme })} /></div>
          <MoreInfo>Negro es el predeterminado: sobrio, con acento plata e ideal para pantallas OLED. Azul noche es el oscuro anterior, con acento dorado, y Grafito lleva acento bronce. Sepia está pensado para leer la Biblia con luz cálida. Con Claro o Sepia, la oración se muestra siempre en oscuro. Sistema usa Negro o Claro según el teléfono.</MoreInfo>
        </SettingsRow>
        <SettingsRow icon={SETTINGS_ICONS.size} label="Tamaño de letra" value={`${Math.round(s.fontScale * 100)} %`}>
          <input type="range" aria-label="Tamaño de letra" min={0.8} max={1.8} step={0.05} value={s.fontScale} onChange={(e) => update({ fontScale: Number(e.target.value) })} className="block h-11 w-full" />
        </SettingsRow>
        <SettingsRow icon={SETTINGS_ICONS.lines} label="Interlineado" value={s.lineHeight.toFixed(2)}>
          <input type="range" aria-label="Interlineado" min={1.3} max={2.2} step={0.05} value={s.lineHeight} onChange={(e) => update({ lineHeight: Number(e.target.value) })} className="block h-11 w-full" />
        </SettingsRow>
        <SettingsRow icon={SETTINGS_ICONS.margins} label="Márgenes" value={MARGIN_NAME[s.margin]}>
          <div className="pb-1"><Seg<UserSettings['margin']> label="Márgenes" value={s.margin} onChange={(margin) => update({ margin })} options={[{ id: 'narrow', label: 'Estrechos' }, { id: 'normal', label: 'Normales' }, { id: 'wide', label: 'Amplios' }]} /></div>
        </SettingsRow>
        <SettingsRow icon={SETTINGS_ICONS.mode} label="Modo de lectura" value={MODE_NAME[s.readingMode]}>
          <div className="pb-1"><Seg<UserSettings['readingMode']> label="Modo de lectura" value={s.readingMode} onChange={(readingMode) => update({ readingMode })} options={[{ id: 'chapter', label: 'Capítulo' }, { id: 'verse', label: 'Versículo' }, { id: 'continuous', label: 'Continuo' }]} /></div>
        </SettingsRow>
        <div className="px-4 py-3">
          <p className="reading rounded-lg bg-sunken p-4" data-testid="reading-preview">
            <sup className="verse-num">1</sup>Vista previa del texto de lectura con el tamaño e interlineado elegidos.
          </p>
        </div>
      </SettingsGroup>

      <SettingsGroup id="sm" title="Modo sencillo">
        <SimpleModeSwitch />
        <MoreInfo className="mt-1">Letra más grande, botones enormes y solo lo esencial: el versículo y Evangelio de hoy, el Rosario, las oraciones básicas y la Biblia. Pensado para quien prefiere menos opciones. Puedes volver al modo normal en cualquier momento desde aquí.</MoreInfo>
      </SettingsGroup>

      <PrayerSettings />

      <WidgetStyleSettings />

      <SettingsGroup id="vs" title="Versiones">
        <div className="-mx-4 mb-3 border-b border-line pb-1">
          <Toggle checked={s.showOtherLanguageBibles} onChange={(showOtherLanguageBibles) => update({ showOtherLanguageBibles })} label="Mostrar Biblias en otros idiomas" detail="Por defecto solo se ven las Biblias en español y la Vulgata latina. Las demás siguen instaladas." />
        </div>
        {versions.data?.length === 0 && <p className="text-sm text-muted">No hay Biblias instaladas. <Link className="text-accent underline" href="/descargas/">Ir a Contenido</Link></p>}
        {!!versions.data?.length && (
          <>
            <label className="mb-4 block text-sm font-medium">
              Versión por defecto
              <select className="input mt-1" value={s.defaultVersion ?? ''} onChange={(e) => update({ defaultVersion: e.target.value || null })}>
                <option value="">Automática</option>
                {versions.data.map((v) => (
                  <option key={v.code} value={v.code}>{v.code} · {v.name}</option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Versiones paralelas (hasta 4)</legend>
              <div className="flex flex-wrap gap-2">
                {versions.data.map((v) => (
                  <label key={v.code} className={`btn cursor-pointer ${s.parallelVersions.includes(v.code) ? '!border-accent !bg-sunken !text-accent' : ''}`}>
                    <input type="checkbox" className="sr-only" checked={s.parallelVersions.includes(v.code)} onChange={() => toggleParallel(v.code)} />
                    {v.code}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
      </SettingsGroup>

      <DailySettings />

      <SettingsGroup id="bk" title="Copia de seguridad">
        <MoreInfo className="-mt-1">Marcadores, historial, posición de lectura, ajustes y favoritos e historial del versículo del día (no incluye el contenido descargado). El diario solo se incluye si lo marcas, cifrado.</MoreInfo>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => void doExport()}>Exportar copia (JSON)</button>
          <label className="btn cursor-pointer">
            Importar copia
            <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => e.target.files?.[0] && void doImport(e.target.files[0])} />
          </label>
        </div>
        <label className="mt-3 flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" className="mt-1" checked={withBookFiles} onChange={(e) => setWithBookFiles(e.target.checked)} />
          <span>Incluir también los archivos de mis libros importados (la copia puede pesar mucho). Las fichas, anotaciones y colecciones siempre se incluyen.</span>
        </label>
        <div className="mt-3">
          <DiaryExportOption value={diaryChoice} onChange={setDiaryChoice} />
        </div>
        {msg && <Banner tone={msg.ok ? 'ok' : 'error'} className="mt-3">{msg.text}</Banner>}
      </SettingsGroup>

      <SettingsGroup id="st" title="Almacenamiento y datos">
        <div className="mb-3"><StorageUsage refreshKey={usageKey} /></div>
        <button className="btn !text-danger" onClick={() => { setWipePacks(false); setWipe(true); }}>Borrar todos los datos…</button>
      </SettingsGroup>

      <ul className="mt-6 flex flex-col gap-2 text-sm">
        <li><Link className="text-accent underline" href="/descargas/">Contenido y repositorios</Link></li>
        <li><Link className="text-accent underline" href="/fuentes/">Fuentes y licencias</Link></li>
      </ul>

      <DiaryRestoreDialog
        open={restoreText !== null}
        busy={restoreBusy}
        error={restoreErr}
        onCancel={() => setRestoreText(null)}
        onRestore={(pw) => void doRestoreWithPassword(pw)}
      />

      <Modal open={wipe} onClose={() => setWipe(false)} title="Borrar todos los datos" variant="dialog">
        <p className="mb-3 text-sm">Se borrarán marcadores, historial, posición de lectura, ajustes y repositorios añadidos de este dispositivo. No se puede deshacer; considera exportar una copia antes.</p>
        <label className="mb-4 flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={wipePacks} onChange={(e) => setWipePacks(e.target.checked)} /> Borrar también el contenido descargado (Biblias y documentos)
        </label>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={() => setWipe(false)} data-autofocus>Cancelar</button>
          <button className="btn btn-danger" onClick={() => void doWipe()}>Borrar</button>
        </div>
      </Modal>
    </div>
  );
}
