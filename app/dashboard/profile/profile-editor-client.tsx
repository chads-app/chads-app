"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Instagram,
  Link2,
  Linkedin,
  Mail,
  MessageCircle,
  Monitor,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import { PolarisShell } from "@/components/polaris-shell";
import { ProfileQrCard } from "@/components/profile-qr-card";
import {
  AiProfileAutofillCard,
  type ProfileAutofillDraft,
} from "@/components/ai-profile-autofill-card";
import type { PlanTier } from "@/lib/plans/entitlements";
import type {
  DigitalProfileRow,
  ProfileBannerStyle,
  ProfileBookingRow,
  ProfileButtonShape,
  ProfileThemeStyle,
  SocialLinkItem,
} from "@/lib/types/database";
import {
  LOCATION_LABELS,
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  normalizeBookingConfig,
  type BookingLocationType,
  type BookingMode,
  type ProfileBookingConfig,
} from "@/lib/booking/calendar";

interface ProfileEditorClientProps {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
    brandLogoUrl?: string | null;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  idDomain: string;
  canUseLeadCapture: boolean;
  initialProfile: DigitalProfileRow | null;
  initialBookings?: ProfileBookingRow[];
}

const ACCENT_SWATCHES = [
  "#0056D6",
  "#111827",
  "#16A34A",
  "#FF5500",
  "#EC4899",
  "#6B7280",
];

const THEME_OPTIONS: Array<{ id: ProfileThemeStyle; label: string }> = [
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
  { id: "brand", label: "Marca" },
];

const BANNER_OPTIONS: Array<{ id: ProfileBannerStyle; label: string }> = [
  { id: "gradient", label: "Degradado" },
  { id: "solid", label: "Sólido" },
  { id: "image", label: "Imagen" },
];

const SECONDARY_SWATCHES = [
  "#111111",
  "#1E3A8A",
  "#7C3AED",
  "#0EA5E9",
  "#F59E0B",
  "#EC4899",
  "#10B981",
  "#FFFFFF",
];

const BUTTON_SHAPE_OPTIONS: Array<{ id: ProfileButtonShape; label: string }> = [
  { id: "pill", label: "Burbuja" },
  { id: "rounded", label: "Redondeado" },
  { id: "square", label: "Cuadrado" },
];

async function resizeLogoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxW = 320;
  const maxH = 120;
  const scale = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.84);
}

async function resizeBannerToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const targetW = 720;
  const targetH = 260;
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  const targetRatio = targetW / targetH;
  const srcRatio = bitmap.width / bitmap.height;
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (srcRatio > targetRatio) {
    sw = bitmap.height * targetRatio;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = bitmap.width / targetRatio;
    sy = (bitmap.height - sh) / 2;
  }
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, targetW, targetH);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

function getSocialIcon(label: string, url: string) {
  const haystack = `${label} ${url}`.toLowerCase();
  if (haystack.includes("linkedin")) return Linkedin;
  if (haystack.includes("instagram")) return Instagram;
  if (haystack.includes("calendly") || haystack.includes("agendar")) {
    return Calendar;
  }
  return Globe;
}

export function ProfileEditorClient({
  org,
  userEmail,
  mode,
  idDomain,
  canUseLeadCapture,
  initialProfile,
  initialBookings = [],
}: ProfileEditorClientProps) {
  const [profileId, setProfileId] = useState<string | undefined>(
    initialProfile?.id
  );
  const [handle, setHandle] = useState(initialProfile?.handle ?? org.slug);
  const [displayName, setDisplayName] = useState(
    initialProfile?.display_name ?? org.name
  );
  const [jobTitle, setJobTitle] = useState(
    initialProfile?.job_title ?? "Director Comercial"
  );
  const [companyName, setCompanyName] = useState(
    initialProfile?.company_name ?? org.name
  );
  const [bio, setBio] = useState(initialProfile?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(initialProfile?.avatar_url ?? "");
  const [logoUrl, setLogoUrl] = useState(org.brandLogoUrl ?? "");
  const [phone, setPhone] = useState(initialProfile?.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(initialProfile?.whatsapp ?? "");
  const [email, setEmail] = useState(initialProfile?.email ?? userEmail ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(
    initialProfile?.website_url ?? ""
  );
  const [websiteLabel, setWebsiteLabel] = useState(
    initialProfile?.website_label?.trim() || "Sitio web"
  );
  const [accentColor, setAccentColor] = useState(
    initialProfile?.accent_color ?? org.brandColor ?? "#FF5500"
  );
  const [themeStyle, setThemeStyle] = useState<ProfileThemeStyle>(
    initialProfile?.theme_style ?? "light"
  );
  const [bannerStyle, setBannerStyle] = useState<ProfileBannerStyle>(
    initialProfile?.banner_style ?? "gradient"
  );
  const [bannerSecondaryColor, setBannerSecondaryColor] = useState(
    initialProfile?.banner_secondary_color ?? "#111111"
  );
  const [bannerImageUrl, setBannerImageUrl] = useState(
    initialProfile?.banner_image_url ?? ""
  );
  const [buttonShape, setButtonShape] = useState<ProfileButtonShape>(
    initialProfile?.button_shape ?? "rounded"
  );
  const [leadCaptureEnabled, setLeadCaptureEnabled] = useState(
    initialProfile?.lead_capture_enabled ?? canUseLeadCapture
  );
  const [bookingEnabled, setBookingEnabled] = useState(
    Boolean(initialProfile?.booking_enabled)
  );
  const [bookingConfig, setBookingConfig] = useState<ProfileBookingConfig>(() =>
    normalizeBookingConfig(initialProfile?.booking_config)
  );
  const [aiConciergeEnabled, setAiConciergeEnabled] = useState(
    Boolean(initialProfile?.ai_concierge_enabled)
  );
  const [aiContext, setAiContext] = useState(initialProfile?.ai_context ?? "");
  const [bookings, setBookings] = useState<ProfileBookingRow[]>(initialBookings);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(
    Array.isArray(initialProfile?.social_links)
      ? initialProfile.social_links
      : []
  );

  // Clean single-fold editor tabs & preview state
  const [editorTab, setEditorTab] = useState<"datos" | "enlaces" | "diseno">(
    "datos"
  );
  const [showAiAutofill, setShowAiAutofill] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"mobile" | "tablet" | "web">(
    "mobile"
  );
  const [showAllPreviewTiles, setShowAllPreviewTiles] = useState(false);
  const [editingChannel, setEditingChannel] = useState<
    "phone" | "whatsapp" | "email" | "website" | "booking" | `social:${number}` | null
  >("phone");

  // Modals & status
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "saved"
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);
  const [miniQrDataUrl, setMiniQrDataUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const isFirstRender = useRef(true);

  const viewsCount = initialProfile?.views_count ?? 0;
  const vcardDownloads = initialProfile?.vcard_downloads_count ?? 0;

  const cleanHandle =
    handle
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .replace(/^-+|-+$/g, "") || org.slug;

  const publicUrl = `https://${idDomain}/u/${cleanHandle}`;
  const vcardHref = `/api/profiles/${cleanHandle}/vcard`;

  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "CH";

  // Generate compact scannable mini QR below phone preview
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(publicUrl, {
      errorCorrectionLevel: "M",
      width: 120,
      margin: 1,
      color: { dark: "#111827", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setMiniQrDataUrl(url);
      })
      .catch(() => {
        if (active) setMiniQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [publicUrl]);

  const persistProfile = useCallback(async () => {
    if (mode === "demo") {
      setSaveState("saved");
      return;
    }

    setSaveState("saving");
    setSaveError(null);

    try {
      const response = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: profileId,
          org_id: org.id,
          handle: cleanHandle,
          display_name: displayName.trim() || org.name,
          job_title: jobTitle.trim() || null,
          company_name: companyName.trim() || null,
          bio: bio.trim() || null,
          avatar_url: avatarUrl.trim() || null,
          logo_url: logoUrl.trim() || null,
          phone: phone.trim() || null,
          whatsapp: whatsapp.trim() || null,
          email: email.trim() || null,
          website_url: websiteUrl.trim() || null,
          website_label: websiteLabel.trim() || "Sitio web",
          accent_color: accentColor,
          theme_style: themeStyle,
          banner_style: bannerStyle,
          banner_secondary_color: bannerSecondaryColor,
          banner_image_url: bannerImageUrl.trim() || null,
          button_shape: buttonShape,
          lead_capture_enabled: leadCaptureEnabled,
          booking_enabled: bookingEnabled,
          booking_config: bookingConfig,
          ai_concierge_enabled: aiConciergeEnabled,
          ai_context: aiContext.trim() || null,
          social_links: socialLinks.filter(
            (item) => item.label.trim() && item.url.trim()
          ),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        profile?: DigitalProfileRow;
      };

      if (!response.ok || !payload.profile) {
        setSaveState("error");
        setSaveError(payload.error ?? "No se pudo guardar automáticamente.");
        return;
      }

      setProfileId(payload.profile.id);
      setSaveState("saved");
    } catch {
      setSaveState("error");
      setSaveError("Error de red al guardar.");
    }
  }, [
    mode,
    profileId,
    org.id,
    org.name,
    cleanHandle,
    displayName,
    jobTitle,
    companyName,
    bio,
    avatarUrl,
    logoUrl,
    phone,
    whatsapp,
    email,
    websiteUrl,
    websiteLabel,
    accentColor,
    themeStyle,
    bannerStyle,
    bannerSecondaryColor,
    bannerImageUrl,
    buttonShape,
    leadCaptureEnabled,
    bookingEnabled,
    bookingConfig,
    aiConciergeEnabled,
    aiContext,
    socialLinks,
  ]);

  // Debounced auto-save whenever any profile property changes
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void persistProfile();
    }, 750);
    return () => window.clearTimeout(timer);
  }, [persistProfile]);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  }

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingPhoto(true);
    setSaveError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch {
      setSaveError("No se pudo procesar la imagen. Prueba con JPG o PNG.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingLogo(true);
    setSaveError(null);
    try {
      const dataUrl = await resizeLogoToDataUrl(file);
      setLogoUrl(dataUrl);
    } catch {
      setSaveError("No se pudo procesar el logo. Prueba con PNG, JPG o WEBP.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleBannerUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingBanner(true);
    setSaveError(null);
    try {
      const dataUrl = await resizeBannerToDataUrl(file);
      setBannerImageUrl(dataUrl);
      setBannerStyle("image");
    } catch {
      setSaveError("No se pudo procesar la imagen de portada. Prueba con JPG o PNG.");
    } finally {
      setUploadingBanner(false);
    }
  }

  async function handleQuickDownloadQr() {
    try {
      const qrData = await QRCode.toDataURL(publicUrl, {
        errorCorrectionLevel: "H",
        width: 600,
        margin: 2,
        color: { dark: "#111827", light: "#FFFFFF" },
      });
      const a = document.createElement("a");
      a.href = qrData;
      a.download = `chads-qr-${cleanHandle}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setShowQrModal(true);
    }
  }

  function addSocialLink() {
    setSocialLinks((prev) => {
      const nextIndex = prev.length;
      setEditingChannel(`social:${nextIndex}`);
      return [...prev, { label: `Sitio web ${nextIndex + 2}`, url: "" }];
    });
  }

  function updateSocialLink(
    index: number,
    field: "label" | "url",
    value: string
  ) {
    setSocialLinks((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function removeSocialLink(index: number) {
    setSocialLinks((prev) => prev.filter((_, i) => i !== index));
    setEditingChannel(null);
  }

  function toggleBookingDay(dayIndex: number) {
    setBookingConfig((prev) => {
      const exists = prev.days.includes(dayIndex);
      const nextDays = exists
        ? prev.days.filter((d) => d !== dayIndex)
        : [...prev.days, dayIndex].sort();
      return {
        ...prev,
        days: nextDays.length > 0 ? nextDays : prev.days,
      };
    });
  }

  async function handleUpdateBookingStatus(
    bookingId: string,
    status: "completed" | "cancelled"
  ) {
    setUpdatingBookingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
        );
      }
    } finally {
      setUpdatingBookingId(null);
    }
  }

  function buildEmailSignatureHtml(): string {
    const esc = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const roleLine = [jobTitle, companyName].filter(Boolean).join(" · ");
    const resolvedLogoSrc = logoUrl.trim()
      ? /^https?:\/\//i.test(logoUrl.trim())
        ? logoUrl.trim()
        : `https://${idDomain}/api/profiles/${cleanHandle}/logo`
      : null;

    const leftCell = resolvedLogoSrc
      ? `<img src="${esc(resolvedLogoSrc)}" alt="${esc(companyName || org.name)}" style="display:block;max-width:110px;max-height:52px;width:auto;height:auto;border-radius:8px;object-fit:contain;" />`
      : `<div style="width:48px;height:48px;border-radius:999px;background:${esc(accentColor)};color:#ffffff;font-weight:700;font-size:16px;text-align:center;line-height:48px;">${esc(initials)}</div>`;

    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Inter,Arial,sans-serif;font-size:13px;color:#111827;line-height:1.45;">
  <tr>
    <td style="padding-right:14px;vertical-align:middle;">
      ${leftCell}
    </td>
    <td style="border-left:2px solid ${esc(accentColor)};padding-left:14px;vertical-align:top;">
      <div style="font-size:15px;font-weight:700;color:#111827;">${esc(displayName || org.name)}</div>
      ${roleLine ? `<div style="font-size:12px;color:#6B7280;margin-top:2px;">${esc(roleLine)}</div>` : ""}
      <div style="margin-top:8px;font-size:12px;color:#374151;">
        ${phone ? `<span style="margin-right:10px;">Tel: ${esc(phone)}</span>` : ""}
        ${email ? `<span>${esc(email)}</span>` : ""}
      </div>
      <div style="margin-top:8px;">
        <a href="${esc(publicUrl)}" style="display:inline-block;background:${esc(accentColor)};color:#ffffff;text-decoration:none;font-weight:700;font-size:11px;padding:6px 12px;border-radius:6px;">Chad me →</a>
      </div>
    </td>
  </tr>
</table>`;
  }

  async function handleCopySignature() {
    const html = buildEmailSignatureHtml();
    try {
      if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob(
              [`${displayName} · ${publicUrl}`],
              { type: "text/plain" }
            ),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(html);
      }
      setCopiedSig(true);
      window.setTimeout(() => setCopiedSig(false), 2200);
    } catch {
      // ignore
    }
  }

  // Phone preview tile list
  const phoneTiles: Array<{ label: string; Icon: typeof Phone }> = [];
  if (phone) phoneTiles.push({ label: "Teléfono", Icon: Phone });
  if (whatsapp) phoneTiles.push({ label: "WhatsApp", Icon: MessageCircle });
  if (email) phoneTiles.push({ label: "Correo", Icon: Mail });
  for (const link of socialLinks) {
    if (link.label.trim() && link.url.trim()) {
      phoneTiles.push({
        label: link.label.trim(),
        Icon: getSocialIcon(link.label, link.url),
      });
    }
  }
  if (websiteUrl) {
    phoneTiles.push({
      label: websiteLabel.trim() || "Sitio web",
      Icon: Globe,
    });
  }

  function applyAiAutofill(draft: ProfileAutofillDraft) {
    if (draft.display_name) setDisplayName(draft.display_name);
    if (draft.job_title) setJobTitle(draft.job_title);
    if (draft.company_name) setCompanyName(draft.company_name);
    if (draft.bio) setBio(draft.bio.slice(0, 280));
    if (draft.phone) setPhone(draft.phone);
    if (draft.whatsapp) setWhatsapp(draft.whatsapp);
    if (draft.email) setEmail(draft.email);
    if (draft.website_url) setWebsiteUrl(draft.website_url);
    if (draft.website_label) setWebsiteLabel(draft.website_label);
    if (draft.social_links.length > 0) {
      setSocialLinks(draft.social_links);
    }
    if (draft.ai_context) setAiContext(draft.ai_context.slice(0, 1000));
    if (draft.booking_title) {
      setBookingConfig((prev) => ({
        ...prev,
        title: draft.booking_title || prev.title,
      }));
    }
  }

  const isDarkPreview = themeStyle === "dark";
  const previewBtnRadius =
    buttonShape === "pill"
      ? "rounded-full"
      : buttonShape === "square"
        ? "rounded-none"
        : "rounded-xl";
  const previewTileRadius =
    buttonShape === "pill"
      ? "rounded-2xl"
      : buttonShape === "square"
        ? "rounded-none"
        : "rounded-xl";
  const previewWebBtnRadius =
    buttonShape === "pill"
      ? "rounded-full"
      : buttonShape === "square"
        ? "rounded-none"
        : "rounded-lg";

  return (
    <PolarisShell
      activeNav="profile"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Mi Perfil Digital"
      headerMeta={`${idDomain}/u/${cleanHandle}`}
      headerStatus="Activo"
    >
      <div className="space-y-3">
        {/* Single Compact Header Bar — Everything fits in 1 fold */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-black tracking-[-0.025em] text-[#111111]">
              Mi Perfil
            </h1>
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[11.5px] text-slate-500">
              <span>
                <strong className="font-bold text-[#111111]">
                  {viewsCount}
                </strong>{" "}
                vistas
              </span>
              <span className="text-slate-300">·</span>
              <Link
                href="/dashboard/crm"
                title="Cuántas personas guardaron tu contacto (.vcf). Ver contactos capturados en CRM."
                className="transition-colors hover:text-[#FF5500]"
              >
                <strong className="font-bold text-[#111111]">
                  {vcardDownloads}
                </strong>{" "}
                guardados
              </Link>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {mode === "live" ? (
              <button
                type="button"
                onClick={() => setShowAiAutofill((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  showAiAutofill
                    ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                    : "border-slate-200 bg-white text-[#111111] hover:border-slate-300"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
                Llenar con IA
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] transition-colors hover:border-slate-300"
            >
              <QrCode className="h-3.5 w-3.5 text-slate-500" />
              QR
            </button>

            <button
              type="button"
              onClick={() => setShowSignatureModal(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] transition-colors hover:border-slate-300 sm:inline-flex"
            >
              <Code2 className="h-3.5 w-3.5 text-slate-500" />
              Firma
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] transition-colors hover:border-slate-300"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5 text-slate-500" />
                  Copiar liga
                </>
              )}
            </button>

            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
            >
              Ver en vivo
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Main 2-Column Single-Fold Workspace */}
        <div className="grid items-stretch gap-4 lg:grid-cols-12">
          {/* LEFT CARD: Tabbed Clean Profile Editor (Datos | Enlaces | Diseño) */}
          <section
            data-tour="profile-editor"
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] lg:col-span-7"
          >
            <div className="space-y-4">
              {/* Tab Bar + Auto-Save Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: "datos", label: "Datos" },
                      { id: "enlaces", label: "Enlaces y Agenda" },
                      { id: "diseno", label: "Diseño" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setEditorTab(tab.id)}
                      className={
                        editorTab === tab.id
                          ? "rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#111111] shadow-2xs"
                          : "rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-[#111111]"
                      }
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-[11.5px]">
                  {saveState === "saving" ? (
                    <span className="text-slate-400">Guardando…</span>
                  ) : saveState === "error" ? (
                    <button
                      type="button"
                      onClick={() => void persistProfile()}
                      className="font-bold text-red-600 hover:underline"
                    >
                      Reintentar
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      Guardado
                    </span>
                  )}
                </div>
              </div>

              {saveError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {saveError}
                </div>
              ) : null}

              {/* TAB 1: DATOS (Direct clean inputs — fits effortlessly in 1 fold) */}
              {editorTab === "datos" ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full text-lg font-black text-white ring-4 ring-slate-100"
                      style={{ backgroundColor: accentColor }}
                    >
                      {avatarUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={avatarUrl}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#111111]">
                        {displayName || "Tu nombre"}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-400">
                        {idDomain}/u/{cleanHandle}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#111111] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Pencil className="h-3 w-3 text-slate-400" />
                        {uploadingPhoto ? "Subiendo…" : "Foto"}
                      </button>

                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => logoFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#111111] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                        title="Logo de tu empresa para tu firma de correo"
                      >
                        {logoUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={logoUrl}
                            alt="Logo"
                            className="h-4 w-4 rounded-xs object-contain"
                          />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5 text-[#FF5500]" />
                        )}
                        {uploadingLogo
                          ? "Subiendo…"
                          : logoUrl
                            ? "Logo ✓"
                            : "Subir logo"}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Nombre completo
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Tu nombre"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Puesto
                      </label>
                      <input
                        type="text"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="Ej. Director Comercial"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Empresa
                      </label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Nombre de tu empresa"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Tu enlace corto
                      </label>
                      <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] focus-within:border-[#FF5500] focus-within:bg-white">
                        <span className="pl-3 font-mono text-[11px] text-slate-400">
                          /u/
                        </span>
                        <input
                          type="text"
                          value={handle}
                          onChange={(e) => setHandle(e.target.value)}
                          className="w-full bg-transparent py-2 pl-0.5 pr-3 font-mono text-xs font-bold text-[#111111] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">
                      Descripción corta
                    </label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Agrega una breve presentación profesional..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="+52 55 1234 5678"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Correo público
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nombre@empresa.mx"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* TAB 3: DISEÑO (Color, Tema, Portada) */}
              {editorTab === "diseno" ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4">
                    <p className="text-xs font-bold text-[#111111]">
                      Color de acento
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      {ACCENT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAccentColor(hex)}
                          aria-label={`Color ${hex}`}
                          className={
                            accentColor.toLowerCase() === hex.toLowerCase()
                              ? "h-7 w-7 rounded-full ring-2 ring-[#FF5500] ring-offset-2"
                              : "h-7 w-7 rounded-full ring-1 ring-black/10 hover:scale-105"
                          }
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
                        title="Color personalizado"
                      />
                      <span className="ml-auto font-mono text-xs font-bold uppercase text-slate-500">
                        {accentColor}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#111111]">
                          Tema de la tarjeta
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Fondo claro, oscuro o de marca
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-0.5">
                        {THEME_OPTIONS.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setThemeStyle(t.id)}
                            className={
                              themeStyle === t.id
                                ? "rounded-lg bg-white px-3 py-1 text-xs font-bold text-[#111111] shadow-2xs"
                                : "rounded-lg px-3 py-1 text-xs font-medium text-slate-500 hover:text-[#111111]"
                            }
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#111111]">
                          Forma de botones
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Burbuja, redondeado o cuadrado
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-0.5">
                        {BUTTON_SHAPE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setButtonShape(opt.id)}
                            className={
                              buttonShape === opt.id
                                ? "inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#111111] shadow-2xs"
                                : "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-[#111111]"
                            }
                          >
                            <span
                              aria-hidden="true"
                              className={`h-2.5 w-4 border border-current ${
                                opt.id === "pill"
                                  ? "rounded-full"
                                  : opt.id === "square"
                                    ? "rounded-none"
                                    : "rounded-sm"
                              }`}
                            />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#111111]">
                          Portada superior
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Degradado, sólido o foto propia
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-0.5">
                        {BANNER_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBannerStyle(opt.id)}
                            className={
                              bannerStyle === opt.id
                                ? "rounded-lg bg-white px-3 py-1 text-xs font-bold text-[#111111] shadow-2xs"
                                : "rounded-lg px-3 py-1 text-xs font-medium text-slate-500 hover:text-[#111111]"
                            }
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {bannerStyle === "gradient" ? (
                      <div className="mt-3 border-t border-slate-200/80 pt-3">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold text-slate-500">
                            2° color del degradado
                          </p>
                          <span className="font-mono text-[11px] font-bold uppercase text-slate-500">
                            {bannerSecondaryColor}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {SECONDARY_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setBannerSecondaryColor(hex)}
                              aria-label={`Segundo color ${hex}`}
                              className={
                                bannerSecondaryColor.toLowerCase() ===
                                hex.toLowerCase()
                                  ? "h-6 w-6 rounded-full ring-2 ring-[#FF5500] ring-offset-2"
                                  : "h-6 w-6 rounded-full ring-1 ring-black/15 hover:scale-105"
                              }
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <input
                            type="color"
                            value={bannerSecondaryColor}
                            onChange={(e) =>
                              setBannerSecondaryColor(e.target.value)
                            }
                            className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
                            title="Segundo color personalizado"
                          />
                        </div>
                      </div>
                    ) : null}

                    {bannerStyle === "image" ? (
                      <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3">
                        <input
                          ref={bannerFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleBannerUpload}
                          className="sr-only"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={uploadingBanner}
                            onClick={() => bannerFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3 py-1.5 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-[#FF5500]" />
                            {uploadingBanner
                              ? "Subiendo…"
                              : bannerImageUrl
                                ? "Cambiar imagen"
                                : "Subir imagen"}
                          </button>
                          {bannerImageUrl ? (
                            <button
                              type="button"
                              onClick={() => setBannerImageUrl("")}
                              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              Quitar
                            </button>
                          ) : null}
                        </div>
                        <input
                          type="url"
                          value={
                            bannerImageUrl.startsWith("data:")
                              ? ""
                              : bannerImageUrl
                          }
                          onChange={(e) => setBannerImageUrl(e.target.value)}
                          placeholder="O pega URL de imagen (https://...)"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:outline-none"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* TAB 2: ENLACES, AGENDA Y CONCIERGE IA */}
              {editorTab === "enlaces" ? (
              <div className="space-y-4">
                <div>
                <p className="text-xs font-bold text-[#111111]">
                  Canales, Redes y Agenda
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingChannel(
                        editingChannel === "phone" ? null : "phone"
                      )
                    }
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      editingChannel === "phone"
                        ? "bg-[#F3F4F6] font-semibold text-polaris-ink"
                        : "text-[#374151] hover:bg-polaris-canvas"
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5 text-polaris-muted" />
                    <span className="truncate">Teléfono</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingChannel(
                        editingChannel === "whatsapp" ? null : "whatsapp"
                      )
                    }
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      editingChannel === "whatsapp"
                        ? "bg-[#F3F4F6] font-semibold text-polaris-ink"
                        : "text-[#374151] hover:bg-polaris-canvas"
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-polaris-muted" />
                    <span className="truncate">WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingChannel(
                        editingChannel === "email" ? null : "email"
                      )
                    }
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      editingChannel === "email"
                        ? "bg-[#F3F4F6] font-semibold text-polaris-ink"
                        : "text-[#374151] hover:bg-polaris-canvas"
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5 text-polaris-muted" />
                    <span className="truncate">Correo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingChannel(
                        editingChannel === "website" ? null : "website"
                      )
                    }
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      editingChannel === "website"
                        ? "bg-[#FFF5F0] font-semibold text-polaris-ink ring-1 ring-[#FF5500]"
                        : "text-[#374151] hover:bg-polaris-canvas"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0 text-polaris-muted" />
                    <span className="truncate">
                      {websiteLabel.trim() || "Sitio web"}
                    </span>
                  </button>

                  {socialLinks.map((link, idx) => {
                    const Icon = getSocialIcon(link.label, link.url);
                    const key = `social:${idx}` as const;
                    const isSelected = editingChannel === key;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setEditingChannel(isSelected ? null : key)
                        }
                        className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? "bg-[#FFF5F0] font-semibold text-polaris-ink ring-1 ring-[#FF5500]"
                            : "text-[#374151] hover:bg-polaris-canvas"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-polaris-muted" />
                        <span className="truncate">
                          {link.label || `Enlace ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setEditingChannel(
                        editingChannel === "booking" ? null : "booking"
                      )
                    }
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      editingChannel === "booking"
                        ? "bg-[#FFF5F0] font-semibold text-[#FF5500] ring-1 ring-[#FF5500]"
                        : bookingEnabled
                          ? "bg-[#111111] font-semibold text-white hover:bg-black"
                          : "border border-dashed border-slate-300 text-[#374151] hover:bg-polaris-canvas"
                    }`}
                  >
                    <Calendar
                      className={`h-3.5 w-3.5 shrink-0 ${
                        editingChannel === "booking" || bookingEnabled
                          ? "text-[#FF5500]"
                          : "text-polaris-muted"
                      }`}
                    />
                    <span className="truncate">
                      {bookingEnabled ? "Agenda activa" : "Agenda / Calendario"}
                    </span>
                  </button>
                </div>

                {/* Contextual Inline Channel Editor */}
                {editingChannel === "phone" ? (
                  <div className="mt-3 rounded-xl border border-polaris-border bg-polaris-canvas p-3">
                    <label className="mb-1 block text-[11px] font-medium text-polaris-muted">
                      Número de teléfono
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+52 55 1234 5678"
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                ) : null}

                {editingChannel === "whatsapp" ? (
                  <div className="mt-3 rounded-xl border border-polaris-border bg-polaris-canvas p-3">
                    <label className="mb-1 block text-[11px] font-medium text-polaris-muted">
                      Número de WhatsApp (con código de país)
                    </label>
                    <input
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="+525512345678"
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                ) : null}

                {editingChannel === "email" ? (
                  <div className="mt-3 rounded-xl border border-polaris-border bg-polaris-canvas p-3">
                    <label className="mb-1 block text-[11px] font-medium text-polaris-muted">
                      Correo electrónico público
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nombre@empresa.mx"
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                ) : null}

                {editingChannel === "website" ? (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-polaris-border bg-polaris-canvas p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-polaris-ink">
                        Editar sitio web principal
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingChannel(null)}
                        className="text-[11px] font-semibold text-[#FF5500] hover:underline"
                      >
                        Listo
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10.5px] font-medium text-polaris-muted">
                          Nombre visible
                        </label>
                        <input
                          type="text"
                          value={websiteLabel}
                          onChange={(e) => setWebsiteLabel(e.target.value)}
                          placeholder="Ej. Sitio Corporativo"
                          className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-2 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[10.5px] font-medium text-polaris-muted">
                          URL del sitio web
                        </label>
                        <input
                          type="url"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          placeholder="https://tuempresa.mx"
                          className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {editingChannel?.startsWith("social:")
                  ? (() => {
                      const activeIdx = Number(editingChannel.split(":")[1]);
                      const activeLink = socialLinks[activeIdx];
                      if (!activeLink) return null;
                      return (
                        <div className="mt-3 space-y-2.5 rounded-xl border border-polaris-border bg-polaris-canvas p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-polaris-ink">
                              Editar enlace:{" "}
                              <strong className="text-[#FF5500]">
                                {activeLink.label || `Enlace ${activeIdx + 1}`}
                              </strong>
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => removeSocialLink(activeIdx)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                              >
                                <Trash2 className="h-3 w-3" />
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingChannel(null)}
                                className="text-[11px] font-semibold text-polaris-ink hover:underline"
                              >
                                Listo
                              </button>
                            </div>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-[10.5px] font-medium text-polaris-muted">
                                Nombre para identificar
                              </label>
                              <input
                                type="text"
                                value={activeLink.label}
                                onChange={(e) =>
                                  updateSocialLink(
                                    activeIdx,
                                    "label",
                                    e.target.value
                                  )
                                }
                                placeholder="Ej. Tienda Online, Catálogo..."
                                className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-2 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-[10.5px] font-medium text-polaris-muted">
                                URL de destino
                              </label>
                              <input
                                type="url"
                                value={activeLink.url}
                                onChange={(e) =>
                                  updateSocialLink(
                                    activeIdx,
                                    "url",
                                    e.target.value
                                  )
                                }
                                placeholder="https://..."
                                className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  : null}

                {editingChannel === "booking" ? (
                  <div className="mt-3 space-y-3.5 rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0]/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-[#FF5500]" />
                        <span className="text-xs font-bold text-polaris-ink">
                          Agenda de Citas y Calendario (tipo Calendly)
                        </span>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-polaris-ink">
                        <input
                          type="checkbox"
                          checked={bookingEnabled}
                          onChange={(e) => setBookingEnabled(e.target.checked)}
                          className="h-4 w-4 accent-[#FF5500]"
                        />
                        Mostrar en perfil
                      </label>
                    </div>

                    {/* Provider / Mode selector */}
                    <div className="grid gap-2 sm:grid-cols-3">
                      {(
                        [
                          {
                            id: "chads" as BookingMode,
                            title: "Agenda Chads",
                            sub: "Tipo Calendly nativa",
                          },
                          {
                            id: "google" as BookingMode,
                            title: "Google Calendar",
                            sub: "Link de citas Google",
                          },
                          {
                            id: "outlook" as BookingMode,
                            title: "Outlook / Microsoft",
                            sub: "Microsoft Bookings",
                          },
                        ] as const
                      ).map((opt) => {
                        const active = bookingConfig.mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setBookingEnabled(true);
                              setBookingConfig((prev) => ({
                                ...prev,
                                mode: opt.id,
                              }));
                            }}
                            className={`rounded-xl border p-2.5 text-left transition-all ${
                              active
                                ? "border-[#FF5500] bg-white ring-1 ring-[#FF5500]/30"
                                : "border-slate-200 bg-white/70 hover:border-slate-300"
                            }`}
                          >
                            <p className="text-xs font-bold text-[#111111]">
                              {opt.title}
                            </p>
                            <p className="text-[10.5px] text-slate-500">
                              {opt.sub}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {bookingConfig.mode !== "chads" ? (
                      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                        <label className="block text-[11px] font-semibold text-polaris-ink">
                          {bookingConfig.mode === "google"
                            ? "Enlace de Google Calendar (Appointment Schedule)"
                            : "Enlace de Microsoft Bookings / Outlook Calendar"}
                        </label>
                        <input
                          type="url"
                          value={bookingConfig.externalUrl}
                          onChange={(e) =>
                            setBookingConfig((prev) => ({
                              ...prev,
                              externalUrl: e.target.value,
                            }))
                          }
                          placeholder={
                            bookingConfig.mode === "google"
                              ? "https://calendar.app.google/..."
                              : "https://outlook.office365.com/book/..."
                          }
                          className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink focus:border-[#FF5500] focus:outline-none"
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-0.5 block text-[10.5px] text-polaris-muted">
                              Texto del botón
                            </label>
                            <input
                              type="text"
                              value={bookingConfig.title}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  title: e.target.value,
                                }))
                              }
                              placeholder="Agendar reunión"
                              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                        <p className="text-[11px] text-slate-500">
                          Tus clientes eligen día y horario directo dentro de tu
                          perfil Chads, con botón 1-clic para{" "}
                          <strong>Google Calendar</strong>,{" "}
                          <strong>Outlook / Microsoft 365</strong> e{" "}
                          <strong>.ics</strong>.
                        </p>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Título de la reunión
                            </label>
                            <input
                              type="text"
                              value={bookingConfig.title}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  title: e.target.value,
                                }))
                              }
                              placeholder="Reunión de 30 min"
                              className="w-full rounded-lg border border-polaris-borderStrong px-2.5 py-1.5 text-xs text-polaris-ink"
                            />
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Duración
                            </label>
                            <div className="grid grid-cols-4 gap-1">
                              {[15, 30, 45, 60].map((min) => (
                                <button
                                  key={min}
                                  type="button"
                                  onClick={() =>
                                    setBookingConfig((prev) => ({
                                      ...prev,
                                      durationMin: min,
                                    }))
                                  }
                                  className={`rounded-lg border py-1.5 text-[11px] font-bold ${
                                    bookingConfig.durationMin === min
                                      ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                                      : "border-slate-200 text-slate-600"
                                  }`}
                                >
                                  {min}m
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Modalidad / Sala
                            </label>
                            <select
                              value={bookingConfig.locationType}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  locationType: e.target
                                    .value as BookingLocationType,
                                }))
                              }
                              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                            >
                              {(
                                Object.entries(LOCATION_LABELS) as Array<
                                  [BookingLocationType, string]
                                >
                              ).map(([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Enlace fijo de videollamada (opcional)
                            </label>
                            <input
                              type="url"
                              value={bookingConfig.meetingUrl}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  meetingUrl: e.target.value,
                                }))
                              }
                              placeholder="https://meet.google.com/..."
                              className="w-full rounded-lg border border-polaris-borderStrong px-2.5 py-1.5 text-xs text-polaris-ink"
                            />
                          </div>
                        </div>

                        {/* Days of week */}
                        <div>
                          <label className="mb-1 block text-[10.5px] font-semibold text-polaris-muted">
                            Días disponibles
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { id: 1, label: "Lun" },
                              { id: 2, label: "Mar" },
                              { id: 3, label: "Mié" },
                              { id: 4, label: "Jue" },
                              { id: 5, label: "Vie" },
                              { id: 6, label: "Sáb" },
                              { id: 0, label: "Dom" },
                            ].map((day) => {
                              const active = bookingConfig.days.includes(day.id);
                              return (
                                <button
                                  key={day.id}
                                  type="button"
                                  onClick={() => toggleBookingDay(day.id)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                                    active
                                      ? "border-[#111111] bg-[#111111] text-white"
                                      : "border-slate-200 bg-white text-slate-500"
                                  }`}
                                >
                                  {day.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Hours */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Hora de inicio
                            </label>
                            <select
                              value={bookingConfig.startHour}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  startHour: Number(e.target.value),
                                }))
                              }
                              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                            >
                              {Array.from({ length: 14 }, (_, i) => i + 7).map(
                                (h) => (
                                  <option key={h} value={h}>
                                    {String(h).padStart(2, "0")}:00
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="mb-0.5 block text-[10.5px] font-semibold text-polaris-muted">
                              Hora de fin
                            </label>
                            <select
                              value={bookingConfig.endHour}
                              onChange={(e) =>
                                setBookingConfig((prev) => ({
                                  ...prev,
                                  endHour: Number(e.target.value),
                                }))
                              }
                              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                            >
                              {Array.from({ length: 14 }, (_, i) => i + 9).map(
                                (h) => (
                                  <option key={h} value={h}>
                                    {String(h).padStart(2, "0")}:00
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={addSocialLink}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-polaris-border bg-white px-3.5 py-2 text-xs font-medium text-polaris-ink shadow-polaris hover:bg-polaris-surfaceHover"
                >
                  <Plus className="h-3.5 w-3.5 text-polaris-muted" />
                  Agregar enlace
                </button>
              </div>

              {/* Public Concierge IA Toggle */}
              {mode === "live" ? (
                <div className="border-t border-polaris-border pt-5">
                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-[13px] font-black text-[#111111]">
                            Concierge IA en tu tarjeta pública
                          </p>
                          <p className="text-[11.5px] text-slate-500">
                            {canUseLeadCapture
                              ? "Responde dudas breves de tus prospectos (máx. 5 preguntas/hora por visitante)."
                              : "Disponible a partir de Chad Solo."}
                          </p>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!canUseLeadCapture}
                        checked={canUseLeadCapture && aiConciergeEnabled}
                        onChange={(e) => setAiConciergeEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#FF5500]"
                      />
                    </div>

                    {canUseLeadCapture && aiConciergeEnabled ? (
                      <div className="mt-3">
                        <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                          ¿Qué debe saber tu asistente sobre tus servicios o precios?
                        </label>
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={aiContext}
                          onChange={(e) => setAiContext(e.target.value)}
                          placeholder="Ej. Implementamos tiendas Shopify y Tiendanube en 3 semanas. Diagnóstico inicial gratis de 30 min. Atendemos CDMX y todo México."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
              </div>
              ) : null}
            </div>

            {/* Compact Card Footer */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-3 text-xs">
                <a
                  href={vcardHref}
                  className="font-semibold text-slate-500 transition-colors hover:text-[#FF5500]"
                >
                  Descargar vCard (.vcf)
                </a>
              </div>

              {canUseLeadCapture ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-500">
                  <input
                    type="checkbox"
                    checked={leadCaptureEnabled}
                    onChange={(e) => setLeadCaptureEnabled(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#FF5500]"
                  />
                  Capturar leads al CRM
                </label>
              ) : null}
            </div>
          </section>

          {/* RIGHT COLUMN: Upgrade Banner (Free) + Vista Previa compacta */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {org.planTier === "free" ? (
              <div className="relative overflow-hidden rounded-2xl bg-[#111111] px-4 py-3 text-white shadow-md">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#FF5500]/30 blur-2xl"
                />
                <div className="relative flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.12em] text-[#FF7A33]">
                      <Sparkles className="h-3 w-3" />
                      Crece tu cuenta
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-black leading-snug text-white">
                      Pasa a Chad Solo · $99/mes
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-300">
                      Tarjeta física sin reimprimir + CRM + 50 escaneos con IA
                    </p>
                  </div>
                  <Link
                    href="/store?plan=solo"
                    className="shrink-0 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[11.5px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.7)] transition-colors hover:bg-[#C2410C]"
                  >
                    Mejorar →
                  </Link>
                </div>
              </div>
            ) : null}

            <section
              data-tour="profile-preview"
              className="flex flex-1 flex-col items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
            <div className="flex w-full items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#111111]">
                Vista Previa
              </h2>

              {/* 3-Device Switcher: Móvil | Tablet | Web */}
              <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
                {(
                  [
                    { id: "mobile", label: "Móvil", Icon: Smartphone },
                    { id: "tablet", label: "Tablet", Icon: Tablet },
                    { id: "web", label: "Web", Icon: Monitor },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewDevice(id)}
                    className={
                      previewDevice === id
                        ? "inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#111111] shadow-2xs"
                        : "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-[#111111]"
                    }
                  >
                    <Icon className="h-3 w-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* MOBILE PREVIEW (Compact iPhone Frame — fits 100% in 1 single fold) */}
            {previewDevice === "mobile" ? (
              <div className="my-3 w-[254px] overflow-hidden rounded-[38px] border-[8px] border-[#111111] bg-[#111111] shadow-[0_18px_42px_-16px_rgba(15,23,42,0.34)]">
                <div
                  className={`flex h-[468px] flex-col justify-between overflow-hidden rounded-[30px] ${
                    isDarkPreview
                      ? "bg-[#111214] text-white"
                      : "bg-white text-[#111111]"
                  }`}
                >
                  <div
                    className={
                      showAllPreviewTiles
                        ? "flex-1 overflow-y-auto"
                        : "flex-1 overflow-hidden"
                    }
                  >
                    {/* Banner (Solid, Gradient, or Custom Image) with Dynamic Island */}
                    <div
                      className="relative h-[82px] w-full overflow-hidden"
                      style={
                        bannerStyle === "solid"
                          ? { backgroundColor: accentColor }
                          : {
                              background: `linear-gradient(135deg, ${accentColor} 0%, ${bannerSecondaryColor} 100%)`,
                            }
                      }
                    >
                      {bannerStyle === "image" && bannerImageUrl ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={bannerImageUrl}
                            alt="Portada"
                            className="h-full w-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/20"
                          />
                        </>
                      ) : null}

                      <div className="relative z-10 flex items-center justify-between px-4 pt-2 text-[9.5px] font-bold text-white/95">
                        <span>9:41</span>
                        <div className="h-[15px] w-[66px] rounded-full bg-[#111111]" />
                        <span>5G</span>
                      </div>
                    </div>

                    {/* Overlapping Avatar + Identity */}
                    <div className="relative z-10 -mt-8 px-3.5 pb-2.5 text-center">
                      <div
                        className={`mx-auto flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full border-[3px] text-base font-black text-white shadow-md ${
                          isDarkPreview ? "border-[#111214]" : "border-white"
                        }`}
                        style={{ backgroundColor: accentColor }}
                      >
                        {avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </div>

                      <p className="mt-1.5 truncate text-[14px] font-black tracking-tight">
                        {displayName || org.name}
                      </p>
                      <p
                        className={`mt-0.5 truncate text-[10.5px] font-bold ${
                          isDarkPreview ? "text-zinc-400" : "text-slate-500"
                        }`}
                      >
                        {[jobTitle, companyName].filter(Boolean).join(" · ") ||
                          "Perfil Digital"}
                      </p>

                      {bio ? (
                        <p
                          className={`mt-1.5 line-clamp-2 text-[10px] leading-snug ${
                            isDarkPreview ? "text-zinc-400" : "text-slate-500"
                          }`}
                        >
                          {bio}
                        </p>
                      ) : null}

                      <div
                        className={`mt-3 ${previewBtnRadius} py-2 text-[11.5px] font-bold text-white shadow-xs`}
                        style={{ backgroundColor: accentColor }}
                      >
                        + Guardar contacto
                      </div>

                      {bookingEnabled ? (
                        <div
                          className={`mt-1.5 flex items-center justify-center gap-1 ${previewBtnRadius} bg-[#111111] py-1.5 text-[10.5px] font-bold text-white`}
                        >
                          <Calendar className="h-3 w-3 text-[#FF5500]" />
                          <span className="truncate">
                            {bookingConfig.title || "Agendar reunión"}
                          </span>
                        </div>
                      ) : null}

                      <p
                        className={`mt-3.5 text-[9px] font-black uppercase tracking-[0.12em] ${
                          isDarkPreview ? "text-zinc-500" : "text-slate-400"
                        }`}
                      >
                        Canales y Redes
                      </p>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                        {(showAllPreviewTiles
                          ? phoneTiles
                          : phoneTiles.slice(0, 6)
                        ).map((tile, idx) => {
                          const Icon = tile.Icon;
                          return (
                            <div
                              key={`${tile.label}-${idx}`}
                              className={`flex flex-col items-center justify-center gap-1 ${previewTileRadius} border py-2 ${
                                isDarkPreview
                                  ? "border-[#27272A] bg-[#18181B]"
                                  : "border-slate-200 bg-[#F8FAFC]"
                              }`}
                            >
                              <Icon
                                className="h-3.5 w-3.5"
                                style={{ color: accentColor }}
                              />
                              <span className="max-w-[68px] truncate text-[9.5px] font-bold">
                                {tile.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {phoneTiles.length > 6 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setShowAllPreviewTiles((prev) => !prev)
                          }
                          className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9.5px] font-bold ${
                            isDarkPreview
                              ? "bg-white/10 text-zinc-200"
                              : "bg-slate-100 text-[#111111]"
                          }`}
                        >
                          {showAllPreviewTiles ? (
                            <>
                              <span>Ver menos</span>
                              <ChevronUp className="h-3 w-3" />
                            </>
                          ) : (
                            <>
                              <span>Ver más (+{phoneTiles.length - 6})</span>
                              <ChevronDown className="h-3 w-3" />
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div
                    className={`border-t px-3 pb-2 pt-2 text-center ${
                      isDarkPreview
                        ? "border-white/10 bg-[#111214]"
                        : "border-slate-100 bg-white"
                    }`}
                  >
                    <div className="inline-flex items-center justify-center gap-1.5 text-[9.5px] font-bold">
                      <ChadsLogo
                        variant="mark"
                        size="xs"
                        tone={isDarkPreview ? "dark" : "light"}
                        className="h-3.5 w-3.5"
                      />
                      <span
                        className={
                          isDarkPreview ? "text-zinc-400" : "text-slate-500"
                        }
                      >
                        Tarjeta digital con Chads ·
                      </span>
                      <span className="text-[#FF5500]">¡Crea la tuya!</span>
                    </div>
                    <div
                      className={`mx-auto mt-1.5 h-1 w-24 rounded-full ${
                        isDarkPreview ? "bg-white/25" : "bg-[#111111]/20"
                      }`}
                    />
                  </div>
                </div>
              </div>
            ) : previewDevice === "tablet" ? (
              /* TABLET PREVIEW */
              <div className="my-5 w-full max-w-[360px] overflow-hidden rounded-[28px] border-[7px] border-[#111111] bg-[#F8FAFC] shadow-[0_20px_50px_-18px_rgba(15,23,42,0.3)]">
                <div className="bg-blueprint-subtle flex min-h-[470px] flex-col justify-between p-4">
                  <div
                    className={`overflow-hidden rounded-2xl border shadow-sm ${
                      isDarkPreview
                        ? "border-[#25252A] bg-[#141416] text-white"
                        : "border-slate-200 bg-white text-[#111111]"
                    }`}
                  >
                    <div
                      className="relative h-24 w-full overflow-hidden"
                      style={
                        bannerStyle === "solid"
                          ? { backgroundColor: accentColor }
                          : {
                              background: `linear-gradient(135deg, ${accentColor} 0%, ${bannerSecondaryColor} 100%)`,
                            }
                      }
                    >
                      {bannerStyle === "image" && bannerImageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={bannerImageUrl}
                          alt="Portada"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="relative z-10 -mt-9 px-5 pb-5 text-center">
                      <div
                        className={`mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] text-base font-black text-white shadow-md ${
                          isDarkPreview ? "border-[#141416]" : "border-white"
                        }`}
                        style={{ backgroundColor: accentColor }}
                      >
                        {avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </div>
                      <p className="mt-2 text-[15px] font-black">
                        {displayName || org.name}
                      </p>
                      <p
                        className={`text-[10.5px] font-bold ${
                          isDarkPreview ? "text-zinc-400" : "text-slate-500"
                        }`}
                      >
                        {[jobTitle, companyName].filter(Boolean).join(" · ") ||
                          "Perfil Digital"}
                      </p>
                      <div
                        className={`mx-auto mt-3 max-w-[200px] ${previewBtnRadius} py-2 text-[11px] font-bold text-white`}
                        style={{ backgroundColor: accentColor }}
                      >
                        + Guardar contacto
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        {phoneTiles.slice(0, 6).map((tile, idx) => {
                          const Icon = tile.Icon;
                          return (
                            <div
                              key={`tab-${tile.label}-${idx}`}
                              className={`flex flex-col items-center gap-1 ${previewTileRadius} border py-2.5 ${
                                isDarkPreview
                                  ? "border-[#27272A] bg-[#18181B]"
                                  : "border-slate-200 bg-[#F8FAFC]"
                              }`}
                            >
                              <Icon
                                className="h-3.5 w-3.5"
                                style={{ color: accentColor }}
                              />
                              <span className="max-w-[74px] truncate text-[9.5px] font-bold">
                                {tile.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-center text-[9.5px] font-bold text-slate-500">
                    Tarjeta digital creada con Chads ·{" "}
                    <span className="text-[#FF5500]">¡Crea la tuya!</span>
                  </div>
                </div>
              </div>
            ) : (
              /* DESKTOP WEB PREVIEW (2-Column Browser Frame) */
              <div className="my-5 w-full overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-[0_20px_50px_-18px_rgba(15,23,42,0.22)]">
                {/* Browser Top Bar */}
                <div className="flex items-center gap-2 border-b border-slate-200 bg-[#F8FAFC] px-3 py-2">
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                  </div>
                  <div className="flex-1 truncate rounded-md border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[9.5px] text-slate-500">
                    {idDomain}/u/{cleanHandle}
                  </div>
                </div>

                {/* Desktop Canvas */}
                <div className="bg-blueprint-subtle p-4">
                  <div
                    className={`overflow-hidden rounded-2xl border shadow-sm ${
                      isDarkPreview
                        ? "border-[#25252A] bg-[#141416] text-white"
                        : "border-slate-200 bg-white text-[#111111]"
                    }`}
                  >
                    {/* Widescreen Banner */}
                    <div
                      className="relative h-24 w-full overflow-hidden"
                      style={
                        bannerStyle === "solid"
                          ? { backgroundColor: accentColor }
                          : {
                              background: `linear-gradient(135deg, ${accentColor} 0%, ${bannerSecondaryColor} 100%)`,
                            }
                      }
                    >
                      {bannerStyle === "image" && bannerImageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={bannerImageUrl}
                          alt="Portada"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>

                    {/* 2-Column Web Split Body */}
                    <div className="relative z-10 grid grid-cols-12 gap-4 px-4 pb-4">
                      {/* Left: Avatar + Identity + CTA */}
                      <div className="col-span-5 -mt-8 text-left">
                        <div
                          className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] text-sm font-black text-white shadow-md ${
                            isDarkPreview ? "border-[#141416]" : "border-white"
                          }`}
                          style={{ backgroundColor: accentColor }}
                        >
                          {avatarUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={avatarUrl}
                              alt={displayName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            initials
                          )}
                        </div>
                        <p className="mt-2 truncate text-[13px] font-black">
                          {displayName || org.name}
                        </p>
                        <p
                          className={`truncate text-[9.5px] font-bold ${
                            isDarkPreview ? "text-zinc-400" : "text-slate-500"
                          }`}
                        >
                          {[jobTitle, companyName].filter(Boolean).join(" · ")}
                        </p>
                        {bio ? (
                          <p
                            className={`mt-1 line-clamp-2 text-[9px] leading-snug ${
                              isDarkPreview ? "text-zinc-400" : "text-slate-500"
                            }`}
                          >
                            {bio}
                          </p>
                        ) : null}
                        <div
                          className={`mt-3 ${previewWebBtnRadius} py-1.5 text-center text-[10px] font-bold text-white`}
                          style={{ backgroundColor: accentColor }}
                        >
                          + Guardar contacto
                        </div>
                      </div>

                      {/* Right: 2-Col Executive Channels + Mini QR */}
                      <div className="col-span-7 border-l border-slate-200/70 pl-3 pt-3">
                        <p className="text-[8.5px] font-black uppercase tracking-wider text-slate-400">
                          Canales y Redes
                        </p>
                        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                          {phoneTiles.slice(0, 6).map((tile, idx) => {
                            const Icon = tile.Icon;
                            return (
                              <div
                                key={`web-${tile.label}-${idx}`}
                                className={`flex items-center gap-1.5 ${previewWebBtnRadius} border px-2 py-1.5 ${
                                  isDarkPreview
                                    ? "border-[#27272A] bg-[#18181B]"
                                    : "border-slate-200 bg-[#F8FAFC]"
                                }`}
                              >
                                <Icon
                                  className="h-3 w-3 shrink-0"
                                  style={{ color: accentColor }}
                                />
                                <span className="truncate text-[9.5px] font-bold">
                                  {tile.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <div
                          className={`mt-2.5 flex items-center gap-2 rounded-lg border p-1.5 ${
                            isDarkPreview
                              ? "border-[#27272A] bg-[#18181B]"
                              : "border-slate-200 bg-[#F8FAFC]"
                          }`}
                        >
                          {miniQrDataUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={miniQrDataUrl}
                              alt="QR"
                              className="h-8 w-8 rounded bg-white p-0.5"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="truncate text-[9px] font-black">
                              Guárdalo en tu celular
                            </p>
                            <p className="truncate text-[8px] text-slate-500">
                              Escanea el QR con tu cámara
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-center text-[9.5px] font-bold text-slate-500">
                    Tarjeta digital creada con Chads ·{" "}
                    <span className="text-[#FF5500]">¡Crea la tuya!</span>
                  </div>
                </div>
              </div>
            )}

            {/* Compact QR Card below Phone */}
            <div className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-3.5 py-2.5 shadow-polaris">
              {miniQrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={miniQrDataUrl}
                  alt="Código QR"
                  className="h-12 w-12 rounded-lg"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#F3F4F6]">
                  <QrCode className="h-6 w-6 text-polaris-muted" />
                </div>
              )}
              <button
                type="button"
                onClick={handleQuickDownloadQr}
                className="inline-flex items-center gap-1.5 rounded-xl border border-polaris-border bg-white px-3 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-surfaceHover"
              >
                <Download className="h-3.5 w-3.5 text-polaris-muted" />
                Descargar QR
              </button>
            </div>
            </section>
          </div>
        </div>

        {/* Agenda Chads — Próximas Citas Agendadas */}
        {bookingEnabled || bookings.length > 0 ? (
          <section className="rounded-2xl border border-polaris-border bg-white p-6 shadow-polaris">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-polaris-border pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-polaris-ink">
                    Citas agendadas desde tu perfil (Agenda Chads)
                  </h2>
                  <p className="text-xs text-polaris-muted">
                    Cada reserva aparece aquí y se guarda automáticamente en tu
                    CRM. Agrégala a Google Calendar u Outlook en 1 clic.
                  </p>
                </div>
              </div>
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-polaris-border bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-polaris-ink hover:border-[#FF5500]"
              >
                Probar agenda en perfil público
                <ExternalLink className="h-3.5 w-3.5 text-[#FF5500]" />
              </a>
            </div>

            {bookings.length === 0 ? (
              <div className="py-8 text-center text-xs text-polaris-muted">
                Todavía no tienes citas agendadas. Comparte tu tarjeta NFC o abre
                tu perfil público para probar la reserva en vivo.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-polaris-border">
                {bookings.map((b) => {
                  const formatted = new Intl.DateTimeFormat("es-MX", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "America/Mexico_City",
                  }).format(new Date(b.start_at));

                  const calInput = {
                    title: b.meeting_title,
                    description: `Invitado: ${b.guest_name} (${b.guest_email})${b.notes ? `\nNotas: ${b.notes}` : ""}`,
                    location: b.meeting_url || b.location_type,
                    startIso: b.start_at,
                    endIso: b.end_at,
                  };

                  return (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-polaris-ink">
                            {b.guest_name}
                          </span>
                          {b.guest_company ? (
                            <span className="text-xs text-polaris-muted">
                              · {b.guest_company}
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              b.status === "confirmed"
                                ? "bg-emerald-50 text-emerald-700"
                                : b.status === "completed"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {b.status === "confirmed"
                              ? "Confirmada"
                              : b.status === "completed"
                                ? "Completada"
                                : "Cancelada"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs capitalize text-[#FF5500] font-semibold">
                          {formatted} · {b.duration_min} min
                        </p>
                        <p className="text-[11px] text-polaris-muted">
                          {b.guest_email}
                          {b.guest_phone ? ` · ${b.guest_phone}` : ""}
                          {b.notes ? ` — "${b.notes}"` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={buildGoogleCalendarUrl(calInput)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#FF5500]"
                        >
                          + Google
                        </a>
                        <a
                          href={buildOutlookCalendarUrl(calInput, "office")}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#FF5500]"
                        >
                          + Outlook
                        </a>
                        {b.status === "confirmed" ? (
                          <>
                            <button
                              type="button"
                              disabled={updatingBookingId === b.id}
                              onClick={() =>
                                handleUpdateBookingStatus(b.id, "completed")
                              }
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Completar
                            </button>
                            <button
                              type="button"
                              disabled={updatingBookingId === b.id}
                              onClick={() =>
                                handleUpdateBookingStatus(b.id, "cancelled")
                              }
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>

      {/* AI Autofill Popup Modal (same clean modal pattern as QR) */}
      {mode === "live" && showAiAutofill ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowAiAutofill(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#FF5500]" />
                <div>
                  <h2 className="text-sm font-bold text-polaris-ink">
                    Autocompletar perfil con IA
                  </h2>
                  <p className="text-[11px] text-polaris-muted">
                    Pega tu sitio web, escribe 2 líneas o sube tu tarjeta actual.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAiAutofill(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <AiProfileAutofillCard
              orgId={org.id}
              inModal
              onApply={applyAiAutofill}
              onSuccess={() => setShowAiAutofill(false)}
            />
          </div>
        </div>
      ) : null}

      {/* Branded QR Modal */}
      {showQrModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  Código QR de tu perfil
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Alta resolución PNG (600×600) con logo Chads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ProfileQrCard
              url={publicUrl}
              handle={cleanHandle}
              accentColor={accentColor}
            />
          </div>
        </div>
      ) : null}

      {/* Email Signature Modal */}
      {showSignatureModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowSignatureModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  Firma HTML para Gmail y Outlook
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Copia y pega directo en los ajustes de firma de tu correo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSignatureModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-polaris-border bg-polaris-canvas p-4">
              <div className="flex items-center gap-3.5">
                {logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={logoUrl}
                    alt={companyName || org.name}
                    className="max-h-12 max-w-[100px] shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {initials}
                  </div>
                )}
                <div
                  className="border-l-2 pl-3.5"
                  style={{ borderColor: accentColor }}
                >
                  <p className="text-sm font-bold text-polaris-ink">
                    {displayName || org.name}
                  </p>
                  <p className="text-xs text-polaris-muted">
                    {[jobTitle, companyName].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-1.5 text-xs text-polaris-ink">
                    {[phone, email].filter(Boolean).join(" · ")}
                  </p>
                  <span
                    className="mt-2 inline-block rounded-md px-2.5 py-1 text-[11px] font-bold text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    Chad me →
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => logoFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#111111] hover:bg-slate-50 disabled:opacity-60"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#FF5500]" />
                  {uploadingLogo
                    ? "Subiendo…"
                    : logoUrl
                      ? "Cambiar logo"
                      : "Subir logo"}
                </button>
                {logoUrl ? (
                  <button
                    type="button"
                    onClick={() => setLogoUrl("")}
                    className="rounded-xl px-2 py-2 text-xs font-medium text-slate-400 hover:text-red-600"
                  >
                    Quitar
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSignatureModal(false)}
                  className="rounded-xl border border-polaris-border px-3.5 py-2 text-xs font-medium text-polaris-muted hover:bg-polaris-canvas"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleCopySignature}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover"
                >
                  {copiedSig ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Firma copiada
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar firma HTML
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
