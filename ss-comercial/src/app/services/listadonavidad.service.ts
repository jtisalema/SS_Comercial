import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ListadonavidadService {

  constructor(private httpClient: HttpClient) { }

 public obtenerContactosNavidad() {

    const URL_API =
      environment.apiUrl + 'navidad/contactos';

    return this.httpClient.get(URL_API);
  }

  // ========================================
  // CREAR CONTACTO
  // ========================================

  public crearContactoNavidad(datos: any) {

    const URL_API =
      environment.apiUrl + 'navidad/contactos';

    return this.httpClient.post(
      URL_API,
      datos
    );
  }

  // ========================================
  // ACTUALIZAR CONTACTO
  // ========================================

  public actualizarContactoNavidad(
    idContacto: number,
    datos: any
  ) {

    const URL_API =
      environment.apiUrl +
      'navidad/contactos/' +
      idContacto;

    return this.httpClient.put(
      URL_API,
      datos
    );
  }

  // ========================================
  // ACTIVAR / INACTIVAR CONTACTO
  // ========================================

  public cambiarEstadoContactoNavidad(
    idContacto: number,
    estado: number
  ) {

    const URL_API =
      environment.apiUrl +
      'navidad/contactos/' +
      idContacto +
      '/estado';

    return this.httpClient.patch(
      URL_API,
      { estado: estado }
    );
  }
}
