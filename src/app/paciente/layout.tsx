import React from "react";
import { redirect } from "next/navigation";
import { PatientDataProvider } from "@/components/PatientDataProvider";
import { PatientShell } from "@/components/PatientShell";
import { getServerSession } from "@/lib/auth/server-session";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

export default async function PatientLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (isFirebaseAdminConfigured()) {
    const session = await getServerSession();
    if (!session) {
      redirect("/?auth=login");
    }
  }

  return (
    <PatientDataProvider>
      <PatientShell>{children}</PatientShell>
    </PatientDataProvider>
  );
}
