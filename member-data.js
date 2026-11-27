// Shared persistence for Paan's reviews/favorites, using Fluke's authenticated client.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  app.createMemberData = function (client, getCurrentUser) {
    async function member() {
      const user = await getCurrentUser()
      if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนทำรายการ')
      return user
    }
    async function allRows(table, columns, configure = query => query) {
      const result = [], seen = new Set()
      for (let offset = 0; ; ) {
        const { data, error } = await configure(client.from(table).select(columns)).order('created_at', { ascending: false }).order(table === 'favorites' ? 'dorm_id' : 'id').range(offset, offset + 499)
        if (error) throw error
        if (!Array.isArray(data)) throw new Error('รูปแบบข้อมูลไม่ถูกต้อง')
        for (const row of data) {
          const id = table === 'favorites' ? row.dorm_id : String(row.id)
          if (seen.has(id)) throw new Error('ข้อมูลเปลี่ยนระหว่างโหลด กรุณาลองใหม่')
          seen.add(id)
        }
        result.push(...data)
        if (!data.length) return result
        offset += data.length
      }
    }
    function dormId(value) {
      if (typeof value !== 'string' || !value.trim()) throw new Error('ไม่พบรหัสหอพัก')
      return value
    }
    async function getFavorite(id) {
      const user = await member()
      const { data, error } = await client.from('favorites').select('dorm_id').eq('user_id', user.id).eq('dorm_id', dormId(id)).maybeSingle()
      if (error) throw error
      return data !== null
    }
    async function setFavorite(id, saved) {
      const user = await member()
      if (typeof saved !== 'boolean') throw new Error('สถานะบันทึกหอพักไม่ถูกต้อง')
      const query = saved
        ? client.from('favorites').upsert({ user_id: user.id, dorm_id: dormId(id) }, { onConflict: 'user_id,dorm_id', ignoreDuplicates: true })
        : client.from('favorites').delete().eq('user_id', user.id).eq('dorm_id', dormId(id))
      const { error } = await query
      if (error) throw error
      const confirmed = await getFavorite(id)
      if (confirmed !== saved) throw new Error('ยังยืนยันผลการบันทึกไม่ได้ กรุณาลองใหม่')
      return confirmed
    }
    async function submitReview(values) {
      const user = await member()
      const rating = Number(values.rating), body = String(values.body || '').trim(), title = String(values.title || '').trim()
      if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !body || body.length > 10000 || title.length > 200 || values.experienceConfirmed !== true) {
        throw new Error('กรุณาระบุดาว 1–5 รายละเอียดไม่เกิน 10,000 ตัวอักษร และยืนยันประสบการณ์')
      }
      const { data, error } = await client.from('reviews').insert({
        user_id: user.id, dorm_id: dormId(values.dormId), rating, title, body, experience_confirmed: true,
      }).select('id').single()
      if (error) throw error
      if (!data?.id) throw new Error('ยังยืนยันผลการเผยแพร่รีวิวไม่ได้')
      return data
    }
    async function getOwnReviewIds(id) {
      const user = await getCurrentUser()
      if (!user) return []
      const rows = await allRows('reviews', 'id', query => query.eq('user_id', user.id).eq('dorm_id', dormId(id)))
      return rows.map(row => String(row.id))
    }
    async function deleteReview(reviewId) {
      const user = await member()
      const id = String(reviewId)
      if (!/^[1-9][0-9]*$/.test(id)) throw new Error('ไม่พบรหัสรีวิว')
      const owned = query => query.eq('user_id', user.id).eq('id', id)
      const { error } = await owned(client.from('reviews').delete())
      if (error) throw error
      const { data, error: readError } = await owned(client.from('reviews').select('id')).maybeSingle()
      if (readError) throw readError
      if (data !== null) throw new Error('ยังยืนยันผลการลบรีวิวไม่ได้')
    }
    async function getMyActivity() {
      const user = await member()
      const [reviews, favorites] = await Promise.all([
        allRows('reviews', 'id,dorm_id,rating,title,body,created_at,dorm:dorms(id,name,price_min)', query => query.eq('user_id', user.id)),
        allRows('favorites', 'dorm_id,created_at,dorm:dorms(id,name,price_min)', query => query.eq('user_id', user.id)),
      ])
      return { reviews, favorites }
    }
    return { checkLogin: async () => (await getCurrentUser()) !== null, getFavorite, setFavorite, submitReview, getOwnReviewIds, deleteReview, getMyActivity }
  }
})(globalThis)
