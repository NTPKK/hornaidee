// Only public browser configuration. Never put a secret/service-role key here.
globalThis.Hornaidee ||= {}
globalThis.Hornaidee.catalogConfig = {
  mode: 'supabase', // Unified schema: supabase/migrations/202611170001_unify_team_schema.sql.
  url: globalThis.SUPABASE_CONFIG.url,
  publishableKey: globalThis.SUPABASE_CONFIG.publishableKey,
  // Browser key: restrict allowed websites and APIs in Google Cloud before use.
  googleMapsApiKey: '',
  googleMapsMapId: 'DEMO_MAP_ID', // Development only; replace with your own map ID for deployment.
}
