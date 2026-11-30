
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AcuerdoservicioService } from 'src/app/services/acuerdoservicio.service';

@Component({
  selector: 'app-seguimientobeneficios',
  templateUrl: './seguimientobeneficios.component.html',
  styleUrls: ['./seguimientobeneficios.component.css']
})
export class SeguimientobeneficiosComponent implements OnInit {

  lstBeneficios: any[] = [];
  lstBeneficiosFiltrados: any[] = [];
  lstComerciales: any[] = [];

  cargando: boolean = false;
  mensajeError: string = '';

  busqueda: string = '';
  filtroEstado: string = 'todos';
  filtroComercial: string = 'todos';

  // TODOS ESTOS INDICADORES RESPONDEN A LOS FILTROS
  totalClientes: number = 0;
  totalAtrasados: number = 0;

  totalOfrecido: number = 0;
  totalGastado: number = 0;
  totalDiferencia: number = 0;
  porcentajeGeneral: number = 0;

  private formatoUSD = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  constructor(
    private acuerdoservicioService: AcuerdoservicioService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarResumen();
  }

  // CONSULTAR TODOS LOS BENEFICIOS
  cargarResumen(): void {

    if (this.cargando) {
      return;
    }

    this.cargando = true;
    this.mensajeError = '';

    this.acuerdoservicioService
      .obtenerResumenBeneficios()
      .subscribe({

        next: (res: any) => {

          let registros: any[] = [];

          if (Array.isArray(res?.data)) {
            registros = res.data;
          } else if (Array.isArray(res?.data?.data)) {
            registros = res.data.data;
          } else if (Array.isArray(res)) {
            registros = res;
          } else {
            this.limpiarDatos();
            this.mensajeError =
              'El servidor no devolvió un listado válido.';
            this.cargando = false;
            return;
          }

          const hoy = this.obtenerFechaHoy();

          this.lstBeneficios = registros.map((item: any) => {

            const ofrecido = this.redondear(
              this.convertirNumero(item.valorBeneficio)
            );

            const gastado = this.redondear(
              this.convertirNumero(item.valorGastado)
            );

            const diferencia = this.redondear(
              ofrecido - gastado
            );

            const porcentaje = ofrecido > 0
              ? (gastado / ofrecido) * 100
              : 0;

            const fecha = this.normalizarFecha(
              item.fechaCumplimiento
            );

            // FECHA VENCIDA Y VALOR SIN COMPLETAR
            const atrasado =
              fecha !== '' &&
              fecha < hoy &&
              diferencia > 0;

            let estado = 'disponible';

            if (gastado > ofrecido) {
              estado = 'excedido';
            } else if (gastado === 0) {
              estado = 'sin_gastos';
            } else if (gastado === ofrecido) {
              estado = 'agotado';
            }

            const nombresComercial = String(
              item.nombresComercial || 'Sin asignar'
            ).trim() || 'Sin asignar';

            return {
              ...item,
              idAcuerdo: item.idAcuerdo,
              idBeneficio: item.idBeneficio,
              idUsuario: item.idUsuario,
              cliente: item.cliente || '',
              ruc: item.ruc || '',
              nombreBeneficio: item.nombreBeneficio || '',
              nombresComercial: nombresComercial,

              claveComercial: this.obtenerClaveComercial(
                item.idUsuario,
                nombresComercial
              ),

              fechaCumplimiento: fecha,
              valorBeneficio: ofrecido,
              valorGastado: gastado,
              diferencia: diferencia,
              porcentaje: porcentaje,
              estado: estado,
              atrasado: atrasado
            };

          });

          this.cargarComerciales();
          this.aplicarFiltros();

          this.cargando = false;
        },

        error: (error: any) => {

          this.limpiarDatos();

          this.mensajeError =
            'No se pudo consultar el resumen de beneficios.';

          this.cargando = false;

          console.error(error);
        }

      });
  }

  // GENERAR CLAVE ÚNICA DEL COMERCIAL
  private obtenerClaveComercial(
    idUsuario: any,
    nombre: string
  ): string {

    if (
      idUsuario !== null &&
      idUsuario !== undefined &&
      String(idUsuario).trim() !== ''
    ) {
      return 'id_' + String(idUsuario).trim();
    }

    return 'nombre_' + nombre.toLowerCase();
  }

  // GENERAR COMERCIALES PARA EL SELECT
  cargarComerciales(): void {

    const comerciales: any[] = [];

    this.lstBeneficios.forEach((item: any) => {

      const existe = comerciales.some(
        (comercial: any) =>
          comercial.clave === item.claveComercial
      );

      if (!existe) {
        comerciales.push({
          clave: item.claveComercial,
          idUsuario: item.idUsuario,
          nombre: item.nombresComercial
        });
      }

    });

    comerciales.sort((a: any, b: any) =>
      a.nombre.localeCompare(b.nombre)
    );

    this.lstComerciales = comerciales;

    // CONSERVAR FILTRO SI SE ACTUALIZAN LOS DATOS
    if (
      this.filtroComercial !== 'todos' &&
      !this.lstComerciales.some(
        item => item.clave === this.filtroComercial
      )
    ) {
      this.filtroComercial = 'todos';
    }
  }

  // BÚSQUEDA
  cambiarBusqueda(event: any): void {
    this.busqueda = event.target.value || '';
    this.aplicarFiltros();
  }

  // FILTRO POR COMERCIAL
  cambiarComercial(event: any): void {
    this.filtroComercial = event.target.value;
    this.aplicarFiltros();
  }

  // FILTRO POR ESTADO
  cambiarEstado(event: any): void {
    this.filtroEstado = event.target.value;
    this.aplicarFiltros();
  }

  // FILTRAR Y ACTUALIZAR INDICADORES
  aplicarFiltros(): void {

    const texto = this.busqueda.toLowerCase().trim();

    this.lstBeneficiosFiltrados = this.lstBeneficios.filter(
      (item: any) => {

        const cliente = String(
          item.cliente || ''
        ).toLowerCase();

        const ruc = String(
          item.ruc || ''
        ).toLowerCase();

        const beneficio = String(
          item.nombreBeneficio || ''
        ).toLowerCase();

        const comercial = String(
          item.nombresComercial || ''
        ).toLowerCase();

        const coincideTexto =
          cliente.includes(texto) ||
          ruc.includes(texto) ||
          beneficio.includes(texto) ||
          comercial.includes(texto);

        const coincideComercial =
          this.filtroComercial === 'todos' ||
          item.claveComercial === this.filtroComercial;

        let coincideEstado = false;

        if (this.filtroEstado === 'todos') {
          coincideEstado = true;
        } else if (this.filtroEstado === 'atrasados') {
          coincideEstado = item.atrasado === true;
        } else {
          coincideEstado = item.estado === this.filtroEstado;
        }

        return (
          coincideTexto &&
          coincideComercial &&
          coincideEstado
        );
      }
    );

    // IMPORTANTE:
    // LOS RESÚMENES SE CALCULAN SOLO CON LOS DATOS FILTRADOS
    this.calcularTotales();
  }

  // CALCULAR TOTALES DE LOS REGISTROS FILTRADOS
  calcularTotales(): void {

    this.totalOfrecido = 0;
    this.totalGastado = 0;
    this.totalDiferencia = 0;
    this.totalAtrasados = 0;

    this.lstBeneficiosFiltrados.forEach((item: any) => {

      this.totalOfrecido +=
        Number(item.valorBeneficio || 0);

      this.totalGastado +=
        Number(item.valorGastado || 0);

      if (item.atrasado) {
        this.totalAtrasados++;
      }

    });

    this.totalOfrecido = this.redondear(
      this.totalOfrecido
    );

    this.totalGastado = this.redondear(
      this.totalGastado
    );

    this.totalDiferencia = this.redondear(
      this.totalOfrecido - this.totalGastado
    );

    this.porcentajeGeneral = this.totalOfrecido > 0
      ? (this.totalGastado / this.totalOfrecido) * 100
      : 0;

    // CLIENTES ÚNICOS DEL COMERCIAL O FILTRO SELECCIONADO
    const clientes = this.lstBeneficiosFiltrados
      .map((item: any) =>
        String(
          item.ruc || item.idAcuerdo || item.cliente || ''
        ).trim().toLowerCase()
      )
      .filter((valor: string) => valor !== '');

    this.totalClientes = new Set(clientes).size;
  }

  // REINICIAR FILTROS
  limpiarFiltros(): void {

    this.busqueda = '';
    this.filtroEstado = 'todos';
    this.filtroComercial = 'todos';

    this.aplicarFiltros();
  }

  // NAVEGAR AL SEGUIMIENTO DE BENEFICIOS DEL ACUERDO
  irAsignarBeneficios(item: any): void {

    const id = Number(item?.idAcuerdo);

    if (!Number.isInteger(id) || id <= 0) {
      alert('No se encontró un ID de acuerdo válido.');
      return;
    }

    this.router.navigate([
      '/home/acserv/seguimiento/beneficios',
      id
    ]);
  }

  // FECHA ACTUAL LOCAL
  private obtenerFechaHoy(): string {

    const hoy = new Date();

    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');

    return anio + '-' + mes + '-' + dia;
  }

  // NORMALIZAR FECHA DE MYSQL
  private normalizarFecha(valor: any): string {

    if (!valor) {
      return '';
    }

    const fecha = String(valor).trim();

    const formatoISO = fecha.match(
      /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (formatoISO) {
      return formatoISO[1] + '-' +
        formatoISO[2] + '-' + formatoISO[3];
    }

    const formatoLatino = fecha.match(
      /^(\d{2})\/(\d{2})\/(\d{4})$/
    );

    if (formatoLatino) {
      return formatoLatino[3] + '-' +
        formatoLatino[2] + '-' + formatoLatino[1];
    }

    return '';
  }

  formatearFecha(valor: any): string {

    const fecha = this.normalizarFecha(valor);

    if (!fecha) {
      return 'Sin fecha';
    }

    const partes = fecha.split('-');

    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  convertirNumero(valor: any): number {

    const numero = Number(valor || 0);

    return isFinite(numero) ? numero : 0;
  }

  formatearMonto(valor: any): string {

    return this.formatoUSD.format(
      this.convertirNumero(valor)
    );
  }

  formatearPorcentaje(valor: any): string {

    return this.convertirNumero(valor).toFixed(2) + '%';
  }

  obtenerAnchoBarra(valor: number): number {

    return Math.min(
      100,
      Math.max(0, valor || 0)
    );
  }

  obtenerTextoEstado(item: any): string {

    if (item.atrasado) {
      return 'Atrasado';
    }

    if (item.estado === 'excedido') {
      return 'Excedido';
    }

    if (item.estado === 'agotado') {
      return 'Agotado';
    }

    if (item.estado === 'sin_gastos') {
      return 'Sin gastos';
    }

    return 'Disponible';
  }

  private limpiarDatos(): void {

    this.lstBeneficios = [];
    this.lstBeneficiosFiltrados = [];
    this.lstComerciales = [];

    this.totalClientes = 0;
    this.totalAtrasados = 0;

    this.totalOfrecido = 0;
    this.totalGastado = 0;
    this.totalDiferencia = 0;
    this.porcentajeGeneral = 0;
  }

  private redondear(valor: number): number {

    return Math.round(
      (valor + Number.EPSILON) * 100
    ) / 100;
  }

}
