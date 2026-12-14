/**
 * Idempotent Demo Account & 4-Vertical Showcase Seeder for Chads
 *
 * Creates/updates Supabase Auth account `demo@chads.mx` (`Chads27`) and
 * populates rich, realistic data across all 4 product lines:
 *   1. Chad Free  -> digital_profiles (`sofia-chads`)
 *   2. Chad Solo  -> nfc_tags (`CHD-1001..1003`) + 7-day tap_events + Mini CRM leads
 *   3. Chad Teams -> team_sellers (PIN 1234), team_cards (`TM-001..TM-003`), GPS checkins & team leads
 *   4. Omni Chad  -> identity_graph + attributed_conversions (Tiendanube & Shopify)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function loadEnvLocal() {
  const envPath = path.join(projectRoot, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const DEMO_EMAIL = process.env.DEMO_ACCOUNT_EMAIL || "demo@chads.mx";
const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD || "Chads2027";
const DEMO_SELLER_PIN = "1234";

function hashSellerPin(pin) {
  const pepper =
    process.env.SELLER_PIN_PEPPER ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 32) ||
    "chads-dev-pin-pepper-change-me";
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(`${pin}:${pepper}`, salt, 32)
    .toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function ensureAuthUser(supabaseAdmin) {
  let page = 1;
  let existingUser = null;
  while (!existingUser) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw error;
    const users = data?.users ?? [];
    existingUser =
      users.find((u) => (u.email ?? "").toLowerCase() === DEMO_EMAIL.toLowerCase()) ??
      null;
    if (existingUser || users.length < 100) break;
    page += 1;
  }

  if (existingUser) {
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      existingUser.id,
      {
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: "Sofía Ramírez (Demo)",
          is_demo: true,
        },
      }
    );
    if (error) throw error;
    console.log(`✓ Updated existing auth user: ${DEMO_EMAIL}`);
    return data.user;
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: "Sofía Ramírez (Demo)",
      is_demo: true,
    },
  });
  if (error) throw error;
  console.log(`✓ Created Supabase auth user: ${DEMO_EMAIL}`);
  return data.user;
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const rawDbUrl =
    process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;

  if (!supabaseUrl || !serviceKey || !rawDbUrl) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or POSTGRES_URL_NON_POOLING in .env.local"
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1) Create / sync demo@chads.mx Auth User
  const demoUser = await ensureAuthUser(supabaseAdmin);

  // 2) Seed rich 4-vertical data directly in PostgreSQL (idempotent)
  const dbUrl = new URL(rawDbUrl);
  dbUrl.searchParams.delete("sslmode");

  const client = new pg.Client({
    connectionString: dbUrl.toString(),
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    await client.query("begin");

    // 2.1 Organization (Chads Demo Retail)
    const orgRes = await client.query(
      `
      insert into public.organizations (name, slug, plan_tier, brand_color, brand_mark, whatsapp_default_number)
      values ('Chads Demo Retail', 'chads-demo', 'omni', '#FF6B00', 'C', '+525512345678')
      on conflict (slug) do update set
        name = excluded.name,
        brand_color = '#FF6B00',
        brand_mark = 'C',
        whatsapp_default_number = coalesce(public.organizations.whatsapp_default_number, '+525512345678')
      returning id
      `
    );
    const orgId = orgRes.rows[0].id;

    // 2.2 Link demo@chads.mx as Owner
    await client.query(
      `
      insert into public.organization_members (org_id, user_id, role)
      values ($1, $2, 'owner')
      on conflict (org_id, user_id) do update set role = 'owner'
      `,
      [orgId, demoUser.id]
    );

    // 2.3 Ensure Stores exist (Roma Norte & Polanco)
    let storesRes = await client.query(
      `select id, name from public.stores where org_id = $1 order by created_at asc`,
      [orgId]
    );
    if (storesRes.rows.length === 0) {
      await client.query(
        `
        insert into public.stores (org_id, name, city, address) values
          ($1, 'Sucursal Roma Norte', 'CDMX', 'Av. Álvaro Obregón 185, Roma Norte'),
          ($1, 'Sucursal Polanco', 'CDMX', 'Av. Presidente Masaryk 310, Polanco')
        `,
        [orgId]
      );
      storesRes = await client.query(
        `select id, name from public.stores where org_id = $1 order by created_at asc`,
        [orgId]
      );
    }
    const store1Id = storesRes.rows[0].id;
    const store2Id = (storesRes.rows[1] ?? storesRes.rows[0]).id;

    // 2.4 Ensure NFC tags (CHD-1001..1003) for Solo & Omni
    const tagDefs = [
      {
        code: "CHD-1001",
        storeId: store1Id,
        staff: "Sofía Ramírez",
        mode: "incentive_whatsapp",
        dest: "https://id.chads.mx/u/sofia-chads?src=nfc",
        wa: "+525512345678",
        title: "15% OFF en tu primera compra online",
        coupon: "CHADS15",
      },
      {
        code: "CHD-1002",
        storeId: store1Id,
        staff: "Diego Morales",
        mode: "incentive_form",
        dest: "https://tienda-demo.chads.mx/coleccion-otono",
        wa: "+525512345678",
        title: "Envío gratis hoy en tienda online",
        coupon: "ENVIOCHADS",
      },
      {
        code: "CHD-1003",
        storeId: store2Id,
        staff: "Valeria Cruz",
        mode: "direct_redirect",
        dest: "https://tienda-demo.chads.mx/vip-polanco",
        wa: "+525512345678",
        title: null,
        coupon: null,
      },
    ];

    const tagIdsByCode = {};
    for (const t of tagDefs) {
      const r = await client.query(
        `
        insert into public.nfc_tags
          (tag_code, org_id, store_id, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code, device_type, card_finish, is_active)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'card', 'matte_black', true)
        on conflict (tag_code) do update set
          device_type = coalesce(public.nfc_tags.device_type, 'card'),
          card_finish = coalesce(public.nfc_tags.card_finish, 'matte_black'),
          is_active = true
        returning id
        `,
        [
          t.code,
          orgId,
          t.storeId,
          t.staff,
          t.mode,
          t.dest,
          t.wa,
          t.title,
          t.coupon,
        ]
      );
      tagIdsByCode[t.code] = r.rows[0].id;
    }

    // 2.5 Vertical 1 (Chad Free): Digital Profile (`sofia-chads`)
    const profileRes = await client.query(
      `
      insert into public.digital_profiles (
        org_id, user_id, handle, display_name, job_title, company_name, bio,
        phone, whatsapp, email, website_url, accent_color, theme_style,
        views_count, vcard_downloads_count, social_links, nfc_tag_id,
        lead_capture_enabled, is_public
      ) values (
        $1, $2, 'sofia-chads', 'Sofía Ramírez', 'Directora Comercial', 'Chads Demo Retail',
        'Conectando tiendas físicas con ventas online en México. Guarda mi contacto o escríbeme directo por WhatsApp.',
        '+52 55 1234 5678', '+525512345678', 'sofia@chads.mx', 'https://app.chads.mx',
        '#FF6B00', 'light', 142, 38,
        $3::jsonb, $4, true, true
      )
      on conflict (handle) do update set
        org_id = excluded.org_id,
        user_id = excluded.user_id,
        nfc_tag_id = excluded.nfc_tag_id,
        lead_capture_enabled = true,
        is_public = true
      returning id
      `,
      [
        orgId,
        demoUser.id,
        JSON.stringify([
          { label: "LinkedIn", url: "https://linkedin.com" },
          { label: "Instagram", url: "https://instagram.com" },
          { label: "Agendar Demo", url: "https://app.chads.mx/register" },
        ]),
        tagIdsByCode["CHD-1001"],
      ]
    );
    const profileId = profileRes.rows[0].id;

    // 2.6 Vertical 3 (Chad Teams): Sellers (PIN 1234), Fleet Cards (TM-001..003), GPS Check-ins
    const pinHash = hashSellerPin(DEMO_SELLER_PIN);
    const sellerSeeds = [
      {
        fullName: "Carlos Garza",
        initials: "CG",
        roleTitle: "Director Comercial",
        city: "San Pedro Garza García, NL",
        phonePretty: "81 1234 5678",
        phoneE164: "+528112345678",
        wa: "528112345678",
        email: "cgarza@chads-demo.mx",
        catalog: "https://app.chads.mx",
        maps: "https://maps.google.com/?q=San+Pedro+Garza+Garcia+NL",
        note: "Especialista en cuentas corporativas B2B y equipamiento comercial en Nuevo León. Lun–Vie 9:00 a 19:00 h.",
      },
      {
        fullName: "Ana Sofía Treviño",
        initials: "AT",
        roleTitle: "Ejecutiva Senior B2B",
        city: "CDMX · Polanco",
        phonePretty: "55 2468 9012",
        phoneE164: "+525524689012",
        wa: "525524689012",
        email: "atrevino@chads-demo.mx",
        catalog: "https://app.chads.mx",
        maps: "https://maps.google.com/?q=Polanco+CDMX",
        note: "Demos presenciales y cotizaciones a la medida para equipos de venta en CDMX y Bajío.",
      },
      {
        fullName: "Mauricio Elizondo",
        initials: "ME",
        roleTitle: "Asesor Empresarial",
        city: "Guadalajara, JAL",
        phonePretty: "33 8765 4321",
        phoneE164: "+523387654321",
        wa: "523387654321",
        email: "melizondo@chads-demo.mx",
        catalog: "https://app.chads.mx",
        maps: "https://maps.google.com/?q=Guadalajara+Jalisco",
        note: "Atención a empresas en Occidente. Agenda tu cita por WhatsApp.",
      },
    ];

    const sellerIds = [];
    for (const s of sellerSeeds) {
      const existing = await client.query(
        `select id from public.team_sellers where org_id = $1 and full_name = $2 limit 1`,
        [orgId, s.fullName]
      );
      if (existing.rows.length > 0) {
        await client.query(
          `update public.team_sellers set pin_hash = $1, active = true where id = $2`,
          [pinHash, existing.rows[0].id]
        );
        sellerIds.push(existing.rows[0].id);
      } else {
        const ins = await client.query(
          `
          insert into public.team_sellers
            (org_id, full_name, initials, role_title, city, phone_pretty, phone_e164, whatsapp_number, email, catalog_url, maps_url, note_text, pin_hash, active)
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true)
          returning id
          `,
          [
            orgId,
            s.fullName,
            s.initials,
            s.roleTitle,
            s.city,
            s.phonePretty,
            s.phoneE164,
            s.wa,
            s.email,
            s.catalog,
            s.maps,
            s.note,
            pinHash,
          ]
        );
        sellerIds.push(ins.rows[0].id);
      }
    }

    const teamCardDefs = [
      {
        code: "TM-001",
        sellerId: sellerIds[0],
        status: "active",
        expo: false,
        event: "Expo Manufactura - Cintermex",
      },
      {
        code: "TM-002",
        sellerId: sellerIds[1],
        status: "active",
        expo: true,
        event: "Expo ANTAD - CDMX",
      },
      {
        code: "TM-003",
        sellerId: null,
        status: "unassigned",
        expo: false,
        event: null,
      },
    ];

    const teamCardIds = {};
    for (const c of teamCardDefs) {
      const r = await client.query(
        `
        insert into public.team_cards
          (org_id, tag_code, seller_id, status, expo_mode_default, active_event_name, active_event_checkin_at)
        values ($1, $2, $3, $4, $5, $6::text, case when $6::text is not null then now() - interval '2 hours' else null end)
        on conflict (tag_code) do update set
          org_id = excluded.org_id,
          seller_id = excluded.seller_id,
          status = excluded.status,
          expo_mode_default = excluded.expo_mode_default,
          active_event_name = excluded.active_event_name
        returning id
        `,
        [orgId, c.code, c.sellerId, c.status, c.expo, c.event]
      );
      teamCardIds[c.code] = r.rows[0].id;
    }

    // Seed GPS check-ins if empty
    const existingCheckins = await client.query(
      `select count(*)::int as cnt from public.team_checkins where org_id = $1`,
      [orgId]
    );
    if (existingCheckins.rows[0].cnt === 0) {
      await client.query(
        `
        insert into public.team_checkins (org_id, card_id, seller_id, event_name, lat, lng, accuracy_m, created_at)
        values
          ($1, $2, $3, 'Expo Manufactura - Cintermex', 25.6785, -100.2839, 18, now() - interval '2 hours'),
          ($1, $4, $5, 'Expo ANTAD - CDMX', 19.4396, -99.2248, 22, now() - interval '1 day')
        `,
        [orgId, teamCardIds["TM-001"], sellerIds[0], teamCardIds["TM-002"], sellerIds[1]]
      );
    }

    // 2.7 Seed Mini CRM + Team Leads if fewer than 5 exist
    const existingLeads = await client.query(
      `select count(*)::int as cnt from public.crm_leads where org_id = $1`,
      [orgId]
    );
    if (existingLeads.rows[0].cnt < 5) {
      await client.query(
        `
        insert into public.crm_leads (
          org_id, profile_id, team_card_id, seller_id, full_name, email, phone, company,
          prospect_role, interest, active_event_name, notes, stage, source,
          next_followup_at, tags, deal_value, created_at
        ) values
          ($1, $2, null, null, 'Roberto Martínez', 'rmartinez@cafelocal.mx', '+525511223344', 'Café Local CDMX',
           'Director de Operaciones', 'Cotización', 'General', 'Interesado en 50 tarjetas NFC para baristas y mostradores.', 'followup', 'nfc_card',
           now() - interval '4 hours', array['VIP', 'Cotización'], 18500, now() - interval '2 hours'),
          ($1, $2, null, null, 'Mariana Torres', 'mariana@studioforma.mx', '+528112345678', 'Studio Forma',
           'Socia Fundadora', 'Agendar llamada', 'General', 'Dejó sus datos desde la tarjeta digital de Sofía.', 'new', 'digital_card',
           now() + interval '4 hours', array['Referido'], 9200, now() - interval '5 hours'),
          ($1, null, $3, $4, 'Ing. Alejandro Villarreal', 'avillarreal@maquinadosnorte.mx', '+528115439820', 'Maquinados del Norte S.A.',
           'Gerente de Compras', 'Cotización', 'Expo Manufactura - Cintermex', 'Capturado en stand con Escáner OCR de tarjeta de papel.', 'contacted', 'paper_scan',
           now() + interval '2 days', array['Evento', 'Escáner OCR'], 34000, now() - interval '1 hour'),
          ($1, null, $5, $6, 'Fernanda Ríos', 'frios@distribuidoraalta.mx', '+525598761234', 'Distribuidora Alta',
           'Directora Comercial', 'Información', 'Expo ANTAD - CDMX', 'Escaneó tarjeta en Modo Expo; pidió propuesta para 25 vendedores.', 'followup', 'team_expo',
           now() + interval '1 day', array['Evento', 'VIP'], 24900, now() - interval '18 hours'),
          ($1, $2, $3, $4, 'Diego Herrera', 'diego@aurabeauty.mx', '+523398765432', 'Aura Beauty GDL',
           'CEO', 'Cotización', 'General', 'Cerró plan anual de tarjetas NFC + atribución Shopify.', 'won', 'team_nfc',
           null, array['Cliente'], 42000, now() - interval '3 days')
        `,
        [
          orgId,
          profileId,
          teamCardIds["TM-001"],
          sellerIds[0],
          teamCardIds["TM-002"],
          sellerIds[1],
        ]
      );
    }

    // 2.8 Vertical 4 (Omni Chad) + Solo 7-day tap activity & attributed conversions
    const existingTaps = await client.query(
      `select count(*)::int as cnt from public.tap_events where org_id = $1`,
      [orgId]
    );
    if (existingTaps.rows[0].cnt < 10) {
      const sampleTaps = [
        { code: "CHD-1001", storeId: store1Id, os: "ios", verified: true, hoursAgo: 1, email: "camila.vega@gmail.com", phone: "+525544332211", order: "TN-88412", platform: "tiendanube", total: 4890 },
        { code: "CHD-1001", storeId: store1Id, os: "android", verified: true, hoursAgo: 6, email: "andres.luna@outlook.com", phone: "+525566778899", order: "SH-55209", platform: "shopify", total: 2350 },
        { code: "CHD-1002", storeId: store1Id, os: "ios", verified: true, hoursAgo: 26, email: "valeria.soto@icloud.com", phone: "+525599887766", order: "TN-88390", platform: "tiendanube", total: 6420 },
        { code: "CHD-1003", storeId: store2Id, os: "ios", verified: false, hoursAgo: 52, email: "mateo.ibarra@gmail.com", phone: "+525511992288", order: "SH-55180", platform: "shopify", total: 3180 },
        { code: "CHD-1001", storeId: store1Id, os: "ios", verified: true, hoursAgo: 14 },
        { code: "CHD-1001", storeId: store1Id, os: "android", verified: true, hoursAgo: 30 },
        { code: "CHD-1001", storeId: store1Id, os: "ios", verified: true, hoursAgo: 48 },
        { code: "CHD-1001", storeId: store1Id, os: "android", verified: false, hoursAgo: 72 },
        { code: "CHD-1001", storeId: store1Id, os: "ios", verified: true, hoursAgo: 96 },
        { code: "CHD-1002", storeId: store1Id, os: "android", verified: true, hoursAgo: 118 },
        { code: "CHD-1001", storeId: store1Id, os: "ios", verified: true, hoursAgo: 138 },
      ];

      for (const s of sampleTaps) {
        const pid = crypto.randomUUID();
        const tagId = tagIdsByCode[s.code];
        const claimCode = s.order
          ? `CHADS-${crypto.randomBytes(2).toString("hex").toUpperCase()}`
          : null;

        const tapRes = await client.query(
          `
          insert into public.tap_events
            (tag_id, org_id, store_id, chads_pid, claim_code, is_verified_tap, device_os, user_agent_hash, created_at)
          values ($1, $2, $3, $4, $5, $6, $7, $8, now() - ($9 || ' hours')::interval)
          returning id
          `,
          [
            tagId,
            orgId,
            s.storeId,
            pid,
            claimCode,
            s.verified,
            s.os,
            crypto.createHash("sha256").update(`demo-${pid}`).digest("hex"),
            String(s.hoursAgo),
          ]
        );

        if (s.order) {
          await client.query(
            `
            insert into public.identity_graph (org_id, chads_pid, email, phone, source)
            values ($1, $2, $3, $4, 'whatsapp_bridge')
            on conflict (org_id, chads_pid) do nothing
            `,
            [orgId, pid, s.email, s.phone]
          );

          await client.query(
            `
            insert into public.attributed_conversions (
              org_id, store_id, tag_id, tap_event_id, external_order_id, platform,
              order_total, currency, staff_commission, customer_identifier, time_to_convert_hours, created_at
            ) values ($1, $2, $3, $4, $5, $6, $7, 'MXN', $8, $9, $10, now() - ($11 || ' hours')::interval)
            on conflict (org_id, platform, external_order_id) do nothing
            `,
            [
              orgId,
              s.storeId,
              tagId,
              tapRes.rows[0].id,
              s.order,
              s.platform,
              s.total,
              Math.round(s.total * 0.05 * 100) / 100,
              s.email,
              Math.max(1, Math.round(s.hoursAgo / 2)),
              String(Math.max(0, s.hoursAgo - 1)),
            ]
          );
        }
      }
    }

    await client.query("commit");
    console.log("✓ Seeded Chads Demo Retail across all 4 verticals (Free, Solo, Teams, Omni).");
    console.log(`  Login: ${DEMO_EMAIL}`);
    console.log(`  Org ID: ${orgId}`);
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✗ Failed seeding demo account:", err.message);
  process.exit(1);
});
