(function () {
    'use strict';

    const almacen   = new Almacen();
    const contenido = document.getElementById('contenido');
    const dialogo   = document.getElementById('dialogo-confirmar');
    const CLAVE_RESPALDO = 'ganancia-fruta:ultimo-respaldo';

    let temporizadorAviso = null;
    let filtroReporte = { desde: '', hasta: '' };

    // ---------- Utilidades ----------

    // Fecha de hoy según el dispositivo (AAAA-MM-DD)
    function hoy() {
        const d = new Date();
        return d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
    }

    function diasDesde(fechaIso) {
        return Math.floor((new Date(hoy()) - new Date(fechaIso)) / 86400000);
    }

    function leerUltimoRespaldo() {
        try { return localStorage.getItem(CLAVE_RESPALDO); } catch (err) { return null; }
    }

    function marcarRespaldo() {
        try { localStorage.setItem(CLAVE_RESPALDO, hoy()); } catch (err) { /* sin importancia */ }
    }

    // Aviso flotante abajo de la pantalla
    function aviso(mensaje, tipo) {
        let caja = document.getElementById('aviso');
        if (!caja) {
            caja = document.createElement('div');
            caja.id = 'aviso';
            caja.setAttribute('role', 'status');
            document.body.appendChild(caja);
        }
        caja.textContent = mensaje;
        caja.className = 'aviso ' + (tipo === 'error' ? 'aviso-error' : 'aviso-ok') + ' visible';

        clearTimeout(temporizadorAviso);
        temporizadorAviso = setTimeout(function () {
            caja.classList.remove('visible');
        }, tipo === 'error' ? 5000 : 2500);
    }

    // Cuadro de confirmación; devuelve una promesa con true/false
    function confirmar(titulo, mensaje, textoBoton) {
        return new Promise(function (resolver) {
            const aceptar  = document.getElementById('dialogo-aceptar');
            const cancelar = document.getElementById('dialogo-cancelar');

            document.getElementById('dialogo-titulo').textContent = titulo;
            document.getElementById('dialogo-texto').textContent = mensaje;
            aceptar.textContent = textoBoton || 'Sí, eliminar';

            function terminar(respuesta) {
                aceptar.onclick = null;
                cancelar.onclick = null;
                dialogo.onclose = null;
                dialogo.onclick = null;
                if (dialogo.open) dialogo.close();
                resolver(respuesta);
            }

            aceptar.onclick  = function () { terminar(true); };
            cancelar.onclick = function () { terminar(false); };
            dialogo.onclose  = function () { terminar(false); };   // tecla Esc
            dialogo.onclick  = function (ev) { if (ev.target === dialogo) terminar(false); };

            dialogo.showModal();
        });
    }

    function descargar(nombre, texto) {
        const blob = new Blob([texto], { type: 'application/json' });
        const url  = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombre;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    // ---------- Filas de frutas (formulario) ----------

    function filaLinea(l) {
        const unidad = l ? l.unidadVenta : 'unidad';
        return `
            <div class="linea-fruta">
                <div class="campo">
                    <label>Fruta</label>
                    <input type="text" name="fruta" value="${l ? e(l.fruta) : ''}" placeholder="Ej: Manzana" required>
                </div>
                <div class="campo">
                    <label>Cantidad de ${UNIDAD_PLURAL}</label>
                    <input type="number" name="cantidad" value="${l ? l.cantidad : ''}" placeholder="Ej: 30" min="1" step="1" required>
                </div>
                <div class="campo">
                    <label>Kilos totales</label>
                    <input type="number" name="kilos" value="${l && l.kilos > 0 ? l.kilos : ''}" placeholder="Ej: 105" step="0.01" min="0">
                </div>
                <div class="campo">
                    <label>Inversión (lo que pagaste)</label>
                    <input type="number" name="inversion" value="${l ? l.inversion : ''}" placeholder="0.00" step="0.01" min="0" required>
                </div>
                <div class="campo">
                    <label>Precio de venta</label>
                    <div class="doble">
                        <input type="number" name="precioVenta" value="${l ? l.precioVenta : ''}" placeholder="0.00" step="0.01" min="0" required>
                        <select name="unidadVenta">
                            <option value="unidad" ${unidad === 'unidad' ? 'selected' : ''}>por ${UNIDAD}</option>
                            <option value="kilo" ${unidad === 'kilo' ? 'selected' : ''}>por kilo</option>
                        </select>
                    </div>
                </div>
                <div class="campo">
                    <button type="button" class="btn btn-peligro btn-chico" data-accion="quitar-linea">Quitar</button>
                </div>
            </div>`;
    }

    // Lee las filas de frutas de un contenedor
    function leerFilas(contenedor) {
        return Array.from(contenedor.querySelectorAll('.linea-fruta')).map(function (fila) {
            const valor = function (nombre) { return fila.querySelector('[name="' + nombre + '"]').value; };
            return {
                fruta:       valor('fruta'),
                cantidad:    valor('cantidad'),
                kilos:       valor('kilos'),
                inversion:   valor('inversion'),
                precioVenta: valor('precioVenta'),
                unidadVenta: valor('unidadVenta')
            };
        });
    }

    // Si queda una sola fruta, no se puede quitar
    function actualizarQuitar(contenedor) {
        const filas = contenedor.querySelectorAll('.linea-fruta');
        filas.forEach(function (fila) {
            fila.querySelector('[data-accion="quitar-linea"]').disabled = filas.length <= 1;
        });
    }

    function actualizarQuitarEn(raiz) {
        raiz.querySelectorAll('[data-lineas]').forEach(actualizarQuitar);
    }

    // ---------- Vista: Inicio ----------

    function recordatorioRespaldo() {
        const ultimo = leerUltimoRespaldo();
        const dias = ultimo ? diasDesde(ultimo) : null;
        if (ultimo && dias < 7) return '';

        const texto = ultimo
            ? 'Hace ' + dias + ' días que no descargas un respaldo.'
            : 'Todavía no has descargado ningún respaldo.';
        return `<div class="recordatorio">${texto} Tus datos están solo en este dispositivo.
                <a href="#respaldo">Descargar respaldo</a></div>`;
    }

    function vistaInicio() {
        const viajes  = almacen.listarViajes();
        const reporte = new ReporteGanancia(viajes);
        const totales = reporte.totales();

        let html = `
            <section class="hero">
                <h1>Controla la ganancia de tus frutas</h1>
                <p>Registra cada viaje, anota sus gastos y mira cuánto ganas realmente.</p>
                <div class="acciones">
                    <a class="btn btn-claro" href="#viajes">+ Registrar viaje</a>
                    <a class="btn btn-borde" href="#reporte">Ver reporte</a>
                </div>
            </section>`;

        if (totales.viajes === 0) {
            contenido.innerHTML = html + `
                <div class="panel vacio">
                    <h3>Todavía no hay viajes</h3>
                    <p>Registra el primero para ver aquí tu resumen y tu gráfico.</p>
                    <a class="btn" href="#viajes">Registrar mi primer viaje</a>
                </div>`;
            return;
        }

        const mejor      = reporte.porFruta()[0] || null;
        const mesActual  = hoy().slice(0, 7);
        const totalesMes = new ReporteGanancia(
            viajes.filter(function (v) { return v.fecha.slice(0, 7) === mesActual; })
        ).totales();
        const meses  = reporte.porMes().slice(0, 6).reverse();
        const maxMes = Math.max(0, ...meses.map(function (m) { return Math.abs(m.ganancia); }));
        const ultimos = viajes.slice(0, 5);

        html += recordatorioRespaldo();

        html += `
            <section class="tarjetas">
                <div class="stat ${totales.ganancia < 0 ? 'negativo' : ''}">
                    <div class="etiqueta">${totales.ganancia >= 0 ? 'Ganancia total' : 'Pérdida total'}</div>
                    <div class="valor ${claseGanancia(totales.ganancia)}">${dinero(totales.ganancia)}</div>
                    <div class="detalle">Margen de ${numero(totales.margen)}%</div>
                </div>
                <div class="stat ${totalesMes.ganancia < 0 ? 'negativo' : ''}">
                    <div class="etiqueta">Este mes</div>
                    ${totalesMes.viajes === 0
                        ? '<div class="valor">—</div><div class="detalle">Sin viajes este mes</div>'
                        : `<div class="valor ${claseGanancia(totalesMes.ganancia)}">${dinero(totalesMes.ganancia)}</div>
                           <div class="detalle">${totalesMes.viajes} viaje(s)</div>`}
                </div>
                <div class="stat">
                    <div class="etiqueta">Viajes registrados</div>
                    <div class="valor">${totales.viajes}</div>
                    <div class="detalle">${totales.cantidad} ${UNIDAD_PLURAL} en total</div>
                </div>
                ${mejor ? `
                <div class="stat">
                    <div class="etiqueta">Fruta que más deja</div>
                    <div class="valor">${e(mejor.etiqueta)}</div>
                    <div class="detalle">Ganancia: ${dinero(mejor.ganancia)}</div>
                </div>` : ''}
            </section>

            <section class="panel">
                <div class="panel-cab"><h2>Ganancia por mes</h2></div>
                <div class="barras">
                    ${meses.map(function (m) {
                        const ancho = maxMes > 0 ? Math.max(3, Math.round(Math.abs(m.ganancia) / maxMes * 100)) : 3;
                        return `
                        <div class="barra-fila">
                            <div class="barra-etiqueta">${e(m.etiqueta)}</div>
                            <div class="barra-pista">
                                <div class="barra-relleno ${m.ganancia < 0 ? 'negativa' : ''}" style="width: ${ancho}%"></div>
                            </div>
                            <div class="barra-valor ${claseGanancia(m.ganancia)}">${dinero(m.ganancia)}</div>
                        </div>`;
                    }).join('')}
                </div>
            </section>

            <section class="panel">
                <div class="panel-cab">
                    <h2>Últimos viajes</h2>
                    <a href="#viajes">Ver todos &rarr;</a>
                </div>
                <div class="tabla-wrap">
                    <table>
                        <tr>
                            <th>Fecha</th><th>Frutas</th>
                            <th>${UNIDAD_PLURAL.charAt(0).toUpperCase() + UNIDAD_PLURAL.slice(1)}</th>
                            <th>Ingreso</th><th>Ganancia</th>
                        </tr>
                        ${ultimos.map(function (v) {
                            const r = new CalculadoraGanancia(v).resumen();
                            return `
                            <tr>
                                <td>${e(v.fecha)}</td>
                                <td>${e(v.nombresFrutas)}</td>
                                <td>${v.cantidadTotal}</td>
                                <td>${dinero(r.ingreso)}</td>
                                <td class="${claseGanancia(r.ganancia)}">${dinero(r.ganancia)}</td>
                            </tr>`;
                        }).join('')}
                    </table>
                </div>
            </section>`;

        contenido.innerHTML = html;
    }

    // ---------- Vista: Viajes ----------

    function tarjetaViaje(v) {
        const r = new CalculadoraGanancia(v).resumen();

        const filas = r.lineas.map(function (f) {
            return `
                <tr>
                    <td>${e(f.fruta)}</td>
                    <td>${f.cantidad}</td>
                    <td>${f.kilos > 0 ? numero(f.kilos) : '—'}</td>
                    <td>${dinero(f.inversion)}</td>
                    <td>${dinero(f.precioVenta)} / ${e(nombreUnidad(f.unidadVenta))}</td>
                    <td>${dinero(f.ingreso)}</td>
                    <td class="${claseGanancia(f.ganancia)}">${dinero(f.ganancia)}</td>
                    <td>${dinero(f.puntoEquilibrio)} / ${e(nombreUnidad(f.unidadVenta))}</td>
                </tr>`;
        }).join('');

        const gastos = v.gastos.length === 0
            ? '<p class="nota">Sin gastos todavía.</p>'
            : `<ul class="gastos">${v.gastos.map(function (g) {
                return `
                <li class="gasto">
                    <span>${e(g.descripcion)}: <strong>${dinero(g.monto)}</strong></span>
                    <div class="gasto-acciones">
                        <details>
                            <summary>Editar</summary>
                            <form class="fila-form" data-form="editar-gasto" data-id="${v.id}" data-gasto="${g.id}">
                                <input type="text" name="descripcion" value="${e(g.descripcion)}" required>
                                <input type="number" name="monto" value="${g.monto}" step="0.01" min="0.01" required>
                                <button type="submit" class="btn btn-chico">Guardar</button>
                            </form>
                        </details>
                        <button type="button" class="btn btn-peligro btn-chico"
                                data-accion="eliminar-gasto" data-id="${v.id}" data-gasto="${g.id}">Eliminar</button>
                    </div>
                </li>`;
            }).join('')}</ul>`;

        return `
        <article class="viaje" id="viaje-${v.id}">
            <div class="viaje-cab">
                <div>
                    <h3>#${v.id} · ${e(v.nombresFrutas)}</h3>
                    <small>${e(v.fecha)}</small>
                </div>
                <span class="insignia ${claseGanancia(r.ganancia)}">
                    ${r.ganancia >= 0 ? 'Ganancia' : 'Pérdida'}: ${dinero(r.ganancia)} (${numero(r.margen)}%)
                </span>
            </div>

            <div class="viaje-cuerpo">
                <div class="datos">
                    <div class="dato"><span>${UNIDAD_PLURAL.charAt(0).toUpperCase() + UNIDAD_PLURAL.slice(1)}</span><strong>${v.cantidadTotal}</strong></div>
                    ${v.kilosTotal > 0 ? `<div class="dato"><span>Kilos</span><strong>${numero(v.kilosTotal)} kg</strong></div>` : ''}
                    <div class="dato"><span>Inversión</span><strong>${dinero(r.inversion)}</strong></div>
                    <div class="dato"><span>Gastos</span><strong>${dinero(r.totalGastos)}</strong></div>
                    <div class="dato"><span>Ingreso</span><strong>${dinero(r.ingreso)}</strong></div>
                </div>

                <div class="tabla-wrap">
                    <table>
                        <tr>
                            <th>Fruta</th><th>${UNIDAD_PLURAL.charAt(0).toUpperCase() + UNIDAD_PLURAL.slice(1)}</th><th>Kilos</th>
                            <th>Inversión</th><th>Venta</th><th>Ingreso</th><th>Ganancia</th><th>Mínimo para no perder</th>
                        </tr>
                        ${filas}
                    </table>
                </div>

                ${r.lineas.length > 1 && r.totalGastos > 0
                    ? `<p class="nota">La ganancia de cada fruta ya incluye la parte que le toca de los gastos del viaje, repartidos según sus ${UNIDAD_PLURAL}.</p>`
                    : ''}

                <details>
                    <summary>Editar viaje</summary>
                    <form data-form="editar-viaje" data-id="${v.id}">
                        <div class="formulario">
                            <div class="campo">
                                <label>Fecha</label>
                                <input type="date" name="fecha" value="${e(v.fecha)}" required>
                            </div>
                        </div>
                        <div data-lineas>${v.lineas.map(filaLinea).join('')}</div>
                        <div class="lineas-barra">
                            <button type="button" class="btn btn-gris" data-accion="agregar-linea">+ Agregar otra fruta</button>
                            <button type="submit" class="btn">Guardar cambios</button>
                        </div>
                    </form>
                </details>

                <h4>Gastos del viaje</h4>
                ${gastos}

                <form class="fila-form" data-form="nuevo-gasto" data-id="${v.id}">
                    <input type="text" name="descripcion" placeholder="Gasto (flete, bolsas...)" required>
                    <input type="number" name="monto" placeholder="Monto" step="0.01" min="0.01" required>
                    <button type="submit" class="btn btn-chico">Agregar gasto</button>
                </form>

                <div class="acciones-viaje">
                    <span></span>
                    <button type="button" class="btn btn-peligro btn-chico" data-accion="eliminar-viaje" data-id="${v.id}">Eliminar viaje</button>
                </div>
            </div>
        </article>`;
    }

    function renderLista() {
        const caja = document.getElementById('lista-viajes');
        if (!caja) return;

        const viajes = almacen.listarViajes();
        caja.innerHTML = viajes.length === 0
            ? '<div class="panel vacio">Todavía no hay viajes registrados.</div>'
            : viajes.map(tarjetaViaje).join('');
        actualizarQuitarEn(caja);
    }

    // Actualiza solo la tarjeta de un viaje (sin mover la pantalla)
    function actualizarTarjeta(id) {
        const viaje  = almacen.buscar(id);
        const actual = document.getElementById('viaje-' + id);

        if (!viaje || !actual) {
            renderLista();
            return;
        }
        actual.outerHTML = tarjetaViaje(viaje);

        const nueva = document.getElementById('viaje-' + id);
        nueva.classList.add('actualizado');
        actualizarQuitarEn(nueva);
    }

    function vistaViajes() {
        contenido.innerHTML = `
            <section class="panel">
                <div class="panel-cab"><h2>Registrar viaje</h2></div>

                <form id="form-nuevo" data-form="nuevo-viaje">
                    <div class="formulario">
                        <div class="campo">
                            <label for="fecha">Fecha</label>
                            <input type="date" id="fecha" name="fecha" value="${hoy()}" required>
                        </div>
                        <div class="campo">
                            <label for="gastosEstimados">Gastos estimados (opcional)</label>
                            <input type="number" id="gastosEstimados" name="gastosEstimados" placeholder="0.00" step="0.01" min="0">
                        </div>
                    </div>

                    <h3 class="subtitulo">Frutas del viaje</h3>
                    <div data-lineas>${filaLinea(null)}</div>

                    <div class="lineas-barra">
                        <button type="button" class="btn btn-gris" data-accion="agregar-linea">+ Agregar otra fruta</button>
                        <button type="submit" class="btn">Guardar viaje</button>
                    </div>
                </form>

                <p class="nota">Los kilos son obligatorios si vendes esa fruta por kilo.</p>
                <div class="vista-previa" id="vista-previa"></div>
            </section>

            <h2>Viajes registrados</h2>
            <div id="lista-viajes"></div>`;

        renderLista();
        actualizarQuitarEn(contenido);
        actualizarPrevia();
    }

    // ---------- Vista previa en vivo (se calcula en el mismo dispositivo) ----------

    function htmlPrevia(r) {
        let html = `Inversión: ${dinero(r.inversion)} | Gastos: ${dinero(r.totalGastos)} | Costo total: ${dinero(r.costoTotal)}<br>
            Ingreso: ${dinero(r.ingreso)} |
            <span class="${claseGanancia(r.ganancia)}">${r.ganancia >= 0 ? 'Ganancia' : 'Pérdida'}: ${dinero(r.ganancia)} (${numero(r.margen)}%)</span>`;

        r.lineas.forEach(function (l) {
            html += `<br>• <strong>${e(l.fruta)}</strong>:
                <span class="${claseGanancia(l.ganancia)}">${l.ganancia >= 0 ? 'ganancia' : 'pérdida'} ${dinero(l.ganancia)}</span>
                · mínimo para no perder ${dinero(l.puntoEquilibrio)} por ${e(nombreUnidad(l.unidadVenta))}`;
        });
        return html;
    }

    function actualizarPrevia() {
        const form   = document.getElementById('form-nuevo');
        const salida = document.getElementById('vista-previa');
        if (!form || !salida) return;

        try {
            const lineas = LineaFruta.desdeFormulario(leerFilas(form.querySelector('[data-lineas]')));
            if (lineas.length === 0) {
                throw new Error('Llena los datos de la fruta para ver la ganancia.');
            }

            const viaje = new Viaje({ fecha: hoy(), lineas: lineas });
            const gastos = Number(form.elements.gastosEstimados.value);
            if (gastos > 0) {
                viaje.gastos = [new Gasto({ descripcion: 'Gastos estimados', monto: gastos })];
            }
            salida.innerHTML = htmlPrevia(new CalculadoraGanancia(viaje).resumen());
        } catch (err) {
            salida.textContent = err.message;
        }
    }

    // ---------- Vista: Reporte ----------

    function tablaReporte(titulo, primeraColumna, filas) {
        return `
            <section class="panel">
                <div class="panel-cab"><h3>${titulo}</h3></div>
                <div class="tabla-wrap">
                    <table>
                        <tr>
                            <th>${primeraColumna}</th><th>Viajes</th>
                            <th>${UNIDAD_PLURAL.charAt(0).toUpperCase() + UNIDAD_PLURAL.slice(1)}</th>
                            <th>Inversión</th><th>Gastos</th><th>Ingreso</th><th>Ganancia</th><th>Margen</th>
                        </tr>
                        ${filas.map(function (f) {
                            return `
                            <tr>
                                <td>${e(f.etiqueta)}</td>
                                <td>${f.viajes}</td>
                                <td>${f.cantidad}</td>
                                <td>${dinero(f.inversion)}</td>
                                <td>${dinero(f.gastos)}</td>
                                <td>${dinero(f.ingreso)}</td>
                                <td class="${claseGanancia(f.ganancia)}">${dinero(f.ganancia)}</td>
                                <td>${numero(f.margen)}%</td>
                            </tr>`;
                        }).join('')}
                    </table>
                </div>
            </section>`;
    }

    function vistaReporte() {
        const desde = filtroReporte.desde;
        const hasta = filtroReporte.hasta;

        const viajes = almacen.listarViajes().filter(function (v) {
            return (!desde || v.fecha >= desde) && (!hasta || v.fecha <= hasta);
        });
        const reporte = new ReporteGanancia(viajes);
        const totales = reporte.totales();

        let html = `
            <section class="panel">
                <div class="panel-cab"><h2>Reporte de ganancia</h2></div>
                <form class="filtro" data-form="filtro-reporte">
                    <div class="campo">
                        <label for="desde">Desde</label>
                        <input type="date" id="desde" name="desde" value="${e(desde)}">
                    </div>
                    <div class="campo">
                        <label for="hasta">Hasta</label>
                        <input type="date" id="hasta" name="hasta" value="${e(hasta)}">
                    </div>
                    <button type="submit" class="btn">Filtrar</button>
                    <button type="button" class="btn btn-gris" data-accion="quitar-filtro">Quitar filtro</button>
                </form>
            </section>`;

        if (totales.viajes === 0) {
            contenido.innerHTML = html + '<div class="panel vacio">No hay viajes en este rango de fechas.</div>';
            return;
        }

        html += `
            <section class="tarjetas">
                <div class="stat ${totales.ganancia < 0 ? 'negativo' : ''}">
                    <div class="etiqueta">${totales.ganancia >= 0 ? 'Ganancia total' : 'Pérdida total'}</div>
                    <div class="valor ${claseGanancia(totales.ganancia)}">${dinero(totales.ganancia)}</div>
                    <div class="detalle">Margen de ${numero(totales.margen)}%</div>
                </div>
                <div class="stat">
                    <div class="etiqueta">Ingreso</div>
                    <div class="valor">${dinero(totales.ingreso)}</div>
                    <div class="detalle">${totales.viajes} viaje(s) · ${totales.cantidad} ${UNIDAD_PLURAL}</div>
                </div>
                <div class="stat">
                    <div class="etiqueta">Inversión</div>
                    <div class="valor">${dinero(totales.inversion)}</div>
                    <div class="detalle">Lo que pagaste por la fruta</div>
                </div>
                <div class="stat">
                    <div class="etiqueta">Gastos</div>
                    <div class="valor">${dinero(totales.gastos)}</div>
                    <div class="detalle">Flete, bolsas y otros</div>
                </div>
            </section>`;

        html += tablaReporte('Por fruta', 'Fruta', reporte.porFruta());
        html += tablaReporte('Por mes', 'Mes', reporte.porMes());

        contenido.innerHTML = html;
    }

    // ---------- Vista: Respaldo ----------

    function vistaRespaldo() {
        const ultimo = leerUltimoRespaldo();

        contenido.innerHTML = `
            <section class="panel">
                <div class="panel-cab"><h2>Respaldo de tus datos</h2></div>
                <p>Tus viajes se guardan <strong>solo en este dispositivo</strong>, dentro del navegador.
                   Si borras los datos del navegador o cambias de celular, se pierden.
                   Descarga un respaldo cada semana y guárdalo (por ejemplo, envíatelo por WhatsApp o súbelo a Google Drive).</p>
                <p class="nota">${ultimo ? 'Último respaldo descargado: ' + e(ultimo) : 'Todavía no has descargado ningún respaldo.'}</p>

                <div class="lineas-barra">
                    <button type="button" class="btn" data-accion="descargar">Descargar respaldo</button>
                    <label class="btn btn-gris" for="archivo-respaldo">Restaurar desde un archivo</label>
                    <input type="file" id="archivo-respaldo" accept=".json,application/json" hidden>
                </div>
            </section>

            <section class="panel">
                <div class="panel-cab"><h3>Empezar de cero</h3></div>
                <p class="nota">Borra todos los viajes y gastos de este dispositivo. Descarga un respaldo antes.</p>
                <button type="button" class="btn btn-peligro" data-accion="borrar-todo">Borrar todos los datos</button>
            </section>`;
    }

    // ---------- Eventos ----------

    // Todos los botones con data-accion
    contenido.addEventListener('click', async function (ev) {
        const boton = ev.target.closest('[data-accion]');
        if (!boton) return;

        const id = Number(boton.dataset.id);

        try {
            switch (boton.dataset.accion) {
                case 'agregar-linea': {
                    const cont = boton.closest('form').querySelector('[data-lineas]');
                    cont.insertAdjacentHTML('beforeend', filaLinea(null));
                    actualizarQuitar(cont);
                    actualizarPrevia();
                    break;
                }

                case 'quitar-linea': {
                    const cont = boton.closest('[data-lineas]');
                    boton.closest('.linea-fruta').remove();
                    actualizarQuitar(cont);
                    actualizarPrevia();
                    break;
                }

                case 'eliminar-gasto': {
                    const gastoId = Number(boton.dataset.gasto);
                    const viaje = almacen.buscar(id);
                    const gasto = viaje ? viaje.gastos.find(function (g) { return g.id === gastoId; }) : null;
                    if (!gasto) return;

                    const si = await confirmar('¿Eliminar gasto?',
                        'Se eliminará el gasto "' + gasto.descripcion + '" (' + dinero(gasto.monto) + '). Esta acción no se puede deshacer.');
                    if (!si) return;

                    almacen.eliminarGasto(id, gastoId);
                    actualizarTarjeta(id);
                    aviso('Gasto eliminado');
                    break;
                }

                case 'eliminar-viaje': {
                    const viaje = almacen.buscar(id);
                    if (!viaje) return;

                    const si = await confirmar('¿Eliminar viaje?',
                        'Se eliminará el viaje #' + viaje.id + ' (' + viaje.nombresFrutas + ') con todas sus frutas y gastos. Esta acción no se puede deshacer.');
                    if (!si) return;

                    almacen.eliminarViaje(id);
                    const tarjeta = document.getElementById('viaje-' + id);
                    if (tarjeta) tarjeta.remove();
                    if (!document.querySelector('#lista-viajes .viaje')) renderLista();
                    aviso('Viaje eliminado');
                    break;
                }

                case 'quitar-filtro':
                    filtroReporte = { desde: '', hasta: '' };
                    vistaReporte();
                    break;

                case 'descargar':
                    descargar('respaldo-ganancia-fruta-' + hoy() + '.json', almacen.exportar());
                    marcarRespaldo();
                    vistaRespaldo();
                    aviso('Respaldo descargado ✓');
                    break;

                case 'borrar-todo': {
                    const si = await confirmar('¿Borrar todo?',
                        'Se borrarán TODOS los viajes y gastos de este dispositivo. Esta acción no se puede deshacer.', 'Sí, borrar todo');
                    if (!si) return;

                    almacen.reemplazar(almacen.vacio());
                    navegar();
                    aviso('Datos borrados');
                    break;
                }
            }
        } catch (err) {
            aviso(err.message, 'error');
        }
    });

    // Todos los formularios
    contenido.addEventListener('submit', function (ev) {
        const form = ev.target.closest('[data-form]');
        if (!form) return;

        ev.preventDefault();

        const id = Number(form.dataset.id);
        const campo = function (nombre) { return form.elements[nombre].value; };

        try {
            switch (form.dataset.form) {
                case 'nuevo-viaje': {
                    const cont = form.querySelector('[data-lineas]');
                    const lineas = LineaFruta.desdeFormulario(leerFilas(cont));
                    almacen.guardarViaje(new Viaje({ fecha: campo('fecha'), lineas: lineas }));

                    cont.innerHTML = filaLinea(null);
                    form.reset();
                    actualizarQuitar(cont);
                    renderLista();
                    actualizarPrevia();
                    aviso('Viaje guardado ✓');
                    break;
                }

                case 'editar-viaje': {
                    const viejo = almacen.buscar(id);
                    if (!viejo) throw new Error('El viaje ya no existe');

                    const lineas = LineaFruta.desdeFormulario(leerFilas(form.querySelector('[data-lineas]')));
                    almacen.guardarViaje(new Viaje({ id: id, fecha: campo('fecha'), lineas: lineas, gastos: viejo.gastos }));
                    actualizarTarjeta(id);
                    aviso('Cambios guardados ✓');
                    break;
                }

                case 'nuevo-gasto':
                    almacen.agregarGasto(id, new Gasto({ descripcion: campo('descripcion'), monto: campo('monto') }));
                    actualizarTarjeta(id);
                    aviso('Gasto agregado ✓');
                    break;

                case 'editar-gasto':
                    almacen.editarGasto(id, Number(form.dataset.gasto), {
                        descripcion: campo('descripcion'),
                        monto: campo('monto')
                    });
                    actualizarTarjeta(id);
                    aviso('Gasto actualizado ✓');
                    break;

                case 'filtro-reporte':
                    filtroReporte = { desde: campo('desde'), hasta: campo('hasta') };
                    vistaReporte();
                    break;
            }
        } catch (err) {
            aviso(err.message, 'error');
        }
    });

    // Vista previa mientras escribes
    contenido.addEventListener('input', function (ev) {
        if (ev.target.closest('#form-nuevo')) actualizarPrevia();
    });
    contenido.addEventListener('change', async function (ev) {
        if (ev.target.closest('#form-nuevo')) actualizarPrevia();

        // Restaurar un respaldo
        if (ev.target.id === 'archivo-respaldo') {
            const archivo = ev.target.files[0];
            ev.target.value = '';
            if (!archivo) return;

            try {
                const datos = Almacen.analizarRespaldo(await archivo.text());
                const si = await confirmar('¿Restaurar respaldo?',
                    'El archivo tiene ' + datos.viajes.length + ' viaje(s). Se reemplazarán TODOS los datos actuales de este dispositivo.',
                    'Sí, restaurar');
                if (!si) return;

                almacen.reemplazar(datos);
                navegar();
                aviso('Respaldo restaurado ✓');
            } catch (err) {
                aviso(err.message, 'error');
            }
        }
    });

    // ---------- Navegación ----------

    const VISTAS = {
        inicio:   vistaInicio,
        viajes:   vistaViajes,
        reporte:  vistaReporte,
        respaldo: vistaRespaldo
    };

    function navegar() {
        const nombre = location.hash.replace('#', '');
        const vista  = VISTAS[nombre] ? nombre : 'inicio';

        document.querySelectorAll('#menu a').forEach(function (a) {
            a.classList.toggle('activo', a.dataset.vista === vista);
        });

        VISTAS[vista]();

        if (almacen.bloqueado) {
            contenido.insertAdjacentHTML('afterbegin',
                '<p class="error">No se pudieron leer los datos guardados en este dispositivo (' + e(almacen.motivo) +
                '). Para no perderlos, los cambios están bloqueados. Restaura un respaldo desde la sección Respaldo.</p>');
        }
        window.scrollTo(0, 0);
    }

    window.addEventListener('hashchange', navegar);
    navegar();

    // ---------- Instalación y uso sin internet ----------

    // Pide al navegador que no borre los datos guardados
    if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
    }

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function () { /* sin conexión segura: sigue funcionando igual */ });
        });
    }
})();