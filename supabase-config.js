// Supabase client configuration. Publishable keys are intended for browser use.
window.SUPABASE_CONFIG = Object.freeze({
  url: 'https://dlcjxzoogubtjjseynsr.supabase.co',
  publishableKey: 'sb_publishable__YniBXFFRL1yHjn4Semqwg_rKimTEll'
})
window.Hornaidee ||= {}
window.Hornaidee.authReady = new Promise(resolve => { window.Hornaidee.resolveAuthReady = resolve })
window.Hornaidee.waitForAuth = async function () {
  let timer
  try {
    return await Promise.race([
      window.Hornaidee.authReady,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('โหลดระบบสมาชิกไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง')), 15000) }),
    ])
  } finally { clearTimeout(timer) }
}
