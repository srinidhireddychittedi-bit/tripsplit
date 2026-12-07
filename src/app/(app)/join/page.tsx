import { PageContainer } from "@/components/page-container";
import { CodeForm } from "@/features/join/code-form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Join a trip" };

export default function JoinPage() {
  return (
    <PageContainer className="grid max-w-sm gap-6">
      <h1 className="text-2xl font-bold text-primary">Join a trip</h1>
      <CodeForm />
    </PageContainer>
  );
}
