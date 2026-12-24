export type UserRole = "patient" | "admin";

export interface LgpdConsent {
  acceptedTerms: boolean;
  acceptedHealthDataProcessing: boolean;
  acceptedPushNotifications: boolean;
  consentedAt: string;
  policyVersion: string;
}

export interface PatientProfile {
  id: string;
  role: UserRole;
  // Dados coletados no cadastro inicial
  fullName: string;
  cpf: string;
  email: string;
  phone: string;
  birthDate: string;
  avatarInitials: string;
  // Dados complementares da ficha (preenchidos depois no perfil)
  bloodType?: string;
  allergies?: string;
  medications?: string;
  healthPlan?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  address?: string;
  notes?: string;
  lgpdConsent: LgpdConsent;
  createdAt?: string;
  updatedAt?: string;
}

export type AppointmentStatus =
  | "confirmada"
  | "aguardando"
  | "retorno_pendente"
  | "realizada"
  | "cancelada";

export type AppointmentCategory = "consulta" | "procedimento" | "retorno" | "avaliacao";

export interface Professional {
  id: string;
  name: string;
  specialty: string;
  crm: string;
  bio: string;
  avatarBg: string;
  initials: string;
}

export interface ProcedureOption {
  id: string;
  name: string;
  category: AppointmentCategory;
  durationMinutes: number;
  recommendedReturnDays?: number;
  description: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  professional: Professional;
  procedure: string;
  category: AppointmentCategory;
  dateISO: string; // YYYY-MM-DD
  dateLabel: string; // ex: Terça-feira, 22/12/2026
  time: string; // ex: 09:00
  status: AppointmentStatus;
  room: string;
  returnDueDate?: string; // data prevista do retorno
  reminderScheduled: boolean;
  notes?: string;
}

export interface DayAvailability {
  dateISO: string;
  weekdayShort: string;
  dayNumber: string;
  monthLabel: string;
  morning: { time: string; available: boolean }[];
  afternoon: { time: string; available: boolean }[];
}

export interface ClinicPost {
  id: string;
  authorName: string;
  authorRole: string;
  authorInitials: string;
  publishedAt: string;
  tag: string;
  title: string;
  content: string;
  likesCount: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
}

export interface ClinicMessage {
  id: string;
  patientId?: string;
  sender: "clinic" | "patient";
  senderName: string;
  timestamp: string;
  text: string;
  read?: boolean;
  createdAtMs?: number;
}

export interface AdminMessageThread {
  patientId: string;
  patientName: string;
  patientInitials: string;
  patientPhone: string;
  patientEmail: string;
  unreadCount: number;
  lastMessageText: string;
  lastMessageTimestamp: string;
  lastMessageSender: "clinic" | "patient";
  lastMessageAtMs: number;
  messages: ClinicMessage[];
}

export interface UnreadMessageSummary {
  id: string;
  patientId: string;
  patientName: string;
  text: string;
  timestamp: string;
  createdAtMs: number;
}
