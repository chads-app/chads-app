import { ChadsLogo } from "@/components/chads-logo";

export function HeroChadCards() {
  const rows = ["0", "1", "2", "3", "4", "5", "6", "7", "8"];

  // Authentic punched-hole positions (zone 12, zone 11, and digit rows)
  const zone12Cols = [10, 11, 12, 13, 14, 15, 20, 24, 27, 28, 30];
  const zone11Cols = [3, 4, 5, 18, 22, 23, 31, 32, 33];
  const digitPunches: Record<number, number[]> = {
    1: [11, 31],
    3: [17, 29],
    5: [9, 25],
    8: [20],
  };

  const colIndexStrip = Array.from({ length: 52 }, (_, idx) =>
    String((idx + 1) % 10)
  ).join(" ");

  return (
    <div
      className="group relative mx-auto w-full max-w-[600px] select-none py-6 sm:py-8 lg:py-4"
      aria-label="Tarjeta perforada histórica detrás de la tarjeta NFC negra mate CHADS"
    >
      {/* Subtle warm ambient floor shadow under the composition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 bottom-3 h-10 rounded-full bg-slate-900/12 blur-2xl"
      />

      <div className="relative aspect-[16/10] w-full">
        {/* BACK LAYER: Historic Orange 80-Column Punched Card (Compact SVG) */}
        <div className="absolute bottom-[4%] left-0 w-[76%] transition-transform duration-500 ease-out group-hover:-translate-x-1 group-hover:translate-y-0.5">
          <svg
            viewBox="0 0 460 226"
            className="h-auto w-full drop-shadow-[0_18px_32px_rgba(15,23,42,0.16)]"
            role="img"
            aria-label="Tarjeta perforada naranja histórica"
          >
            <defs>
              <linearGradient id="punchCardBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FA7E38" />
                <stop offset="48%" stopColor="#F56822" />
                <stop offset="100%" stopColor="#E45312" />
              </linearGradient>

              <linearGradient id="punchHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                <stop offset="12%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="92%" stopColor="#000000" stopOpacity="0" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
              </linearGradient>

              {/* True cutout mask so the blueprint grid peeks through the punched chads */}
              <mask id="punchCardMask">
                <path
                  d="M 24 0 H 446 Q 460 0 460 14 V 212 Q 460 226 446 226 H 14 Q 0 226 0 212 V 24 Z"
                  fill="white"
                />
                {zone12Cols.map((c) => (
                  <rect
                    key={`z12-${c}`}
                    x={18 + c * 8.15}
                    y={16}
                    width={4.6}
                    height={11}
                    rx={0.7}
                    fill="black"
                  />
                ))}
                {zone11Cols.map((c) => (
                  <rect
                    key={`z11-${c}`}
                    x={18 + c * 8.15}
                    y={35}
                    width={4.6}
                    height={11}
                    rx={0.7}
                    fill="black"
                  />
                ))}
                {Object.entries(digitPunches).map(([rIdx, cols]) =>
                  cols.map((c) => (
                    <rect
                      key={`d-${rIdx}-${c}`}
                      x={18 + c * 8.15}
                      y={55 + Number(rIdx) * 16.5}
                      width={4.6}
                      height={11}
                      rx={0.7}
                      fill="black"
                    />
                  ))
                )}
              </mask>

              <pattern
                id="retroStripes"
                width="4"
                height="2.4"
                patternUnits="userSpaceOnUse"
              >
                <rect width="4" height="1.45" fill="#3B1A09" />
              </pattern>
            </defs>

            <g mask="url(#punchCardMask)">
              <path
                d="M 24 0 H 446 Q 460 0 460 14 V 212 Q 460 226 446 226 H 14 Q 0 226 0 212 V 24 Z"
                fill="url(#punchCardBg)"
              />
              <path
                d="M 24 0 H 446 Q 460 0 460 14 V 212 Q 460 226 446 226 H 14 Q 0 226 0 212 V 24 Z"
                fill="url(#punchHighlight)"
              />
              <path
                d="M 24.5 0.75 H 446 Q 459.25 0.75 459.25 14 V 212 Q 459.25 225.25 446 225.25 H 14 Q 0.75 225.25 0.75 212 V 24.5 Z"
                fill="none"
                stroke="#B83E0A"
                strokeOpacity="0.35"
                strokeWidth="1"
              />

              <text
                x="18"
                y="34"
                fill="url(#retroStripes)"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="900"
                fontSize="17"
                letterSpacing="1.2"
              >
                CHAD
              </text>

              <line
                x1="14"
                y1="50"
                x2="446"
                y2="50"
                stroke="#3B1A09"
                strokeOpacity="0.22"
                strokeWidth="0.7"
              />

              {/* Compact 9-line digit matrix (same crisp visual, 95% less HTML) */}
              {rows.map((digit, rowIdx) => (
                <text
                  key={digit}
                  x="17"
                  y={65 + rowIdx * 16.5}
                  textLength="426"
                  lengthAdjust="spacing"
                  fill="#2E1306"
                  fillOpacity="0.88"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fontWeight="700"
                  fontSize="11.2"
                >
                  {digit.repeat(52)}
                </text>
              ))}

              <text
                x="17"
                y="71.5"
                textLength="426"
                lengthAdjust="spacing"
                fill="#3B1A09"
                fillOpacity="0.58"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="600"
                fontSize="4.2"
              >
                {colIndexStrip}
              </text>
              <text
                x="17"
                y="205"
                textLength="426"
                lengthAdjust="spacing"
                fill="#3B1A09"
                fillOpacity="0.58"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="600"
                fontSize="4.2"
              >
                {colIndexStrip}
              </text>

              <text
                x="18"
                y="218"
                fill="#3B1A09"
                fillOpacity="0.72"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="800"
                fontSize="8.5"
                letterSpacing="0.8"
              >
                CHADS · 80-COL
              </text>
            </g>
          </svg>
        </div>

        {/* FRONT LAYER: Sleek Matte Black CHADS NFC Card */}
        <div className="absolute right-0 top-[4%] z-10 w-[60%] transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:translate-x-0.5">
          <div
            className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[18px] border border-white/10 shadow-[0_28px_60px_-14px_rgba(17,17,17,0.62),0_10px_24px_-8px_rgba(17,17,17,0.35)]"
            style={{
              background:
                "radial-gradient(115% 95% at 18% 18%, rgba(255, 112, 46, 0.22) 0%, rgba(38, 28, 24, 0.92) 38%, #141414 72%, #0D0D0D 100%)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[18px] ring-1 ring-inset ring-white/10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#FF5500]/10 blur-2xl"
            />

            <div className="relative flex h-full w-full flex-col justify-between p-[8%]">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-1.5 text-white/45">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5 text-[#FF5500]/90"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M7.5 9.2a4.2 4.2 0 0 1 0 5.6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M11 6.8a7.6 7.6 0 0 1 0 10.4"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M14.5 4.4a11 11 0 0 1 0 15.2"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-white/50">
                    NFC
                  </span>
                </div>

                <ChadsLogo
                  variant="lockup"
                  size="sm"
                  tone="dark"
                  className="scale-[0.9] origin-right"
                />
              </div>

              <div className="flex items-center justify-center opacity-[0.09]">
                <ChadsLogo
                  variant="mark"
                  size="lg"
                  tone="dark"
                  className="h-16 w-16"
                />
              </div>

              <div className="flex items-end justify-between">
                <span className="font-lato text-[11px] font-bold tracking-[0.04em] text-white/65">
                  Acerca tu teléfono
                </span>
                <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-white/45">
                  chads.mx
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
