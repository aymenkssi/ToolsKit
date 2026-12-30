"use client";

export default function ErrorPage() {
  return (
    <section className="empty">
      <h1>Les offres ne s&apos;affichent pas</h1>
      <p>Le site n&apos;arrive pas à lire ses données. Réessayez dans quelques minutes.</p>
      <button onClick={() => location.reload()}>Recharger la page</button>
    </section>
  );
}
