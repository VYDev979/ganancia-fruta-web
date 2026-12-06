'use strict';

// Una fruta dentro de un viaje
class LineaFruta {
    constructor({ fruta, cantidad, kilos = 0, inversion, precioVenta, unidadVenta = 'unidad' }) {
        fruta       = String(fruta === undefined || fruta === null ? '' : fruta).trim();
        cantidad    = Number(cantidad);
        kilos       = Number(kilos || 0);
        inversion   = Number(inversion);
        precioVenta = Number(precioVenta);

        if (fruta === '') {
            throw new Error('La fruta es obligatoria');
        }
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            throw new Error('La cantidad debe ser un número entero mayor a 0');
        }
        if (!(kilos >= 0)) {
            throw new Error('Los kilos no pueden ser negativos');
        }
        if (!(inversion >= 0)) {
            throw new Error('La inversión no puede ser negativa');
        }
        if (!(precioVenta >= 0)) {
            throw new Error('El precio de venta no puede ser negativo');
        }
        if (unidadVenta !== 'unidad' && unidadVenta !== 'kilo') {
            throw new Error('La unidad de venta debe ser "unidad" o "kilo"');
        }
        if (unidadVenta === 'kilo' && kilos <= 0) {
            throw new Error('Indica los kilos para vender por kilo');
        }

        this.fruta       = fruta;
        this.cantidad    = cantidad;
        this.kilos       = kilos;
        this.inversion   = inversion;
        this.precioVenta = precioVenta;
        this.unidadVenta = unidadVenta;
    }

    // Convierte las filas del formulario en objetos LineaFruta.
    // Ignora las filas vacías y numera los errores: "Fruta 2: ..."
    static desdeFormulario(filas) {
        const lineas = [];
        let numeroFila = 0;

        filas.forEach(function (fila) {
            if (LineaFruta.filaVacia(fila)) return;
            numeroFila++;

            try {
                lineas.push(new LineaFruta(fila));
            } catch (err) {
                throw new Error('Fruta ' + numeroFila + ': ' + err.message);
            }
        });
        return lineas;
    }

    static filaVacia(fila) {
        return ['fruta', 'cantidad', 'kilos', 'inversion', 'precioVenta'].every(function (campo) {
            return String(fila[campo] === undefined || fila[campo] === null ? '' : fila[campo]).trim() === '';
        });
    }
}

// Un gasto del viaje (flete, bolsas, etc.)
class Gasto {
    constructor({ id = null, descripcion, monto }) {
        descripcion = String(descripcion === undefined || descripcion === null ? '' : descripcion).trim();
        monto = Number(monto);

        if (descripcion === '') {
            throw new Error('La descripción del gasto es obligatoria');
        }
        if (!(monto > 0)) {
            throw new Error('El monto debe ser mayor a 0');
        }

        this.id          = id;
        this.descripcion = descripcion;
        this.monto       = monto;
    }
}

// Un viaje: una fecha, una o varias frutas y sus gastos
class Viaje {
    constructor({ id = null, fecha, lineas = [], gastos = [] }) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha))) {
            throw new Error('La fecha no es válida');
        }
        this.id     = id;
        this.fecha  = fecha;
        this.lineas = lineas;
        this.gastos = gastos;
    }

    get cantidadTotal() {
        return suma(this.lineas, function (l) { return l.cantidad; });
    }

    get kilosTotal() {
        return suma(this.lineas, function (l) { return l.kilos; });
    }

    // "Manzana, Pera" (sin repetir)
    get nombresFrutas() {
        const vistos = new Map();
        this.lineas.forEach(function (l) {
            const clave = l.fruta.toLowerCase();
            if (!vistos.has(clave)) vistos.set(clave, l.fruta);
        });
        return Array.from(vistos.values()).join(', ');
    }

    // Reconstruye un Viaje a partir de los datos guardados
    static desdeObjeto(o) {
        return new Viaje({
            id:     o.id,
            fecha:  o.fecha,
            lineas: (o.lineas || []).map(function (l) { return new LineaFruta(l); }),
            gastos: (o.gastos || []).map(function (g) { return new Gasto(g); })
        });
    }
}