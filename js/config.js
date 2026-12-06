'use strict';

// ---------- Ajustes ----------
const MONEDA = 'S/';
const UNIDAD = 'tacho';
const UNIDAD_PLURAL = 'tachos';

// ---------- Utilidades ----------

// Escapa texto para mostrarlo seguro en HTML
function e(texto) {
    return String(texto).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}

function redondear(n, decimales) {
    const factor = Math.pow(10, decimales === undefined ? 2 : decimales);
    const r = Math.sign(n) * Math.round(Math.abs(n) * factor) / factor;
    return r === 0 ? 0 : r;
}

// 1250 -> "1,250.00"
function numero(n) {
    return redondear(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 1250 -> "S/ 1,250.00"
function dinero(n) {
    return MONEDA + ' ' + numero(n);
}

function claseGanancia(n) {
    return n >= 0 ? 'ganancia' : 'perdida';
}

// 'unidad' se muestra como "tacho"; 'kilo' se queda como "kilo"
function nombreUnidad(u) {
    return u === 'kilo' ? 'kilo' : UNIDAD;
}

function suma(lista, fn) {
    return lista.reduce(function (total, x) { return total + fn(x); }, 0);
}