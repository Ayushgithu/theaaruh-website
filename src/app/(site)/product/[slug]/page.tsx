import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronDown, RefreshCcw, Shirt, Truck } from "lucide-react";
import { getProductBySlug, getSimilar } from "@/lib/repo";
import { ViewTracker } from "@/components/site/view-tracker";
import { formatPrice } from "@/lib/utils";
import { Gallery } from "@/components/site/gallery";
import { PurchasePanel } from "@/components/site/purchase-panel";
import { ProductShelf, SectionTitle } from "@/components/site/home-sections";
import { RecentlyViewed } from "@/components/site/recently-viewed";
import { Breadcrumbs } from "@/components/site/page-hero";
import { site } from "@/lib/site";
import { VariantProvider } from "@/components/site/variant-context";
import { ProductPrice } from "@/components/site/product-price";
import { FlashBanner } from "@/components/site/flash-banner";
import { ProductOffers } from "@/components/site/product-offers";
import { getRules } from "@/lib/settings";
import { getSizeGuides } from "@/lib/repo-size-guides";
import { getMyReviewStatus, getProductReviews } from "@/lib/repo-reviews";
import { getUserSession } from "@/lib/user-auth";
import { ReviewsSection } from "@/components/site/reviews";
import { Stars } from "@/components/site/stars";
import { ShareButton } from "@/components/site/share-button";
import { reviewPhotosEnabled } from "@/lib/cloudinary-review";
import { CareIcons } from "@/components/ui/care-icons";
import { SizeChartHashOpen, SizeChartStack } from "@/components/site/size-guide";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  return { title: p.name, description: `${p.name} — ${p.description.slice(0, 140)}`, alternates: { canonical: `/product/${p.slug}` }, openGraph: { title: p.name, description: p.description.slice(0, 160), images: p.images?.[0] ? [p.images[0]] : undefined } };
}

function Accordion({ title, children, open, id }: { title: string; children: React.ReactNode; open?: boolean; id?: string }) {
  return (
    <details id={id} open={open} className="group scroll-mt-24 border-b border-line py-1">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 font-heading text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-4 text-sm leading-relaxed">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProductBySlug((await params).slug);
  if (!p) notFound();
  const similar = await getSimilar(p, 4);
  const noReviews = { stats: { count: 0, avg: 0, breakdown: [0, 0, 0, 0, 0], fit: { small: 0, right: 0, large: 0, total: 0 } }, reviews: [] } as Awaited<ReturnType<typeof getProductReviews>>;
  const { stats: rv, reviews } = await getProductReviews(p.id).catch(() => noReviews);
  const me = await getUserSession().catch(() => null);
  const mine = me ? await getMyReviewStatus(p.id, me.id).catch(() => null) : null;
  const rules = await getRules();
  const sizeGuides = await getSizeGuides(p.sizeGuides);
  const canReturn = rules.returns.enabled && rules.returns.allowReturn && p.returnable !== false;
  const canExchange = rules.returns.enabled && rules.returns.allowExchange && p.exchangeable !== false;
  const policyLine = canReturn || canExchange ? [canReturn && `${rules.returns.returnDays}-day return`, canExchange && `${rules.returns.exchangeDays}-day exchange`].filter(Boolean).join(" & ") : "Final sale — not eligible for return or exchange";
  const crumbs = [{ label: "Shop", href: "/shop" }, { label: p.category, href: "/shop" }, { label: p.name }];
  const facts = [["Fabric", p.fabric], ["Fit", p.fit], ["Occasion", p.occasion], ["Collection", p.category]].filter(([, v]) => v) as [string, string][];

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const abs = (u: string) => (u.startsWith("/") ? `${base}${u}` : u);
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description, category: p.category,
    image: (p.images ?? []).map(abs), sku: p.id, ...(p.fabric ? { material: p.fabric } : {}),
    ...(rv.count > 0 ? {
      aggregateRating: { "@type": "AggregateRating", ratingValue: rv.avg, reviewCount: rv.count, bestRating: 5 },
      review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: r.createdAt.slice(0, 10), reviewBody: r.text, ...(r.title ? { name: r.title } : {}), reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } })),
    } : {}),
    offers: { "@type": "Offer", url: `${base}/product/${p.slug}`, priceCurrency: "INR", price: p.price, availability: p.stock === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition" },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ViewTracker id={p.id} />
      <div className="container-x pt-5 sm:pt-7"><Breadcrumbs crumbs={crumbs} /></div>

      <VariantProvider product={p}>
      <div className="container-x grid gap-8 py-6 pb-28 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:py-10 lg:pb-10">
        <div className="lg:sticky lg:top-28 lg:self-start"><Gallery product={p} /></div>

        <div>
          <p className="eyebrow">{p.category}</p>
          <div className="mt-2 flex items-start justify-between gap-3">
            <h1 className="text-[clamp(1.7rem,1.2rem+2vw,2.6rem)]">{p.name}</h1>
            <ShareButton title={`${p.name} | ${site.name}`} text={`Check out ${p.name} on ${site.name}`} path={`/product/${p.slug}`} />
          </div>
          {rv.count > 0 && (
            <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm hover:text-primary">
              <Stars value={rv.avg} size={16} /><span className="font-semibold text-ink">{rv.avg.toFixed(1)}</span><span>({rv.count} review{rv.count === 1 ? "" : "s"})</span>
            </a>
          )}
          <ProductPrice product={p} />
          {p.flash && <FlashBanner endsAt={p.flash.endsAt} />}
          <p className="mt-1 text-sm">Inclusive of all taxes. {p.price >= site.freeShippingAbove ? "Free delivery." : `Free delivery above ${formatPrice(site.freeShippingAbove)}.`}</p>
          <ProductOffers product={p} />
          {p.stock === "low" && p.stockCount && <p className="mt-3 text-sm font-semibold text-warning">Hurry — only {p.stockCount} left in total!</p>}

          <div className="mt-7"><PurchasePanel product={p} /></div>

          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            <li className="flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm"><RefreshCcw className="h-5 w-5 shrink-0 text-primary" /><span className="font-medium text-ink">{policyLine}</span></li>
            <li className="flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm"><Truck className="h-5 w-5 shrink-0 text-primary" /><span className="font-medium text-ink">Cash on delivery available</span></li>
          </ul>

          <div className="mt-8 border-t border-line">
            <Accordion title="Description" open><p>{p.description}</p>
              {p.highlights.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>}</Accordion>
            {(facts.length > 0 || p.washCare || (p.careIcons?.length ?? 0) > 0 || Object.keys(p.specs).length > 0) && (
              <Accordion title="Fabric & care">
                {(p.careIcons?.length ?? 0) > 0 && <div className="mb-3"><CareIcons keys={p.careIcons!} /></div>}
                {facts.length > 0 && <dl className="grid grid-cols-[7rem_1fr] gap-y-2">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium text-ink">{k}</dt><dd>{v}</dd></div>)}</dl>}
                {Object.entries(p.specs).map(([k, v]) => <p key={k} className="mt-2"><span className="font-medium text-ink">{k}:</span> {v}</p>)}
                {p.washCare && <p className="mt-3 flex items-start gap-2"><Shirt className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {p.washCare}</p>}
              </Accordion>
            )}
            {rules.stitching.enabled && p.customStitch && <p className="mt-4 flex items-start gap-2 rounded-xl bg-primary-faint px-4 py-3 text-sm"><Shirt className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> Custom stitching available — add this to your bag and enter your measurements at checkout{rules.stitching.fee > 0 ? ` (+${formatPrice(rules.stitching.fee)})` : ""}.</p>}
            {sizeGuides.length > 0 && <Accordion title="Size chart" id="size-chart"><SizeChartStack guides={sizeGuides} /></Accordion>}
            <Accordion title="Delivery, returns & exchange"><p>Orders ship in 1–2 working days. {canReturn || canExchange ? `You can request ${[canReturn && "a return", canExchange && "an exchange"].filter(Boolean).join(" or ")} within ${Math.max(canReturn ? rules.returns.returnDays : 0, canExchange ? rules.returns.exchangeDays : 0)} days of delivery. ${rules.returns.note}` : "This item cannot be returned or exchanged."} See our <Link href="/policies/returns" className="font-semibold text-primary hover:underline">returns policy</Link>.</p></Accordion>
          </div>
          <SizeChartHashOpen />
        </div>
      </div>
      </VariantProvider>

      <ReviewsSection product={{ id: p.id, name: p.name, sizes: [...(p.sizes ?? []).map((s) => s.label), ...(p.kidSizes ?? []).map((k) => k.label)] }} stats={rv} reviews={reviews} mine={mine} photosOn={reviewPhotosEnabled()} />

      {similar.length > 0 && (
        <section className="container-x pb-14">
          <SectionTitle eyebrow="You may also like" title="Similar styles" center={false} href="/shop" cta="View all" />
          <ProductShelf products={similar} />
        </section>
      )}
      <RecentlyViewed current={p} />
    </>
  );
}