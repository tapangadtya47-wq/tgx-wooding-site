(function () {
  const config = window.TGX_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey) {
    window.tgxSupabaseClient = null;
    return;
  }
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    window.tgxSupabaseError = "Supabase's client library did not load. Check your internet connection and reload.";
    return;
  }
  window.tgxSupabaseClient = window.supabase.createClient(config.url, config.anonKey);
})();
