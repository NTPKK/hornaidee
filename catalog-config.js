// Only public browser configuration. Never put a secret/service-role key here.
globalThis.Hornaidee ||= {}
globalThis.Hornaidee.catalogConfig = {
  mode: 'mock', // Change to 'supabase' only after applying the catalog migration.
  url: '',
  publishableKey: '',
}
