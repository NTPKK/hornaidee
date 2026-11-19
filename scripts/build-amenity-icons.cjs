// Bundle unmodified, credited SVG paths into one local sprite. No runtime dependency.
const fs=require('node:fs/promises'),path=require('node:path');
async function main(){
 const root=path.join(__dirname,'..'),folder=path.join(root,'assets/amenities'),definitions=JSON.parse(await fs.readFile(path.join(root,'data/amenity-research/definitions.json')));
 const symbols=[];for(const name of [...new Set(definitions.map(d=>d.icon).concat('squares-four'))]){
 const s=await fs.readFile(path.join(folder,name+'.svg'),'utf8');const view=s.match(/viewBox="([^"]+)"/);if(!view||/<script|<image|on\w+=/i.test(s))throw Error('Invalid icon');
 const inner=s.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');symbols.push('<symbol id="'+name+'" viewBox="'+view[1]+'">'+inner+'</symbol>');
 }
 await fs.writeFile(path.join(folder,'sprite.svg'),'<svg xmlns="http://www.w3.org/2000/svg">\n<!-- Phosphor MIT; fridge: Solar / 480 Design CC BY 4.0. See NOTICE.md. Paths unmodified. -->\n'+symbols.join('\n')+'\n</svg>\n');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
