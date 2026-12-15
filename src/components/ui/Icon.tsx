import {
  BookOpen, Brush, Building2, Calendar, CalendarClock, Castle, Church, Circle, CircleDot, CircleHelp, Cloud, CloudSun, Coins, Cpu, Crown, Drama, Flag, Flame,
  GitFork, Gavel, Gem, Globe, Hourglass, Images, Landmark, Languages, LayoutDashboard, Layers, Leaf, Lightbulb, Map, MapPin, Moon, Mountain,
  MountainSnow, Orbit, Palette, PartyPopper, PawPrint, PenTool, Pickaxe, Route, Scale, Scroll, Shapes, Share2, Shield, ShieldCheck, Sparkle, Sparkles,
  Star, Sun, SunMoon, Sword, Telescope, Trees, User, Users, Wand, Waves, Zap, Anchor, Skull, Tent, Swords, Ship, Home, TowerControl,
  Copy, Trash2, Download, Upload, Archive, ArchiveRestore, Pencil, FileText, Printer, Image, Plus, X, Check, Eye, EyeOff, Lock, Unlock, Undo2, Redo2,
  Search, Settings, FileJson, Folder, Link2, ArrowRight, Filter, List, LayoutGrid, Table, Ellipsis, ChevronDown, ChevronRight, Network, GitBranch,
  History, Bookmark, Wand2, RefreshCw, Save, ExternalLink, Package, HardDrive, Type, Minus, MousePointer2, Spline, Pentagon, Hand, ZoomIn, ZoomOut,
  Maximize, Music, File, Moon as MoonIcon, SunMedium, Keyboard, Accessibility, Languages as Lang, Rocket, Compass, Feather, ArrowUpRight, Tag, StarOff,
  type LucideIcon, type LucideProps,
} from 'lucide-react';

/** Mapa de ícones por nome. Usado por módulos, tipos e símbolos de mapa. */
export const ICONS: Record<string, LucideIcon> = {
  'book-open': BookOpen, brush: Brush, 'building-2': Building2, calendar: Calendar, 'calendar-clock': CalendarClock, castle: Castle, church: Church,
  circle: Circle, 'circle-dot': CircleDot, 'circle-help': CircleHelp, cloud: Cloud, 'cloud-sun': CloudSun, coins: Coins, cpu: Cpu, crown: Crown, drama: Drama,
  flag: Flag, flame: Flame, 'git-fork': GitFork, gavel: Gavel, gem: Gem, globe: Globe, galaxy: Orbit, hourglass: Hourglass, images: Images, landmark: Landmark,
  languages: Languages, 'layout-dashboard': LayoutDashboard, layers: Layers, leaf: Leaf, lightbulb: Lightbulb, map: Map, 'map-pin': MapPin, moon: Moon,
  mountain: Mountain, 'mountain-snow': MountainSnow, orbit: Orbit, palette: Palette, 'party-popper': PartyPopper, 'paw-print': PawPrint, 'pen-tool': PenTool,
  pickaxe: Pickaxe, route: Route, scale: Scale, scroll: Scroll, shapes: Shapes, 'share-2': Share2, shield: Shield, 'shield-check': ShieldCheck, sparkle: Sparkle,
  sparkles: Sparkles, star: Star, sun: Sun, 'sun-moon': SunMoon, sword: Sword, telescope: Telescope, trees: Trees, user: User, users: Users, wand: Wand,
  waves: Waves, zap: Zap, anchor: Anchor, skull: Skull, tent: Tent, swords: Swords, ship: Ship, home: Home, tower: TowerControl,
  copy: Copy, trash: Trash2, download: Download, upload: Upload, archive: Archive, 'archive-restore': ArchiveRestore, pencil: Pencil, 'file-text': FileText,
  printer: Printer, image: Image, plus: Plus, x: X, check: Check, eye: Eye, 'eye-off': EyeOff, lock: Lock, unlock: Unlock, undo: Undo2, redo: Redo2,
  search: Search, settings: Settings, 'file-json': FileJson, folder: Folder, link: Link2, 'arrow-right': ArrowRight, filter: Filter, list: List,
  grid: LayoutGrid, table: Table, more: Ellipsis, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight, network: Network, 'git-branch': GitBranch,
  history: History, bookmark: Bookmark, 'wand-2': Wand2, refresh: RefreshCw, save: Save, 'external-link': ExternalLink, package: Package,
  'hard-drive': HardDrive, type: Type, minus: Minus, pointer: MousePointer2, spline: Spline, pentagon: Pentagon, hand: Hand, 'zoom-in': ZoomIn,
  'zoom-out': ZoomOut, maximize: Maximize, 'moon-icon': MoonIcon, 'sun-medium': SunMedium, keyboard: Keyboard, accessibility: Accessibility,
  music: Music, file: File, lang: Lang, rocket: Rocket, compass: Compass, feather: Feather, 'arrow-up-right': ArrowUpRight, tag: Tag, 'star-off': StarOff,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle;
  return <C aria-hidden {...props} />;
}
