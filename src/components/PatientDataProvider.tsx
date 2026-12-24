"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  confirmPatientReturn,
  fetchClinicPosts,
  fetchPatientAppointments,
  fetchPatientMessagesWithMeta,
} from "@/lib/firebase/patient-service";
import type { Appointment, ClinicPost } from "@/lib/firebase/types";

interface PatientDataContextValue {
  appointments: Appointment[];
  posts: ClinicPost[];
  unreadMessagesCount: number;
  loadingData: boolean;
  refreshData: () => Promise<void>;
  refreshUnreadMessages: () => Promise<void>;
  clearUnreadMessages: () => void;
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
  const [loadingData, setLoadingData] = useState(true);

  const loadData = useCallback(async (uid: string | null) => {
    if (!uid) {
      setAppointments([]);
      setPosts([]);
      setUnreadMessagesCount(0);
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
        })),
      ]);
      setAppointments(fetchedAppointments);
      setPosts(fetchedPosts);
      setUnreadMessagesCount(messagesMeta.unreadCount);
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshUnreadMessages = useCallback(async () => {
    if (!user?.uid) return;
    const meta = await fetchPatientMessagesWithMeta(user.uid).catch(() => null);
    if (meta) {
      setUnreadMessagesCount(meta.unreadCount);
    }
  }, [user?.uid]);

  const clearUnreadMessages = useCallback(() => {
    setUnreadMessagesCount(0);
  }, []);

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

    const intervalId = window.setInterval(poll, 25_000);
    document.addEventListener("visibilitychange", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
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
      loadingData,
      refreshData,
      refreshUnreadMessages,
      clearUnreadMessages,
      addLocalAppointment,
      confirmReturn,
      togglePostLike,
      togglePostSave,
    }),
    [
      appointments,
      posts,
      unreadMessagesCount,
      loadingData,
      refreshData,
      refreshUnreadMessages,
      clearUnreadMessages,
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
