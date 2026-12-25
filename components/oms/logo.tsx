import Image from "next/image";

/** The OMS mark next to the name. */
export function Logo({ size = 40, name = true }: { size?: number; name?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Image src="/brand/oms-mark.png" alt={name ? "" : "OneMoreSet"} width={size} height={size} priority className="rounded-[22%]" />
      {name && <span>OneMoreSet</span>}
    </span>
  );
}
