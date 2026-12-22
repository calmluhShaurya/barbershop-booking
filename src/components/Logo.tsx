import Image from "next/image";

export function Logo({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  if (logoUrl) {
    return <Image src={logoUrl} alt={name} width={160} height={40} className="h-8 w-auto" unoptimized />;
  }
  return <span className="font-display text-xl tracking-tight">{name}</span>;
}
