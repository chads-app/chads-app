/**
 * CHADS — RUTA 3.1 Brand Identity System (Rev. 1.1)
 *
 * Variants:
 *  - `lockup`   (01 — IMAGOTIPO): C-arc + Naranja Chads chad bar + `chads` wordmark
 *  - `mark`     (02 — ISOTIPO):   C-arc + Naranja Chads chad bar (or dark rounded square badge with `tone="badge"`)
 *  - `wordmark` (03 — LOGOTIPO):  `chads` wordmark + trailing Naranja Chads chad bar
 *  - `isologo`  (04 — ISOLOGO):   #111111 dark stadium pill with white C-arc + orange chad bar + white `chads`
 *
 * Tones:
 *  - `light`  (default): #111111 ink + #FF5500 chad (for white / #F8FAFC Blueprint surfaces)
 *  - `dark`:             #FFFFFF ink + #FF5500 chad (for #111111 dark surfaces / Matte Black cards)
 *  - `orange`:           #FFFFFF ink + #111111 chad (for #FF5500 Chads Orange surfaces)
 *  - `badge`:            #111111 rounded square containing white C-arc + #FF5500 chad (mark variant)
 */
interface ChadsLogoProps {
  variant?: "lockup" | "mark" | "wordmark" | "isologo";
  size?: "xs" | "sm" | "md" | "lg";
  tone?: "light" | "dark" | "orange" | "badge";
  className?: string;
}

const MARK_SIZE: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "h-4 w-4",
  sm: "h-6 w-6",
  md: "h-7 w-7",
  lg: "h-9 w-9",
};

const LOCKUP_ICON_SIZE: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "h-[18px] w-auto",
  sm: "h-[24px] w-auto",
  md: "h-[28px] w-auto",
  lg: "h-[36px] w-auto",
};

const LOCKUP_TEXT_SIZE: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "text-[16px]",
  sm: "text-[22px]",
  md: "text-[26px]",
  lg: "text-[33px]",
};

const LOCKUP_GAP: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "gap-1.5",
  sm: "gap-2",
  md: "gap-2",
  lg: "gap-2.5",
};

const ISOLOGO_PADDING: Record<NonNullable<ChadsLogoProps["size"]>, string> = {
  xs: "px-2.5 py-1",
  sm: "px-3.5 py-1.5",
  md: "px-4 py-1.5",
  lg: "px-5 py-2",
};

function resolveColors(tone: NonNullable<ChadsLogoProps["tone"]>) {
  if (tone === "dark") {
    return { ink: "#FFFFFF", bar: "#FF5500", textClass: "text-white" };
  }
  if (tone === "orange") {
    return { ink: "#FFFFFF", bar: "#111111", textClass: "text-white" };
  }
  return { ink: "#111111", bar: "#FF5500", textClass: "text-[#111111]" };
}

function IsotipoGlyph({
  ink,
  bar,
  className,
}: {
  ink: string;
  bar: string;
  className: string;
}) {
  return (
    <svg
      viewBox="0 0 84 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M50 0A50 50 0 1 0 50 100V82A32 32 0 1 1 50 18V0Z"
        fill={ink}
      />
      <rect x="65" y="24" width="18" height="52" rx="1.5" fill={bar} />
    </svg>
  );
}

export function ChadsLogo({
  variant = "lockup",
  size = "md",
  tone = "light",
  className = "",
}: ChadsLogoProps) {
  const { ink, bar, textClass } = resolveColors(tone);

  // 02 — ISOTIPO
  if (variant === "mark") {
    if (tone === "badge") {
      return (
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Chads"
          className={`${MARK_SIZE[size]} shrink-0 ${className}`}
        >
          <rect width="120" height="120" rx="26" fill="#111111" />
          <g transform="translate(24 18) scale(0.84)">
            <path
              d="M50 0A50 50 0 1 0 50 100V82A32 32 0 1 1 50 18V0Z"
              fill="#FFFFFF"
            />
            <rect x="65" y="24" width="18" height="52" rx="1.5" fill="#FF5500" />
          </g>
        </svg>
      );
    }

    return (
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Chads"
        className={`${MARK_SIZE[size]} shrink-0 ${className}`}
      >
        <g transform="translate(8.5 0)">
          <path
            d="M50 0A50 50 0 1 0 50 100V82A32 32 0 1 1 50 18V0Z"
            fill={ink}
          />
          <rect x="65" y="24" width="18" height="52" rx="1.5" fill={bar} />
        </g>
      </svg>
    );
  }

  // 03 — LOGOTIPO (`chads` + Naranja Chads chad bar)
  if (variant === "wordmark") {
    return (
      <span
        aria-label="chads"
        className={`inline-flex select-none items-center leading-none ${LOCKUP_GAP[size]} ${className}`}
      >
        <span
          className={`font-lato font-black leading-none tracking-[-0.04em] ${LOCKUP_TEXT_SIZE[size]} ${textClass}`}
        >
          chads
        </span>
        <span
          aria-hidden="true"
          className="inline-block shrink-0 rounded-[1.5px]"
          style={{
            backgroundColor: bar,
            width: size === "xs" ? 4 : size === "sm" ? 5 : size === "lg" ? 7 : 6,
            height: size === "xs" ? 11 : size === "sm" ? 15 : size === "lg" ? 21 : 17,
          }}
        />
      </span>
    );
  }

  // 04 — ISOLOGO (Dark #111111 stadium pill)
  if (variant === "isologo") {
    return (
      <span
        aria-label="chads"
        className={`inline-flex select-none items-center rounded-full bg-[#111111] leading-none ${ISOLOGO_PADDING[size]} ${LOCKUP_GAP[size]} ${className}`}
      >
        <IsotipoGlyph
          ink="#FFFFFF"
          bar="#FF5500"
          className={LOCKUP_ICON_SIZE[size]}
        />
        <span
          className={`font-lato font-black leading-none tracking-[-0.04em] text-white ${LOCKUP_TEXT_SIZE[size]}`}
        >
          chads
        </span>
      </span>
    );
  }

  // 01 — IMAGOTIPO (default)
  return (
    <span
      aria-label="chads"
      className={`inline-flex select-none items-center leading-none ${LOCKUP_GAP[size]} ${className}`}
    >
      <IsotipoGlyph ink={ink} bar={bar} className={LOCKUP_ICON_SIZE[size]} />
      <span
        className={`font-lato font-black leading-none tracking-[-0.04em] ${LOCKUP_TEXT_SIZE[size]} ${textClass}`}
      >
        chads
      </span>
    </span>
  );
}
