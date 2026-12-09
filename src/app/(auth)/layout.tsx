import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={900} height={131} priority className="mx-auto h-9 w-auto" />
        </div>
        {children}
      </div>
    </main>
  );
}
