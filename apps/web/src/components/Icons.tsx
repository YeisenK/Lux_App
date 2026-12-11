import type { ReactNode, SVGProps } from 'react';

function Svg({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}
export const HomeIcon = () => <Svg><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></Svg>;
export const BookIcon = () => <Svg><path d="M4 5c3-1.2 5.500-1 8 .8v14C9.500 18 7 17.800 4 19zM20 5c-3-1.200-5.500-1-8 .8v14c2.500-1.800 5-2 8-.8z" /></Svg>;
export const SearchIcon = () => <Svg><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></Svg>;
export const BookmarkIcon = () => <Svg><path d="M6 3h12v18l-6-4-6 4z" /></Svg>;
export const SettingsIcon = () => <Svg><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100" /></Svg>;
export const ColumnsIcon = () => <Svg><rect x="3" y="4" width="8" height="16" rx="1" /><rect x="13" y="4" width="8" height="16" rx="1" /></Svg>;
export const ChevronLeft = () => <Svg><path d="M15 5l-7 7 7 7" /></Svg>;
export const ChevronRight = () => <Svg><path d="M9 5l7 7-7 7" /></Svg>;
export const ChevronDown = () => <Svg><path d="M6 9l6 6 6-6" /></Svg>;
/** Chevron único de las filas de lista: mismo icono, tamaño (20) y color (muted) en toda la app. */
export const RowChevron = () => <Svg width="20" height="20" className="shrink-0 text-muted/70"><path d="M9 5l7 7-7 7" /></Svg>;
export const UserIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></Svg>;
export const InfoIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.500v.01" /></Svg>;
export const CloseIcon = () => <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const WifiOffIcon = () => <Svg width="18" height="18"><path d="M2 2l20 20M5 12.500a10 10 0 0 1 5-2.600M19 12.500a10 10 0 0 0-3-2M8.500 16a5 5 0 0 1 7 0M12 20h.01" /></Svg>;
export const LibraryIcon = () => <Svg><path d="M4 4h4v16H4zM10 4h4v16h-4zM16.500 5l3.500 1-3.500 14-3.500-1z" /></Svg>;
export const DownloadIcon = () => <Svg><path d="M12 3v12M7 11l5 5 5-5M4 20h16" /></Svg>;
export const SunIcon = () => <Svg><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" /></Svg>;
export const HeartIcon = () => <Svg><path d="M12 20s-7-4.400-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.600-9 9-9 9z" /></Svg>;
export const CompassIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="m15.500 8.500-2 5-5 2 2-5z" /></Svg>;
export const CalendarIcon = () => <Svg><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 2.800v4M16 2.800v4M12 12.500v5M10 14.300h4" /></Svg>;
export const ImageIcon = () => <Svg><rect x="3.500" y="4" width="17" height="16" rx="2" /><circle cx="9" cy="9.500" r="1.600" /><path d="m4 17 5-4.500 3.500 3 3-2.500 5 4.500" /></Svg>;
export const ChurchIcon = () => <Svg><path d="M12 2v5M10 4h4M12 7l5 4v9.500H7V11zM7 14l-3.500 2.200v4.300H7M17 14l3.500 2.200v4.300H17M10.500 20.500V17a1.500 1.500 0 0 1 3 0v3.500" /></Svg>;
export const ScrollIcon = () => <Svg><path d="M6 4h11a2 2 0 0 1 2 2v11M6 4a2 2 0 0 0-2 2v2h4V6a2 2 0 0 0-2-2zM8 8v10a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1H12v1a2 2 0 0 1-2 2M11 9h5M11 12.500h5" /></Svg>;
export const PenIcon = () => <Svg><path d="M4 20l1-4.500L16 4.500a2 2 0 0 1 2.800 0l.7.7a2 2 0 0 1 0 2.800L8.500 19zM14 6.500 17.500 10" /></Svg>;
export const SchoolIcon = () => <Svg><path d="M2.500 9 12 4.500 21.500 9 12 13.500zM6.500 11v5c1.500 1.500 3.300 2.200 5.500 2.200s4-.7 5.500-2.200v-5M21.500 9v5.500" /></Svg>;
/** Santo: figura con nimbo. */
export const SaintIcon = () => <Svg><circle cx="12" cy="8.500" r="5.700" strokeDasharray="1.500 2.200" /><circle cx="12" cy="8.800" r="2.800" /><path d="M5 21c.6-4 3.300-6.200 7-6.200s6.400 2.200 7 6.200" /></Svg>;
