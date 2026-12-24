import type {
  DayAvailability,
  PatientProfile,
  ProcedureOption,
  Professional,
} from "@/lib/firebase/types";

export const DEFAULT_CLINIC_PROFESSIONAL: Professional = {
  id: "clinica-espaco-saude",
  name: "Equipe Clínica Espaço Saúde",
  specialty: "Atendimento Clínico",
  crm: "",
  bio: "Atendimento presencial pela equipe da Clínica Espaço Saúde.",
  avatarBg: "from-blue-600 to-sky-500",
  initials: "ES",
};

export const CLINIC_PROCEDURES: ProcedureOption[] = [
  {
    id: "consulta-clinica",
    name: "Consulta Clínica",
    category: "consulta",
    durationMinutes: 40,
    recommendedReturnDays: 30,
    description:
      "Atendimento médico geral para acompanhamento de saúde, exames e orientações.",
  },
  {
    id: "consulta-retorno",
    name: "Consulta de Retorno",
    category: "retorno",
    durationMinutes: 30,
    recommendedReturnDays: 60,
    description:
      "Revisão de evolução clínica, avaliação de exames ou acompanhamento pós-atendimento.",
  },
  {
    id: "avaliacao-inicial",
    name: "Avaliação Inicial",
    category: "avaliacao",
    durationMinutes: 45,
    recommendedReturnDays: 15,
    description:
      "Primeira avaliação para levantamento do histórico e definição do plano de cuidados.",
  },
  {
    id: "procedimento-ambulatorial",
    name: "Procedimento Ambulatorial",
    category: "procedimento",
    durationMinutes: 50,
    recommendedReturnDays: 15,
    description:
      "Realização de procedimento agendado na clínica com acompanhamento de retorno.",
  },
];

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

const MORNING_SLOTS = [
  "08:30",
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
];

const AFTERNOON_SLOTS = [
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
];

function toDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isPastSlotToday(time: string, now: Date): boolean {
  const [hoursStr, minutesStr] = time.split(":");
  const slotHours = Number(hoursStr);
  const slotMinutes = Number(minutesStr);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotHours * 60 + slotMinutes <= nowMinutes;
}

export function formatDateLabelPtBR(dateISO: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return dateISO;
  }
  const date = new Date(`${dateISO}T12:00:00`);
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(
    date
  );
  const capitalized =
    weekday.length > 0 ? `${weekday[0].toUpperCase()}${weekday.slice(1)}` : "";
  const [year, month, day] = dateISO.split("-");
  return `${capitalized}, ${day}/${month}/${year}`;
}

export function buildUpcomingAvailability(
  daysCount = 6,
  bookedSlots?: Set<string>
): DayAvailability[] {
  const now = new Date();
  const todayISO = toDateISO(now);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const result: DayAvailability[] = [];

  while (result.length < daysCount) {
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0) {
      const dateISO = toDateISO(cursor);
      const isToday = dateISO === todayISO;
      const isSaturday = dayOfWeek === 6;

      const morning = MORNING_SLOTS.map((time) => ({
        time,
        available:
          !bookedSlots?.has(`${dateISO}|${time}`) &&
          !(isToday && isPastSlotToday(time, now)),
      }));

      const afternoon = isSaturday
        ? []
        : AFTERNOON_SLOTS.map((time) => ({
            time,
            available:
              !bookedSlots?.has(`${dateISO}|${time}`) &&
              !(isToday && isPastSlotToday(time, now)),
          }));

      result.push({
        dateISO,
        weekdayShort: WEEKDAY_SHORT_PT[dayOfWeek],
        dayNumber: String(cursor.getDate()).padStart(2, "0"),
        monthLabel: `${MONTH_SHORT_PT[cursor.getMonth()]} ${cursor.getFullYear()}`,
        morning,
        afternoon,
      });
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  return result;
}

export function calculateProfileCompletion(
  profile: PatientProfile | null
): number {
  if (!profile) return 0;

  const fields = [
    profile.fullName,
    profile.cpf,
    profile.email,
    profile.phone,
    profile.birthDate,
    profile.bloodType,
    profile.allergies,
    profile.medications,
    profile.healthPlan,
    profile.emergencyContactName,
    profile.emergencyContactPhone,
    profile.address,
  ];

  const filled = fields.filter(
    (value) => typeof value === "string" && value.trim().length > 0
  ).length;

  return Math.round((filled / fields.length) * 100);
}
