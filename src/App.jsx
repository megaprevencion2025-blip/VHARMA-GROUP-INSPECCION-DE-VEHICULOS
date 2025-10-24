import React, { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Download } from "lucide-react";
import SignaturePad from "react-signature-canvas";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

// ===== Config & placeholders (puedes reemplazar por tus imágenes reales) =====
const LOGO_VHARMA =
  "data:image/svg+xml;utf8,\
  <svg xmlns='http://www.w3.org/2000/svg' width='320' height='80'>\
    <rect width='100%' height='100%' fill='#111'/>\
    <text x='50%' y='55%' fill='white' font-family='Arial' font-size='22' text-anchor='middle'>Vharma Group S.A.S.</text>\
  </svg>";

const PLACE_TRACTO =
  "data:image/svg+xml;utf8,\
  <svg xmlns='http://www.w3.org/2000/svg' width='900' height='300' viewBox='0 0 900 300'>\
    <rect width='100%' height='100%' fill='#f6f7f9'/>\
    <text x='50%' y='20' text-anchor='middle' font-family='Arial' font-size='16'>Tractocamión - Numeración 1..10</text>\
    %CIRCLES%\
  </svg>".replace('%CIRCLES%', Array.from({length:10},(_,i)=>`<circle cx='${60+i*80}' cy='160' r='24' fill='white' stroke='#111'/><text x='${60+i*80}' y='165' font-size='12' text-anchor='middle' font-family='Arial'>${i+1}</text>`).join(''));

const PLACE_REMOLQUE =
  "data:image/svg+xml;utf8,\
  <svg xmlns='http://www.w3.org/2000/svg' width='900' height='300' viewBox='0 0 900 300'>\
    <rect width='100%' height='100%' fill='#f6f7f9'/>\
    <text x='50%' y='20' text-anchor='middle' font-family='Arial' font-size='16'>Remolque - Numeración 11..22</text>\
    %CIRCLES%\
  </svg>".replace('%CIRCLES%', Array.from({length:12},(_,i)=>{const n=i+11;return `<circle cx='${40+i*70}' cy='160' r='22' fill='white' stroke='#111'/><text x='${40+i*70}' y='165' font-size='12' text-anchor='middle' font-family='Arial'>${n}</text>`;}).join(''));

// ===== Secciones generales (ajústalas a tu Excel si lo deseas 1:1) =====
const SECCIONES_GENERAL = [
  { id: "documentacion", titulo: "Documentación y elementos legales", items: [
    "SOAT vigente","Técnico-mecánica vigente","Licencia de conducción","Tarjeta de propiedad","Extintor vigente (manómetro en verde)","Botiquín y equipo de carretera"
  ]},
  { id: "seguridad", titulo: "Seguridad y elementos de emergencia", items: [
    "Conos / Triángulos","Gato y cruceta","Linterna","Chaleco reflectivo","Cinturones de seguridad operativos"
  ]},
  { id: "mecanica", titulo: "Revisión mecánica y visual", items: [
    "Nivel de aceite","Nivel de refrigerante","Nivel de líquido de frenos","Fugas visibles","Correas y mangueras en buen estado","Batería asegurada y sin sulfatación"
  ]},
  { id: "luces", titulo: "Luces y señalización", items: [
    "Luces bajas y altas","Direccionales","Luces de freno","Luces de parqueo","Exploradoras (si aplica)","Bocina"
  ]},
  { id: "rodamiento", titulo: "Rodamiento y frenos", items: [
    "Estado de llantas (bandas, cortes, presión)","Tuercas completas y ajustadas","Suspensión sin ruidos anormales","Frenos de servicio","Freno de parqueo"
  ]},
];

// ===== Llantas =====
const SECCIONES_LLANTAS = [
  { id: "sec_llantas", titulo: "LLANTAS TRACTOCAMIÓN", tipo: "tracto" },
  { id: "sec_remolque", titulo: "LLANTAS REMOLQUE", tipo: "remolque" },
];
const TIRE_NUMS = { tracto: Array.from({length:10},(_,i)=>i+1), remolque: Array.from({length:12},(_,i)=>i+11) };
const ESTADOS = ["OK","NO","N/A"];

export default function App(){
  // Logo y diagramas (se pueden reemplazar via input file)
  const [logo, setLogo] = useState(LOGO_VHARMA);
  const [diagramas, setDiagramas] = useState(()=>({ tracto: PLACE_TRACTO, remolque: PLACE_REMOLQUE }));
  const onUploadLogo = (file)=>{ if(!file) return; const r=new FileReader(); r.onload=()=>setLogo(r.result); r.readAsDataURL(file); };
  const onUploadDiagrama = (tipo, file)=>{ if(!file) return; const r=new FileReader(); r.onload=()=>setDiagramas(p=>({...p,[tipo]:r.result})); r.readAsDataURL(file); };

  // Datos del vehículo y responsables
  const [datos, setDatos] = useState({
    empresa: "Vharma Group S.A.S.", sede: "", fecha: new Date().toISOString().slice(0,10), hora: new Date().toTimeString().slice(0,5),
    inspector: "", conductor: "", placa: "", tipo: "Tracto camión", kilometraje: "", observaciones: "", apto: true,
  });

  // Checklist general
  const [checklistGeneral, setChecklistGeneral] = useState(()=>{ const o={}; SECCIONES_GENERAL.forEach(sec=>{ o[sec.id]={}; sec.items.forEach(it=> o[sec.id][it] = "OK");}); return o; });
  const totalNOGeneral = useMemo(()=>{ let c=0; Object.values(checklistGeneral).forEach(sec=>Object.values(sec).forEach(v=>{if(v==='NO') c++;})); return c; },[checklistGeneral]);

  // Registro fotográfico
  const [fotos, setFotos] = useState([]); // {name,dataUrl}
  const onUploadFotos = (files)=>{ const arr=Array.from(files||[]); arr.forEach(f=>{ const r=new FileReader(); r.onload=()=>setFotos(p=>[...p,{name:f.name,dataUrl:r.result}]); r.readAsDataURL(f); }); };

  // Llantas state
  const [tireData, setTireData] = useState(()=>{ const o={}; [...TIRE_NUMS.tracto, ...TIRE_NUMS.remolque].forEach(n=> o[n]={ estado:'OK', psi:'', mm:'', obs:'' }); return o; });
  const setTire = (n, patch)=> setTireData(prev=> ({...prev, [n]: {...prev[n], ...patch}}));

  // Firmas
  const sigConRef = useRef(null); const sigInsRef = useRef(null);

  // PDF
  const generarPDF = async ()=>{
    const faltantes = Object.entries(tireData).filter(([,t])=> !(String(t.psi).trim() && String(t.mm).trim()));
    if(faltantes.length){ alert(`Faltan datos en ${faltantes.length} llanta(s). Completa PSI y mm antes de generar el certificado.`); return; }
    const pdf = new jsPDF({ orientation:'p', unit:'pt', format:'a4' });
    const node = document.getElementById('pdfCert');
    const canvas = await html2canvas(node, { scale: 2, backgroundColor:'#fff' });
    const img = canvas.toDataURL('image/jpeg', 0.95);
    const pageWidth = pdf.internal.pageSize.getWidth();
    const ratio = pageWidth / canvas.width; const h = canvas.height * ratio;
    pdf.addImage(img, 'JPEG', 0, 0, pageWidth, h);
    pdf.save(`Certificado_${datos.placa || 'vehiculo'}.pdf`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="p-4 bg-white border-b">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <img src={logo} alt="Logo Vharma" className="h-12 w-auto"/>
          <div>
            <h1 className="font-semibold text-lg">Inspección Pre-Operacional – Vehículo Pesado</h1>
            <p className="text-xs text-gray-500">Vharma Group S.A.S.</p>
          </div>
          <div className="ml-auto">
            <label className="text-xs inline-flex items-center gap-2">
              <Input type="file" accept="image/*" onChange={e=>onUploadLogo(e.target.files?.[0])} className="h-8"/>
            </label>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 space-y-6">
        <Card>
          <CardHeader><CardTitle>Datos del vehículo y responsables</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><Label>Empresa</Label><Input value={datos.empresa} onChange={e=>setDatos({...datos, empresa:e.target.value})} /></div>
            <div><Label>Sede</Label><Input value={datos.sede} onChange={e=>setDatos({...datos, sede:e.target.value})} /></div>
            <div><Label>Fecha</Label><Input type="date" value={datos.fecha} onChange={e=>setDatos({...datos, fecha:e.target.value})} /></div>
            <div><Label>Hora</Label><Input type="time" value={datos.hora} onChange={e=>setDatos({...datos, hora:e.target.value})} /></div>
            <div><Label>Inspector</Label><Input value={datos.inspector} onChange={e=>setDatos({...datos, inspector:e.target.value})} /></div>
            <div><Label>Conductor</Label><Input value={datos.conductor} onChange={e=>setDatos({...datos, conductor:e.target.value})} /></div>
            <div><Label>Placa</Label><Input value={datos.placa} onChange={e=>setDatos({...datos, placa:e.target.value.toUpperCase()})} /></div>
            <div><Label>Kilometraje</Label><Input value={datos.kilometraje} onChange={e=>setDatos({...datos, kilometraje:e.target.value})} /></div>
            <div className="flex items-center gap-2 sm:col-span-2"><Switch checked={datos.apto} onCheckedChange={v=>setDatos({...datos, apto:v})} /><Label className="font-semibold">Resultado: {datos.apto ? 'APTO' : 'NO APTO'}</Label></div>
            <div className="sm:col-span-2"><Label>Observaciones</Label><Textarea rows={3} value={datos.observaciones} onChange={e=>setDatos({...datos, observaciones:e.target.value})} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Checklist general</CardTitle>
            <div className="text-sm text-gray-600">Ítems en NO: <span className="font-semibold">{totalNOGeneral}</span></div>
          </CardHeader>
          <CardContent className="space-y-6">
            {SECCIONES_GENERAL.map(sec => (
              <div key={sec.id} className="border rounded-2xl p-3">
                <h3 className="font-semibold mb-3 text-sm">{sec.titulo}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {sec.items.map(it => (
                    <div key={it} className="flex items-center justify-between gap-3 rounded-lg border p-2">
                      <span className="text-sm">{it}</span>
                      <div className="flex items-center gap-1">
                        {ESTADOS.map(opt => (
                          <button key={opt} type="button"
                            onClick={()=>setChecklistGeneral(prev=>({ ...prev, [sec.id]:{ ...prev[sec.id], [it]: opt } }))}
                            className={`text-[11px] px-2 py-1 rounded border ${checklistGeneral[sec.id][it]===opt ? 'bg-gray-100 border-gray-400' : 'border-gray-200'}`}>{opt}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Registro fotográfico</CardTitle></CardHeader>
          <CardContent>
            <Input type="file" accept="image/*" multiple onChange={e=>onUploadFotos(e.target.files)} />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {fotos.map((f,i)=> (
                <div key={i} className="relative">
                  <img src={f.dataUrl} alt={f.name} className="h-24 w-full object-cover rounded border"/>
                  <button className="absolute top-1 right-1 text-xs bg-white/80 rounded px-1" onClick={()=>setFotos(prev=>prev.filter((_,ix)=>ix!==i))}>✕</button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {SECCIONES_LLANTAS.map(sec => (
          <Card key={sec.id}>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>{sec.titulo}</CardTitle>
              <div className="text-xs text-gray-500 flex items-center gap-2">
                <label className="inline-flex items-center gap-2">
                  <Input type="file" accept="image/*" onChange={e=>onUploadDiagrama(sec.tipo, e.target.files?.[0])} className="h-8" />
                </label>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              <img src={sec.tipo==='tracto' ? diagramas.tracto : diagramas.remolque} alt={`Esquema ${sec.titulo}`} className="max-h-96 object-contain border"/>
              <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {(sec.tipo==='tracto' ? TIRE_NUMS.tracto : TIRE_NUMS.remolque).map(num => (
                  <div key={num} className="border rounded-xl p-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold">{num}</span>
                      <div className="flex gap-1">
                        {ESTADOS.map(e => (
                          <button key={e} type="button"
                            onClick={()=>setTire(num,{estado:e})}
                            className={`text-[11px] px-2 py-1 rounded border ${tireData[num].estado===e ? 'bg-gray-100 border-gray-400' : 'border-gray-200'}`}>{e}</button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <div>
                        <Label className="text-[11px]">PSI</Label>
                        <Input value={tireData[num].psi} onChange={e=>setTire(num,{psi:e.target.value})} className="h-8 text-xs"/>
                      </div>
                      <div>
                        <Label className="text-[11px]">Prof. mm</Label>
                        <Input value={tireData[num].mm} onChange={e=>setTire(num,{mm:e.target.value})} className="h-8 text-xs"/>
                      </div>
                      <div>
                        <Label className="text-[11px]">Obs.</Label>
                        <Input value={tireData[num].obs} onChange={e=>setTire(num,{obs:e.target.value})} className="h-8 text-xs"/>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-600">Verifique presión, desgaste y estado de cada llanta enumerada.</p>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader><CardTitle>Firmas</CardTitle></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Firma del Conductor</Label>
              <div className="border rounded bg-white">
                <SignaturePad ref={sigConRef} canvasProps={{ className: "w-full h-40" }} />
              </div>
            </div>
            <div>
              <Label>Firma del Inspector</Label>
              <div className="border rounded bg-white">
                <SignaturePad ref={sigInsRef} canvasProps={{ className: "w-full h-40" }} />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={generarPDF}><Download className="h-4 w-4 mr-2"/>Generar Certificado</Button>
        </div>

        <div id="pdfCert" className="hidden">
          <div className="text-center mb-2">
            <img src={logo} alt="Logo" className="h-32 inline-block" />
            <h2 className="font-semibold">CERTIFICADO DE INSPECCIÓN PRE-OPERACIONAL</h2>
            <p className="text-xs text-gray-500">Vharma Group S.A.S.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <p><strong>Empresa:</strong> {datos.empresa}</p>
            <p><strong>Sede:</strong> {datos.sede}</p>
            <p><strong>Fecha:</strong> {datos.fecha}</p>
            <p><strong>Hora:</strong> {datos.hora}</p>
            <p><strong>Inspector:</strong> {datos.inspector}</p>
            <p><strong>Conductor:</strong> {datos.conductor}</p>
            <p><strong>Placa:</strong> {datos.placa}</p>
            <p><strong>Kilometraje:</strong> {datos.kilometraje}</p>
            <p className="col-span-2"><strong>Resultado:</strong> <span className={`${datos.apto ? 'text-green-600' : 'text-red-600'} font-semibold`}>{datos.apto ? 'APTO' : 'NO APTO'}</span></p>
            {!!datos.observaciones?.trim() && <p className="col-span-2"><strong>Observaciones:</strong> {datos.observaciones}</p>}
          </div>

          <div className="mt-3">
            <h3 className="font-semibold text-sm">Ítems en NO (Checklist general)</h3>
            <table className="w-full text-xs" style={{borderCollapse:'collapse'}}>
              <thead><tr><th className="border p-1">Sección</th><th className="border p-1">Ítem</th><th className="border p-1">Estado</th></tr></thead>
              <tbody>
                {SECCIONES_GENERAL.flatMap(sec => sec.items.filter(it => checklistGeneral[sec.id][it]==='NO').map(it => (
                  <tr key={`${sec.id}-${it}`}><td className="border p-1">{sec.titulo}</td><td className="border p-1">{it}</td><td className="border p-1 text-center text-red-600 font-semibold">NO</td></tr>
                )))}
                {SECCIONES_GENERAL.every(sec => sec.items.every(it => checklistGeneral[sec.id][it] !== 'NO')) && (
                  <tr><td colSpan={3} className="border p-1 text-center text-gray-500">Sin hallazgos en NO</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3">
            <h3 className="font-semibold text-sm">Llantas (1–22)</h3>
            <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
              <thead><tr><th className="border p-1">Llanta</th><th className="border p-1">Estado</th><th className="border p-1">PSI</th><th className="border p-1">Prof. (mm)</th><th className="border p-1">Obs.</th></tr></thead>
              <tbody>
                {[...TIRE_NUMS.tracto, ...TIRE_NUMS.remolque].map((n) => (
                  <tr key={n}>
                    <td className="border p-1 text-center">{n}</td>
                    <td className={`border p-1 text-center ${tireData[n].estado==='NO' ? 'text-red-600 font-semibold':''}`}>{tireData[n].estado}</td>
                    <td className="border p-1 text-center">{tireData[n].psi}</td>
                    <td className="border p-1 text-center">{tireData[n].mm}</td>
                    <td className="border p-1">{tireData[n].obs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {fotos.length>0 && (
            <div className="mt-3">
              <h3 className="font-semibold text-sm">Registro fotográfico</h3>
              <div className="grid grid-cols-3 gap-4">
                {fotos.map((f,i)=> (
                  <div key={i} className="text-center">
                    <img src={f.dataUrl} alt={f.name} className="h-28 w-full object-cover rounded border"/>
                    <div className="text-[10px] mt-1 truncate">{f.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
