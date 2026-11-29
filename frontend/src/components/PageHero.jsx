// Dark green banner at the top of inner public pages.
export default function PageHero({ title, text }) {
  return (
    <section className="bg-forest text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        {text && <p className="mt-3 max-w-2xl text-green-100/90">{text}</p>}
      </div>
    </section>
  );
}
