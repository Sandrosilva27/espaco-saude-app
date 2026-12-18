import React from "react";
import { PatientShell } from "@/components/PatientShell";

export default function PatientLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <PatientShell>{children}</PatientShell>;
}
