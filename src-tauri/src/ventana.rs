//! Recuerda tamaño, posición, monitor, maximizado y pantalla completa de la ventana.
//!
//! El estado se guarda en `NeuraData/ventana.json` (así también viaja con la versión
//! portable). Al restaurar se comprueba que la posición guardada cae dentro de algún
//! monitor conectado; si ese monitor ya no está, la ventana se abre centrada.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, Window, WindowEvent};

#[derive(Serialize, Deserialize, Clone, Copy, Default)]
struct EstadoVentana {
    x: i32,
    y: i32,
    ancho: u32,
    alto: u32,
    maximizada: bool,
    completa: bool,
}

pub struct Recuerdo {
    archivo: PathBuf,
    estado: Mutex<Option<EstadoVentana>>,
}

impl Recuerdo {
    pub fn nuevo(carpeta: PathBuf) -> Self {
        Self {
            archivo: carpeta.join("ventana.json"),
            estado: Mutex::new(None),
        }
    }
}

/// Sin geometría guardada que sirva, la ventana se abre con el tamaño de la configuración.
/// En un portátil ese tamaño puede no caber: Windows la pegaría a una esquina con la parte de
/// abajo tras la barra de tareas. Aquí se encoge lo justo para ese monitor y se centra.
fn ajustar_al_monitor(ventana: &WebviewWindow) {
    let Ok(Some(monitor)) = ventana.current_monitor() else {
        return;
    };
    let Ok(actual) = ventana.outer_size() else {
        return;
    };
    let pantalla = monitor.size();
    // Hueco para la barra de tareas y los bordes: como mucho el 92 % del ancho y el 86 % del alto.
    let ancho_max = (f64::from(pantalla.width) * 0.92) as u32;
    let alto_max = (f64::from(pantalla.height) * 0.86) as u32;
    if actual.width > ancho_max || actual.height > alto_max {
        let _ = ventana.set_size(PhysicalSize::new(
            actual.width.min(ancho_max),
            actual.height.min(alto_max),
        ));
    }
    let _ = ventana.center();
}

/// Coloca la ventana donde estaba la última vez y la muestra.
pub fn restaurar(app: &AppHandle) {
    let Some(ventana) = app.get_webview_window("main") else {
        return;
    };
    let recuerdo = app.state::<Recuerdo>();

    let guardado = fs::read_to_string(&recuerdo.archivo)
        .ok()
        .and_then(|t| serde_json::from_str::<EstadoVentana>(&t).ok());

    if guardado.is_none() {
        ajustar_al_monitor(&ventana);
    }
    if let Some(e) = guardado {
        // El centro de la barra de título debe quedar dentro de algún monitor.
        let cx = e.x + (e.ancho as i32) / 2;
        let cy = e.y + 16;
        let visible = ventana
            .available_monitors()
            .map(|monitores| {
                monitores.iter().any(|m| {
                    let p = m.position();
                    let s = m.size();
                    cx >= p.x && cx < p.x + s.width as i32 && cy >= p.y && cy < p.y + s.height as i32
                })
            })
            .unwrap_or(false);

        if visible && e.ancho >= 320 && e.alto >= 320 {
            let _ = ventana.set_size(PhysicalSize::new(e.ancho, e.alto));
            let _ = ventana.set_position(PhysicalPosition::new(e.x, e.y));
        } else {
            // El monitor en el que estaba ya no existe: como la primera vez.
            ajustar_al_monitor(&ventana);
        }
        if e.maximizada {
            let _ = ventana.maximize();
        }
        if e.completa {
            let _ = ventana.set_fullscreen(true);
        }
        if let Ok(mut actual) = recuerdo.estado.lock() {
            *actual = Some(e);
        }
    }
    let _ = ventana.show();
    let _ = ventana.set_focus();
}

fn guardar(recuerdo: &Recuerdo) {
    let Ok(actual) = recuerdo.estado.lock() else {
        return;
    };
    if let Some(e) = *actual {
        if let Ok(texto) = serde_json::to_string_pretty(&e) {
            let _ = fs::write(&recuerdo.archivo, texto);
        }
    }
}

/// Va anotando la geometría "normal" de la ventana (sin maximizar ni pantalla completa)
/// y la escribe a disco al perder el foco y al cerrar.
pub fn al_evento(ventana: &Window, evento: &WindowEvent) {
    if ventana.label() != "main" {
        return;
    }
    let app = ventana.app_handle();
    let Some(recuerdo) = app.try_state::<Recuerdo>() else {
        return;
    };

    match evento {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
            if ventana.is_minimized().unwrap_or(false) {
                return;
            }
            let maximizada = ventana.is_maximized().unwrap_or(false);
            let completa = ventana.is_fullscreen().unwrap_or(false);
            let Ok(mut actual) = recuerdo.estado.lock() else {
                return;
            };
            let mut e = actual.unwrap_or_default();
            e.maximizada = maximizada;
            e.completa = completa;
            if !maximizada && !completa {
                if let (Ok(pos), Ok(tam)) = (ventana.outer_position(), ventana.inner_size()) {
                    if tam.width >= 320 && tam.height >= 320 {
                        e.x = pos.x;
                        e.y = pos.y;
                        e.ancho = tam.width;
                        e.alto = tam.height;
                    }
                }
            }
            *actual = Some(e);
        }
        WindowEvent::Focused(false) | WindowEvent::CloseRequested { .. } => {
            guardar(&recuerdo);
        }
        _ => {}
    }
}
