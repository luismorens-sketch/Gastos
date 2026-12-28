/**
 * Abre la hoja de compartir del iPhone o, donde no la hay, descarga el archivo.
 * Hay que llamarla directamente desde un toque, con el archivo ya preparado:
 * Safari no deja compartir si antes hay esperas. Devuelve si no se canceló.
 */
export async function entregar(archivo: File): Promise<boolean> {
  // Sin título ni texto: iOS los guardaría como un segundo archivo.
  const datos = { files: [archivo] };
  if (navigator.canShare?.(datos)) {
    try {
      await navigator.share(datos);
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      throw e;
    }
  }
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
