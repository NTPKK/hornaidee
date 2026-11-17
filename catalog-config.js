// Only public browser configuration. Never put a secret/service-role key here.
globalThis.Hornaidee ||= {}
globalThis.Hornaidee.catalogConfig = {
  mode: 'mock', // Change to 'supabase' only after applying the catalog migration.
  url: '',
  publishableKey: '',
  // Browser key: restrict allowed websites and APIs in Google Cloud before use.
  googleMapsApiKey: '',
  googleMapsMapId: 'DEMO_MAP_ID', // Development only; replace with your own map ID for deployment.
}
