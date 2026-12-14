/* Cotizador interno.
   Los datos viven en localStorage de este navegador: no hay servidor ni cuentas de clientes en el sitio.
   Tecnicool es el emisor. Climatización Sur entra al documento solo como canal, si mostrarCanal está activo.
   "incluido" descompone el total (el precio ya trae IVA). "mas" agrega 19% sobre el neto. */
(function () {
  'use strict';

  var KEYS = {
    draft: 'cs-cotizador-draft',
    archivo: 'cs-cotizador-archivo',
    emisor: 'cs-cotizador-emisor',
    clientes: 'cs-cotizador-clientes',
    clienteActivo: 'cs-cotizador-cliente-activo',
    seq: 'cs-cotizador-seq',
    acceso: 'cs-cotizador-acceso'
  };

  /* La clave vive en el navegador: frena el acceso casual, no reemplaza un servidor. */
  var CLAVE = '8210';

  var PAGOS = {
    '50': '50% para reservar la fecha y el equipo. Saldo contra puesta en marcha, con el equipo operando.',
    '100': '100% contra puesta en marcha, con el equipo operando.',
    '15': 'Factura afecta a IVA. Pago a 15 días desde la recepción conforme, salvo otro acuerdo escrito.'
  };

  var PLAZO_DEFAULT = 'A convenir. Referencia habitual: 5 a 10 días hábiles desde la aceptación y el anticipo, sujeto a stock y acceso a la obra.';

  var CONDICIONES_DEFAULT = [
    '1. Alcance. Solo las partidas descritas. Refuerzo de tablero, canalización oculta, obras civiles, andamios y permisos de copropiedad o municipales se cotizan aparte.',
    '2. Tramo de instalación. Cuando una partida de split indica hasta 3 m, ese es el límite: una pasada de muro y la puesta en marcha. El excedente va en otra partida.',
    '3. Garantía. La mano de obra de instalación tiene 6 meses desde la puesta en marcha. El equipo sigue la garantía del fabricante, sujeta a su pauta de mantención.',
    '4. Partida de la obra. La fecha se confirma con la aceptación y el anticipo, según stock y acceso.',
    '5. Visita técnica. Si ya fue pagada, se abona al total solo cuando este documento lo muestra en los totales.'
  ].join('\n\n');

  var UNIDADES = ['unidad', 'm', 'm²', 'visita', 'equipo', 'global', 'hora'];

  var CATALOGO = [
    { slug: 'visita-local', grupo: 'Diagnóstico', nombre: 'Visita técnica · zona local · $20.000', unidad: 'visita', precio: 20000, detalle: 'Visita técnica y evaluación en terreno, zona local. El valor se descuenta del proyecto si se aprueba y figura como abono.' },
    { slug: 'visita-fuera', grupo: 'Diagnóstico', nombre: 'Visita técnica · fuera de zona', unidad: 'visita', precio: 0, detalle: 'Visita técnica y evaluación en terreno, fuera de la zona base. El traslado queda incluido en esta partida.' },
    { slug: 'split-9', grupo: 'Aire acondicionado', nombre: 'Split 9.000 BTU llave en mano', unidad: 'equipo', precio: 0, detalle: 'Suministro e instalación de split inverter 9.000 BTU, llave en mano: equipo, línea hasta 3 m, una pasada de muro, soportería, puesta en marcha e instrucción de uso.' },
    { slug: 'split-12', grupo: 'Aire acondicionado', nombre: 'Split 12.000 BTU llave en mano', unidad: 'equipo', precio: 0, detalle: 'Suministro e instalación de split inverter 12.000 BTU, llave en mano: equipo, línea hasta 3 m, una pasada de muro, soportería, puesta en marcha e instrucción de uso.' },
    { slug: 'split-18', grupo: 'Aire acondicionado', nombre: 'Split 18.000 BTU llave en mano', unidad: 'equipo', precio: 0, detalle: 'Suministro e instalación de split inverter 18.000 BTU, llave en mano: equipo, línea hasta 3 m, una pasada de muro, soportería, puesta en marcha e instrucción de uso.' },
    { slug: 'split-24', grupo: 'Aire acondicionado', nombre: 'Split 24.000 BTU llave en mano', unidad: 'equipo', precio: 0, detalle: 'Suministro e instalación de split inverter 24.000 BTU, llave en mano: equipo, línea hasta 3 m, una pasada de muro, soportería, puesta en marcha e instrucción de uso.' },
    { slug: 'split-extra', grupo: 'Aire acondicionado', nombre: 'Segundo split en la misma visita', unidad: 'equipo', precio: 0, detalle: 'Suministro e instalación de un segundo split en la misma visita. La capacidad y el tramo de línea se precisan en esta partida.' },
    { slug: 'instala-cliente', grupo: 'Aire acondicionado', nombre: 'Instalación de equipo del cliente', unidad: 'equipo', precio: 0, detalle: 'Instalación de equipo aportado por el cliente: línea hasta 3 m, una pasada de muro, soportería y puesta en marcha. No incluye garantía de fábrica del equipo.' },
    { slug: 'metro', grupo: 'Montaje', nombre: 'Metro adicional de línea', unidad: 'm', precio: 0, detalle: 'Metro adicional de línea frigorífica, sobre el tramo incluido: cobre, aislación y canaleta vista.' },
    { slug: 'pasada', grupo: 'Montaje', nombre: 'Pasada de muro adicional', unidad: 'unidad', precio: 0, detalle: 'Pasada de muro adicional, con sellado.' },
    { slug: 'soporte', grupo: 'Montaje', nombre: 'Soporte mural exterior', unidad: 'unidad', precio: 0, detalle: 'Soporte mural para la unidad exterior.' },
    { slug: 'base', grupo: 'Montaje', nombre: 'Base de piso exterior', unidad: 'unidad', precio: 0, detalle: 'Base de piso para la unidad exterior.' },
    { slug: 'electrico', grupo: 'Montaje', nombre: 'Punto eléctrico dedicado', unidad: 'unidad', precio: 0, detalle: 'Habilitación de punto eléctrico dedicado desde el tablero existente, hasta 8 m de canalización vista.' },
    { slug: 'bomba', grupo: 'Montaje', nombre: 'Bomba de condensado', unidad: 'unidad', precio: 0, detalle: 'Bomba de drenaje de condensado, suministro e instalación.' },
    { slug: 'mant-split', grupo: 'Mantención', nombre: 'Mantención split residencial', unidad: 'equipo', precio: 0, detalle: 'Mantención preventiva de split: limpieza de filtros y serpentines, revisión de drenaje, conexiones y parámetros de funcionamiento.' },
    { slug: 'mant-extra', grupo: 'Mantención', nombre: 'Mantención de equipo adicional', unidad: 'equipo', precio: 0, detalle: 'Mantención preventiva de un equipo adicional, en el mismo domicilio y la misma visita.' },
    { slug: 'mant-comercial', grupo: 'Mantención', nombre: 'Mantención equipo comercial', unidad: 'equipo', precio: 0, detalle: 'Mantención de equipo comercial (cassette, ducto o piso-cielo): limpieza, drenaje y revisión de funcionamiento.' },
    { slug: 'aerotermia', grupo: 'Calefacción', nombre: 'Bomba de calor / aerotermia', unidad: 'global', precio: 0, detalle: 'Bomba de calor aire-agua (aerotermia): suministro, instalación y puesta en marcha, según el alcance descrito en esta partida.' },
    { slug: 'aero-eval', grupo: 'Calefacción', nombre: 'Evaluación de aerotermia', unidad: 'visita', precio: 0, detalle: 'Evaluación de aerotermia en vivienda: demanda, tablero, espacio de la unidad exterior y red de calefacción existente.' },
    { slug: 'camara-cons', grupo: 'Frío comercial', nombre: 'Cámara de conservación', unidad: 'global', precio: 0, detalle: 'Cámara de conservación: paneles, equipo y puesta en marcha según volumen, temperatura y punto eléctrico levantados. El alcance de esta partida es el acordado en la visita.' },
    { slug: 'camara-cong', grupo: 'Frío comercial', nombre: 'Cámara de congelación', unidad: 'global', precio: 0, detalle: 'Cámara de congelación: paneles, equipo y puesta en marcha según volumen, temperatura de régimen y punto eléctrico. El alcance es el acordado en la visita.' },
    { slug: 'mant-camara', grupo: 'Frío comercial', nombre: 'Mantención de cámara', unidad: 'unidad', precio: 0, detalle: 'Mantención de cámara de frío: condensador, evaporador, drenaje, burletes y revisión de funcionamiento.' },
    { slug: 'reparacion', grupo: 'Frío comercial', nombre: 'Reparación de equipo de frío', unidad: 'global', precio: 0, detalle: 'Reparación de equipo de refrigeración. El diagnóstico y el repuesto quedan descritos en esta partida.' },
    { slug: 'libre', grupo: 'Ajuste', nombre: 'Partida libre', unidad: 'global', precio: 0, detalle: '' }
  ];

  var moneyFmt = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  var qtyFmt = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
  var inputMoneyFmt = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

  var state;
  var saveTimer = 0;
  var clienteActivo = '';

  function $(id) { return document.getElementById(id); }

  function uid() {
    return 'p' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function addDays(iso, days) {
    var p = String(iso || '').split('-');
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(dt.getTime())) dt = new Date();
    dt.setDate(dt.getDate() + (Number(days) || 0));
    return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  }

  function formatFecha(iso) {
    var p = String(iso || '').split('-');
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(dt.getTime())) return '';
    return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }).format(dt);
  }

  function parseMoney(v) {
    var s = String(v == null ? '' : v).trim().replace(/\$/g, '').replace(/\s/g, '');
    if (!s) return 0;
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) return Math.round(Number(s.replace(/\./g, '').replace(',', '.')));
    if (s.indexOf(',') !== -1 && s.indexOf('.') === -1) {
      var n1 = Number(s.replace(',', '.'));
      return isFinite(n1) ? Math.round(n1) : 0;
    }
    var n = Number(s.replace(',', '.'));
    return isFinite(n) ? Math.round(n) : 0;
  }

  function parseQty(v) {
    var s = String(v == null ? '' : v).trim().replace(/\s/g, '');
    if (!s) return 0;
    if (s.indexOf(',') !== -1) {
      var n1 = Number(s.replace(/\./g, '').replace(',', '.'));
      return isFinite(n1) ? n1 : 0;
    }
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }

  function formatInputMoney(n) {
    if (!n) return '';
    return inputMoneyFmt.format(Math.round(n));
  }

  function defaultEmisor() {
    return {
      razon: 'Tecnicool',
      rut: '',
      giro: 'Servicios integrales de climatización',
      responsable: '',
      telefono: '+56 9 6724 0110',
      email: '',
      direccion: '',
      comuna: 'Puerto Montt'
    };
  }

  function loadJSON(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function loadEmisor() {
    return Object.assign(defaultEmisor(), loadJSON(KEYS.emisor) || {});
  }

  function saveEmisor() {
    try { localStorage.setItem(KEYS.emisor, JSON.stringify(state.emisor)); } catch (err) { status('No se pudo guardar en este navegador.'); }
  }

  function allocateNumero() {
    var y = String(new Date().getFullYear());
    var seq = loadJSON(KEYS.seq) || {};
    var n = (Number(seq[y]) || 0) + 1;
    seq[y] = n;
    try { localStorage.setItem(KEYS.seq, JSON.stringify(seq)); } catch (err) { /* sigue con el número en memoria */ }
    return 'TEC-' + y + '-' + String(n).padStart(3, '0');
  }

  function blankQuote(emisor, numero) {
    return {
      v: 1,
      numero: numero || allocateNumero(),
      fecha: todayISO(),
      validez: 15,
      asunto: 'Climatización de vivienda',
      asuntoTocado: false,
      impuesto: 'incluido',
      impuestoTocado: false,
      mostrarCanal: true,
      descuentoTipo: 'monto',
      descuentoValor: 0,
      abono: 0,
      pago: PAGOS['50'],
      pagoId: '50',
      plazo: PLAZO_DEFAULT,
      condiciones: CONDICIONES_DEFAULT,
      notas: '',
      interna: '',
      emisor: Object.assign(defaultEmisor(), emisor || {}),
      cliente: {
        tipo: 'particular',
        nombre: '',
        rut: '',
        giro: '',
        contacto: '',
        telefono: '',
        email: '',
        direccion: '',
        comuna: ''
      },
      items: []
    };
  }

  function normalize(q) {
    q = q || {};
    var items = Array.isArray(q.items) ? q.items : [];
    return {
      v: 1,
      numero: q.numero || allocateNumero(),
      fecha: q.fecha || todayISO(),
      validez: Number(q.validez) || 15,
      asunto: q.asunto || '',
      asuntoTocado: !!q.asuntoTocado,
      impuesto: q.impuesto === 'mas' ? 'mas' : 'incluido',
      impuestoTocado: !!q.impuestoTocado,
      mostrarCanal: q.mostrarCanal !== false,
      descuentoTipo: q.descuentoTipo === 'porcentaje' ? 'porcentaje' : 'monto',
      descuentoValor: Number(q.descuentoValor) || 0,
      abono: Number(q.abono) || 0,
      pago: q.pago || PAGOS['50'],
      pagoId: q.pagoId || 'custom',
      plazo: q.plazo || PLAZO_DEFAULT,
      condiciones: q.condiciones || CONDICIONES_DEFAULT,
      notas: q.notas || '',
      interna: q.interna || '',
      updatedAt: q.updatedAt || '',
      emisor: Object.assign(defaultEmisor(), q.emisor || {}),
      cliente: Object.assign({
        tipo: 'particular', nombre: '', rut: '', giro: '', contacto: '',
        telefono: '', email: '', direccion: '', comuna: ''
      }, q.cliente || {}),
      items: items.map(function (it) {
        return {
          id: it.id || uid(),
          detalle: it.detalle || '',
          cantidad: Number(it.cantidad) || 0,
          unidad: it.unidad || 'unidad',
          precio: Number(it.precio) || 0,
          costo: Number(it.costo) || 0,
          bonificado: !!it.bonificado
        };
      })
    };
  }

  function snapshot() {
    return JSON.parse(JSON.stringify(state));
  }

  function loadClientes() {
    var all = loadJSON(KEYS.clientes);
    return Array.isArray(all) ? all : [];
  }

  function clienteKey(c) {
    var rut = String((c && c.rut) || '').replace(/[^0-9kK]/g, '').toUpperCase();
    if (rut) return 'rut:' + rut;
    return 'nom:' + ((c && c.tipo) || '') + ':' + String((c && c.nombre) || '').trim().toLowerCase();
  }

  function renderClientesGuardados() {
    var wrap = $('clienteGuardadoWrap');
    var hint = $('clienteGuardadoHint');
    var sel = $('clienteGuardado');
    if (!wrap || !sel) return;
    var all = loadClientes();
    wrap.hidden = !all.length;
    hint.hidden = !all.length;
    sel.innerHTML = '<option value="">Nuevo cliente</option>' + all.map(function (c) {
      var label = (c.nombre || 'Sin nombre') + (c.rut ? ' · ' + c.rut : '') + (c.tipo === 'empresa' ? ' · empresa' : '');
      return '<option value="' + esc(c.id) + '">' + esc(label) + '</option>';
    }).join('');
    var exists = clienteActivo && all.some(function (c) { return c.id === clienteActivo; });
    sel.value = exists ? clienteActivo : '';
  }

  function rememberCliente() {
    var c = state.cliente;
    if (!(c.nombre || '').trim()) return;
    var all = loadClientes();
    var key = clienteKey(c);
    var found = all.find(function (x) { return x.id === clienteActivo; })
      || all.find(function (x) { return clienteKey(x) === key; });
    var rec = {
      id: found ? found.id : ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      tipo: c.tipo || 'particular',
      nombre: c.nombre || '',
      rut: c.rut || '',
      giro: c.giro || '',
      contacto: c.contacto || '',
      telefono: c.telefono || '',
      email: c.email || '',
      direccion: c.direccion || '',
      comuna: c.comuna || ''
    };
    clienteActivo = rec.id;
    all = all.filter(function (x) { return x.id !== rec.id && clienteKey(x) !== key; });
    all.unshift(rec);
    try { localStorage.setItem(KEYS.clientes, JSON.stringify(all.slice(0, 80))); } catch (err) { status('No se pudo guardar el cliente en este navegador.'); }
    renderClientesGuardados();
  }

  function aplicarClienteGuardado(id) {
    if (!id) {
      clienteActivo = '';
      state.cliente = {
        tipo: state.cliente.tipo || 'particular',
        nombre: '',
        rut: '',
        giro: '',
        contacto: '',
        telefono: '',
        email: '',
        direccion: '',
        comuna: ''
      };
      fillStaticFields();
      renderSheet();
      queueSave();
      $('cnombre').focus();
      return;
    }
    var found = loadClientes().find(function (c) { return c.id === id; });
    if (!found) return;
    clienteActivo = found.id;
    state.cliente = {
      tipo: found.tipo === 'empresa' ? 'empresa' : 'particular',
      nombre: found.nombre || '',
      rut: found.rut || '',
      giro: found.giro || '',
      contacto: found.contacto || '',
      telefono: found.telefono || '',
      email: found.email || '',
      direccion: found.direccion || '',
      comuna: found.comuna || ''
    };
    if (!state.impuestoTocado) {
      state.impuesto = state.cliente.tipo === 'empresa' ? 'mas' : 'incluido';
    }
    fillStaticFields();
    renderSheet();
    queueSave();
    status('Cliente cargado. Puedes cambiar sus datos.');
  }

  function saveDraftNow() {
    rememberCliente();
    try { localStorage.setItem(KEYS.clienteActivo, clienteActivo || ''); } catch (err) { /* el cliente ya quedó, si se pudo, en la lista */ }
    try { localStorage.setItem(KEYS.draft, JSON.stringify(state)); } catch (err) { status('No se pudo guardar el borrador en este navegador.'); }
  }

  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraftNow, 180);
  }

  function loadArchivo() {
    var all = loadJSON(KEYS.archivo);
    return Array.isArray(all) ? all : [];
  }

  function upsertArchivo(q) {
    q = JSON.parse(JSON.stringify(q));
    q.updatedAt = new Date().toISOString();
    var all = loadArchivo().filter(function (x) { return x.numero !== q.numero; });
    all.unshift(q);
    try { localStorage.setItem(KEYS.archivo, JSON.stringify(all.slice(0, 40))); } catch (err) { status('No se pudo archivar. El borrador sigue en este navegador.'); }
  }

  function tieneContenido(q) {
    if (q.cliente && q.cliente.nombre && q.cliente.nombre.trim()) return true;
    return (q.items || []).some(function (it) { return (it.detalle || '').trim() || it.precio || it.bonificado; });
  }

  function rutValido(rut) {
    var clean = String(rut || '').replace(/\./g, '').replace(/-/g, '').toUpperCase();
    if (!/^\d{7,8}[0-9K]$/.test(clean)) return false;
    var body = clean.slice(0, -1);
    var dv = clean.slice(-1);
    var sum = 0;
    var mul = 2;
    for (var i = body.length - 1; i >= 0; i--) {
      sum += parseInt(body.charAt(i), 10) * mul;
      mul = mul === 7 ? 2 : mul + 1;
    }
    var res = 11 - (sum % 11);
    var dvCalc = res === 11 ? '0' : res === 10 ? 'K' : String(res);
    return dv === dvCalc;
  }

  function formatRut(v) {
    var clean = String(v || '').replace(/[^0-9kK]/g, '').toUpperCase();
    if (clean.length < 2) return String(v || '').trim();
    var dv = clean.slice(-1);
    var body = clean.slice(0, -1).replace(/^0+/, '');
    var out = '';
    while (body.length > 3) {
      out = '.' + body.slice(-3) + out;
      body = body.slice(0, -3);
    }
    return body + out + '-' + dv;
  }

  function lineasVivas(q) {
    return (q.items || []).filter(function (it) {
      return (it.detalle || '').trim() || it.precio || it.costo || it.bonificado;
    });
  }

  function calc(q) {
    var lines = lineasVivas(q).map(function (it) {
      var cantidad = Number(it.cantidad) || 0;
      var precio = it.bonificado ? 0 : (Number(it.precio) || 0);
      var total = Math.round(cantidad * precio);
      var costoTotal = Math.round(cantidad * (Number(it.costo) || 0));
      return {
        detalle: it.detalle,
        cantidad: cantidad,
        unidad: it.unidad,
        precio: precio,
        bonificado: !!it.bonificado,
        total: total,
        costoTotal: costoTotal
      };
    });
    var suma = lines.reduce(function (s, l) { return s + l.total; }, 0);
    var pedido = q.descuentoTipo === 'porcentaje'
      ? Math.round(suma * (Number(q.descuentoValor) || 0) / 100)
      : Math.round(Number(q.descuentoValor) || 0);
    if (pedido < 0) pedido = 0;
    var descuento = Math.min(pedido, suma);
    var tras = suma - descuento;
    var abonoPedido = Math.round(Number(q.abono) || 0);
    if (abonoPedido < 0) abonoPedido = 0;
    var abono = Math.min(abonoPedido, tras);
    var base = tras - abono;
    var neto, iva, total;
    if (q.impuesto === 'mas') {
      neto = base;
      iva = Math.round(neto * 0.19);
      total = neto + iva;
    } else {
      total = base;
      neto = Math.round(total / 1.19);
      iva = total - neto;
    }
    var costo = lines.reduce(function (s, l) { return s + l.costoTotal; }, 0);
    return {
      lines: lines,
      suma: suma,
      descuento: descuento,
      descuentoRecortado: pedido > suma,
      abono: abono,
      abonoRecortado: abonoPedido > tras,
      neto: neto,
      iva: iva,
      total: total,
      costo: costo,
      margen: neto - costo
    };
  }

  function listo(q) {
    var lineas = (q.items || []).filter(function (it) { return (it.detalle || '').trim(); });
    if (!(q.cliente.nombre || '').trim()) return false;
    if (!lineas.length) return false;
    return !lineas.some(function (it) { return !it.bonificado && !(it.precio > 0); });
  }

  function status(msg) {
    $('status').textContent = msg || '';
  }

  function setPresenting(on) {
    document.body.classList.toggle('is-presenting', on);
    $('presentar').textContent = on ? 'Volver a editar' : 'Ver como cliente';
    if (on) {
      $('sheet').style.transform = 'none';
      $('sizer').style.width = '';
      $('sizer').style.height = '';
      /* El encabezado es sticky: sin este margen el logo queda tapado al presentar. */
      $('sheet').style.scrollMarginTop = (document.querySelector('.appbar').offsetHeight + 16) + 'px';
      $('sheet').scrollIntoView({ block: 'start' });
    } else {
      fitSheet();
    }
  }

  function fitSheet() {
    if (document.body.classList.contains('is-presenting')) return;
    var frame = $('scale');
    var sizer = $('sizer');
    var sheet = $('sheet');
    sheet.style.transform = 'none';
    var styles = window.getComputedStyle(frame);
    var pad = (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
    var avail = frame.clientWidth - pad;
    var natural = sheet.offsetWidth || 760;
    var factor = Math.min(1, avail / natural);
    if (factor < 0.99) {
      sheet.style.transform = 'scale(' + factor + ')';
      sheet.style.transformOrigin = 'top left';
      sizer.style.width = Math.floor(natural * factor) + 'px';
      sizer.style.height = Math.ceil(sheet.offsetHeight * factor) + 'px';
    } else {
      sizer.style.width = natural + 'px';
      sizer.style.height = sheet.offsetHeight + 'px';
    }
  }

  function renderMast(t) {
    var box = $('mastLines');
    var e = state.emisor;
    var bits = [];
    bits.push('<p class="sheet__razon">' + esc(e.razon || 'Tecnicool') + '</p>');
    if (e.giro) bits.push('<p class="sheet__muted">' + esc(e.giro) + '</p>');
    if (e.rut) bits.push('<p class="sheet__muted">RUT ' + esc(e.rut) + '</p>');
    var loc = [e.direccion, e.comuna].filter(Boolean).join(', ');
    if (loc) bits.push('<p class="sheet__muted">' + esc(loc) + '</p>');
    if (e.telefono) bits.push('<p class="sheet__muted">' + esc(e.telefono) + '</p>');
    if (e.email) bits.push('<p class="sheet__muted">' + esc(e.email) + '</p>');
    box.innerHTML = bits.join('');

    var lugar = e.comuna || 'Puerto Montt';
    var hasta = formatFecha(addDays(state.fecha, state.validez));
    var idBits = [];
    if (!listo(state)) idBits.push('<p class="sheet__draft">Borrador</p>');
    idBits.push('<p class="sheet__doclabel">Cotización</p>');
    idBits.push('<p class="sheet__num">' + esc(state.numero) + '</p>');
    idBits.push('<p class="sheet__muted">' + esc(lugar) + ', ' + esc(formatFecha(state.fecha)) + '</p>');
    idBits.push('<p class="sheet__muted">Vigente hasta el ' + esc(hasta) + '</p>');
    $('mastId').innerHTML = idBits.join('');
    $('channel').hidden = !state.mostrarCanal;
  }

  function renderBody(t) {
    var c = state.cliente;
    var quien = c.tipo === 'empresa' ? 'Empresa' : 'Cliente';
    var left = [];
    left.push('<h3>' + quien + '</h3>');
    if (c.nombre) left.push('<p class="sheet__who">' + esc(c.nombre) + '</p>');
    if (c.rut) left.push('<p>RUT ' + esc(c.rut) + '</p>');
    if (c.tipo === 'empresa' && c.giro) left.push('<p>' + esc(c.giro) + '</p>');
    if (c.tipo === 'empresa' && c.contacto) left.push('<p>Atención: ' + esc(c.contacto) + '</p>');
    if (c.telefono) left.push('<p>' + esc(c.telefono) + '</p>');
    if (c.email) left.push('<p>' + esc(c.email) + '</p>');
    if (!c.nombre && !c.rut && !c.telefono) left.push('<p class="sheet__muted">Sin datos de cliente todavía.</p>');

    var right = [];
    right.push('<h3>Obra</h3>');
    if (c.direccion) right.push('<p>' + esc(c.direccion) + '</p>');
    if (c.comuna) right.push('<p>' + esc(c.comuna) + '</p>');
    if (!c.direccion && !c.comuna) right.push('<p class="sheet__muted">Dirección por confirmar.</p>');

    var rows = t.lines.filter(function (l) { return (l.detalle || '').trim() || l.total || l.bonificado; });
    var bodyRows;
    if (!rows.length) {
      bodyRows = '<tr><td class="desc" colspan="4">Sin partidas todavía.</td></tr>';
    } else {
      bodyRows = rows.map(function (l) {
        var unit = l.bonificado ? 'Incluido' : moneyFmt.format(l.precio);
        var tot = l.bonificado ? 'Incluido' : moneyFmt.format(l.total);
        return '<tr><td class="desc">' + esc(l.detalle || 'Partida sin descripción') + '</td>' +
          '<td class="num">' + esc(qtyFmt.format(l.cantidad)) + '<span class="unit">' + esc(l.unidad || '') + '</span></td>' +
          '<td class="num">' + unit + '</td><td class="num">' + tot + '</td></tr>';
      }).join('');
    }

    var totals = [];
    var hayAjuste = t.descuento > 0 || t.abono > 0;
    if (hayAjuste) totals.push(rowMoney('Suma partidas', t.suma));
    if (t.descuento > 0) totals.push(rowMoney('Descuento', -t.descuento));
    if (t.abono > 0) totals.push(rowMoney('Abono', -t.abono));
    if (state.impuesto === 'mas') {
      totals.push(rowMoney('Neto', t.neto));
      totals.push(rowMoney('IVA 19%', t.iva));
      totals.push('<div class="sheet__grand"><span>Total</span><span>' + moneyFmt.format(t.total) + '</span></div>');
    } else {
      totals.push('<div class="sheet__grand"><span>Total</span><span>' + moneyFmt.format(t.total) + '</span></div>');
    }

    var taxNote = state.impuesto === 'mas'
      ? 'Valores netos. Se agrega IVA 19%. Pesos chilenos.'
      : 'IVA incluido. Neto ' + moneyFmt.format(t.neto) + ' · IVA ' + moneyFmt.format(t.iva) + '. Pesos chilenos.';

    var pay = '';
    if ((state.pago || '').trim() || (state.plazo || '').trim()) {
      pay = '<div class="sheet__pay"><div><h3>Forma de pago</h3><p>' + esc(state.pago || '—') + '</p></div><div><h3>Plazo</h3><p>' + esc(state.plazo || '—') + '</p></div></div>';
    }
    var notes = (state.notas || '').trim()
      ? '<div class="sheet__notes"><h3>Nota</h3><p>' + esc(state.notas) + '</p></div>'
      : '';
    var cond = (state.condiciones || '').trim()
      ? '<div class="sheet__conditions"><h3>Condiciones</h3><p>' + esc(state.condiciones) + '</p></div>'
      : '';

    var firmaCliente = (c.nombre || '').trim() || 'Nombre, RUT y fecha';
    var firmaEmisor = (state.emisor.responsable || '').trim() || (state.emisor.razon || 'Tecnicool');
    var legal = state.mostrarCanal
      ? 'Tecnicool ejecuta los trabajos y emite esta cotización. Climatización Sur es el canal de atención.'
      : 'Tecnicool ejecuta los trabajos y emite esta cotización.';

    $('sheetBody').innerHTML =
      (state.asunto ? '<p class="sheet__asunto">' + esc(state.asunto) + '</p>' : '') +
      '<div class="sheet__cols"><div>' + left.join('') + '</div><div>' + right.join('') + '</div></div>' +
      '<table><thead><tr><th>Partida</th><th class="num">Cant.</th><th class="num">P. unitario</th><th class="num">Total</th></tr></thead><tbody>' +
      bodyRows + '</tbody></table>' +
      '<div class="sheet__totals">' + totals.join('') + '</div>' +
      '<p class="sheet__taxnote">' + esc(taxNote) + '</p>' +
      pay + notes + cond +
      '<div class="sheet__signs"><div><span class="sheet__signline"></span><p>' + esc(firmaCliente) + '</p><p class="sheet__muted">Acepto esta cotización</p></div><div><span class="sheet__signline"></span><p>' + esc(firmaEmisor) + '</p><p class="sheet__muted">' + esc(state.emisor.razon || 'Tecnicool') + '</p></div></div>' +
      '<p class="sheet__legal">' + esc(legal) + '</p>';
  }

  function rowMoney(label, value) {
    var txt = (value < 0 ? '−' : '') + moneyFmt.format(Math.abs(value));
    return '<div><span>' + esc(label) + '</span><span>' + txt + '</span></div>';
  }

  function renderAvisos(t) {
    var msgs = [];
    if (!(state.cliente.nombre || '').trim()) msgs.push('Falta el nombre del cliente. El documento lleva marca de borrador.');
    var sinPrecio = (state.items || []).some(function (it) {
      return (it.detalle || '').trim() && !it.bonificado && !(it.precio > 0);
    });
    var sinTexto = (state.items || []).some(function (it) {
      return !(it.detalle || '').trim() && (it.precio || it.bonificado);
    });
    if (!(state.items || []).some(function (it) { return (it.detalle || '').trim(); })) {
      msgs.push('Agrega al menos una partida.');
    } else if (sinPrecio) {
      msgs.push('Hay partidas sin precio. Márcalas sin cargo o pon el valor.');
    }
    if (sinTexto) msgs.push('Hay un precio sin descripción.');
    if (t.descuentoRecortado) msgs.push('El descuento superaba la suma y quedó limitado.');
    if (t.abonoRecortado) msgs.push('El abono superaba el saldo y quedó limitado.');
    if (state.cliente.tipo === 'empresa' && !(state.emisor.rut || '').trim()) {
      msgs.push('Falta el RUT de Tecnicool. En una cotización a empresa se lee antes que el precio.');
    }
    if ((state.cliente.rut || '').trim() && !rutValido(state.cliente.rut)) msgs.push('Revisa el RUT del cliente: el dígito no calza.');
    if ((state.emisor.rut || '').trim() && !rutValido(state.emisor.rut)) msgs.push('Revisa el RUT de Tecnicool: el dígito no calza.');

    var list = $('avisos');
    if (!msgs.length && listo(state)) {
      list.innerHTML = '<li class="is-ok">Lista para presentar.</li>';
      $('imprimir').textContent = 'Generar PDF';
      return;
    }
    list.innerHTML = msgs.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('');
    $('imprimir').textContent = listo(state) ? 'Generar PDF' : 'Generar borrador';
  }

  function renderMargen(t) {
    var box = $('margenBox');
    var conCosto = t.lines.some(function (l) { return l.costoTotal > 0; });
    if (!conCosto) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    var pct = t.neto ? Math.round((t.margen / t.neto) * 100) : 0;
    box.hidden = false;
    box.classList.toggle('is-ok', t.margen >= 0);
    box.classList.toggle('is-low', t.margen < 0);
    box.innerHTML = 'Costo interno <strong>' + moneyFmt.format(t.costo) + '</strong> · venta neta <strong>' +
      moneyFmt.format(t.neto) + '</strong> · margen <strong>' + moneyFmt.format(t.margen) + '</strong> (' + pct + '%). No sale en la cotización.';
  }

  function renderBar(t) {
    $('barAmount').textContent = moneyFmt.format(t.total);
    $('barTax').textContent = state.impuesto === 'mas' ? 'Total con IVA' : 'Total IVA incluido';
  }

  function renderSheet() {
    var t = calc(state);
    renderMast(t);
    renderBody(t);
    renderAvisos(t);
    renderMargen(t);
    renderBar(t);
    requestAnimationFrame(fitSheet);
    return t;
  }

  function field(label, control) {
    var wrap = document.createElement('label');
    wrap.className = 'field';
    var span = document.createElement('span');
    span.textContent = label;
    wrap.append(span, control);
    return wrap;
  }

  function renderItems() {
    var box = $('items');
    box.replaceChildren();
    if (!state.items.length) {
      var p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'Agrega una partida del catálogo o una libre.';
      box.appendChild(p);
      return;
    }
    state.items.forEach(function (it, index) {
      var art = document.createElement('article');
      art.className = 'item';
      art.dataset.id = it.id;

      var head = document.createElement('div');
      head.className = 'item__head';
      var n = document.createElement('span');
      n.textContent = 'Partida ' + (index + 1);
      var ops = document.createElement('div');
      ops.className = 'item__ops';
      [['up', 'Subir', false], ['down', 'Bajar', false], ['dup', 'Duplicar', false], ['del', 'Quitar', true]].forEach(function (spec) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.act = spec[0];
        b.textContent = spec[1];
        if (spec[2]) b.className = 'is-danger';
        if (spec[0] === 'up' && index === 0) b.disabled = true;
        if (spec[0] === 'down' && index === state.items.length - 1) b.disabled = true;
        ops.appendChild(b);
      });
      head.append(n, ops);

      var detalle = document.createElement('textarea');
      detalle.dataset.f = 'detalle';
      detalle.rows = 3;
      detalle.value = it.detalle;
      detalle.placeholder = 'Describe el alcance de esta partida';
      detalle.setAttribute('aria-label', 'Descripción de la partida ' + (index + 1));

      var cant = document.createElement('input');
      cant.dataset.f = 'cantidad';
      cant.inputMode = 'decimal';
      cant.value = qtyFmt.format(it.cantidad || 0);
      cant.setAttribute('aria-label', 'Cantidad');

      var un = document.createElement('select');
      un.dataset.f = 'unidad';
      un.setAttribute('aria-label', 'Unidad');
      UNIDADES.forEach(function (u) {
        var op = document.createElement('option');
        op.value = u;
        op.textContent = u;
        if (u === it.unidad) op.selected = true;
        un.appendChild(op);
      });
      if (UNIDADES.indexOf(it.unidad) === -1 && it.unidad) {
        var extra = document.createElement('option');
        extra.value = it.unidad;
        extra.textContent = it.unidad;
        extra.selected = true;
        un.appendChild(extra);
      }

      var precio = document.createElement('input');
      precio.dataset.f = 'precio';
      precio.inputMode = 'numeric';
      precio.value = formatInputMoney(it.precio);
      precio.placeholder = 'Precio';
      precio.setAttribute('aria-label', 'Precio cliente');

      var total = document.createElement('div');
      total.className = 'item__total';
      total.dataset.total = '1';
      total.textContent = it.bonificado ? 'Incluido' : moneyFmt.format(Math.round((it.cantidad || 0) * (it.precio || 0)));

      var grid = document.createElement('div');
      grid.className = 'item__grid';
      grid.append(field('Cant.', cant), field('Unidad', un), field('Precio cliente', precio), field('Total', total));

      var costo = document.createElement('input');
      costo.dataset.f = 'costo';
      costo.inputMode = 'numeric';
      costo.value = formatInputMoney(it.costo);
      costo.placeholder = 'No se imprime';
      costo.setAttribute('aria-label', 'Costo interno');

      var bon = document.createElement('label');
      bon.className = 'check';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.f = 'bonificado';
      cb.checked = !!it.bonificado;
      bon.append(cb, document.createTextNode(' Sin cargo para el cliente'));

      var costRow = document.createElement('div');
      costRow.className = 'item__cost';
      costRow.append(field('Costo interno', costo), bon);

      art.append(head, detalle, grid, costRow);
      box.appendChild(art);
    });
  }

  function findItem(id) {
    return state.items.find(function (it) { return it.id === id; });
  }

  function onItemEdit(e) {
    var el = e.target;
    var f = el.dataset.f;
    if (!f) return;
    var row = el.closest('.item');
    var item = findItem(row.dataset.id);
    if (!item) return;
    if (f === 'bonificado') item.bonificado = el.checked;
    else if (f === 'detalle' || f === 'unidad') item[f] = el.value;
    else if (f === 'cantidad') item.cantidad = parseQty(el.value);
    else item[f] = parseMoney(el.value);
    var totalEl = row.querySelector('[data-total]');
    if (totalEl) {
      totalEl.textContent = item.bonificado
        ? 'Incluido'
        : moneyFmt.format(Math.round((item.cantidad || 0) * (item.precio || 0)));
    }
    renderSheet();
    queueSave();
  }

  function onItemClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    var id = btn.closest('.item').dataset.id;
    var i = state.items.findIndex(function (it) { return it.id === id; });
    if (i < 0) return;
    var act = btn.dataset.act;
    if (act === 'del') state.items.splice(i, 1);
    if (act === 'up' && i > 0) state.items.splice(i - 1, 2, state.items[i], state.items[i - 1]);
    if (act === 'down' && i < state.items.length - 1) state.items.splice(i, 2, state.items[i + 1], state.items[i]);
    if (act === 'dup') {
      var copy = JSON.parse(JSON.stringify(state.items[i]));
      copy.id = uid();
      state.items.splice(i + 1, 0, copy);
    }
    renderItems();
    renderSheet();
    queueSave();
  }

  function addFromSlug(slug) {
    var src = CATALOGO.find(function (c) { return c.slug === slug; });
    if (!src) return;
    state.items.push({
      id: uid(),
      detalle: src.detalle,
      cantidad: 1,
      unidad: src.unidad,
      precio: src.precio,
      costo: 0,
      bonificado: false
    });
    renderItems();
    renderSheet();
    queueSave();
    var last = document.querySelector('.item:last-child');
    if (!last) return;
    var focus = src.precio ? null : last.querySelector('[data-f="precio"]');
    if (!src.detalle && last.querySelector('textarea')) focus = last.querySelector('textarea');
    if (focus) focus.focus();
  }

  function fillCatalog() {
    var sel = $('catalogo');
    var frag = document.createDocumentFragment();
    var ph = document.createElement('option');
    ph.value = '';
    ph.textContent = 'Elegir del catálogo';
    frag.appendChild(ph);
    var current = '';
    var group;
    CATALOGO.forEach(function (item) {
      if (item.grupo !== current) {
        group = document.createElement('optgroup');
        group.label = item.grupo;
        frag.appendChild(group);
        current = item.grupo;
      }
      var op = document.createElement('option');
      op.value = item.slug;
      op.textContent = item.nombre;
      group.appendChild(op);
    });
    sel.appendChild(frag);
  }

  function fillStaticFields() {
    var e = state.emisor;
    var c = state.cliente;
    $('razon').value = e.razon || '';
    $('erut').value = e.rut || '';
    $('egiro').value = e.giro || '';
    $('responsable').value = e.responsable || '';
    $('etel').value = e.telefono || '';
    $('eemail').value = e.email || '';
    $('edir').value = e.direccion || '';
    $('ecomuna').value = e.comuna || '';
    $('cnombre').value = c.nombre || '';
    $('crut').value = c.rut || '';
    $('cgiro').value = c.giro || '';
    $('ccontacto').value = c.contacto || '';
    $('ctel').value = c.telefono || '';
    $('cemail').value = c.email || '';
    $('cobra').value = c.direccion || '';
    $('ccomuna').value = c.comuna || '';
    $('numero').value = state.numero || '';
    $('fecha').value = state.fecha || '';
    $('validez').value = state.validez || 15;
    $('asunto').value = state.asunto || '';
    $('canal').checked = !!state.mostrarCanal;
    $('descuentoTipo').value = state.descuentoTipo || 'monto';
    $('descuentoValor').value = state.descuentoValor ? formatInputMoney(state.descuentoValor) : '';
    $('abono').value = state.abono ? formatInputMoney(state.abono) : '';
    $('pagoId').value = PAGOS[state.pagoId] ? state.pagoId : 'custom';
    $('pago').value = state.pago || '';
    $('plazo').value = state.plazo || '';
    $('condiciones').value = state.condiciones || '';
    $('notas').value = state.notas || '';
    $('interna').value = state.interna || '';
    if ((c.nombre || '').trim()) {
      var match = loadClientes().find(function (x) { return x.id === clienteActivo; })
        || loadClientes().find(function (x) { return clienteKey(x) === clienteKey(c); });
      clienteActivo = match ? match.id : clienteActivo;
    }
    renderClientesGuardados();
    document.querySelectorAll('input[name="tipo"]').forEach(function (r) { r.checked = r.value === c.tipo; });
    document.querySelectorAll('input[name="impuesto"]').forEach(function (r) { r.checked = r.value === state.impuesto; });
    $('editor').classList.toggle('is-empresa', c.tipo === 'empresa');
    $('labelNombreText').textContent = c.tipo === 'empresa' ? 'Razón social' : 'Nombre';
  }

  function applyTipo(tipo) {
    state.cliente.tipo = tipo;
    $('editor').classList.toggle('is-empresa', tipo === 'empresa');
    $('labelNombreText').textContent = tipo === 'empresa' ? 'Razón social' : 'Nombre';
    if (!state.impuestoTocado) {
      state.impuesto = tipo === 'empresa' ? 'mas' : 'incluido';
      document.querySelector('input[name="impuesto"][value="' + state.impuesto + '"]').checked = true;
    }
    if (!state.asuntoTocado) {
      state.asunto = tipo === 'empresa' ? 'Climatización para empresa' : 'Climatización de vivienda';
      $('asunto').value = state.asunto;
    }
  }

  function bindFields() {
    var map = [
      ['razon', 'emisor', 'razon'],
      ['erut', 'emisor', 'rut'],
      ['egiro', 'emisor', 'giro'],
      ['responsable', 'emisor', 'responsable'],
      ['etel', 'emisor', 'telefono'],
      ['eemail', 'emisor', 'email'],
      ['edir', 'emisor', 'direccion'],
      ['ecomuna', 'emisor', 'comuna'],
      ['cnombre', 'cliente', 'nombre'],
      ['crut', 'cliente', 'rut'],
      ['cgiro', 'cliente', 'giro'],
      ['ccontacto', 'cliente', 'contacto'],
      ['ctel', 'cliente', 'telefono'],
      ['cemail', 'cliente', 'email'],
      ['cobra', 'cliente', 'direccion'],
      ['ccomuna', 'cliente', 'comuna'],
      ['numero', null, 'numero'],
      ['fecha', null, 'fecha'],
      ['validez', null, 'validez'],
      ['asunto', null, 'asunto'],
      ['pago', null, 'pago'],
      ['plazo', null, 'plazo'],
      ['condiciones', null, 'condiciones'],
      ['notas', null, 'notas'],
      ['interna', null, 'interna'],
      ['descuentoValor', null, 'descuentoValor'],
      ['abono', null, 'abono']
    ];
    map.forEach(function (spec) {
      var el = $(spec[0]);
      el.addEventListener('input', function () {
        var value = el.value;
        if (spec[0] === 'validez') value = Math.max(1, Math.min(90, Number(value) || 0));
        if (spec[0] === 'abono') value = parseMoney(value);
        if (spec[0] === 'descuentoValor') {
          value = state.descuentoTipo === 'porcentaje' ? parseQty(value) : parseMoney(value);
        }
        if (spec[1]) state[spec[1]][spec[2]] = value;
        else state[spec[2]] = value;
        if (spec[0] === 'asunto') state.asuntoTocado = true;
        if (spec[0] === 'pago') {
          state.pagoTocado = true;
          state.pagoId = 'custom';
          $('pagoId').value = 'custom';
        }
        if (spec[1] === 'emisor') saveEmisor();
        renderSheet();
        queueSave();
      });
    });

    ['erut', 'crut'].forEach(function (id) {
      $(id).addEventListener('blur', function () {
        if (!this.value.trim()) return;
        var formatted = formatRut(this.value);
        this.value = formatted;
        if (id === 'erut') { state.emisor.rut = formatted; saveEmisor(); }
        else state.cliente.rut = formatted;
        renderSheet();
        queueSave();
      });
    });

    $('abono').addEventListener('blur', function () {
      var n = parseMoney(this.value);
      this.value = n ? formatInputMoney(n) : '';
    });
    $('descuentoValor').addEventListener('blur', function () {
      if (state.descuentoTipo === 'porcentaje') {
        var q = parseQty(this.value);
        this.value = q ? String(q).replace('.', ',') : '';
        return;
      }
      var n = parseMoney(this.value);
      this.value = n ? formatInputMoney(n) : '';
    });
  }

  function mensajeCorto(t) {
    var nombre = (state.cliente.nombre || '').trim();
    var saludo = nombre ? 'Hola ' + nombre + ',' : 'Hola,';
    return saludo + ' te envío la cotización ' + state.numero + ' de ' + (state.emisor.razon || 'Tecnicool') +
      ' por ' + moneyFmt.format(t.total) + (state.impuesto === 'mas' ? ' (neto + IVA)' : ' (IVA incluido)') +
      '. El PDF va adjunto. Quedo atento.';
  }

  function enviarWhatsApp() {
    var text = mensajeCorto(calc(state));
    var num = telefonoWa(state.cliente.telefono);
    if (!num) {
      copiarTexto(text).then(function () {
        status('Falta el teléfono del cliente. El mensaje quedó copiado.');
      });
      return;
    }
    window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    status('WhatsApp abierto. Adjunta el PDF en el chat.');
  }

  function mensajeCliente(t) {
    var lines = [];
    lines.push((state.emisor.razon || 'Tecnicool') + ' · Cotización ' + state.numero);
    if (state.asunto) lines.push(state.asunto);
    lines.push('');
    if (state.cliente.nombre) lines.push('Para: ' + state.cliente.nombre);
    if (state.cliente.direccion || state.cliente.comuna) {
      lines.push('Obra: ' + [state.cliente.direccion, state.cliente.comuna].filter(Boolean).join(', '));
    }
    lines.push('');
    t.lines.forEach(function (l, i) {
      if (!(l.detalle || '').trim()) return;
      lines.push((i + 1) + '. ' + l.detalle.replace(/\s+/g, ' ').trim());
      if (l.bonificado) lines.push('   Incluido');
      else lines.push('   ' + qtyFmt.format(l.cantidad) + ' ' + l.unidad + ' × ' + moneyFmt.format(l.precio) + ' = ' + moneyFmt.format(l.total));
    });
    lines.push('');
    if (t.descuento) lines.push('Descuento: ' + moneyFmt.format(t.descuento));
    if (t.abono) lines.push('Abono: ' + moneyFmt.format(t.abono));
    if (state.impuesto === 'mas') {
      lines.push('Neto: ' + moneyFmt.format(t.neto));
      lines.push('IVA 19%: ' + moneyFmt.format(t.iva));
      lines.push('Total: ' + moneyFmt.format(t.total) + ' (neto + IVA)');
    } else {
      lines.push('Total: ' + moneyFmt.format(t.total) + ' (IVA incluido)');
    }
    lines.push('');
    lines.push('Vigente hasta el ' + formatFecha(addDays(state.fecha, state.validez)) + '.');
    if (state.pago) lines.push('Pago: ' + state.pago.replace(/\s+/g, ' '));
    lines.push('');
    lines.push('Ejecución: ' + (state.emisor.razon || 'Tecnicool'));
    if (state.mostrarCanal) lines.push('Canal: Climatización Sur · climatizacionsur.cl');
    lines.push(state.emisor.telefono || '+56 9 6724 0110');
    return lines.join('\n');
  }

  function telefonoWa(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.indexOf('56') === 0 && d.length >= 11) return d;
    if (d.length === 9) return '56' + d;
    if (d.length === 8) return '569' + d;
    return '';
  }

  function copiarTexto(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return copiarFallback(text); });
    }
    return copiarFallback(text);
  }

  function copiarFallback(text) {
    return new Promise(function (resolve) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (err) { /* el estado avisa */ }
      ta.remove();
      resolve();
    });
  }

  function renderArchivo() {
    var all = loadArchivo();
    var box = $('archivoLista');
    if (!all.length) {
      box.innerHTML = '<p class="hint">Todavía no hay cotizaciones guardadas en este equipo.</p>';
      return;
    }
    box.innerHTML = all.map(function (q) {
      var t = calc(normalize(q));
      var nombre = (q.cliente && q.cliente.nombre) || 'Sin nombre';
      var abierta = q.numero === state.numero ? ' · abierta' : '';
      return '<div class="archivo__item"><p><strong>' + esc(q.numero) + '</strong> · ' + esc(nombre) +
        '<br><span class="hint">' + moneyFmt.format(t.total) + abierta + '</span></p><div class="archivo__ops">' +
        '<button type="button" data-open="' + esc(q.numero) + '">Abrir</button>' +
        '<button type="button" data-del="' + esc(q.numero) + '">Eliminar</button></div></div>';
    }).join('');
  }

  function abrirGuardada(numero) {
    var q = loadArchivo().find(function (x) { return x.numero === numero; });
    if (!q) return;
    if (tieneContenido(state) && state.numero !== numero) upsertArchivo(snapshot());
    state = normalize(q);
    saveEmisor();
    fillStaticFields();
    renderItems();
    renderSheet();
    saveDraftNow();
    $('archivo').close();
    setPresenting(false);
    status('Abierta ' + state.numero + '.');
  }

  function nueva() {
    var vacia = !tieneContenido(state);
    var numero = vacia ? state.numero : null;
    if (!vacia) upsertArchivo(snapshot());
    state = blankQuote(loadEmisor(), numero);
    clienteActivo = '';
    fillStaticFields();
    renderItems();
    renderSheet();
    saveDraftNow();
    setPresenting(false);
    status('Nueva cotización ' + state.numero + '.');
  }

  function bind() {
    $('editor').addEventListener('submit', function (e) { e.preventDefault(); });
    bindFields();
    fillCatalog();

    document.querySelectorAll('input[name="tipo"]').forEach(function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        applyTipo(r.value);
        renderSheet();
        queueSave();
      });
    });
    document.querySelectorAll('input[name="impuesto"]').forEach(function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        state.impuesto = r.value;
        state.impuestoTocado = true;
        renderSheet();
        queueSave();
      });
    });
    $('clienteGuardado').addEventListener('change', function () {
      aplicarClienteGuardado($('clienteGuardado').value);
    });
    $('canal').addEventListener('change', function () {
      state.mostrarCanal = $('canal').checked;
      renderSheet();
      queueSave();
    });
    $('descuentoTipo').addEventListener('change', function () {
      state.descuentoTipo = $('descuentoTipo').value;
      renderSheet();
      queueSave();
    });
    $('pagoId').addEventListener('change', function () {
      var id = $('pagoId').value;
      state.pagoId = id;
      if (PAGOS[id]) {
        state.pago = PAGOS[id];
        $('pago').value = state.pago;
        state.pagoTocado = true;
      }
      renderSheet();
      queueSave();
    });
    $('restaurar').addEventListener('click', function () {
      state.condiciones = CONDICIONES_DEFAULT;
      $('condiciones').value = CONDICIONES_DEFAULT;
      renderSheet();
      queueSave();
      status('Alcance estándar restaurado.');
    });

    $('items').addEventListener('input', onItemEdit);
    $('items').addEventListener('change', onItemEdit);
    $('items').addEventListener('click', onItemClick);
    $('items').addEventListener('focusout', function (e) {
      var f = e.target.dataset && e.target.dataset.f;
      if (f === 'precio' || f === 'costo') {
        var n = parseMoney(e.target.value);
        e.target.value = n ? formatInputMoney(n) : '';
      }
      if (f === 'cantidad') {
        var q = parseQty(e.target.value);
        e.target.value = q ? qtyFmt.format(q) : '';
      }
    });

    $('addPartida').addEventListener('click', function () {
      if (!$('catalogo').value) return;
      addFromSlug($('catalogo').value);
    });
    document.querySelectorAll('[data-quick]').forEach(function (b) {
      b.addEventListener('click', function () { addFromSlug(b.dataset.quick); });
    });

    $('nueva').addEventListener('click', nueva);
    $('guardar').addEventListener('click', function () {
      saveDraftNow();
      saveEmisor();
      if (!tieneContenido(state)) {
        status('Nada que archivar todavía. El borrador sigue en este navegador.');
        return;
      }
      upsertArchivo(snapshot());
      status('Guardada ' + state.numero + ' en este equipo.');
    });
    $('guardadas').addEventListener('click', function () {
      renderArchivo();
      $('archivo').showModal();
    });
    $('cerrarArchivo').addEventListener('click', function () { $('archivo').close(); });
    $('archivoLista').addEventListener('click', function (e) {
      var open = e.target.closest('[data-open]');
      var del = e.target.closest('[data-del]');
      if (open) abrirGuardada(open.dataset.open);
      if (del) {
        var numero = del.dataset.del;
        if (!window.confirm('¿Eliminar ' + numero + ' de este equipo?')) return;
        var all = loadArchivo().filter(function (x) { return x.numero !== numero; });
        localStorage.setItem(KEYS.archivo, JSON.stringify(all));
        renderArchivo();
        status(numero + ' eliminada del archivo.');
      }
    });

    $('copiar').addEventListener('click', function () {
      var text = mensajeCliente(calc(state));
      copiarTexto(text).then(function () { status('Texto copiado.'); });
    });
    $('wa').addEventListener('click', enviarWhatsApp);
    $('waAfter').addEventListener('click', enviarWhatsApp);
    $('mas').addEventListener('click', function (e) {
      if (e.target.closest('button')) $('mas').open = false;
    });
    document.addEventListener('click', function (e) {
      if (!$('mas').open) return;
      if (!e.target.closest('#mas')) $('mas').open = false;
    });
    $('imprimir').addEventListener('click', function () {
      if (tieneContenido(state)) upsertArchivo(snapshot());
      saveDraftNow();
      setPresenting(false);
      requestAnimationFrame(function () { window.print(); });
    });
    window.addEventListener('afterprint', function () {
      $('sendbar').hidden = false;
      status('PDF generado. Envíalo por WhatsApp y adjúntalo en el chat.');
    });
    $('presentar').addEventListener('click', function () {
      setPresenting(!document.body.classList.contains('is-presenting'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('is-presenting') && !$('archivo').open) {
        setPresenting(false);
      }
    });
    window.addEventListener('resize', fitSheet);
    window.addEventListener('pagehide', saveDraftNow);
    document.querySelectorAll('.sheet img').forEach(function (img) {
      img.addEventListener('load', fitSheet);
    });
  }

  var started = false;

  function unlocked() {
    try { return sessionStorage.getItem(KEYS.acceso) === '1'; } catch (err) { return false; }
  }

  function setUnlocked(on) {
    try {
      if (on) sessionStorage.setItem(KEYS.acceso, '1');
      else sessionStorage.removeItem(KEYS.acceso);
    } catch (err) { /* el bloqueo sigue en esta carga */ }
  }

  function lock() {
    setUnlocked(false);
    document.body.classList.add('is-locked');
    document.body.classList.remove('is-presenting');
    if ($('archivo').open) $('archivo').close();
    $('clave').value = '';
    $('gateError').hidden = true;
    $('clave').focus();
  }

  function unlock() {
    setUnlocked(true);
    document.body.classList.remove('is-locked');
    if (!started) {
      started = true;
      init();
    } else {
      requestAnimationFrame(fitSheet);
    }
  }

  function bindGate() {
    $('gateForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if ($('clave').value.trim() === CLAVE) {
        $('gateError').hidden = true;
        $('clave').value = '';
        unlock();
        return;
      }
      $('gateError').hidden = false;
      $('clave').select();
    });
    $('bloquear').addEventListener('click', lock);
  }

  function init() {
    var draft = loadJSON(KEYS.draft);
    state = draft ? normalize(draft) : blankQuote(loadEmisor());
    try { clienteActivo = localStorage.getItem(KEYS.clienteActivo) || ''; } catch (err) { clienteActivo = ''; }
    $('boxEmisor').open = false;
    bind();
    fillStaticFields();
    renderItems();
    renderSheet();
    saveDraftNow();
  }

  bindGate();
  if (unlocked()) unlock();
  else $('clave').focus();
})();
