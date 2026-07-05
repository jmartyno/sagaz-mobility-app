const tarifas = {
  docker: { nombre: "Docker", precioDia: 10, deposito: 60 },
  nissan: { nombre: "Nissan", precioDia: 10, deposito: 60 },
  fiat: { nombre: "Fiat", precioDia: 10, deposito: 60 },
  talento: { nombre: "Talento", precioDia: 40, deposito: 80 }
};

let ultimoJustificante = "";

function euros(n) {
  return Number(n || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + " €";
}

function formatoFecha(valor) {
  if (!valor) return "";
  const d = new Date(valor);
  return d.toLocaleString("es-ES", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function obtenerDatos() {
  const vehiculoKey = document.getElementById("vehiculo").value;
  const vehiculo = tarifas[vehiculoKey];

  return {
    socio: document.getElementById("socio").value,
    vehiculoKey,
    vehiculo,
    recogida: document.getElementById("recogida").value,
    entrega: document.getElementById("entrega").value,
    kmInicio: Number(document.getElementById("kmInicio").value),
    kmFinal: Number(document.getElementById("kmFinal").value),
    combustibleInicio: Number(document.getElementById("combustibleInicio").value),
    litros: Number(document.getElementById("litros").value),
    factura: Number(document.getElementById("factura").value),
    calendarioBloqueado: document.getElementById("calendarioBloqueado").checked,
    observaciones: document.getElementById("observaciones").value.trim()
  };
}

function validar(d) {
  if (!d.socio) return "Selecciona el socio.";
  if (!d.vehiculo) return "Selecciona el vehículo.";
  if (!d.recogida || !d.entrega) return "Indica fecha y hora de recogida y entrega.";
  if (new Date(d.entrega) <= new Date(d.recogida)) return "La entrega debe ser posterior a la recogida.";
  if (d.kmFinal < d.kmInicio) return "Los km finales no pueden ser inferiores a los iniciales.";
  if (!d.combustibleInicio) return "Selecciona el combustible inicial.";
  if (!d.calendarioBloqueado) return "Debes confirmar que has bloqueado Getaround/Amovens.";
  return "";
}

function calcularDatos(d) {
  const inicio = new Date(d.recogida);
  const fin = new Date(d.entrega);
  const horas = (fin - inicio) / (1000 * 60 * 60);

  // Se cobra por días naturales de uso, redondeando hacia arriba.
  const dias = Math.max(1, Math.ceil(horas / 24));

  const importeUso = dias * d.vehiculo.precioDia;
  const kmRealizados = Math.max(0, d.kmFinal - d.kmInicio);

  const porcentajeAReponer = Math.max(0, 100 - d.combustibleInicio);
  const litrosCompensablesTeoricos = d.vehiculo.deposito * (porcentajeAReponer / 100);

  const precioLitro = d.litros > 0 ? d.factura / d.litros : 0;

  // Solo se compensa lo necesario para pasar del nivel inicial al lleno.
  // Si reposta más litros, el exceso no se descuenta automáticamente.
  const litrosCompensables = Math.min(d.litros || 0, litrosCompensablesTeoricos);
  const compensacionCombustible = litrosCompensables * precioLitro;

  const total = importeUso - compensacionCombustible;

  return {
    horas,
    dias,
    importeUso,
    kmRealizados,
    porcentajeAReponer,
    litrosCompensablesTeoricos,
    precioLitro,
    litrosCompensables,
    compensacionCombustible,
    total
  };
}

function crearJustificante(d, c) {
  return `SAGAZ MOBILITY - USO INTERNO VEHÍCULO

Socio: ${d.socio}
Vehículo: ${d.vehiculo.nombre}

Recogida: ${formatoFecha(d.recogida)}
Entrega: ${formatoFecha(d.entrega)}

Días facturados: ${c.dias}
Precio día: ${euros(d.vehiculo.precioDia)}

Km inicio: ${d.kmInicio}
Km final: ${d.kmFinal}
Km realizados: ${c.kmRealizados}

Combustible inicial: ${d.combustibleInicio}%
Combustible final obligatorio: 100%
Depósito estimado vehículo: ${d.vehiculo.deposito} L

Litros repostados: ${d.litros.toFixed(2)} L
Importe factura combustible: ${euros(d.factura)}
Precio litro según factura: ${euros(c.precioLitro)}

Litros compensables: ${c.litrosCompensables.toFixed(2)} L
Compensación combustible: ${euros(c.compensacionCombustible)}

Calendario Getaround/Amovens bloqueado: SÍ

Importe uso vehículo: ${euros(c.importeUso)}
TOTAL A ABONAR: ${euros(c.total)}

${c.total < 0 ? "Saldo a favor del socio: " + euros(Math.abs(c.total)) : ""}

Observaciones:
${d.observaciones || "Sin observaciones."}

Regla:
El combustible repostado solo se descuenta hasta cubrir la diferencia entre el nivel inicial y el depósito lleno.
El vehículo debe quedar siempre lleno al 100%.
`;
}

function calcular() {
  const d = obtenerDatos();
  const error = validar(d);
  if (error) {
    alert(error);
    return null;
  }

  const c = calcularDatos(d);
  ultimoJustificante = crearJustificante(d, c);
  document.getElementById("resultado").textContent = ultimoJustificante;
  return { d, c, texto: ultimoJustificante };
}

function generarTxt() {
  const resultado = calcular();
  if (!resultado) return;

  const blob = new Blob([resultado.texto], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const fecha = new Date().toISOString().slice(0, 10);
  const nombre = `sagaz-mobility-${resultado.d.socio}-${resultado.d.vehiculo.nombre}-${fecha}.txt`
    .toLowerCase()
    .replaceAll(" ", "-");

  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();

  URL.revokeObjectURL(url);
}

function compartirWhatsApp() {
  const resultado = calcular();
  if (!resultado) return;

  const texto = encodeURIComponent(resultado.texto);
  window.open(`https://wa.me/?text=${texto}`, "_blank");
}

function guardarHistorico() {
  const resultado = calcular();
  if (!resultado) return;

  const historico = JSON.parse(localStorage.getItem("sagazHistorico") || "[]");
  historico.unshift({
    fechaGuardado: new Date().toLocaleString("es-ES"),
    texto: resultado.texto
  });

  localStorage.setItem("sagazHistorico", JSON.stringify(historico));
  alert("Uso guardado en histórico local.");
  mostrarHistorico();
}

function mostrarHistorico() {
  const historico = JSON.parse(localStorage.getItem("sagazHistorico") || "[]");

  if (!historico.length) {
    document.getElementById("historico").textContent = "No hay registros guardados.";
    return;
  }

  document.getElementById("historico").textContent = historico
    .map((h, i) => `--- REGISTRO ${i + 1} | ${h.fechaGuardado} ---\n${h.texto}`)
    .join("\n\n");
}

function borrarHistorico() {
  if (!confirm("¿Seguro que quieres borrar el histórico local de este navegador?")) return;
  localStorage.removeItem("sagazHistorico");
  document.getElementById("historico").textContent = "Histórico borrado.";
}
