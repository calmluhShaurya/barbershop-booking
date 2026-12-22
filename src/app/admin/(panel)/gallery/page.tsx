import Image from "next/image";
import { asc, desc } from "drizzle-orm";
import { db, galleryImages } from "@/db";
import { Flash, PageHead } from "@/components/admin/ui";
import { deleteGallery, updateGallery, uploadGallery } from "../../actions";

const CATEGORIES = ["Fades", "Tapers", "Classic Cuts", "Beard Grooming", "Other Styles"];

export default async function GalleryAdmin({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const sp = await searchParams;
  const items = await db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder), desc(galleryImages.id));
  return (
    <>
      <PageHead title="Gallery" />
      <Flash msg={sp.msg} err={sp.err} />
      <form action={uploadGallery} className="grid gap-4 border border-line bg-paper p-4 md:grid-cols-[2fr_1fr_2fr_auto] md:items-end">
        <div><label htmlFor="files" className="label">Upload images <span className="font-normal text-muted">(JPG, PNG or WebP, up to 10 MB each)</span></label><input id="files" type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple required className="field !py-2" /></div>
        <div><label htmlFor="cat" className="label">Category</label><select id="cat" name="category" className="field">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label htmlFor="desc" className="label">Description</label><input id="desc" name="description" maxLength={160} className="field" /></div>
        <button className="btn btn-primary">Upload</button>
      </form>
      <p className="mt-3 text-xs text-muted">New images appear first on the public gallery. Uploads are re-encoded and stripped of location data.</p>

      <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((g) => (
          <li key={g.id} className="border-t border-line pt-4">
            <div className="relative aspect-[4/3] bg-line">
              <Image src={g.imageUrl} alt={g.description || g.category} fill sizes="(min-width:1024px) 22vw, 50vw" className="object-cover" unoptimized={g.imageUrl.startsWith("/uploads/")} />
            </div>
            {g.isPlaceholder && <p className="mt-2 text-xs text-warn">Placeholder: replace with a real photo.</p>}
            <form action={updateGallery} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={g.id} />
              <div><label className="label" htmlFor={`gd${g.id}`}>Description</label><input id={`gd${g.id}`} name="description" defaultValue={g.description} maxLength={160} className="field" /></div>
              <div><label className="label" htmlFor={`gc${g.id}`}>Category</label><select id={`gc${g.id}`} name="category" defaultValue={g.category} className="field">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div><label className="label" htmlFor={`gf${g.id}`}>Replace image</label><input id={`gf${g.id}`} type="file" name="file" accept="image/jpeg,image/png,image/webp" className="field !py-2 text-sm" /></div>
              <div className="flex items-center justify-between"><button className="btn btn-ghost btn-sm">Save</button></div>
            </form>
            <form action={deleteGallery} className="mt-2"><input type="hidden" name="id" value={g.id} /><button className="link-u text-sm text-bad">Delete image</button></form>
          </li>
        ))}
      </ul>
      {items.length === 0 && <p className="mt-10 text-muted">No images yet.</p>}
    </>
  );
}
