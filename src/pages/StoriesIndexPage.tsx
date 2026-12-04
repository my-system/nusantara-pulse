import { Link } from 'react-router';
import { ArrowRight, BookOpen, Clock, Layers } from 'lucide-react';
import { SCROLLY_ARTICLES } from '../data/scrollyArticles';

export function StoriesIndexPage() {
  return (
    <div
      data-testid="stories-index-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1220px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="border-b border-slate-800/80 pb-5">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-400">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Data Journalism Studio · Interactive Scrollytelling</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-50 sm:text-3xl">
            Esai Spasial &amp; Investigasi Data Nusantara
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Narasi visual interaktif ala jurnalisme data modern: setiap guliran bab secara
            otomatis menyorot wilayah pada peta vektor dan memperbarui bukti grafik statistik
            secara sinkron.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {SCROLLY_ARTICLES.map((article) => (
            <Link
              key={article.slug}
              to={`/stories/${article.slug}`}
              data-testid={`story-card-${article.slug}`}
              className="tactical-card group flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${article.accentClass}`}
                  >
                    {article.category}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {article.readingTimeMin} mnt
                  </span>
                </div>

                <div className="mt-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  {article.kicker}
                </div>

                <h2 className="mt-1.5 font-display text-lg font-bold leading-snug text-slate-100 group-hover:text-cyan-300">
                  {article.title}
                </h2>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  {article.subtitle}
                </p>
              </div>

              <div className="mt-5 space-y-3 border-t border-slate-800/80 pt-3.5">
                <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5 text-cyan-400" />
                    {article.steps.length} Babak Visual
                  </span>
                  <span className="text-slate-300">{article.heroMetric}</span>
                </div>

                <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
                  <span>Mulai Membaca Esai</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default StoriesIndexPage;
