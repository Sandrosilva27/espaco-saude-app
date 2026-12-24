import type {
  Appointment,
  ClinicMessage,
  ClinicPost,
  PatientProfile,
} from "./types";

async function readErrorMessage(
  res: Response,
  fallback: string
): Promise<string> {
  try {
    const payload = (await res.json()) as { error?: unknown };
    if (typeof payload.error === "string" && payload.error.trim()) {
      return payload.error;
    }
  } catch {
    // ignore parse failure
  }
  return fallback;
}

export async function fetchPatientAppointments(
  uid: string
): Promise<Appointment[]> {
  if (!uid) return [];
  const res = await fetch("/api/patient/appointments", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { appointments?: Appointment[] };
  return Array.isArray(data.appointments) ? data.appointments : [];
}

export async function createPatientAppointment(
  input: Omit<Appointment, "id" | "status" | "reminderScheduled">
): Promise<Appointment> {
  const res = await fetch("/api/patient/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      procedure: input.procedure,
      category: input.category,
      dateISO: input.dateISO,
      time: input.time,
      notes: input.notes ?? "",
    }),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(
        res,
        "Não foi possível registrar seu agendamento agora."
      )
    );
  }

  const data = (await res.json()) as { appointment?: Appointment };
  if (!data.appointment) {
    throw new Error("Não foi possível confirmar seu agendamento agora.");
  }
  return data.appointment;
}

export async function confirmPatientReturn(
  appointmentId: string
): Promise<void> {
  const res = await fetch(
    `/api/patient/appointments/${encodeURIComponent(appointmentId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm" }),
    }
  );

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Não foi possível confirmar o retorno agora.")
    );
  }
}

export async function fetchClinicPosts(): Promise<ClinicPost[]> {
  try {
    const res = await fetch("/api/patient/posts", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { posts?: ClinicPost[] };
    return Array.isArray(data.posts) ? data.posts : [];
  } catch {
    return [];
  }
}

export async function fetchPatientMessagesWithMeta(
  uid: string
): Promise<{
  messages: ClinicMessage[];
  unreadCount: number;
  latestUnread: ClinicMessage | null;
}> {
  if (!uid) return { messages: [], unreadCount: 0, latestUnread: null };
  const res = await fetch("/api/patient/messages", { cache: "no-store" });
  if (!res.ok) return { messages: [], unreadCount: 0, latestUnread: null };
  const data = (await res.json()) as {
    messages?: ClinicMessage[];
    unreadCount?: number;
    latestUnread?: ClinicMessage | null;
  };
  const messages = Array.isArray(data.messages) ? data.messages : [];
  const unreadMessages = messages.filter((m) => m.sender === "clinic" && !m.read);
  const unreadCount =
    typeof data.unreadCount === "number"
      ? data.unreadCount
      : unreadMessages.length;
  const latestUnread =
    data.latestUnread !== undefined
      ? data.latestUnread
      : unreadMessages.length > 0
      ? unreadMessages[unreadMessages.length - 1]
      : null;
  return { messages, unreadCount, latestUnread };
}

export async function fetchPatientMessages(
  uid: string
): Promise<ClinicMessage[]> {
  const { messages } = await fetchPatientMessagesWithMeta(uid);
  return messages;
}

export async function markPatientMessagesAsRead(): Promise<void> {
  await fetch("/api/patient/messages", {
    method: "PATCH",
  }).catch(() => null);
}

export async function sendPatientMessage(
  _uid: string,
  _senderName: string,
  text: string
): Promise<ClinicMessage> {
  const res = await fetch("/api/patient/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(
        res,
        "Não foi possível enviar sua mensagem agora."
      )
    );
  }

  const data = (await res.json()) as { message?: ClinicMessage };
  if (!data.message) {
    throw new Error("Não foi possível enviar sua mensagem agora.");
  }
  return data.message;
}

export async function savePatientProfile(
  _uid: string,
  profile: PatientProfile
): Promise<void> {
  const res = await fetch("/api/patient/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: profile.fullName,
      cpf: profile.cpf,
      email: profile.email,
      phone: profile.phone,
      birthDate: profile.birthDate,
      bloodType: profile.bloodType ?? "",
      allergies: profile.allergies ?? "",
      medications: profile.medications ?? "",
      healthPlan: profile.healthPlan ?? "",
      emergencyContactName: profile.emergencyContactName ?? "",
      emergencyContactPhone: profile.emergencyContactPhone ?? "",
      address: profile.address ?? "",
      lgpdConsent: profile.lgpdConsent,
    }),
  });

  if (!res.ok) {
    throw new Error(
      await readErrorMessage(res, "Não foi possível salvar sua ficha agora.")
    );
  }
}
