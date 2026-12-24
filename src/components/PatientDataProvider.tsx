"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  confirmPatientReturn,
  fetchClinicPosts,
  fetchPatientAppointments,
  fetchPatientMessagesWithMeta,
} from "@/lib/firebase/patient-service";
import { playNotificationChime } from "@/lib/sound/notification-chime";
import type {
  Appointment,
  ClinicMessage,
  ClinicPost,
} from "@/lib/firebase/types";

const BASE_PATIENT_TITLE =
  "Clínica Espaço Saúde — Cuidando de você e da sua família";
const UNREAD_POLL_INTERVAL_MS = 5_000;

interface PatientDataContextValue {
  appointments: Appointment[];
  posts: ClinicPost[];
  unreadMessagesCount: number;
  incomingMessageNotification: ClinicMessage | null;
  loadingData: boolean;
  refreshData: () => Promise<void>;
  refreshUnreadMessages: () => Promise<void>;
  clearUnreadMessages: () => void;
  dismissIncomingNotification: () => void;
  addLocalAppointment: (appointment: Appointment) => void;
  confirmReturn: (appointmentId: string) => Promise<void>;
  togglePostLike: (postId: string) => void;
  togglePostSave: (postId: string) => void;
}

const PatientDataContext = createContext<PatientDataContextValue | null>(null);

export function PatientDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading: authLoading } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [posts, setPosts] = useState<ClinicPost[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [incomingMessageNotification, setIncomingMessageNotification] =
    useState<ClinicMessage | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const pollInFlightRef = useRef(false);
  const unreadInitializedRef = useRef(false);
  const knownClinicUnreadIdRef = useRef<string | null>(null);

  const loadData = useCallback(async (uid: string | null) => {
    if (!uid) {
      setAppointments([]);
      setPosts([]);
      setUnreadMessagesCount(0);
      setIncomingMessageNotification(null);
      unreadInitializedRef.current = false;
      knownClinicUnreadIdRef.current = null;
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    try {
      const [fetchedAppointments, fetchedPosts, messagesMeta] = await Promise.all([
        fetchPatientAppointments(uid).catch(() => []),
        fetchClinicPosts().catch(() => []),
        fetchPatientMessagesWithMeta(uid).catch(() => ({
          messages: [],
          unreadCount: 0,
          latestUnread: null,
        })),
      ]);
      setAppointments(fetchedAppointments);
      setPosts(fetchedPosts);
      setUnreadMessagesCount(messagesMeta.unreadCount);
      knownClinicUnreadIdRef.current = messagesMeta.latestUnread?.id ?? null;
      unreadInitializedRef.current = true;
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshUnreadMessages = useCallback(async () => {
    if (!user?.uid || pollInFlightRef.current) return;
    pollInFlightRef.current = true;
    try {
      const meta = await fetchPatientMessagesWithMeta(user.uid).catch(() => null);
      if (!meta) return;

      setUnreadMessagesCount(meta.unreadCount);
      const latest = meta.latestUnread ?? null;

      if (!unreadInitializedRef.current) {
        unreadInitializedRef.current = true;
        knownClinicUnreadIdRef.current = latest?.id ?? null;
        return;
      }

      if (latest && latest.id !== knownClinicUnreadIdRef.current) {
        knownClinicUnreadIdRef.current = latest.id;
        setIncomingMessageNotification(latest);
        playNotificationChime();
      } else if (!latest) {
        knownClinicUnreadIdRef.current = null;
      }
    } finally {
      pollInFlightRef.current = false;
    }
  }, [user?.uid]);

  const clearUnreadMessages = useCallback(() => {
    setUnreadMessagesCount(0);
    setIncomingMessageNotification(null);
  }, []);

  const dismissIncomingNotification = useCallback(() => {
    setIncomingMessageNotification(null);
  }, []);

  useEffect(() => {
    document.title =
      unreadMessagesCount > 0
        ? `(${unreadMessagesCount}) Clínica Espaço Saúde`
        : BASE_PATIENT_TITLE;
    return () => {
      document.title = BASE_PATIENT_TITLE;
    };
  }, [unreadMessagesCount]);

  useEffect(() => {
    if (authLoading) return;
    void loadData(user?.uid ?? null);
  }, [authLoading, user?.uid, loadData]);

  useEffect(() => {
    if (authLoading || !user?.uid) return;

    const poll = () => {
      if (document.visibilityState === "visible") {
        void refreshUnreadMessages();
      }
    };

    const intervalId = window.setInterval(poll, UNREAD_POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    };
  }, [authLoading, user?.uid, refreshUnreadMessages]);

  const refreshData = useCallback(async () => {
    await loadData(user?.uid ?? null);
  }, [loadData, user?.uid]);

  const addLocalAppointment = useCallback((appointment: Appointment) => {
    setAppointments((prev) => {
      const next = [appointment, ...prev.filter((item) => item.id !== appointment.id)];
      return next.sort((a, b) => {
        const keyA = `${a.dateISO || ""} ${a.time || ""}`;
        const keyB = `${b.dateISO || ""} ${b.time || ""}`;
        return keyB.localeCompare(keyA);
      });
    });
  }, []);

  const confirmReturn = useCallback(async (appointmentId: string) => {
    await confirmPatientReturn(appointmentId);
    setAppointments((prev) =>
      prev.map((item) =>
        item.id === appointmentId
          ? { ...item, status: "confirmada", reminderScheduled: true }
          : item
      )
    );
  }, []);

  const togglePostLike = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              likedByMe: !post.likedByMe,
              likesCount: post.likedByMe
                ? Math.max(0, (post.likesCount || 0) - 1)
                : (post.likesCount || 0) + 1,
            }
          : post
      )
    );
  }, []);

  const togglePostSave = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, savedByMe: !post.savedByMe } : post
      )
    );
  }, []);

  const value = useMemo<PatientDataContextValue>(
    () => ({
      appointments,
      posts,
      unreadMessagesCount,
      incomingMessageNotification,
      loadingData,
      refreshData,
      refreshUnreadMessages,
      clearUnreadMessages,
      dismissIncomingNotification,
      addLocalAppointment,
      confirmReturn,
      togglePostLike,
      togglePostSave,
    }),
    [
      appointments,
      posts,
      unreadMessagesCount,
      incomingMessageNotification,
      loadingData,
      refreshData,
      refreshUnreadMessages,
      clearUnreadMessages,
      dismissIncomingNotification,
      addLocalAppointment,
      confirmReturn,
      togglePostLike,
      togglePostSave,
    ]
  );

  return (
    <PatientDataContext.Provider value={value}>
      {children}
    </PatientDataContext.Provider>
  );
}

export function usePatientData(): PatientDataContextValue {
  const ctx = useContext(PatientDataContext);
  if (!ctx) {
    throw new Error(
      "usePatientData deve ser utilizado dentro de <PatientDataProvider>."
    );
  }
  return ctx;
}
