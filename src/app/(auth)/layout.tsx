export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white">REC</div>
          <p className="text-lg font-semibold">REC Producer</p>
        </div>
        {children}
      </div>
    </main>
  );
}
