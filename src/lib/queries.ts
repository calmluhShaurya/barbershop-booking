import "server-only";
import { cache } from "react";
import { asc, desc, eq } from "drizzle-orm";
import { barbers, businessHours, businessSettings, db, galleryImages, reviews, services } from "@/db";

export const getSettings = cache(async () => {
  const [s] = await db.select().from(businessSettings).where(eq(businessSettings.id, 1));
  if (!s) throw new Error("Business settings missing — run `npm run db:seed`.");
  return s;
});

export const getHours = cache(async () =>
  db.select().from(businessHours).orderBy(asc(businessHours.dayOfWeek)),
);

export const getActiveServices = cache(async () =>
  db.select().from(services).where(eq(services.isActive, true)).orderBy(asc(services.sortOrder), asc(services.id)),
);

export const getActiveBarbers = cache(async () =>
  db.select().from(barbers).where(eq(barbers.isActive, true)).orderBy(asc(barbers.sortOrder), asc(barbers.id)),
);

export const getGallery = cache(async () =>
  db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder), desc(galleryImages.id)),
);

export const getPublishedReviews = cache(async () =>
  db
    .select()
    .from(reviews)
    .where(eq(reviews.isPublished, true))
    .orderBy(desc(reviews.reviewDate), desc(reviews.id)),
);
