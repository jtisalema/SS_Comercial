
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';

import Swal from 'sweetalert2';

import { ListadonavidadService } from
  'src/app/services/listadonavidad.service';

// ==========================================
// INTERFAZ
// ==========================================

interface ContactoNavidad {
  id: number;
  cargo: string | null;
  identificacion: string | null;
  nombre: string | null;
  nombreEmpresa: string | null;
  ciudad: string | null;
  celular: string | null;
  correo: string | null;
  genero: string | null;
  fechaNacimiento: string | null;
  tipoRegalo: number | null;
  estado: number;
}

@Component({
  selector: 'app-listacontactosnavidad',
  templateUrl: './listacontactosnavidad.component.html',
  styleUrls: ['./listacontactosnavidad.component.css']
})
export class ListacontactosnavidadComponent implements OnInit {

  // ========================================
  // LISTADOS Y FILTROS
  // ========================================

  lstContactos: ContactoNavidad[] = [];
  lstContactosFiltrados: ContactoNavidad[] = [];

  busqueda: string = '';
  soloActivos: boolean = true;

  totalActivos: number = 0;
  totalInactivos: number = 0;

  // ========================================
  // PAGINACIÓN
  // ========================================

  paginaActual: number = 1;
  registrosPorPagina: number = 15;

  // ========================================
  // ESTADOS
  // ========================================

  cargando: boolean = false;
  guardando: boolean = false;
  procesandoEstado: boolean = false;
  exportando: boolean = false;

  mensajeError: string = '';

  // ========================================
  // MODAL Y FORMULARIO
  // ========================================

  modalAbierto: boolean = false;
  idEdicion: number | null = null;
  intentoGuardar: boolean = false;

  formContacto: FormGroup;

  constructor(
    private listadonavidadService: ListadonavidadService,
    private fb: FormBuilder
  ) {

    this.formContacto = this.fb.group({

      cargo: [
        '',
        [Validators.maxLength(100)]
      ],

      identificacion: [
        '',
        [Validators.maxLength(45)]
      ],

      nombre: [
        '',
        [
          Validators.required,
          Validators.maxLength(45)
        ]
      ],

      nombreEmpresa: [
        '',
        [
          Validators.required,
          Validators.maxLength(45)
        ]
      ],

      ciudad: [
        '',
        [Validators.maxLength(45)]
      ],

      celular: [
        '',
        [Validators.maxLength(45)]
      ],

      correo: [
        '',
        [
          Validators.email,
          Validators.maxLength(45)
        ]
      ],

      genero: [''],

      // OPCIONAL PARA REGISTROS ANTIGUOS
      fechaNacimiento: [''],

      tipoRegalo: ['']

    });

  }

  ngOnInit(): void {
    this.cargarContactos();
  }

  // ========================================
  // NORMALIZAR FECHA MYSQL
  // ========================================

  private normalizarFecha(
    valor: any
  ): string | null {

    if (
      valor === null ||
      valor === undefined ||
      valor === ''
    ) {
      return null;
    }

    const fecha = String(valor).substring(0, 10);

    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return fecha;
    }

    return null;
  }

  // ========================================
  // MOSTRAR FECHA EN LA TABLA
  // ========================================

  formatearFechaNacimiento(
    fecha: string | null
  ): string {

    if (!fecha) {
      return 'Sin registrar';
    }

    const partes = fecha.substring(0, 10).split('-');

    if (partes.length !== 3) {
      return 'Sin registrar';
    }

    return partes[2] + '/' +
      partes[1] + '/' +
      partes[0];
  }

  // ========================================
  // CONSULTAR CONTACTOS
  // ========================================

  cargarContactos(): void {

    if (this.cargando) {
      return;
    }

    this.cargando = true;
    this.mensajeError = '';

    this.listadonavidadService
      .obtenerContactosNavidad()
      .subscribe({

        next: (res: any) => {

          if (
            res?.success === false ||
            !Array.isArray(res?.data)
          ) {

            this.lstContactos = [];
            this.lstContactosFiltrados = [];

            this.totalActivos = 0;
            this.totalInactivos = 0;

            this.mensajeError =
              'El servidor no devolvió un listado válido.';

            this.cargando = false;
            return;
          }

          this.lstContactos = res.data.map(
            (item: any): ContactoNavidad => {

              let tipoRegalo: number | null = null;

              if (
                item.tipoRegalo !== null &&
                item.tipoRegalo !== undefined &&
                item.tipoRegalo !== ''
              ) {

                const tipo = Number(item.tipoRegalo);

                tipoRegalo = isFinite(tipo)
                  ? tipo
                  : null;
              }

              return {

                id: Number(item.id),

                cargo: item.cargo || null,

                identificacion:
                  item.identificacion || null,

                nombre: item.nombre || null,

                nombreEmpresa:
                  item.nombreEmpresa || null,

                ciudad: item.ciudad || null,

                celular: item.celular || null,

                correo: item.correo || null,

                genero: item.genero || null,

                fechaNacimiento:
                  this.normalizarFecha(
                    item.fechaNacimiento
                  ),

                tipoRegalo: tipoRegalo,

                estado: Number(item.estado) === 0
                  ? 0
                  : 1

              };

            }
          );

          this.calcularIndicadores();
          this.aplicarFiltros(false);

          this.cargando = false;

        },

        error: (error: any) => {

          console.error(
            'Error al consultar contactos:',
            error
          );

          this.lstContactos = [];
          this.lstContactosFiltrados = [];

          this.totalActivos = 0;
          this.totalInactivos = 0;

          this.mensajeError =
            'No se pudo consultar la lista de contactos.';

          this.cargando = false;
        }

      });
  }

  // ========================================
  // INDICADORES INTERNOS
  // ========================================

  calcularIndicadores(): void {

    this.totalActivos = this.lstContactos.filter(
      item => item.estado === 1
    ).length;

    this.totalInactivos = this.lstContactos.filter(
      item => item.estado === 0
    ).length;
  }

  // ========================================
  // BÚSQUEDA
  // ========================================

  cambiarBusqueda(event: any): void {

    this.busqueda = event.target.value || '';
    this.aplicarFiltros();
  }

  cambiarSoloActivos(event: any): void {

    this.soloActivos = event.target.checked;
    this.aplicarFiltros();
  }

  private normalizarTexto(valor: any): string {

    return String(
      valor === null || valor === undefined
        ? ''
        : valor
    )
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  aplicarFiltros(
    reiniciarPagina: boolean = true
  ): void {

    const texto = this.normalizarTexto(
      this.busqueda
    );

    this.lstContactosFiltrados =
      this.lstContactos.filter(
        (item: ContactoNavidad) => {

          const coincideEstado =
            !this.soloActivos ||
            item.estado === 1;

          const valoresBusqueda = [

            item.nombre,
            item.identificacion,
            item.nombreEmpresa,
            item.ciudad,
            item.cargo,
            item.celular,
            item.correo,
            item.genero,
            item.fechaNacimiento,
            this.formatearFechaNacimiento(
              item.fechaNacimiento
            ),
            this.obtenerNombreRegalo(
              item.tipoRegalo
            )

          ];

          const coincideTexto =
            texto === '' ||
            valoresBusqueda.some(
              (valor: any) =>
                this.normalizarTexto(valor)
                  .includes(texto)
            );

          return coincideEstado && coincideTexto;

        }
      );

    this.lstContactosFiltrados.sort(
      (a: ContactoNavidad, b: ContactoNavidad) => {

        return String(a.nombre || '')
          .localeCompare(
            String(b.nombre || ''),
            'es'
          );
      }
    );

    if (reiniciarPagina) {

      this.paginaActual = 1;

    } else {

      this.paginaActual = Math.min(
        this.paginaActual,
        this.totalPaginas
      );
    }
  }

  limpiarBusqueda(): void {

    this.busqueda = '';
    this.aplicarFiltros();
  }

  // ========================================
  // PAGINACIÓN
  // ========================================

  get totalPaginas(): number {

    return Math.max(
      1,
      Math.ceil(
        this.lstContactosFiltrados.length /
        this.registrosPorPagina
      )
    );
  }

  get contactosPagina(): ContactoNavidad[] {

    const inicio =
      (this.paginaActual - 1) *
      this.registrosPorPagina;

    return this.lstContactosFiltrados.slice(
      inicio,
      inicio + this.registrosPorPagina
    );
  }

  get registroDesde(): number {

    if (this.lstContactosFiltrados.length === 0) {
      return 0;
    }

    return (
      (this.paginaActual - 1) *
      this.registrosPorPagina
    ) + 1;
  }

  get registroHasta(): number {

    return Math.min(
      this.paginaActual *
      this.registrosPorPagina,
      this.lstContactosFiltrados.length
    );
  }

  cambiarPagina(pagina: number): void {

    if (
      pagina < 1 ||
      pagina > this.totalPaginas
    ) {
      return;
    }

    this.paginaActual = pagina;
  }

  cambiarRegistrosPorPagina(event: any): void {

    this.registrosPorPagina =
      Number(event.target.value) || 15;

    this.paginaActual = 1;
  }

  trackByContacto(
    index: number,
    item: ContactoNavidad
  ): number {

    return item.id;
  }

  // ========================================
  // NUEVO CONTACTO
  // ========================================

  nuevoContacto(): void {

    this.idEdicion = null;
    this.intentoGuardar = false;

    this.formContacto.reset({

      cargo: '',
      identificacion: '',
      nombre: '',
      nombreEmpresa: '',
      ciudad: '',
      celular: '',
      correo: '',
      genero: '',
      fechaNacimiento: '',
      tipoRegalo: ''

    });

    this.modalAbierto = true;
  }

  // ========================================
  // EDITAR CONTACTO
  // ========================================

  editarContacto(
    contacto: ContactoNavidad
  ): void {

    this.idEdicion = contacto.id;
    this.intentoGuardar = false;

    this.formContacto.reset({

      cargo: contacto.cargo || '',

      identificacion:
        contacto.identificacion || '',

      nombre: contacto.nombre || '',

      nombreEmpresa:
        contacto.nombreEmpresa || '',

      ciudad: contacto.ciudad || '',

      celular: contacto.celular || '',

      correo: contacto.correo || '',

      genero: contacto.genero || '',

      // EL INPUT DATE RECIBE YYYY-MM-DD
      fechaNacimiento:
        contacto.fechaNacimiento || '',

      tipoRegalo:
        contacto.tipoRegalo === null
          ? ''
          : String(contacto.tipoRegalo)

    });

    this.modalAbierto = true;
  }

  // ========================================
  // CERRAR MODAL
  // ========================================

  cerrarModal(): void {

    if (this.guardando) {
      return;
    }

    this.modalAbierto = false;
    this.intentoGuardar = false;
  }

  // ========================================
  // VALIDAR CAMPO ANGULAR
  // ========================================

  campoInvalido(campo: string): boolean {

    const control = this.formContacto.get(campo);

    if (!control) {
      return false;
    }

    return control.invalid &&
      (
        control.touched ||
        this.intentoGuardar
      );
  }

  private textoONull(valor: any): string | null {

    const texto = String(
      valor === null || valor === undefined
        ? ''
        : valor
    ).trim();

    return texto === ''
      ? null
      : texto;
  }

  // ========================================
  // CREAR / ACTUALIZAR CONTACTO
  // ========================================

  guardarContacto(): void {

    if (this.guardando) {
      return;
    }

    this.intentoGuardar = true;

    if (this.formContacto.invalid) {

      this.formContacto.markAllAsTouched();

      return;
    }

    const datos = this.formContacto.value;

    const payload = {

      cargo:
        this.textoONull(datos.cargo),

      identificacion:
        this.textoONull(datos.identificacion),

      nombre:
        this.textoONull(datos.nombre),

      nombreEmpresa:
        this.textoONull(datos.nombreEmpresa),

      ciudad:
        this.textoONull(datos.ciudad),

      celular:
        this.textoONull(datos.celular),

      correo:
        this.textoONull(datos.correo),

      genero:
        this.textoONull(datos.genero),

      // ENVÍA NULL SI NO TIENE FECHA
      fechaNacimiento:
        this.textoONull(datos.fechaNacimiento),

      tipoRegalo:
        datos.tipoRegalo === '' ||
        datos.tipoRegalo === null ||
        datos.tipoRegalo === undefined
          ? null
          : Number(datos.tipoRegalo)

    };

    this.guardando = true;

    const esEdicion =
      this.idEdicion !== null;

    const peticion = esEdicion

      ? this.listadonavidadService
          .actualizarContactoNavidad(
            this.idEdicion as number,
            payload
          )

      : this.listadonavidadService
          .crearContactoNavidad(payload);

    peticion.subscribe({

      next: (res: any) => {

        this.guardando = false;

        if (res?.success === false) {

          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: res?.message ||
              'No se pudo guardar el contacto.',
            confirmButtonText: 'Aceptar'
          });

          return;
        }

        this.cerrarModal();

        Swal.fire({

          icon: 'success',

          title: esEdicion
            ? 'Contacto actualizado'
            : 'Contacto registrado',

          text: esEdicion
            ? 'El contacto se ha actualizado correctamente.'
            : 'El contacto se ha registrado correctamente.',

          confirmButtonText: 'Aceptar',
          confirmButtonColor: '#28a745'

        }).then(() => {

          this.cargarContactos();

        });

      },

      error: (error: any) => {

        console.error(
          'Error al guardar contacto:',
          error
        );

        this.guardando = false;

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'No se pudo guardar el contacto.',
          confirmButtonText: 'Aceptar'
        });
      }

    });
  }

  // ========================================
  // ACTIVAR / INACTIVAR
  // ========================================

  async cambiarEstadoContacto(
    contacto: ContactoNavidad
  ): Promise<void> {

    if (this.procesandoEstado) {
      return;
    }

    const nuevoEstado =
      contacto.estado === 1 ? 0 : 1;

    const accion = nuevoEstado === 1
      ? 'reactivar'
      : 'inactivar';

    const resultado = await Swal.fire({

      title: nuevoEstado === 1
        ? '¿Reactivar contacto?'
        : '¿Inactivar contacto?',

      text:
        '¿Desea ' +
        accion +
        ' a ' +
        (contacto.nombre || 'este contacto') +
        '?',

      icon: 'question',

      showCancelButton: true,

      confirmButtonText: nuevoEstado === 1
        ? 'Sí, reactivar'
        : 'Sí, inactivar',

      cancelButtonText: 'Cancelar',

      confirmButtonColor: nuevoEstado === 1
        ? '#28a745'
        : '#dc3545',

      cancelButtonColor: '#6c757d',

      reverseButtons: true

    });

    if (!resultado.isConfirmed) {
      return;
    }

    this.procesandoEstado = true;

    Swal.fire({
      title: 'Procesando solicitud...',
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    this.listadonavidadService
      .cambiarEstadoContactoNavidad(
        contacto.id,
        nuevoEstado
      )
      .subscribe({

        next: (res: any) => {

          this.procesandoEstado = false;

          if (res?.success === false) {

            Swal.fire({
              icon: 'error',
              title: 'Error',
              text: 'No se pudo cambiar el estado.',
              confirmButtonText: 'Aceptar'
            });

            return;
          }

          Swal.fire({

            icon: 'success',

            title: nuevoEstado === 1
              ? 'Contacto reactivado'
              : 'Contacto inactivado',

            text: nuevoEstado === 1
              ? 'El contacto se ha reactivado correctamente.'
              : 'El contacto se ha inactivado correctamente.',

            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#28a745'

          }).then(() => {

            this.cargarContactos();

          });

        },

        error: (error: any) => {

          console.error(
            'Error al cambiar estado:',
            error
          );

          this.procesandoEstado = false;

          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: 'No se pudo cambiar el estado.',
            confirmButtonText: 'Aceptar'
          });
        }

      });
  }

  // ========================================
  // NOMBRE DEL OBSEQUIO
  // ========================================

  obtenerNombreRegalo(tipo: any): string {

    if (
      tipo === null ||
      tipo === undefined ||
      tipo === ''
    ) {
      return 'Sin asignar';
    }

    if (Number(tipo) === 1) {
      return 'Obsequio I';
    }

    if (Number(tipo) === 2) {
      return 'Obsequio II';
    }

    if (Number(tipo) === 3) {
      return 'Obsequio III';
    }

    if (Number(tipo) === 4) {
      return 'VIP';
    }

    return 'Sin asignar';
  }

  obtenerTextoGenero(genero: any): string {

    if (genero === 'M') {
      return 'M';
    }

    if (genero === 'F') {
      return 'F';
    }

    return '-';
  }

  // ========================================
  // EXPORTACIÓN CSV COMPATIBLE CON EXCEL
  // ========================================

  exportarContactos(): void {

    if (this.exportando || this.cargando) {
      return;
    }

    // NO USAR contactosPagina
    // SE EXPORTAN TODOS LOS RESULTADOS
    // QUE CUMPLAN LOS FILTROS

    const registros = this.lstContactosFiltrados;

    if (registros.length === 0) {

      Swal.fire({
        icon: 'info',
        title: 'Sin registros',
        text: 'No existen contactos para exportar.',
        confirmButtonText: 'Aceptar'
      });

      return;
    }

    this.exportando = true;

    try {

      // NO SE INCLUYE EL ID INTERNO

      const encabezados = [

        'Cargo / Responsable',
        'Identificacion',
        'Nombre',
        'Empresa',
        'Ciudad',
        'Celular',
        'Correo',
        'Genero',
        'Fecha de nacimiento',
        'Tipo de obsequio',
        'Estado'

      ];

      const filas = registros.map(
        (item: ContactoNavidad) => [

          item.cargo || '',

          item.identificacion || '',

          item.nombre || '',

          item.nombreEmpresa || '',

          item.ciudad || '',

          item.celular || '',

          item.correo || '',

          item.genero || '',

          item.fechaNacimiento
            ? this.formatearFechaNacimiento(
                item.fechaNacimiento
              )
            : '',

          this.obtenerNombreRegalo(
            item.tipoRegalo
          ),

          item.estado === 1
            ? 'Activo'
            : 'Inactivo'

        ]
      );

      // ESCAPAR COMILLAS Y SALTOS DE LÍNEA

      const escaparCelda = (valor: any): string => {

        let texto = String(
          valor === null || valor === undefined
            ? ''
            : valor
        )
          .replace(/[\r\n]+/g, ' ')
          .trim();

        // EVITAR EJECUCIÓN DE FÓRMULAS CSV
        if (/^\s*[=+\-@]/.test(texto)) {
          texto = "'" + texto;
        }

        return '"' +
          texto.replace(/"/g, '""') +
          '"';
      };

      const lineas = [
        encabezados,
        ...filas
      ];

      const contenido = lineas
        .map(
          (fila: any[]) =>
            fila.map(escaparCelda).join(';')
        )
        .join('\r\n');

      const csv =
        '\uFEFFsep=;\r\n' +
        contenido;

      const archivo = new Blob(
        [csv],
        {
          type: 'text/csv;charset=utf-8;'
        }
      );

      const url =
        window.URL.createObjectURL(archivo);

      const enlace =
        document.createElement('a');

      const hoy = new Date();

      const fecha =
        hoy.getFullYear() + '-' +
        String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
        String(hoy.getDate()).padStart(2, '0');

      enlace.href = url;

      enlace.download =
        'Contactos_Navidad_' + fecha + '.csv';

      document.body.appendChild(enlace);

      enlace.click();

      document.body.removeChild(enlace);

      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);

    } catch (error) {

      console.error(
        'Error al exportar contactos:',
        error
      );

      Swal.fire({
        icon: 'error',
        title: 'Error al exportar',
        text: 'No se pudo generar el reporte.',
        confirmButtonText: 'Aceptar'
      });

    } finally {

      this.exportando = false;
    }
  }
}
