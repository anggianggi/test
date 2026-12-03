import fs from 'node:fs/promises';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';

const dir = '/home/deb/oss/outputs/pecah-jadwal-2024-2025';
const source = JSON.parse(await fs.readFile(`${dir}/source.json`, 'utf8'));
const clean = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
const teaching = source.filter(r => r.source_row <= 609 && r.values[4]);
const people = [...new Set(source.filter(r => r.source_row <= 609).map(r=>clean(r.values[1])))].sort();
const lecturerIds = new Map(people.map((name,i)=>[name, `IMP2425-${String(i+1).padStart(3,'0')}`]));
const pnames = [...new Set(teaching.map(r=>clean(r.values[14])).filter(Boolean))].sort();
const pcodes = new Map(pnames.map((p,i)=>[p,`IMP-P${String(i+1).padStart(2,'0')}`]));
const classes = new Map();
const issues = [];
for(const r of teaching){
  const v=r.values, p=clean(v[14]), c=clean(v[2]).toUpperCase();
  if(!p || !c) { issues.push([r.source_row,'Kelas/prodi kosong',clean(v[2]),clean(v[14])]); continue; }
  // Semester hanya dari kode kelas reguler. Angkatan EVE/LNG tidak ditafsirkan.
  const m=c.match(/^(?:ME|MPRO|MPRN|MPRT|EN|AB|MAN|POP)-(1|3|5|7)[A-Z]/);
  classes.set(`${p}|${c}`, [pcodes.get(p),c,null,m?Number(m[1]):null,null]);
}
const buildingNames = [...new Set(source.filter(r=>r.source_row>=612).map(r=>clean(r.values[2]).split('>>')[0].trim()))];
const buildings=buildingNames.map((name,i)=>[`IMP-G${String(i+1).padStart(2,'0')}`,name]);
const bcodes=new Map(buildings.map(([c,n])=>[n,c]));
const roomDrafts=[]; const roomKeys=new Set();
for(const r of source.filter(r=>r.source_row>=612)){
  const v=r.values, name=clean(v[2]).split('>>')[0].trim(), code=clean(v[1]);
  if(roomKeys.has(`${name}|${code}`))continue;roomKeys.add(`${name}|${code}`);
  roomDrafts.push([bcodes.get(name),name,code,null,null,r.source_row,clean(v[3]),clean(v[4]),'Isi kapasitas aktual dan tipe ruang; verifikasi alias dengan jadwal']);
}
const variants=new Map(), bycode=new Map();
for(const r of teaching){
 const v=r.values, code=clean(v[3]), name=clean(v[4]), sks=Number(clean(v[5]).replace(',','.'));
 if(!Number.isFinite(sks)) throw new Error(`SKS tidak valid pada baris ${r.source_row}`);
 const key=JSON.stringify([code,name,sks]);
 if(!variants.has(key)) variants.set(key,{code,name,sks,refs:[],lecturers:new Set()});
 variants.get(key).refs.push(r.source_row);variants.get(key).lecturers.add(clean(v[1]));
 if(!bycode.has(code))bycode.set(code,new Set());bycode.get(code).add(key);
}
const courseDrafts=[...variants.values()].map(v=>[v.code,v.name,null,null,null,v.sks,v.refs.join(', '),!v.code?'Kode MK kosong':bycode.get(v.code).size>1?'Kode dipakai beberapa nama/nilai SKS':'Isi pembagian SKS teori/praktik dan tipe',Number.isInteger(v.sks)?'SKS total bilangan bulat':'SKS pecahan; master aplikasi masih smallint']);
const weekdays={senin:1,selasa:2,rabu:3,kamis:4,jumat:5,sabtu:6,minggu:7};
const scheduleRows=teaching.map(r=>{
 const v=r.values, day=weekdays[clean(v[7]).toLowerCase()]||null;
 const notes=[];
 if(!clean(v[3]))notes.push('Kode MK kosong');
 if(!clean(v[14]))notes.push('Prodi kosong');
 if(!day)notes.push('Hari kosong/Blok/CW');
 if(!Number.isInteger(v[8])||!Number.isInteger(v[10]))notes.push('Slot belum lengkap');
 if(Number.isInteger(v[8])&&Number.isInteger(v[10])&&Number(v[6])!==v[10]-v[8]+1)notes.push('JPM berbeda dari rentang slot');
 if(!clean(v[13]))notes.push('Ruang kosong');
 if(clean(v[13]).toLowerCase()==='hybrid')notes.push('Hybrid adalah moda; ruang fisik belum diketahui');
 if(bycode.get(clean(v[3]))?.size>1)notes.push('Kode MK memiliki beberapa varian');
 return [r.source_row,lecturerIds.get(clean(v[1])),clean(v[1]),pcodes.get(clean(v[14]))||'',clean(v[14]),clean(v[2]).toUpperCase(),clean(v[3]),clean(v[4]),v[5],v[6],clean(v[7]),day,v[8],v[10],Number.isInteger(v[8])&&Number.isInteger(v[10])?v[10]-v[8]+1:null,clean(v[13]),'2024/2025','GANJIL',notes.join('; ')];
});
const exported=[];
async function writeBook(filename, sheets){
 if(process.env.ONLY && !process.env.ONLY.split(',').includes(filename)) {
   exported.push({file:`${filename}.xlsx`,sheets:sheets.map(([n,h,r])=>({sheet:n,count:r.length,headers:h}))});
   return;
 }
 const wb=Workbook.create();
 for(const [name,headers,rows] of sheets){
   const s=wb.worksheets.add(name);s.showGridLines=false;
   const data=[headers,...rows]; const range=s.getRangeByIndexes(0,0,data.length,headers.length);range.values=data;
   range.format.font={name:'Helvetica Neue',size:10,color:'#233B50'};range.format.verticalAlignment='center';range.format.rowHeight=14;
   const h=s.getRangeByIndexes(0,0,1,headers.length);h.format.fill='#F2F2F2';h.format.font={name:'Helvetica Neue',size:10,bold:true,color:'#233B50'};h.format.horizontalAlignment='center';
   headers.forEach((key,i)=>{const max=Math.max(key.length,...rows.map(r=>String(r[i]??'').length));s.getRangeByIndexes(0,i,data.length,1).format.columnWidth=Math.min(75,Math.max(18,max+3));});
   s.freezePanes.freezeRows(1);
   s.tables.add(s.getRangeByIndexes(0,0,data.length,headers.length),true,`T${exported.length}_${name.replace(/[^a-zA-Z0-9]/g,'')}`);
   const preview=await wb.render({sheetName:name,range:`A1:${String.fromCharCode(64+Math.min(6,headers.length))}${Math.min(data.length,7)}`,scale:1.5,format:'png'});
   await fs.writeFile(`${dir}/preview-${filename}-${name}.png`,new Uint8Array(await preview.arrayBuffer()));
 }
 wb.recalculate();
 await (await SpreadsheetFile.exportXlsx(wb)).save(`${dir}/${filename}.xlsx`);
 exported.push({file:`${filename}.xlsx`,sheets:sheets.map(([n,h,r])=>({sheet:n,count:r.length,headers:h}))});
}
await writeBook('01_jurusan',[['Data',['code','name'],[['TM','Teknik Mesin']]]]);
await writeBook('02_gedung',[['Data',['code','name'],buildings]]);
await writeBook('03_program_studi',[['Data',['department_code','code','name'],pnames.map(p=>['TM',pcodes.get(p),p])]]);
await writeBook('04_dosen',[['Data',['employee_number','full_name','email','max_weekly_sks'],people.map(p=>[lecturerIds.get(p),p,null,null])]]);
await writeBook('05_kelas',[['Data',['program_code','code','cohort_year','semester_number','student_count'],[...classes.values()]]]);
await writeBook('06_mata_kuliah_PERLU_DILENGKAPI',[['Data',['code','name','theory_sks','practical_sks','course_type','sks_total_sumber','baris_sumber','tindakan','catatan_sks'],courseDrafts]]);
await writeBook('07_ruang_PERLU_DILENGKAPI',[['Data',['building_code','building_name','code','capacity','room_type','baris_sumber','catatan_sumber_1','catatan_sumber_2','tindakan'],roomDrafts]]);
await writeBook('08_jadwal_dan_pemetaan_REFERENSI',[
 ['Jadwal',['baris_sumber','employee_number','dosen','program_code','prodi_sumber','class_code','course_code','mata_kuliah','sks_sumber','jpm_sumber','hari_sumber','day_of_week','start_slot','end_slot','durasi_dari_slot','ruang_sumber','academic_year','semester','perlu_diperiksa'],scheduleRows],
 ['Pemetaan prodi',['program_code','nama_sumber'],pnames.map(p=>[pcodes.get(p),p])],
 ['Pemetaan dosen',['employee_number','nama_sumber'],people.map(p=>[lecturerIds.get(p),p])],
 ['Ruang pada jadwal',['ruang_sumber','jumlah_baris','catatan'],[...new Set(teaching.map(r=>clean(r.values[13])).filter(Boolean))].sort().map(room=>[room,teaching.filter(r=>clean(r.values[13])===room).length,room.toLowerCase()==='hybrid'?'Moda pembelajaran; bukan identitas ruang fisik':'Verifikasi nama/alias, gedung, kapasitas dan tipe ruang'])],
 ['Sumber',['baris_excel','kolom_A','Pengajar','KELAS','KODE MK','MATA KULIAH','SKS','JPM','HARI','JAM KE mulai','pemisah','JAM KE akhir','jumlah_SKS','jumlah_JPM','Ruang','PROGRAM STUDI'],source.map(r=>[r.source_row,...r.values])],
 ['Baris nonjadwal',['baris_sumber','isi','catatan'],source.filter(r=>r.source_row<=609&&!r.values[4]).map(r=>[r.source_row,clean(r.values[1]),'Nama dosen tanpa pengajaran'])]
]);
await fs.writeFile(`${dir}/manifest.json`,JSON.stringify({source:'JADWAL DOSEN GANJIL 2024 2025.xlsx',teachingCount:teaching.length,exported},null,2));
console.log(JSON.stringify({teachingCount:teaching.length,files:exported},null,2));
