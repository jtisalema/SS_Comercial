
import { Component, ElementRef, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AcuerdoservicioService } from 'src/app/services/acuerdoservicio.service';
import { AuthService } from 'src/app/services/auth.service';
import { LoadingService } from 'src/app/services/loading.service';
import { ToastrService } from 'src/app/services/toastr.service';
import Swal from 'sweetalert2';

import * as SpanishLanguage from 'src/assets/Spanish.json';

declare var $: any;

@Component({
  selector: 'app-acuerdoseguimiento',
  templateUrl: './acuerdoseguimiento.component.html',
  styleUrls: ['./acuerdoseguimiento.component.css']
})
export class AcuerdoseguimientoComponent {

  constructor(
    private loadingService: LoadingService,
    private acuerdoservicioService: AcuerdoservicioService,
    private toastrService: ToastrService,
    private authService: AuthService,
    private router: Router
  ) {}

  @ViewChild('dataTableAcuerdos', { static: false })
  tableAcuerdos!: ElementRef;

  lstAcuerdos: any[] = [];

  dtOptions: any;
  dataTable: any;
  userCurrent: any;

  eliminando: boolean = false;

  async ngOnInit() {

    this.userCurrent = await this.authService.getUserInfor();

    // REGISTRAR FUNCIONES PARA DATATABLES
    (window as any).revisarAcuerdo =
      this.revisarAcuerdo.bind(this);

    (window as any).verDocumento =
      this.verDocumento.bind(this);

    (window as any).seguimientoBeneficios =
      this.seguimientoBeneficios.bind(this);

    (window as any).eliminarAcuerdoServicio =
      this.eliminarAcuerdoServicio.bind(this);

    this.consultarIngresos();
  }

  // REVISAR ACUERDO
  revisarAcuerdo(idAcuerdo: any) {

    this.router.navigate([
      '/home/acserv/ingreso',
      idAcuerdo
    ]);
  }

  // VER DOCUMENTO
  verDocumento(id: any) {

    const archivoFirmado = this.lstAcuerdos.find(
      (x: any) => x.id == id
    )?.archivoFirmado;

    if (!archivoFirmado) {

      Swal.fire({
        icon: 'warning',
        title: 'Documento no disponible',
        text: 'El acuerdo no tiene un documento firmado.',
        confirmButtonText: 'Aceptar'
      });

      return;
    }

    const url =
      `https://cotizador.segurossuarez.com/backend/storage/app/acuerdosServicio/${id}/${archivoFirmado}`;

    window.open(url, '_blank');
  }

  // SEGUIMIENTO DE BENEFICIOS
  seguimientoBeneficios(id: any) {

    this.router.navigate([
      '/home/acserv/seguimiento/beneficios',
      id
    ]);
  }

  // ELIMINAR ACUERDO - SOLO ROL 30
  async eliminarAcuerdoServicio(idAcuerdo: any) {

    // EVITAR ELIMINACIONES SIMULTÁNEAS
    if (this.eliminando) {
      return;
    }

    // VALIDAR ROL
    if (this.userCurrent?.idRol != 30) {

      Swal.fire({
        icon: 'error',
        title: 'Acceso denegado',
        text: 'No tiene permisos para eliminar acuerdos de servicio.',
        confirmButtonText: 'Aceptar'
      });

      return;
    }

    // VALIDAR ID DEL ACUERDO
    const id = Number(idAcuerdo);

    if (!Number.isInteger(id) || id <= 0) {

      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'El ID del acuerdo no es válido.',
        confirmButtonText: 'Aceptar'
      });

      return;
    }

    // BUSCAR EL CLIENTE EN EL LISTADO
    const acuerdo = this.lstAcuerdos.find(
      (item: any) => Number(item.id) === id
    );

    const cliente = acuerdo?.cliente || '';

    // SOLICITAR CONFIRMACIÓN
    const resultado = await Swal.fire({

      title: '¿Eliminar acuerdo de servicio?',

      text: cliente
        ? 'Se eliminará el acuerdo de servicio de ' +
          cliente +
          '. Esta acción no se puede deshacer.'
        : 'Se eliminará el acuerdo de servicio seleccionado. ' +
          'Esta acción no se puede deshacer.',

      icon: 'warning',

      showCancelButton: true,

      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',

      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',

      reverseButtons: true,

      focusCancel: true

    });

    // SI NO CONFIRMA, CANCELAR
    if (!resultado.isConfirmed) {
      return;
    }

    this.eliminando = true;

    // MOSTRAR LOADING
    Swal.fire({

      title: 'Borrando acuerdo de servicio...',

      text: 'Se está procesando la eliminación del registro.',

      allowOutsideClick: false,
      allowEscapeKey: false,

      showConfirmButton: false,
      showCancelButton: false,

      didOpen: () => {
        Swal.showLoading();
      }

    });

    // SOLICITUD AL SERVIDOR
    this.acuerdoservicioService
      .eliminarAcuerdoServicio(id)
      .subscribe({

        next: (res: any) => {

          this.eliminando = false;

          // VALIDAR RESPUESTA NEGATIVA
          if (
            res?.success === false ||
            res?.status === false ||
            res?.data?.success === false
          ) {

            Swal.fire({
              icon: 'error',
              title: 'Error al eliminar',
              text: 'No se pudo eliminar el registro.',
              confirmButtonText: 'Aceptar',
              confirmButtonColor: '#3085d6'
            });

            return;
          }

          // RESPUESTA CORRECTA
          Swal.fire({

            icon: 'success',

            title: 'Eliminado correctamente',

            text: 'El acuerdo de servicio se ha borrado correctamente.',

            confirmButtonText: 'Aceptar',

            confirmButtonColor: '#28a745',

            allowOutsideClick: false,
            allowEscapeKey: false

          }).then((confirmacion) => {

            if (confirmacion.isConfirmed) {

              // RECARGAR LA PÁGINA
              window.location.reload();

            }

          });

        },

        error: (error: any) => {

          this.eliminando = false;

          console.error(
            'Error al eliminar acuerdo de servicio:',
            error
          );

          // MENSAJE DE ERROR
          Swal.fire({

            icon: 'error',

            title: 'Error al eliminar',

            text: 'No se pudo eliminar el registro.',

            confirmButtonText: 'Aceptar',

            confirmButtonColor: '#3085d6'

          });

        }

      });
  }

  // CONSULTAR ACUERDOS DE SERVICIO
  consultarIngresos() {

    this.loadingService.showLoading();

    this.acuerdoservicioService
      .obtenerAcuerdosServicio()
      .subscribe({

        next: (res: any) => {

          this.lstAcuerdos = Array.isArray(res?.data)
            ? res.data
            : [];

          this.dtOptions = {

            data: this.lstAcuerdos,

            info: false,

            pageLength: 7,

            lengthChange: false,

            searching: true,

            ordering: true,

            paging: true,

            language: {
              ...this.GetSpanishLanguage()
            },

            responsive: false,

            autoWidth: false,

            scrollX: false,

            columns: [

              // NÚMERO
              {
                title: 'N°',
                data: 'id',
                width: '5%',
                className: 'text-center columna-id'
              },

              // ESTADO
              {
                title: 'Estado',
                data: 'idEstado',
                width: '10%',
                className: 'text-center columna-estado',

                render: (data: any, type: string) => {

                  if (type !== 'display') {
                    return data == null ? '' : String(data);
                  }

                  if (data == 1) {

                    return `
                      <span class="estado-tabla estado-pendiente">
                        Pendiente
                      </span>
                    `;
                  }

                  if (data == 2) {

                    return `
                      <span class="estado-tabla estado-completo">
                        Completo
                      </span>
                    `;
                  }

                  return `
                    <span class="estado-tabla estado-otro">
                      ${this.escaparHTML(data)}
                    </span>
                  `;
                }
              },

              // OPCIONES
              {
                title: 'Opciones',
                data: null,
                width: '14%',
                className: 'text-center columna-opciones',
                searchable: false,
                orderable: false,

                render: (
                  data: any,
                  type: string,
                  full: any
                ) => {

                  if (type !== 'display') {
                    return '';
                  }

                  let botones = '';

                  const id = Number(full.id);

                  if (!Number.isInteger(id) || id <= 0) {
                    return '';
                  }

                  // REVISAR ACUERDO PENDIENTE
                  if (full.idEstado == 1) {

                    botones += `
                      <button
                        type="button"
                        class="accion-tabla accion-editar"
                        title="Revisar acuerdo"
                        aria-label="Revisar acuerdo"
                        onclick="revisarAcuerdo(${id})">

                        <i class="fas fa-edit"></i>

                      </button>
                    `;
                  }

                  // VER DOCUMENTO
                  if (full.idEstado != 1) {

                    botones += `
                      <button
                        type="button"
                        class="accion-tabla accion-documento"
                        title="Ver documento"
                        aria-label="Ver documento"
                        onclick="verDocumento(${id})">

                        <i class="fas fa-file-alt"></i>

                      </button>
                    `;
                  }

                  // SEGUIMIENTO DE BENEFICIOS
                  if (
                    full.idEstado != 1 &&
                    this.userCurrent?.idRol == 30
                  ) {

                    botones += `
                      <button
                        type="button"
                        class="accion-tabla accion-seguimiento"
                        title="Seguimiento de beneficios"
                        aria-label="Seguimiento de beneficios"
                        onclick="seguimientoBeneficios(${id})">

                        <i class="fas fa-search"></i>

                      </button>
                    `;
                  }

                  // ELIMINAR ACUERDO - SOLO ROL 30
                  if (this.userCurrent?.idRol == 30) {

                    botones += `
                      <button
                        type="button"
                        class="accion-tabla accion-eliminar"
                        title="Eliminar acuerdo de servicio"
                        aria-label="Eliminar acuerdo de servicio"
                        onclick="eliminarAcuerdoServicio(${id})">

                        <i class="fas fa-trash-alt"></i>

                      </button>
                    `;
                  }

                  return `
                    <div class="grupo-acciones">
                      ${botones}
                    </div>
                  `;
                }
              },

              // CLIENTE
              {
                title: 'Cliente',
                data: 'cliente',
                width: '25%',
                className: 'columna-cliente',

                render: (data: any, type: string) => {

                  return type === 'display'
                    ? this.escaparHTML(data)
                    : (data == null ? '' : String(data));

                }
              },

              // FECHA DE REGISTRO
              {
                title: 'F. Registro',
                data: 'fechaRegistro',
                width: '11%',
                className: 'text-center columna-fecha',

                render: (data: any, type: string) => {

                  return type === 'display'
                    ? this.escaparHTML(data)
                    : (data == null ? '' : String(data));

                }
              },

              // INICIO DE VIGENCIA
              {
                title: 'Inicio Vigencia',
                data: 'inicioVigencia',
                width: '11%',
                className: 'text-center columna-fecha',

                render: (data: any, type: string) => {

                  return type === 'display'
                    ? this.escaparHTML(data)
                    : (data == null ? '' : String(data));

                }
              },

              // FIN DE VIGENCIA
              {
                title: 'Fin Vigencia',
                data: 'finVigencia',
                width: '11%',
                className: 'text-center columna-fecha',

                render: (data: any, type: string) => {

                  return type === 'display'
                    ? this.escaparHTML(data)
                    : (data == null ? '' : String(data));

                }
              },

              // USUARIO
              {
                title: 'Usuario',
                data: 'usuario',
                width: '13%',
                className: 'columna-usuario',

                render: (data: any, type: string) => {

                  return type === 'display'
                    ? this.escaparHTML(data)
                    : (data == null ? '' : String(data));

                }
              }

            ],

            order: [[0, 'desc']]

          };

          this.dataTable = $(
            this.tableAcuerdos.nativeElement
          );

          // EVITAR DUPLICAR DATATABLES
          if (
            $.fn.DataTable.isDataTable(
              this.tableAcuerdos.nativeElement
            )
          ) {

            this.dataTable.DataTable().destroy();
            this.dataTable.empty();

          }

          // CREAR TABLA
          this.dataTable.DataTable(this.dtOptions);

          this.loadingService.hideLoading();

        },

        error: (error: any) => {

          this.loadingService.hideLoading();

          this.toastrService.error(
            'ERROR',
            'No se pudo obtener los registros!'
          );

          console.error(error);
        }

      });
  }

  // ESCAPAR CARACTERES HTML
  private escaparHTML(valor: any): string {

    const texto = valor == null
      ? ''
      : String(valor);

    return texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  GetSpanishLanguage() {
    return SpanishLanguage;
  }

}
