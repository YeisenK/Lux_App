import type { ComponentType } from 'react';
import { BookmarkIcon, CalendarIcon, ChurchIcon, ColumnsIcon, CompassIcon, DownloadIcon, ImageIcon, LibraryIcon, PenIcon, SaintIcon, SchoolIcon, ScrollIcon, SearchIcon, SunIcon } from '../Icons';
import { BellIcon, BookOpenIcon, BreadIcon, CandleIcon, DoveIcon, CheckIcon, CrossIcon, CrownIcon, HandsIcon, HeartFlameIcon, HoursIcon, RosaryIcon, StarIcon } from '../icons/Sacred';

const sacred = (I: ComponentType<{ size?: number }>) => function Sacred() { return <I size={24} />; };
/** Un icono distinto por atajo: se reconocen sin leer. */
const ICONS: Record<string, ComponentType> = {
  rosario: sacred(RosaryIcon), horas: sacred(HoursIcon), novena: sacred(CandleIcon), oraciones: sacred(HandsIcon), rutinas: sacred(CheckIcon), memoria: sacred(DoveIcon),
  misa: sacred(BreadIcon), adoracion: sacred(CrownIcon), 'via-crucis': sacred(CrossIcon), confesion: sacred(HeartFlameIcon), examen: sacred(StarIcon),
  hoy: SunIcon, calendario: CalendarIcon, avisos: sacred(BellIcon), santos: SaintIcon, 'explorar-santos': CompassIcon, comparar: ColumnsIcon,
  buscar: SearchIcon, biblioteca: LibraryIcon, formacion: SchoolIcon, galeria: ImageIcon, historia: ScrollIcon, padres: sacred(BookOpenIcon),
  santuarios: ChurchIcon, fondos: ImageIcon, guardados: BookmarkIcon, diario: PenIcon, contenido: DownloadIcon,
};
export function ShortcutIcon({ id }: { id: string }) {
  const I = ICONS[id] ?? CompassIcon;
  return <I />;
}
