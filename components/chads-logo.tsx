interface ChadsLogoProps {
  variant?: "lockup" | "mark";
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const LOCKUP_HEIGHT: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "h-4",
  sm: "h-6",
  md: "h-7",
  lg: "h-9",
};

const MARK_SIZE: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "h-4 w-4",
  sm: "h-6 w-6",
  md: "h-7 w-7",
  lg: "h-9 w-9",
};

export function ChadsLogo({
  variant = "lockup",
  size = "md",
  className = "",
}: ChadsLogoProps) {
  if (variant === "mark") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/chads-mark.png"
        alt="Chads"
        width={210}
        height={210}
        decoding="async"
        className={`${MARK_SIZE[size]} shrink-0 object-contain ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/chads-logo.png"
      alt="Chads"
      width={658}
      height={202}
      decoding="async"
      className={`${LOCKUP_HEIGHT[size]} w-auto shrink-0 object-contain ${className}`}
    />
  );
}
