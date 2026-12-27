import { motion } from 'framer-motion';
import { Flame, Leaf, UtensilsCrossed } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface GalleryImage {
  url: string;
  label: string;
}

const VALUES = [
  { icon: Flame, title: 'Cooked over fire', body: 'Tandoors and open flame doing the heavy lifting.' },
  { icon: Leaf, title: 'Market-led', body: 'Produce picked daily from local growers.' },
  { icon: UtensilsCrossed, title: 'Made to order', body: 'Every dish fired when you ask for it.' },
];

/**
 * Editorial story + gallery. Reuses real dish photography already loaded from
 * the menu so there are no extra assets to fetch. Purely presentational — it
 * never affects ordering.
 */
export function StoryGallery({
  restaurantName,
  images,
}: {
  restaurantName: string;
  images: GalleryImage[];
}) {
  const [hero, ...rest] = images;
  const grid = rest.slice(0, 4);
  const strip = rest.slice(4);

  return (
    <section id="story" className="scroll-mt-20 border-y border-white/5 bg-secondary/30 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="space-y-6"
          >
            <Badge variant="secondary" className="border border-white/10 uppercase tracking-[0.2em]">
              Our story
            </Badge>
            <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl">
              A kitchen built on patience, spice and fire.
            </h2>
            <p className="text-muted-foreground">
              {restaurantName} began as a small neighbourhood kitchen with a single tandoor and a
              short menu. The idea was simple: cook a handful of dishes properly, source honestly,
              and let the ingredients speak.
            </p>
            <p className="text-muted-foreground">
              Today the same kitchen still grinds its own masalas, simmers its gravies slowly and
              fires every order to plate. Pull up a chair — the table is yours.
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              {VALUES.map((v) => (
                <div
                  key={v.title}
                  className="rounded-2xl border border-white/10 bg-card/60 p-4 backdrop-blur"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <v.icon className="h-4 w-4" />
                  </span>
                  <p className="mt-2.5 text-sm font-bold text-foreground">{v.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{v.body}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {(hero || grid.length > 0) && (
            <div className="grid grid-cols-2 gap-3">
              {hero && (
                <motion.figure
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.5 }}
                  className="group relative col-span-2 aspect-[16/10] overflow-hidden rounded-3xl border border-white/10 bg-muted"
                >
                  <img
                    src={hero.url}
                    alt={hero.label}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 text-sm font-semibold text-white">
                    {hero.label}
                  </figcaption>
                </motion.figure>
              )}
              {grid.map((img, i) => (
                <motion.figure
                  key={img.url + i}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.45, delay: i * 0.06 }}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-muted"
                >
                  <img
                    src={img.url}
                    alt={img.label}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-3 text-xs font-semibold text-white">
                    {img.label}
                  </figcaption>
                </motion.figure>
              ))}
            </div>
          )}
        </div>

        {strip.length > 0 && (
          <div className="no-scrollbar mt-6 flex gap-3 overflow-x-auto pb-1">
            {strip.map((img, i) => (
              <figure
                key={img.url + i}
                className="group relative h-40 w-56 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-muted"
              >
                <img
                  src={img.url}
                  alt={img.label}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent p-3 text-xs font-semibold text-white">
                  {img.label}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
