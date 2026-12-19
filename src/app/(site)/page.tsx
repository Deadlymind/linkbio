import Link from "next/link";
import {
  ArrowRight, Blocks, Contrast, FileCode2, FolderArchive, GripVertical, Languages, Palette, QrCode, ShieldCheck, Smartphone, Timer, Undo2, UserRoundX, WifiOff,
} from "lucide-react";
import { PhoneDemo } from "@/components/landing/phone-demo";
import { Button } from "@/components/ui/button";
import { EXAMPLES } from "@/lib/bio/examples";
import { THEMES } from "@/lib/bio/themes";
import { faqs } from "@/lib/faq";
import { siteConfig } from "@/lib/site";

const features = [
  { icon: Smartphone, title: "Live phone preview", body: "Edit on the left, watch the real page update on the right. Switch between phone, tablet and desktop widths." },
  { icon: Blocks, title: "Twelve kinds of blocks", body: "Link buttons, headers, text, images, image grids, dividers, social icons, video, contact buttons, a save-contact card, a countdown and an FAQ." },
  { icon: GripVertical, title: "Reorder by drag or keyboard", body: "Drag blocks into place, or pick one up with the space bar and move it with the arrow keys. Hide a block without deleting it." },
  { icon: Palette, title: `${THEMES.length} original themes`, body: "Start from a theme, then change the background, button style, corners, colours, fonts, spacing and animation." },
  { icon: Contrast, title: "Automatic contrast check", body: "Button and page text are measured against WCAG as you pick colours, with a one-click fix when they are hard to read." },
  { icon: Timer, title: "Scheduling and countdowns", body: "Give a link a start and end time, or count down to a launch. Both work on a static page, with a sensible fallback when scripts are off." },
  { icon: ShieldCheck, title: "Safe by construction", body: "Only http, https, mailto, tel and sms links are exported. All text is escaped, and a strict Content-Security-Policy ships inside the page." },
  { icon: QrCode, title: "QR code included", body: "Enter where the page will live and download a QR code as PNG or SVG for posters, menus and packaging." },
  { icon: Languages, title: "Any language, either direction", body: "Set the page language and switch to right-to-left. The layout mirrors itself for Arabic, Hebrew, Persian and Urdu." },
  { icon: Undo2, title: "Undo, redo and autosave", body: "Every change is saved in your browser and can be undone. Keep several pages, duplicate them and back them up as JSON." },
  { icon: FileCode2, title: "One self-contained file", body: "The export is a single index.html with inline styles and embedded images, or a ZIP with the assets beside it." },
  { icon: WifiOff, title: "No server anywhere", body: "The builder is a static site. Once it has loaded it keeps working offline, and nothing you make is sent to anyone." },
];

const steps = [
  { n: "1", title: "Add your links", body: "Fill in your profile, then add blocks. Start blank or from one of five ready-made examples." },
  { n: "2", title: "Make it yours", body: "Choose a theme and adjust it until it looks like you. The contrast check keeps it readable." },
  { n: "3", title: "Export and upload", body: "Download the HTML file or the ZIP and put it on any static host. The README in the ZIP shows how." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (runs in the browser)",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="bg-dots relative overflow-hidden border-b">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background via-background/70 to-background" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium">
              <span className="size-2 rounded-full bg-brand-2" aria-hidden="true" /> Free · no account · you host it
            </p>
            <h1 className="mt-5 text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
              Your link-in-bio page, as <span className="text-brand">one file you own</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
              Build the page in your browser, export a single self-contained <code className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">index.html</code>, and host it wherever you like. No subscription, no tracking, and nobody who can take it down but you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-11 bg-brand px-5 text-base text-brand-foreground hover:bg-brand/90">
                <Link href="/builder/">
                  Start building <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
                <Link href="/builder/?example=creator">Try an example</Link>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-1.5"><UserRoundX className="size-4 text-brand" /> No sign-up</li>
              <li className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-brand" /> No trackers in your page</li>
              <li className="flex items-center gap-1.5"><FolderArchive className="size-4 text-brand" /> HTML or ZIP export</li>
            </ul>
          </div>
          <div className="relative mx-auto flex h-[540px] w-full max-w-md items-center justify-center" aria-label="Three example pages made with LinkBio" role="img">
            <PhoneDemo example="musician" label="Example page for a band" className="absolute top-10 left-0 -rotate-6 max-sm:hidden" />
            <PhoneDemo example="shop" label="Example page for a shop" className="absolute top-10 right-0 rotate-6 max-sm:hidden" />
            <PhoneDemo example="creator" label="Example page for a creator" className="relative z-10" />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <p className="text-sm font-medium text-brand">Features</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Everything a link page needs, and nothing that phones home</h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li key={f.title} className="rounded-2xl border bg-card p-5">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand">
                <f.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-medium text-brand">How it works</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Three steps, a few minutes</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <li key={s.n} className="relative rounded-2xl border bg-background p-6">
                <span className="grid size-9 place-items-center rounded-full bg-brand font-heading text-lg font-bold text-brand-foreground">{s.n}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-6 rounded-2xl border bg-background p-6 md:grid-cols-2">
            <div>
              <h3 className="text-lg font-semibold">What is in the export</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                A page that is fast because there is almost nothing to load. Styles are inline, pictures are embedded or sit beside the file, fonts are bundled, and meta and Open Graph tags are filled in for search engines and link previews.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {["0 requests to other websites", "0 trackers, cookies or sign-up walls", "0 JavaScript for the basic page", "Readable HTML you can edit by hand"].map((line) => (
                  <li key={line} className="flex items-center gap-2">
                    <ShieldCheck className="size-4 shrink-0 text-brand" aria-hidden="true" /> {line}
                  </li>
                ))}
              </ul>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-200 [font-variant-ligatures:none]" aria-label="Contents of an exported ZIP">
{`your-page-linkbio.zip
├─ index.html      the page, styles inside
├─ assets/         your pictures
├─ fonts/          bundled fonts + licences
├─ contact.vcf     "save contact" card
├─ social.jpg      link preview picture
└─ README.txt      how to host it`}
            </pre>
          </div>
        </div>
      </section>

      {/* Examples */}
      <section id="examples" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <p className="text-sm font-medium text-brand">Examples</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Start from a finished page</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">Five fictional starters. Open one in the builder, swap in your own words and pictures, and export.</p>
        <ul className="mt-10 flex snap-x gap-6 overflow-x-auto pb-6 [scrollbar-width:thin]">
          {EXAMPLES.map((ex) => (
            <li key={ex.id} className="flex shrink-0 snap-start flex-col items-center gap-4">
              <PhoneDemo example={ex.id} label={`Example page: ${ex.kind}`} />
              <div className="w-[250px] text-center">
                <h3 className="font-semibold">{ex.name}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{ex.blurb}</p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href={`/builder/?example=${ex.id}`}>
                    Use this example <ArrowRight />
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ teaser */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-brand">Questions</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Good to know</h2>
            </div>
            <Button asChild variant="outline">
              <Link href="/faq/">
                All questions <ArrowRight />
              </Link>
            </Button>
          </div>
          <dl className="mt-10 grid gap-6 md:grid-cols-2">
            {faqs.slice(0, 4).map((f) => (
              <div key={f.q} className="rounded-2xl border bg-background p-5">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Call to action */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-brand-foreground sm:px-12">
          <div className="bg-dots pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
          <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">Make a page that is really yours</h2>
          <p className="relative mx-auto mt-3 max-w-xl opacity-90">No account to create and nothing to install. Open the builder and you are editing.</p>
          <Button asChild size="lg" className="relative mt-7 h-11 bg-background px-6 text-base text-foreground hover:bg-background/90">
            <Link href="/builder/">
              Open the builder <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
