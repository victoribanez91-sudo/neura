//! Lado nativo de Neura (Windows).
//!
//! Hace solo tres cosas, y las hace con mucho cuidado:
//!  1. Decidir dónde vive la carpeta `NeuraData` (junto al .exe en modo portable).
//!  2. Leer y escribir ahí de forma atómica (módulo `datos`).
//!  3. Recordar tamaño, posición y monitor de la ventana (módulo `ventana`).
//!
//! Toda la lógica de la app está en el código web compartido con la PWA.

mod datos;
mod ventana;

use tauri::Manager;

/// Muestra un cuadro de error nativo (se usa cuando ni siquiera se puede abrir la ventana).
#[cfg(windows)]
fn mensaje_error(titulo: &str, texto: &str) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(
            hwnd: *mut core::ffi::c_void,
            texto: *const u16,
            titulo: *const u16,
            tipo: u32,
        ) -> i32;
    }

    let ancho = |s: &str| -> Vec<u16> {
        OsStr::new(s)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    };
    let t = ancho(texto);
    let c = ancho(titulo);
    // 0x10 = icono de error.
    unsafe {
        MessageBoxW(std::ptr::null_mut(), t.as_ptr(), c.as_ptr(), 0x10);
    }
}

#[cfg(not(windows))]
fn mensaje_error(titulo: &str, texto: &str) {
    eprintln!("{titulo}: {texto}");
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Neura usa el motor web de Windows (WebView2), que viene con Windows 11 y con
    // Windows 10 actualizado. Si faltara, se explica cómo conseguirlo en vez de fallar
    // sin decir nada.
    if tauri::webview_version().is_err() {
        mensaje_error(
            "Neura",
            "Falta el componente \"Microsoft Edge WebView2\", que Neura necesita para funcionar.\n\n\
             Normalmente ya viene con Windows 10 y 11. Puedes instalarlo gratis desde:\n\
             https://developer.microsoft.com/microsoft-edge/webview2/\n\n\
             Después, vuelve a abrir Neura.",
        );
        return;
    }

    let resultado = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let estado = datos::resolver_carpeta(app.handle())?;
            let carpeta = estado.carpeta.clone();
            app.manage(estado);
            app.manage(ventana::Recuerdo::nuevo(carpeta));
            ventana::restaurar(app.handle());
            Ok(())
        })
        .on_window_event(ventana::al_evento)
        .invoke_handler(tauri::generate_handler![
            datos::datos_info,
            datos::datos_leer,
            datos::datos_escribir,
            datos::datos_leer_binario,
            datos::datos_escribir_binario,
            datos::datos_listar,
            datos::datos_borrar,
            datos::datos_abrir_carpeta,
            datos::guardar_archivo,
        ])
        .run(tauri::generate_context!());

    if let Err(e) = resultado {
        mensaje_error("Neura", &format!("No se ha podido iniciar Neura.\n\n{e}"));
    }
}
