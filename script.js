// ข้อมูลสาธิต เปลี่ยนเป็นข้อมูลจากฐานข้อมูลเมื่อทีมพร้อม
const dorms = [
  { id:'baansuan', name:'บ้านสวนเรสซิเดนซ์', type:'dorm', min:4200, max:5900, distance:0.5,
    amenities:['bathroom','ac','wifi','laundry','parking','keycard','cctv','common'],
    description:'หอพักใกล้มหาวิทยาลัยในระยะเดินถึง เหมาะกับนักศึกษาที่ต้องการความสะดวกในการเดินทาง มีห้องพักหลายระดับราคาและสิ่งอำนวยความสะดวกพื้นฐาน',
    reviews:[{rating:5,text:'เดินทางสะดวก ห้องสะอาด และมีสิ่งอำนวยความสะดวกครบ'},{rating:4,text:'ทำเลดี ใกล้ร้านอาหาร โดยรวมพักสบาย'}] },
  { id:'the-corner', name:'เดอะคอร์เนอร์ เพลส', type:'condo', min:6500, max:8500, distance:1.2,
    amenities:['bathroom','ac','wifi','parking','gym','keycard'],
    description:'คอนโดสำหรับผู้ที่มองหาความเป็นส่วนตัว ห้องเป็นสัดส่วน พร้อมพื้นที่ส่วนกลาง ใกล้ร้านอาหารและเส้นทางเดินทางไปมหาวิทยาลัย',
    reviews:[{rating:5,text:'ห้องกว้าง แบ่งพื้นที่ใช้สอยได้ดี'},{rating:4,text:'เดินทางสะดวก พื้นที่ส่วนกลางสะอาด'}] },
  { id:'greenhouse', name:'กรีนเฮาส์ 24', type:'dorm', min:3800, max:4800, distance:0.8,
    amenities:['bathroom','fan','wifi','laundry','keycard'],
    description:'หอพักราคาสบายกระเป๋า ใกล้ร้านอาหารและร้านสะดวกซื้อ เหมาะกับคนที่อยากประหยัดค่าใช้จ่ายระหว่างเรียน',
    reviews:[{rating:4,text:'ค่าเช่าเหมาะสม มีร้านอาหารใกล้หอ'},{rating:4,text:'บรรยากาศเรียบง่าย เดินทางไม่ไกล'}] },
]
const amenityNames={bathroom:'ห้องน้ำในตัว',fan:'พัดลม',ac:'เครื่องปรับอากาศ',wifi:'Wi-Fi',laundry:'เครื่องซักผ้า',parking:'ที่จอดรถ',gym:'ฟิตเนส',keycard:'คีย์การ์ด',cctv:'กล้องวงจรปิด',common:'พื้นที่ส่วนกลาง'}
const params=new URLSearchParams(location.search)
const page=document.body.dataset.page
const university=params.get('university')||''
const money=(amount)=>amount.toLocaleString('th-TH')
const rating=(dorm)=>(dorm.reviews.reduce((sum,r)=>sum+r.rating,0)/dorm.reviews.length).toFixed(1)
const dormType=(dorm)=>dorm.type==='dorm'?'หอพัก':'คอนโด'
const distance=(dorm,uni)=>uni==='kmutt'?dorm.distance+' กม. จากมหาวิทยาลัย':uni?'ไม่มีข้อมูลระยะทาง':'เลือกมหาวิทยาลัยเพื่อดูระยะทาง'
const placeholder=(label='ภาพหอพัก')=>'<div class="placeholder" role="img" aria-label="'+label+' ยังไม่มีรูปจริง"><span>'+label+'</span></div>'

document.getElementById('header').innerHTML='<div class="site-header"><div class="container navbar"><a class="brand" href="index.html"><span class="brand-mark">ห</span>หอไหนดี</a><nav aria-label="เมนูหลัก"><a class="'+(page==='home'?'active':'')+'" href="index.html">หน้าแรก</a><a class="'+(page==='search'?'active':'')+'" href="search.html">ค้นหาหอพัก</a></nav><button class="button login" data-pending>เข้าสู่ระบบ</button></div></div><div class="demo-banner">ต้นแบบเบื้องต้น · หอพัก ราคา และรีวิวทั้งหมดเป็นข้อมูลตัวอย่าง</div>'
document.getElementById('footer').innerHTML='<div class="site-footer"><div class="container">© '+new Date().getFullYear()+' หอไหนดี · ค้นหาและแบ่งปันประสบการณ์หอพัก</div></div>'
document.body.insertAdjacentHTML('beforeend','<dialog id="pending-dialog"><h2>ฟีเจอร์นี้ยังไม่เปิดใช้งาน</h2><p class="muted">ต้นแบบนี้ทดลองหน้าแรก ค้นหาหอพัก และรายละเอียดหอพักได้ก่อน</p><form method="dialog"><button class="button primary full">เข้าใจแล้ว</button></form></dialog>')
document.addEventListener('click',(event)=>{
  if(event.target.closest('[data-pending]')) document.getElementById('pending-dialog').showModal()
})
function card(dorm,uni,row=false){
  const path='dorm.html?id='+encodeURIComponent(dorm.id)+(uni?'&university='+encodeURIComponent(uni):'')
  return '<article class="card'+(row?' row':'')+'"><a aria-label="ดูรายละเอียด '+dorm.name+'" href="'+path+'">'+placeholder()+'</a><div class="card-body"><span class="tag">'+dormType(dorm)+'</span><h3><a href="'+path+'">'+dorm.name+'</a></h3><p class="muted">'+distance(dorm,uni)+'</p><div class="price">฿'+money(dorm.min)+' <small>/ เดือน</small></div><div class="card-meta"><small class="muted">ช่วงราคา ฿'+money(dorm.min)+'–'+money(dorm.max)+'</small><span class="rating">★ '+rating(dorm)+' ('+dorm.reviews.length+')</span></div><a class="button full'+(row?' primary':'')+'" href="'+path+'">ดูรายละเอียด</a></div></article>'
}
if(page==='home') document.getElementById('recommended').innerHTML=dorms.map((dorm)=>card(dorm,'kmutt')).join('')

if(page==='search'){
  const form=document.getElementById('filters')
  for(const name of ['q','university','min','max','type','distance','sort']){
    const value=params.get(name)
    if(value!==null) form.elements.namedItem(name).value=value
  }
  for(const checkbox of form.querySelectorAll('[name="amenity"]')) checkbox.checked=params.getAll('amenity').includes(checkbox.value)
  function updateDistance(){
    const disabled=!form.elements.university.value
    form.elements.distance.disabled=disabled
    if(disabled) form.elements.distance.value=''
    document.getElementById('distance-hint').textContent=disabled?'เลือกมหาวิทยาลัยเพื่อกรองระยะทาง':''
  }
  updateDistance()
  form.elements.university.addEventListener('change',updateDistance)
  const min=params.get('min')||'',max=params.get('max')||''
  const invalidPrice=[min,max].some((v)=>v.trim()&&(!Number.isFinite(Number(v))||Number(v)<0))||(min.trim()&&max.trim()&&Number(min)>Number(max))
  if(invalidPrice) document.getElementById('filter-error').textContent='กรุณาระบุช่วงราคาให้ถูกต้อง'
  form.addEventListener('submit',(event)=>{
    event.preventDefault()
    const low=form.elements.min.value,high=form.elements.max.value
    if(low!==''&&high!==''&&Number(low)>Number(high)){
      document.getElementById('filter-error').textContent='ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด'
      return
    }
    const next=new URLSearchParams()
    for(const [key,value] of new FormData(form)) if(value) next.append(key,value)
    location.href='search.html'+(next.size?'?'+next.toString():'')
  })
  const q=(params.get('q')||'').trim().toLowerCase()
  const results=invalidPrice?[]:dorms.filter((dorm)=>
    (!q||dorm.name.toLowerCase().includes(q))&&(!university||university==='kmutt')
    &&(!min||dorm.max>=Number(min))&&(!max||dorm.min<=Number(max))
    &&(!params.get('type')||dorm.type===params.get('type'))
    &&(!university||!params.get('distance')||dorm.distance<=Number(params.get('distance')))
    &&params.getAll('amenity').every((id)=>dorm.amenities.includes(id))
  ).sort((a,b)=>params.get('sort')==='price'?a.min-b.min:Number(rating(b))-Number(rating(a))||a.id.localeCompare(b.id))
  document.getElementById('result-count').textContent='พบ '+results.length+' หอพัก'
  document.getElementById('results').innerHTML=results.length?results.map((dorm)=>card(dorm,university,true)).join(''):'<div class="empty"><h2>ไม่พบหอพักที่ตรงกับเงื่อนไข</h2><p class="muted">ลองเปลี่ยนคำค้นหาหรือลดตัวกรอง</p><a class="button full" href="search.html">ล้างตัวกรอง</a></div>'
}
if(page==='dorm'){
  const dorm=dorms.find((item)=>item.id===params.get('id'))
  const main=document.getElementById('dorm-details')
  if(!dorm) main.innerHTML='<div class="empty"><h1>ไม่พบหอพักนี้</h1><a class="button full" href="search.html">กลับไปค้นหาหอพัก</a></div>'
  else{
    document.title=dorm.name+' — หอไหนดี'
    main.innerHTML='<p class="breadcrumb"><a href="index.html">หน้าแรก</a> › <a href="search.html'+(university?'?university='+encodeURIComponent(university):'')+'">ค้นหาหอพัก</a> › '+dorm.name+'</p>'
    +'<div class="detail-top"><div><h1 class="page-title">'+dorm.name+'</h1><p class="muted">'+distance(dorm,university)+' · '+dormType(dorm)+'</p></div><div class="detail-actions"><button class="button" data-pending>♡ บันทึก</button><button class="button" data-pending>เขียนรีวิว</button></div></div>'
    +'<div class="gallery">'+['ภาพหลักหอพัก','ภาพ 2','ภาพ 3','ภาพ 4','ภาพ 5'].map(placeholder).join('')+'</div>'
    +'<div class="detail-layout"><div><section class="detail-section"><h2>เกี่ยวกับหอพัก</h2><p class="muted">'+dorm.description+'</p><span class="tag">'+dormType(dorm)+'</span><span class="tag">ช่วงราคา ฿'+money(dorm.min)+'–฿'+money(dorm.max)+'</span></section>'
    +'<section class="detail-section"><h2>สิ่งอำนวยความสะดวก</h2><div class="amenities">'+dorm.amenities.map((id)=>'<div class="amenity">'+amenityNames[id]+'</div>').join('')+'</div></section>'
    +'<section class="detail-section"><div class="section-heading"><h2>รีวิวจากผู้พัก</h2><button class="button" data-pending>ดูรีวิวทั้งหมด →</button></div><p class="rating">★ '+rating(dorm)+' จาก '+dorm.reviews.length+' รีวิวสาธิต</p>'+dorm.reviews.map((r,i)=>'<article class="review"><b>ผู้ใช้ตัวอย่าง '+(i+1)+' · ★ '+r.rating+'</b><p class="muted">'+r.text+'</p></article>').join('')+'</section>'
    +'<section class="detail-section"><h2>ตำแหน่งโดยประมาณ</h2><div class="map-placeholder">ภาพประกอบบริเวณมหาวิทยาลัย<br><small>ยังไม่ได้เชื่อมต่อแผนที่จริง</small></div></section></div>'
    +'<aside class="price-panel"><p class="muted">ราคาเริ่มต้น</p><p class="price">฿'+money(dorm.min)+' <small>/ เดือน</small></p><p class="muted">ราคาสูงสุด ฿'+money(dorm.max)+' / เดือน</p><hr><p class="rating">★ '+rating(dorm)+' · '+dorm.reviews.length+' รีวิวสาธิต</p><p class="muted">'+distance(dorm,university)+'</p><button class="button primary full" data-pending>อ่านรีวิวทั้งหมด</button><button class="button full" data-pending>เขียนรีวิวหอนี้</button><p class="muted">ตรวจสอบราคาและห้องว่างกับหอพักอีกครั้ง</p></aside></div>'
  }
}
