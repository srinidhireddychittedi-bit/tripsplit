import { cn } from "@/lib/utils";

export function PageContainer({
  className,
  ...props
}: React.ComponentProps<"main">) {
  return (
    <main
      className={cn("page-in mx-auto w-full max-w-5xl px-4 py-6 sm:px-6", className)}
      {...props}
    />
  );
}
