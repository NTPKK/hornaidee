// Manual-import mapping after housing_places was consolidated into dorms.
function mappedAccommodation(row){
 if(!/^osm-(node|way|relation)-\d+$/.test(row.id)||row.source_url!=='https://www.openstreetmap.org/'+row.id.replace('osm-','').replace('-','/'))throw Error('Mapped source identity mismatch');
 if(row.rental_confirmed!==false&&row.rental_confirmed!==undefined)throw Error('Do not infer rental confirmation');
 const original=Object.fromEntries(['id','name','university_id','latitude','longitude','distance_km','address','source_url','observed_at','source_metadata'].map(k=>[k,row[k]]));original.rental_confirmed=false;
 return {id:'place-'+row.id,name:row.name,type:null,description:'ข้อมูลอาคารพักอาศัยจากแผนที่ ยังไม่ยืนยันการให้เช่า ค่าเช่า หรือห้องว่าง',address:row.address,
  price_min:null,price_max:null,primary_university_id:row.university_id,latitude:row.latitude,longitude:row.longitude,is_sample:false,catalog_status:'mapped',
  source_metadata:{...row.source_metadata,source_type:'mapped_place',source_url:row.source_url,location_source_url:row.source_url,location_license:'ODbL-1.0',distance_basis:'straight_line_to_campus_reference',rental_confirmed:false,observed_at:row.observed_at,legacy_housing_place_id:row.id,housing_place_original:original}};
}
module.exports={mappedAccommodation};
