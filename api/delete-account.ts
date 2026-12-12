import { createClient } from "@supabase/supabase-js";

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?pixel-minds\.tech$/,
  /^https:\/\/(www\.)?pixelminds\.tech$/,
  /^https:\/\/(www\.)?pixelminds\.in$/,
  /^https:\/\/pixelmindss\.vercel\.app$/,
  /^https:\/\/pixel-minds(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/[a-z0-9-]+-adharv-s-ravis-projects\.vercel\.app$/,
  /^http:\/\/localhost:(5173|3000|4173)$/,
  /^http:\/\/127\.0\.0\.1:(5173|3000|4173)$/,
];

function isAllowedOrigin(origin: string): boolean {
  if (!origin || typeof origin !== "string") return false;
  return ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin.trim()));
}

async function cleanupUserStorageFolder(
  adminClient: any,
  bucket: string,
  folderPath: string,
) {
  try {
    const { data: files, error } = await adminClient.storage
      .from(bucket)
      .list(folderPath, { limit: 100 });
    if (error || !Array.isArray(files) || files.length === 0) return;

    const pathsToRemove = files
      .filter((f: any) => f?.name && f.id)
      .map((f: any) => `${folderPath}/${f.name}`);

    if (pathsToRemove.length > 0) {
      await adminClient.storage.from(bucket).remove(pathsToRemove);
    }
  } catch {
    // Best-effort storage cleanup; never block account deletion on missing bucket/folder
  }
}

export default async function handler(req: any, res: any) {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed. Use POST." });
  }

  if (origin && !isAllowedOrigin(origin)) {
    return res
      .status(403)
      .json({ success: false, error: "Forbidden: Invalid request origin." });
  }

  try {
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (
      !authHeader ||
      typeof authHeader !== "string" ||
      !authHeader.startsWith("Bearer ")
    ) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized: Missing or invalid authentication token.",
      });
    }

    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return res
        .status(401)
        .json({ success: false, error: "Unauthorized: Empty token." });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const confirmationText =
      typeof body?.confirmation === "string" ? body.confirmation.trim() : "";
    if (!/^DELETE(\s+\S+)?$/.test(confirmationText)) {
      return res.status(400).json({
        success: false,
        error: "Explicit DELETE confirmation is required.",
      });
    }

    const supabaseUrl =
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    // Supabase now supports both legacy service-role JWTs and the newer secret keys.
    const supabaseServiceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      return res.status(500).json({
        success: false,
        code: "SERVER_CONFIG_MISSING",
        error:
          "Server security configuration missing: SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY is required.",
      });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } =
      await supabase.auth.getUser(token);
    if (authError || !authData?.user) {
      return res.status(401).json({
        success: false,
        error:
          "Unauthorized: Invalid, expired, or revoked authentication session.",
      });
    }

    const authenticatedUser = authData.user;
    const uid = authenticatedUser.id;

    // Clean up user-owned storage objects before deleting the auth user
    await Promise.all([
      cleanupUserStorageFolder(supabaseAdmin, "avatars", uid),
      cleanupUserStorageFolder(supabaseAdmin, "avatars", `avatars/${uid}`),
      cleanupUserStorageFolder(supabaseAdmin, "profile-banners", `banners/${uid}`),
      cleanupUserStorageFolder(supabaseAdmin, "profile-banners", uid),
      cleanupUserStorageFolder(supabaseAdmin, "post-images", `posts/${uid}`),
      cleanupUserStorageFolder(supabaseAdmin, "opportunity-banners", `banners/${uid}`),
      cleanupUserStorageFolder(supabaseAdmin, "opportunity-banners", `users/${uid}`),
    ]);

    const { error: deleteError } =
      await supabaseAdmin.auth.admin.deleteUser(uid);

    if (deleteError) {
      console.error("[delete-account] Admin deleteUser error:", deleteError.message);
      return res.status(500).json({
        success: false,
        error: "Failed to permanently delete account. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Account permanently deleted.",
    });
  } catch (err: any) {
    console.error("[delete-account] Unexpected error:", err?.message || err);
    return res.status(500).json({
      success: false,
      error: "Failed to process account deletion request.",
    });
  }
}
