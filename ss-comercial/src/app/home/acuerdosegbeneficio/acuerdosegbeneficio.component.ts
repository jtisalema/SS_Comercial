import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AcuerdoservicioService } from 'src/app/services/acuerdoservicio.service';
import { AuthService } from 'src/app/services/auth.service';
import { LoadingService } from 'src/app/services/loading.service';
import { ToastrService } from 'src/app/services/toastr.service';
import Swal from 'sweetalert2';

declare var $: any;

interface NodoSeguimiento {
  data: any;
  children?: NodoSeguimiento[];
  expanded?: boolean;
  leaf?: boolean;
}

@Component({
  selector: 'app-acuerdosegbeneficio',
  templateUrl: './acuerdosegbeneficio.component.html',
  styleUrls: ['./acuerdosegbeneficio.component.css']
})
export class AcuerdosegbeneficioComponent {
  constructor(
    private route: ActivatedRoute,
    private authService: AuthService,
    private loadingService: LoadingService,
    private acuerdoservicioService: AcuerdoservicioService,
    private fb: FormBuilder,
    private toastrService: ToastrService
  ) {}

  idAcuerdo: any;
  userCurrent: any;
  datosAcuerdo: any;
  lstBeneficios: NodoSeguimiento[] = [];
  lstValoresAgregados: NodoSeguimiento[] = [];

  beneficioSelect: NodoSeguimiento | null = null;
  valorAgregadoSelect: NodoSeguimiento | null = null;

  isEditingBeneficio = false;
  isEditingValorAgregado = false;
  guardandoBeneficio = false;
  guardandoValorAgregado = false;
  intentoGuardarBeneficio = false;
  intentoGuardarValorAgregado = false;

  beneficioForm!: FormGroup;
  valorAgregadoForm!: FormGroup;

  ngOnInit(): void {
    this.idAcuerdo = this.route.snapshot.paramMap.get('id');

    this.beneficioForm = this.fb.group({
      id: [''],
      modificado: [''],
      idBeneficio: [''],
      nombreBeneficio: ['', Validators.required],
      detalleBeneficio: ['', Validators.required],
      cantidadBeneficio: [null, [Validators.required, Validators.min(1)]],
      valorBeneficio: [null, [Validators.required, Validators.min(0)]],
      fechaCumplimiento: ['', Validators.required]
    });

    // El valor monetario de valores agregados era opcional en el componente original.
    this.valorAgregadoForm = this.fb.group({
      id: [''],
      modificado: [''],
      idValor: [''],
      nombreValor: ['', Validators.required],
      detalleValor: ['', Validators.required],
      cantidadValor: [null, [Validators.required, Validators.min(1)]],
      valor: [null, Validators.min(0)],
      fechaCumplimiento: ['', Validators.required]
    });

    void this.obtenerUsuario();
  }

  async obtenerUsuario(): Promise<void> {
    try {
      this.userCurrent = await this.authService.getUserInfor();
      if (this.idAcuerdo) {
        await this.cargarDatosAcuerdo();
      }
    } catch (error) {
      this.toastrService.error('ERROR', 'No se pudieron cargar los datos del acuerdo.');
    }
  }

  // Recarga los datos del servidor, conservando las ramas que el usuario tenía abiertas.
  async cargarDatosAcuerdo(
    mostrarCarga: boolean = true,
    expandirBeneficioId: any = null,
    expandirValorAgregadoId: any = null
  ): Promise<void> {
    if (mostrarCarga) this.loadingService.showLoading();
    try {
      const abiertosBeneficios = new Set(
        this.lstBeneficios.filter(nodo => nodo.expanded).map(nodo => String(nodo.data?.id))
      );
      const abiertosValores = new Set(
        this.lstValoresAgregados.filter(nodo => nodo.expanded).map(nodo => String(nodo.data?.id))
      );

      const res: any = await firstValueFrom(
        this.acuerdoservicioService.obtenerDatosAcuerdobyId2(this.idAcuerdo)
      );
      this.datosAcuerdo = res?.data || {};

      this.lstBeneficios = (this.datosAcuerdo.beneficios || []).map((item: any) => ({
        data: item,
        expanded: abiertosBeneficios.has(String(item.id)) ||
          (expandirBeneficioId !== null && String(item.id) === String(expandirBeneficioId)),
        children: (item.detalleBeneficios || []).map((det: any) => ({
          data: det,
          children: [],
          leaf: true
        }))
      }));

      this.lstValoresAgregados = (this.datosAcuerdo.valoresAgregados || []).map((item: any) => ({
        data: item,
        expanded: abiertosValores.has(String(item.id)) ||
          (expandirValorAgregadoId !== null && String(item.id) === String(expandirValorAgregadoId)),
        children: (item.detalleValoresAgregados || []).map((det: any) => ({
          data: det,
          children: [],
          leaf: true
        }))
      }));
    } finally {
      if (mostrarCarga) this.loadingService.hideLoading();
    }
  }

  agregarHijo(item: any): void {
    this.beneficioSelect = item?.node || null;
    this.abrirModalBeneficio(false);
  }

  agregarHijoVA(item: any): void {
    this.valorAgregadoSelect = item?.node || null;
    this.abrirModalValorAgregado(false);
  }

  abrirModalBeneficio(esEdicion: boolean): void {
    this.isEditingBeneficio = esEdicion;
    this.intentoGuardarBeneficio = false;
    if (!esEdicion) {
      this.beneficioForm.reset({
        id: '', modificado: '', idBeneficio: this.beneficioSelect?.data?.id || '',
        nombreBeneficio: '', detalleBeneficio: '', cantidadBeneficio: null,
        valorBeneficio: null, fechaCumplimiento: ''
      });
    }
    $('#beneficioModal').modal('show');
  }

  abrirModalValorAgregado(esEdicion: boolean): void {
    this.isEditingValorAgregado = esEdicion;
    this.intentoGuardarValorAgregado = false;
    if (!esEdicion) {
      this.valorAgregadoForm.reset({
        id: '', modificado: '', idValor: this.valorAgregadoSelect?.data?.id || '',
        nombreValor: '', detalleValor: '', cantidadValor: null,
        valor: null, fechaCumplimiento: ''
      });
    }
    $('#valorAgregadoModal').modal('show');
  }

  cerrarModalBeneficio(): void {
    $('#beneficioModal').modal('hide');
  }

  cerrarModalValorAgregado(): void {
    $('#valorAgregadoModal').modal('hide');
  }

  mostrarErrorBeneficio(campo: string): boolean {
    const control = this.beneficioForm?.get(campo);
    return !!control && control.invalid &&
      (control.touched || control.dirty || this.intentoGuardarBeneficio);
  }

  mostrarErrorValorAgregado(campo: string): boolean {
    const control = this.valorAgregadoForm?.get(campo);
    return !!control && control.invalid &&
      (control.touched || control.dirty || this.intentoGuardarValorAgregado);
  }

  async guardarBeneficio(): Promise<void> {
    if (this.isEditingBeneficio) {
      this.toastrService.error('Aviso', 'La edición de beneficios todavía no está implementada.');
      return;
    }
    await this.crearBeneficio();
  }

  async guardarValorAgregado(): Promise<void> {
    if (this.isEditingValorAgregado) {
      this.toastrService.error('Aviso', 'La edición de valores agregados todavía no está implementada.');
      return;
    }
    await this.crearValorAgregado();
  }

  async crearBeneficio(): Promise<void> {
    this.intentoGuardarBeneficio = true;
    this.beneficioForm.markAllAsTouched();
    if (this.beneficioForm.invalid) {
      this.toastrService.error('Campos incompletos', 'Revisa los campos marcados en el formulario.');
      return;
    }
    const padre = this.beneficioSelect;
    if (!padre?.data?.id) {
      this.toastrService.error('ERROR', 'No se pudo identificar el beneficio principal.');
      return;
    }
    if (this.guardandoBeneficio) return;

    const valores = { ...this.beneficioForm.value };
    const puedeContinuar = await this.validarMonto(padre, valores.valorBeneficio);
    if (!puedeContinuar) return;

    this.guardandoBeneficio = true;
    this.loadingService.showLoading();
    try {
      const formD = new FormData();
      formD.append('idBeneficio', String(padre.data.id));
      formD.append('nombreBeneficio', valores.nombreBeneficio);
      formD.append('detalleBeneficio', valores.detalleBeneficio);
      formD.append('cantidadBeneficio', String(valores.cantidadBeneficio));
      formD.append('valorBeneficio', String(valores.valorBeneficio));
      formD.append('fechaCumplimiento', valores.fechaCumplimiento);

      const res: any = await firstValueFrom(this.acuerdoservicioService.agregarDetalleAcuerdo(formD));

      // Actualización inmediata tras confirmar el guardado (sin recargar la página).
      padre.children = [
        ...(padre.children || []),
        {
          data: { ...valores, id: res?.data, idBeneficio: padre.data.id },
          children: [],
          leaf: true
        }
      ];
      padre.expanded = true;
      padre.leaf = false;
      this.lstBeneficios = [...this.lstBeneficios];
      this.cerrarModalBeneficio();
      this.beneficioForm.reset();
      this.intentoGuardarBeneficio = false;
      this.toastrService.success('Correcto!', 'Detalle de beneficio agregado correctamente.');

      // Sincronización con el servidor para mantener ID, datos y totales oficiales.
      try {
        await this.cargarDatosAcuerdo(false, padre.data.id);
      } catch (_error) {
        this.toastrService.error('Aviso', 'Se guardó el detalle, pero no se pudo actualizar la consulta del servidor.');
      }
    } catch (_error) {
      this.toastrService.error('ERROR', 'No se pudo guardar el detalle de beneficio.');
    } finally {
      this.guardandoBeneficio = false;
      this.loadingService.hideLoading();
    }
  }

  async crearValorAgregado(): Promise<void> {
    this.intentoGuardarValorAgregado = true;
    this.valorAgregadoForm.markAllAsTouched();
    if (this.valorAgregadoForm.invalid) {
      this.toastrService.error('Campos incompletos', 'Revisa los campos marcados en el formulario.');
      return;
    }
    const padre = this.valorAgregadoSelect;
    if (!padre?.data?.id) {
      this.toastrService.error('ERROR', 'No se pudo identificar el valor agregado principal.');
      return;
    }
    if (this.guardandoValorAgregado) return;
    const valores = { ...this.valorAgregadoForm.value };

    this.guardandoValorAgregado = true;
    this.loadingService.showLoading();
    try {
      const formD = new FormData();
      formD.append('idValor', String(padre.data.id));
      formD.append('nombreValor', valores.nombreValor);
      formD.append('detalleValor', valores.detalleValor);
      formD.append('cantidadValor', String(valores.cantidadValor));
      formD.append('valor', String(valores.valor ?? ''));
      formD.append('fechaCumplimiento', valores.fechaCumplimiento);

      const res: any = await firstValueFrom(this.acuerdoservicioService.agregarDetalleAcuerdoVA(formD));
      padre.children = [
        ...(padre.children || []),
        {
          data: { ...valores, id: res?.data, idValor: padre.data.id },
          children: [],
          leaf: true
        }
      ];
      padre.expanded = true;
      padre.leaf = false;
      this.lstValoresAgregados = [...this.lstValoresAgregados];
      this.cerrarModalValorAgregado();
      this.valorAgregadoForm.reset();
      this.intentoGuardarValorAgregado = false;
      this.toastrService.success('Correcto!', 'Detalle de valor agregado agregado correctamente.');

      try {
        await this.cargarDatosAcuerdo(false, null, padre.data.id);
      } catch (_error) {
        this.toastrService.error('Aviso', 'Se guardó el detalle, pero no se pudo actualizar la consulta del servidor.');
      }
    } catch (_error) {
      this.toastrService.error('ERROR', 'No se pudo guardar el detalle de valor agregado.');
    } finally {
      this.guardandoValorAgregado = false;
      this.loadingService.hideLoading();
    }
  }

  async eliminarNodo(item: any): Promise<void> {
    const confirmacion = await Swal.fire({
      title: '¿Está seguro?',
      text: 'Esta acción eliminará el detalle de beneficio.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6'
    });
    if (!confirmacion.isConfirmed) return;

    const padre = this.getPadre(item);
    this.loadingService.showLoading();
    try {
      const formD = new FormData();
      formD.append('idDetalle', String(item.node.data.id));
      await firstValueFrom(this.acuerdoservicioService.quitarDetalleBeneficio(formD));

      // Solo quitar visualmente cuando el servidor haya confirmado la eliminación.
      if (padre) {
        padre.children = (padre.children || []).filter(
          (hijo: NodoSeguimiento) => String(hijo.data?.id) !== String(item.node.data.id)
        );
      }
      this.lstBeneficios = [...this.lstBeneficios];
      this.toastrService.success('Correcto!', 'Detalle de beneficio eliminado correctamente.');
      try {
        await this.cargarDatosAcuerdo(false, padre?.data?.id);
      } catch (_error) {
        this.toastrService.error('Aviso', 'Se eliminó el detalle, pero no se pudo actualizar la consulta del servidor.');
      }
    } catch (_error) {
      this.toastrService.error('ERROR', 'Error al eliminar el detalle de beneficio.');
    } finally {
      this.loadingService.hideLoading();
    }
  }

  async eliminarNodoVA(item: any): Promise<void> {
    const confirmacion = await Swal.fire({
      title: '¿Está seguro?',
      text: 'Esta acción eliminará el detalle de valor agregado.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6'
    });
    if (!confirmacion.isConfirmed) return;

    const padre = this.getPadreVA(item);
    this.loadingService.showLoading();
    try {
      const formD = new FormData();
      formD.append('idDetalle', String(item.node.data.id));
      await firstValueFrom(this.acuerdoservicioService.quitarDetalleValorAgregado(formD));
      if (padre) {
        padre.children = (padre.children || []).filter(
          (hijo: NodoSeguimiento) => String(hijo.data?.id) !== String(item.node.data.id)
        );
      }
      this.lstValoresAgregados = [...this.lstValoresAgregados];
      this.toastrService.success('Correcto!', 'Detalle de valor agregado eliminado correctamente.');
      try {
        await this.cargarDatosAcuerdo(false, null, padre?.data?.id);
      } catch (_error) {
        this.toastrService.error('Aviso', 'Se eliminó el detalle, pero no se pudo actualizar la consulta del servidor.');
      }
    } catch (_error) {
      this.toastrService.error('ERROR', 'Error al eliminar el detalle de valor agregado.');
    } finally {
      this.loadingService.hideLoading();
    }
  }

  obtenerTodosLosHijos(nodos: NodoSeguimiento[]): any[] {
    const resultado: any[] = [];
    nodos.forEach(nodo => {
      (nodo.children || []).forEach(hijo => {
        resultado.push(hijo.data);
        resultado.push(...this.obtenerTodosLosHijos([hijo]));
      });
    });
    return resultado;
  }

  getTotales(padre: any): { cantidad: number; valor: number; ofrecido: number; diferencia: number } {
    if (!padre) return { cantidad: 0, valor: 0, ofrecido: 0, diferencia: 0 };
    const cantidad = (padre.children || []).reduce(
      (acum: number, hijo: any) => acum + Number(hijo.data?.cantidadBeneficio || 0), 0
    );
    const valor = this.getTotalHijos(padre);
    const ofrecido = Number(padre.data?.valorBeneficio || 0);
    return { cantidad, valor, ofrecido, diferencia: ofrecido - valor };
  }

  // Gasto general = suma de los valores de TODOS los detalles (hijos).
  // Ofrecido general = suma de los valores de los beneficios principales (padres).
  get resumenBeneficios(): { ofrecido: number; gasto: number; diferencia: number; cantidad: number } {
    let ofrecido = 0;
    let gasto = 0;
    let cantidad = 0;
    this.lstBeneficios.forEach(padre => {
      ofrecido += Number(padre.data?.valorBeneficio || 0);
      const totales = this.getTotales(padre);
      gasto += totales.valor;
      cantidad += totales.cantidad;
    });
    return { ofrecido, gasto, diferencia: ofrecido - gasto, cantidad };
  }

  // El saldo proyectado del modal se actualiza cuando el usuario escribe un valor.
  get saldoProyectadoBeneficio(): number {
    const totales = this.getTotales(this.beneficioSelect);
    const nuevoValor = Number(this.beneficioForm?.get('valorBeneficio')?.value || 0);
    return totales.diferencia - nuevoValor;
  }

  esUltimoHijo(rowNode: any): boolean {
    const padre = this.getPadre(rowNode);
    const hijos = padre?.children || [];
    return hijos.length > 0 && hijos[hijos.length - 1] === rowNode?.node;
  }

  getPadre(rowNode: any): any {
    if (rowNode?.node?.parent) return rowNode.node.parent;
    return this.lstBeneficios.find(padre =>
      (padre.children || []).some(hijo => hijo === rowNode?.node ||
        String(hijo.data?.id) === String(rowNode?.node?.data?.id))
    ) || null;
  }

  getPadreVA(rowNode: any): any {
    if (rowNode?.node?.parent) return rowNode.node.parent;
    return this.lstValoresAgregados.find(padre =>
      (padre.children || []).some(hijo => hijo === rowNode?.node ||
        String(hijo.data?.id) === String(rowNode?.node?.data?.id))
    ) || null;
  }

  getTotalHijos(padre: any): number {
    return (padre?.children || []).reduce(
      (total: number, hijo: any) => total + Number(hijo.data?.valorBeneficio || 0), 0
    );
  }

  async validarMonto(padre: any, nuevoValor: number): Promise<boolean> {
    const totalConNuevo = this.getTotalHijos(padre) + Number(nuevoValor || 0);
    const limitePadre = Number(padre?.data?.valorBeneficio || 0);
    if (totalConNuevo <= limitePadre) return true;

    const result = await Swal.fire({
      icon: 'warning',
      title: 'Valor excedido',
      text: 'La suma de los detalles superará el valor ofrecido para este beneficio. ¿Desea continuar?',
      showCancelButton: true,
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33'
    });
    return result.isConfirmed;
  }
}
