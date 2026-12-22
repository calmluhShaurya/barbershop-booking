import { desc } from "drizzle-orm";
import { db, reviews } from "@/db";
import { Flash, PageHead } from "@/components/admin/ui";
import { deleteReview, saveReview } from "../../actions";

function ReviewForm({ r }: { r?: typeof reviews.$inferSelect }) {
  const k = r?.id ?? "new";
  return (
    <form action={saveReview} className="grid gap-4 border-t border-line py-5 md:grid-cols-[1.2fr_5rem_9rem_3fr]">
      <input type="hidden" name="id" value={r?.id ?? ""} /><input type="hidden" name="source" value={r?.source ?? "manual"} />
      <div><label className="label" htmlFor={`rn${k}`}>Customer name</label><input id={`rn${k}`} name="name" defaultValue={r?.customerName} required maxLength={80} className="field" /></div>
      <div><label className="label" htmlFor={`rr${k}`}>Rating</label><input id={`rr${k}`} name="rating" type="number" min={1} max={5} defaultValue={r?.rating ?? 5} required className="field" /></div>
      <div><label className="label" htmlFor={`rd${k}`}>Date</label><input id={`rd${k}`} name="date" type="date" defaultValue={r?.reviewDate ?? ""} className="field" /></div>
      <div className="md:row-span-2"><label className="label" htmlFor={`rt${k}`}>Review text</label><textarea id={`rt${k}`} name="text" rows={3} defaultValue={r?.reviewText} required maxLength={1000} className="field" /></div>
      <div className="flex flex-wrap items-center gap-4 md:col-span-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={r?.isPublished ?? true} className="h-5 w-5 accent-ink" /> Published</label>
        <button className={`btn btn-sm ${r ? "btn-ghost" : "btn-primary"}`}>{r ? "Save" : "Add review"}</button>
        {r?.source === "sample" && <span className="text-xs text-warn">Sample review: delete or unpublish before launch.</span>}
      </div>
    </form>
  );
}

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const sp = await searchParams;
  const rows = await db.select().from(reviews).orderBy(desc(reviews.reviewDate), desc(reviews.id));
  return (
    <>
      <PageHead title="Reviews" />
      <Flash msg={sp.msg} err={sp.err} />
      <p className="mb-6 max-w-2xl text-sm text-muted">Only add reviews that real customers wrote, with their permission. Sample reviews are labelled as samples on the public site until you replace them. Set your Google Reviews link in Settings to show a &ldquo;Read More Reviews&rdquo; link.</p>
      {rows.map((r) => (
        <div key={r.id}>
          <ReviewForm r={r} />
          <form action={deleteReview} className="-mt-3 pb-4"><input type="hidden" name="id" value={r.id} /><button className="link-u text-sm text-bad">Delete</button></form>
        </div>
      ))}
      <div className="border-t border-line pt-6"><h2 className="font-display text-xl">Add a review</h2><ReviewForm /></div>
    </>
  );
}
