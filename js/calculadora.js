'use strict';

class CalculadoraGanancia {
    constructor(viaje) {
        this.viaje = viaje;
    }

    // Lo que pagaste por toda la fruta del viaje (la escribes tú)
    inversion() {
        return suma(this.viaje.lineas, function (l) { return l.inversion; });
    }

    // Suma de todos los gastos del viaje (flete, bolsas, etc.)
    totalGastos() {
        return suma(this.viaje.gastos, function (g) { return g.monto; });
    }

    costoTotal() {
        return this.inversion() + this.totalGastos();
    }

    // Sobre qué se multiplica el precio de venta: kilos o tachos
    baseVenta(linea) {
        return linea.unidadVenta === 'kilo' ? linea.kilos : linea.cantidad;
    }

    ingresoLinea(linea) {
        return this.baseVenta(linea) * linea.precioVenta;
    }

    ingreso() {
        return suma(this.viaje.lineas, (l) => this.ingresoLinea(l));
    }

    ganancia() {
        return this.ingreso() - this.costoTotal();
    }

    margen() {
        const ingreso = this.ingreso();
        return ingreso === 0 ? 0 : (this.ganancia() / ingreso) * 100;
    }

    // Resultado de cada fruta (sin redondear).
    // Los gastos del viaje se reparten entre las frutas según sus tachos.
    detalleLineas() {
        const totalCantidad = this.viaje.cantidadTotal;
        const totalGastos   = this.totalGastos();

        return this.viaje.lineas.map((l) => {
            const gastos   = totalCantidad > 0 ? totalGastos * l.cantidad / totalCantidad : 0;
            const ingreso  = this.ingresoLinea(l);
            const costo    = l.inversion + gastos;
            const ganancia = ingreso - costo;
            const base     = this.baseVenta(l);

            return {
                fruta:           l.fruta,
                cantidad:        l.cantidad,
                kilos:           l.kilos,
                inversion:       l.inversion,
                gastos:          gastos,
                ingreso:         ingreso,
                ganancia:        ganancia,
                margen:          ingreso > 0 ? (ganancia / ingreso) * 100 : 0,
                precioVenta:     l.precioVenta,
                unidadVenta:     l.unidadVenta,
                // Precio mínimo por tacho o por kilo para no perder
                puntoEquilibrio: base > 0 ? costo / base : 0
            };
        });
    }

    // Todo junto y redondeado, listo para mostrar
    resumen() {
        const campos = ['kilos', 'inversion', 'gastos', 'ingreso', 'ganancia', 'margen', 'puntoEquilibrio'];

        const lineas = this.detalleLineas().map(function (fila) {
            const copia = Object.assign({}, fila);
            campos.forEach(function (c) { copia[c] = redondear(copia[c]); });
            return copia;
        });

        return {
            inversion:  redondear(this.inversion()),
            totalGastos: redondear(this.totalGastos()),
            costoTotal: redondear(this.costoTotal()),
            ingreso:    redondear(this.ingreso()),
            ganancia:   redondear(this.ganancia()),
            margen:     redondear(this.margen()),
            lineas:     lineas
        };
    }
}

// ---------------------------------------------------------------

const NOMBRES_MESES = {
    '01': 'Enero', '02': 'Febrero', '03': 'Marzo', '04': 'Abril',
    '05': 'Mayo', '06': 'Junio', '07': 'Julio', '08': 'Agosto',
    '09': 'Setiembre', '10': 'Octubre', '11': 'Noviembre', '12': 'Diciembre'
};

class ReporteGanancia {
    constructor(viajes) {
        this.viajes = viajes;
    }

    // Suma de todos los viajes
    totales() {
        const grupo = this.nuevoGrupo('Total');
        this.viajes.forEach((v) => this.acumularViaje(grupo, v));
        return this.cerrar(grupo);
    }

    // Una fila por fruta (de todos los viajes), de la que más ganó a la que menos
    porFruta() {
        const grupos = new Map();

        this.viajes.forEach((viaje) => {
            const contadas = new Set();

            new CalculadoraGanancia(viaje).detalleLineas().forEach((fila) => {
                // "Manzana" y "manzana" cuentan como la misma fruta
                const clave = fila.fruta.toLowerCase();
                if (!grupos.has(clave)) grupos.set(clave, this.nuevoGrupo(fila.fruta));
                const grupo = grupos.get(clave);

                // Una fruta cuenta una sola vez por viaje
                if (!contadas.has(clave)) {
                    grupo.viajes++;
                    contadas.add(clave);
                }

                grupo.cantidad  += fila.cantidad;
                grupo.inversion += fila.inversion;
                grupo.gastos    += fila.gastos;
                grupo.ingreso   += fila.ingreso;
            });
        });

        return Array.from(grupos.values())
            .map((g) => this.cerrar(g))
            .sort((a, b) => b.ganancia - a.ganancia);
    }

    // Una fila por mes, del más reciente al más antiguo
    porMes() {
        const grupos = new Map();

        this.viajes.forEach((viaje) => {
            const clave = viaje.fecha.slice(0, 7);   // AAAA-MM
            if (!grupos.has(clave)) grupos.set(clave, this.nuevoGrupo(this.nombreMes(clave)));
            this.acumularViaje(grupos.get(clave), viaje);
        });

        return Array.from(grupos.keys()).sort().reverse()
            .map((clave) => this.cerrar(grupos.get(clave)));
    }

    nuevoGrupo(etiqueta) {
        return { etiqueta: etiqueta, viajes: 0, cantidad: 0, inversion: 0, gastos: 0, ingreso: 0 };
    }

    acumularViaje(grupo, viaje) {
        const calc = new CalculadoraGanancia(viaje);

        grupo.viajes++;
        grupo.cantidad  += viaje.cantidadTotal;
        grupo.inversion += calc.inversion();
        grupo.gastos    += calc.totalGastos();
        grupo.ingreso   += calc.ingreso();
    }

    // Calcula ganancia y margen, y redondea a 2 decimales
    cerrar(g) {
        const ganancia = g.ingreso - g.inversion - g.gastos;
        const margen   = g.ingreso > 0 ? (ganancia / g.ingreso) * 100 : 0;

        return {
            etiqueta:  g.etiqueta,
            viajes:    g.viajes,
            cantidad:  g.cantidad,
            inversion: redondear(g.inversion),
            gastos:    redondear(g.gastos),
            ingreso:   redondear(g.ingreso),
            ganancia:  redondear(ganancia),
            margen:    redondear(margen)
        };
    }

    nombreMes(clave) {
        const partes = /^(\d{4})-(\d{2})$/.exec(clave);
        if (!partes || !NOMBRES_MESES[partes[2]]) return clave;
        return NOMBRES_MESES[partes[2]] + ' ' + partes[1];
    }
}