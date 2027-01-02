import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Portrait, or initials when there is none stored locally (ft.dk blocks hotlinks). */
export function MemberPhoto({
  member,
  alt = "",
  className,
}: {
  member: Pick<Member, "navn" | "fornavn" | "efternavn" | "photo">;
  alt?: string;
  className: string;
}) {
  if (member.photo?.startsWith("/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={member.photo}
        alt={alt}
        loading="lazy"
        className={cn("border border-[var(--color-line)] object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center justify-center border border-[var(--color-line)] bg-[var(--color-soft)] text-sm font-medium text-[var(--color-muted)]",
        className,
      )}
    >
      {(member.fornavn ?? member.navn).charAt(0)}
      {member.efternavn?.charAt(0)}
    </span>
  );
}
