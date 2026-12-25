import React from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  BellRing,
  Bookmark,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarHeart,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  ClipboardList,
  Clock,
  Cookie,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileHeart,
  FilePlus2,
  FileText,
  HandHeart,
  Heart,
  Home,
  Hospital,
  House,
  IdCard,
  Info,
  LayoutDashboard,
  LayoutGrid,
  ListTree,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Pill,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Star,
  Stethoscope,
  Syringe,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react";

export type FlaticonVariant = "sr" | "rr";

export type FlaticonIconName =
  | "home"
  | "house-chimney-heart"
  | "eye"
  | "eye-crossed"
  | "shield-check"
  | "user"
  | "users"
  | "doctor"
  | "user-md"
  | "apps"
  | "dashboard"
  | "calendar"
  | "calendar-clock"
  | "calendar-check"
  | "calendar-plus"
  | "calendar-heart"
  | "calendar-lines"
  | "list-timeline"
  | "bell"
  | "bell-ring"
  | "clock"
  | "check"
  | "check-circle"
  | "check-double"
  | "arrow-right"
  | "arrow-small-right"
  | "arrow-left"
  | "arrow-up-right"
  | "lock"
  | "log-out"
  | "envelope"
  | "phone-call"
  | "id-badge"
  | "credit-card"
  | "building"
  | "hospital"
  | "stethoscope"
  | "pulse"
  | "heart"
  | "bookmark"
  | "comment-alt"
  | "comment-medical"
  | "paper-plane"
  | "marker"
  | "rotate-right"
  | "refresh"
  | "megaphone"
  | "hand-holding-heart"
  | "badge-check"
  | "star"
  | "document"
  | "file-medical"
  | "file-medical-alt"
  | "clipboard"
  | "clipboard-user"
  | "edit"
  | "disk"
  | "download"
  | "search"
  | "cross"
  | "cross-small"
  | "cookie"
  | "exclamation"
  | "info"
  | "syringe"
  | "capsules"
  | "volume"
  | "volume-mute";

const ICON_MAP: Record<FlaticonIconName, LucideIcon> = {
  home: Home,
  "house-chimney-heart": House,
  eye: Eye,
  "eye-crossed": EyeOff,
  "shield-check": ShieldCheck,
  user: User,
  users: Users,
  doctor: Stethoscope,
  "user-md": Stethoscope,
  apps: LayoutGrid,
  dashboard: LayoutDashboard,
  calendar: Calendar,
  "calendar-clock": CalendarClock,
  "calendar-check": CalendarCheck,
  "calendar-plus": CalendarPlus,
  "calendar-heart": CalendarHeart,
  "calendar-lines": CalendarRange,
  "list-timeline": ListTree,
  bell: Bell,
  "bell-ring": BellRing,
  clock: Clock,
  check: Check,
  "check-circle": CheckCircle2,
  "check-double": CheckCheck,
  "arrow-right": ArrowRight,
  "arrow-small-right": ChevronRight,
  "arrow-left": ArrowLeft,
  "arrow-up-right": ArrowUpRight,
  lock: Lock,
  "log-out": LogOut,
  envelope: Mail,
  "phone-call": Phone,
  "id-badge": IdCard,
  "credit-card": CreditCard,
  building: Building2,
  hospital: Hospital,
  stethoscope: Stethoscope,
  pulse: Activity,
  heart: Heart,
  bookmark: Bookmark,
  "comment-alt": MessageSquare,
  "comment-medical": MessageCircle,
  "paper-plane": Send,
  marker: MapPin,
  "rotate-right": RotateCw,
  refresh: RefreshCw,
  megaphone: Megaphone,
  "hand-holding-heart": HandHeart,
  "badge-check": BadgeCheck,
  star: Star,
  document: FileText,
  "file-medical": FileHeart,
  "file-medical-alt": FilePlus2,
  clipboard: Clipboard,
  "clipboard-user": ClipboardList,
  edit: Pencil,
  disk: Save,
  download: Download,
  search: Search,
  cross: X,
  "cross-small": X,
  cookie: Cookie,
  exclamation: AlertCircle,
  info: Info,
  syringe: Syringe,
  capsules: Pill,
  volume: Volume2,
  "volume-mute": VolumeX,
};

const FILLED_ON_SOLID = new Set<FlaticonIconName>(["heart", "bookmark", "star"]);

interface FlaticonIconProps {
  name: FlaticonIconName;
  variant?: FlaticonVariant;
  className?: string;
}

/**
 * Componente de ícones vetoriais SVG (lucide-react).
 * Mantém a assinatura compatível com os nomes utilizados no app,
 * eliminando fontes de ícone pesadas e garantindo nitidez em qualquer tamanho.
 */
export function FlaticonIcon({
  name,
  variant = "sr",
  className = "text-base",
}: FlaticonIconProps) {
  const Icon = ICON_MAP[name];
  const isFilled = FILLED_ON_SOLID.has(name) && variant === "sr";

  return (
    <Icon
      aria-hidden="true"
      strokeWidth={variant === "sr" ? 2.1 : 1.75}
      fill={isFilled ? "currentColor" : "none"}
      className={`inline-block h-[1.05em] w-[1.05em] shrink-0 align-middle ${className}`}
    />
  );
}
