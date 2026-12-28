/** Holds a planned route until its page is built. See docs/PLAN.md. */
export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <h1>{title}</h1>
      <p className="empty">This page hasn’t been built yet.</p>
    </>
  );
}
