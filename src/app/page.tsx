import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-[var(--tk-content-max)] p-7">
      <h1 className="text-2xl">ToolsKit</h1>
      <p className="mt-2 text-secondary">The app shell arrives in /replica-build. For now, see the <Link className="text-accent underline" href="/design">design system</Link>.</p>
    </main>
  );
}
