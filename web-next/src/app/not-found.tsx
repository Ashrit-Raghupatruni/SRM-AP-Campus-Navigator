import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#040810] px-4 text-center text-slate-100">
      <div className="max-w-md rounded-3xl border border-white/15 bg-slate-900/80 p-8 shadow-2xl backdrop-blur-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">404 • Page Not Found</p>
        <h1 className="mt-2 text-2xl font-bold text-white">Lost on Campus?</h1>
        <p className="mt-2 text-sm text-slate-400">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-2xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400"
        >
          Back to Campus Map
        </Link>
      </div>
    </main>
  );
}
