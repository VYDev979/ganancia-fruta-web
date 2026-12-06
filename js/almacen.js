'use strict';

const CLAVE_DATOS = 'ganancia-fruta:datos';

class Almacen {
    constructor() {
        this.bloqueado = false;
        this.motivo = '';
        this.datos = this.leer();
    }

    vacio() {
        return { version: 1, siguienteId: 1, viajes: [] };
    }

    leer() {
        try {
            const texto = localStorage.getItem(CLAVE_DATOS);
            if (texto === null) return this.vacio();

            const datos = JSON.parse(texto);
            if (!datos || !Array.isArray(datos.viajes) || !Number.isInteger(datos.siguienteId)) {
                throw new Error('formato inesperado');
            }
            return datos;
        } catch (err) {
            this.bloqueado = true;   // no se guarda encima de datos que no se pudieron leer
            this.motivo = err.message;
            return this.vacio();
        }
    }

    guardar() {
        if (this.bloqueado) {
            throw new Error('No se pueden guardar cambios porque los datos guardados no se pudieron leer. Restaura un respaldo en la sección Respaldo.');
        }
        try {
            localStorage.setItem(CLAVE_DATOS, JSON.stringify(this.datos));
        } catch (err) {
            throw new Error('No se pudo guardar en este navegador (¿modo privado o sin espacio?).');
        }
    }

    // Aplica un cambio y lo guarda; si algo falla, deja los datos como estaban
    cambiar(accion) {
        const copia = JSON.stringify(this.datos);
        try {
            accion();
            this.guardar();
        } catch (err) {
            this.datos = JSON.parse(copia);
            throw err;
        }
    }

    crudo(viajeId) {
        const viaje = this.datos.viajes.find(function (v) { return v.id === viajeId; });
        if (!viaje) throw new Error('El viaje ya no existe');
        return viaje;
    }

    // ---------- Viajes ----------

    // Del más reciente al más antiguo
    listarViajes() {
        return this.datos.viajes
            .map(function (o) { return Viaje.desdeObjeto(o); })
            .sort(function (a, b) { return b.fecha.localeCompare(a.fecha) || b.id - a.id; });
    }

    buscar(id) {
        const objeto = this.datos.viajes.find(function (v) { return v.id === id; });
        return objeto ? Viaje.desdeObjeto(objeto) : null;
    }

    // Crea el viaje (id null) o reemplaza uno existente
    guardarViaje(viaje) {
        if (viaje.lineas.length === 0) {
            throw new Error('Agrega al menos una fruta al viaje');
        }

        this.cambiar(() => {
            const objeto = JSON.parse(JSON.stringify(viaje));

            if (viaje.id === null) {
                objeto.id = this.datos.siguienteId++;
                objeto.gastos = [];
                this.datos.viajes.push(objeto);
            } else {
                const posicion = this.datos.viajes.findIndex(function (v) { return v.id === viaje.id; });
                if (posicion < 0) throw new Error('El viaje ya no existe');
                this.datos.viajes[posicion] = objeto;
            }
        });
    }

    eliminarViaje(id) {
        this.cambiar(() => {
            this.datos.viajes = this.datos.viajes.filter(function (v) { return v.id !== id; });
        });
    }

    // ---------- Gastos ----------

    agregarGasto(viajeId, gasto) {
        this.cambiar(() => {
            this.crudo(viajeId).gastos.push({
                id: this.datos.siguienteId++,
                descripcion: gasto.descripcion,
                monto: gasto.monto
            });
        });
    }

    editarGasto(viajeId, gastoId, { descripcion, monto }) {
        this.cambiar(() => {
            const nuevo = new Gasto({ id: gastoId, descripcion: descripcion, monto: monto });
            const gasto = this.crudo(viajeId).gastos.find(function (g) { return g.id === gastoId; });
            if (!gasto) throw new Error('El gasto ya no existe');

            gasto.descripcion = nuevo.descripcion;
            gasto.monto = nuevo.monto;
        });
    }

    eliminarGasto(viajeId, gastoId) {
        this.cambiar(() => {
            const viaje = this.crudo(viajeId);
            viaje.gastos = viaje.gastos.filter(function (g) { return g.id !== gastoId; });
        });
    }

    // ---------- Respaldo ----------

    exportar() {
        return JSON.stringify(
            Object.assign({ app: 'ganancia-fruta', exportado: new Date().toISOString() }, this.datos),
            null, 2
        );
    }

    // Revisa un archivo de respaldo y lo deja listo para usar (lanza un error si no sirve)
    static analizarRespaldo(texto) {
        let crudo;
        try {
            crudo = JSON.parse(texto);
        } catch (err) {
            throw new Error('El archivo no es un respaldo válido');
        }
        if (!crudo || !Array.isArray(crudo.viajes)) {
            throw new Error('El archivo no parece un respaldo de Ganancia de fruta');
        }

        let siguiente = 1;
        const viajes = crudo.viajes.map(function (o, i) {
            try {
                const viaje = Viaje.desdeObjeto(o);
                if (viaje.lineas.length === 0) throw new Error('no tiene frutas');

                const limpio = JSON.parse(JSON.stringify(viaje));
                limpio.id = siguiente++;
                limpio.gastos = limpio.gastos.map(function (g) {
                    return { id: siguiente++, descripcion: g.descripcion, monto: g.monto };
                });
                return limpio;
            } catch (err) {
                throw new Error('Viaje ' + (i + 1) + ' del archivo: ' + err.message);
            }
        });

        return { version: 1, siguienteId: siguiente, viajes: viajes };
    }

    reemplazar(datos) {
        this.cambiar(() => {
            this.datos = datos;
            this.bloqueado = false;
        });
    }
}