//! Acceso a disco de la carpeta `NeuraData`.
//!
//! Reglas:
//!  - Modo portable: si el ejecutable se llama "…portable…" o ya hay una carpeta
//!    `NeuraData` a su lado, los datos van junto al .exe (USB, OneDrive, Google Drive…).
//!  - Versión instalada (o carpeta de solo lectura): datos en la carpeta de datos del
//!    usuario, para que una actualización o desinstalación no los toque.
//!  - Toda escritura es atómica: archivo temporal + volcado a disco + renombrado.
//!  - Antes de sustituir un archivo válido, se conserva como `.bak`.
//!  - Ninguna ruta puede salir de `NeuraData`.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, UNIX_EPOCH};

use base64::Engine;
use serde::Serialize;
use tauri::{AppHandle, Manager, State};

pub struct EstadoDatos {
    pub carpeta: PathBuf,
    pub portable: bool,
}

const LEEME: &str = "NEURA — Carpeta de datos\r\n\
\r\n\
Aquí está todo tu progreso. No borres esta carpeta.\r\n\
\r\n\
  estado.json      Ajustes, niveles, récords, logros y plan de entrenamiento.\r\n\
  partidas\\        El diario de todas tus partidas, un archivo por mes.\r\n\
  copias\\          Copias de seguridad automáticas (archivos .neura).\r\n\
\r\n\
Para llevarte Neura a otro PC, copia el ejecutable junto con esta carpeta.\r\n\
Para pasar tu progreso al iPhone, usa Más > Copias de seguridad > Pasar con QR\r\n\
(o Exportar archivo), o envía al iPhone cualquier archivo .neura de la carpeta\r\n\
\"copias\" y ábrelo allí con Importar archivo.\r\n\
\r\n\
Si usas esta carpeta desde OneDrive o Google Drive, no abras Neura en dos\r\n\
ordenadores a la vez.\r\n";

fn preparar(carpeta: &Path) -> std::io::Result<()> {
    fs::create_dir_all(carpeta.join("partidas"))?;
    fs::create_dir_all(carpeta.join("copias"))?;
    let leeme = carpeta.join("LEEME.txt");
    if !leeme.exists() {
        // Si no se puede escribir el LEEME no pasa nada: no es un dato del usuario.
        let _ = fs::write(&leeme, LEEME);
    }
    Ok(())
}

fn se_puede_escribir(carpeta: &Path) -> bool {
    let prueba = carpeta.join(".prueba-escritura");
    let ok = fs::write(&prueba, b"ok").is_ok();
    let _ = fs::remove_file(&prueba);
    ok
}

/// Decide dónde vive `NeuraData` y la deja creada.
pub fn resolver_carpeta(app: &AppHandle) -> Result<EstadoDatos, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let nombre = exe
        .file_stem()
        .map(|s| s.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let junto = exe
        .parent()
        .map(|p| p.join("NeuraData"))
        .unwrap_or_else(|| PathBuf::from("NeuraData"));

    let quiere_portable = nombre.contains("portable") || junto.is_dir();
    if quiere_portable && preparar(&junto).is_ok() && se_puede_escribir(&junto) {
        return Ok(EstadoDatos {
            carpeta: junto,
            portable: true,
        });
    }

    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("No se encuentra la carpeta de datos del usuario: {e}"))?;
    let carpeta = base.join("NeuraData");
    preparar(&carpeta).map_err(|e| format!("No se ha podido crear la carpeta de datos: {e}"))?;
    Ok(EstadoDatos {
        carpeta,
        portable: false,
    })
}

/// Convierte una ruta relativa en una ruta dentro de `NeuraData`, o falla.
fn ruta_segura(base: &Path, relativa: &str) -> Result<PathBuf, String> {
    const PROHIBIDOS: [char; 7] = [':', '*', '?', '"', '<', '>', '|'];
    if relativa.is_empty() || relativa.len() > 240 {
        return Err("Ruta no válida.".into());
    }
    let mut ruta = base.to_path_buf();
    let mut partes = 0;
    for parte in relativa.split(['/', '\\']) {
        if parte.is_empty() || parte == "." {
            continue;
        }
        if parte == ".."
            || parte.chars().any(|c| c.is_control() || PROHIBIDOS.contains(&c))
            || parte.ends_with(' ')
            || parte.ends_with('.')
        {
            return Err("Ruta no permitida.".into());
        }
        ruta.push(parte);
        partes += 1;
    }
    if partes == 0 || partes > 3 {
        return Err("Ruta no permitida.".into());
    }
    Ok(ruta)
}

fn con_sufijo(ruta: &Path, sufijo: &str) -> PathBuf {
    let mut s = ruta.as_os_str().to_os_string();
    s.push(sufijo);
    PathBuf::from(s)
}

/// ¿Es un JSON bien formado? (solo se respalda como `.bak` lo que está sano).
fn es_json_valido(ruta: &Path) -> bool {
    match fs::read(ruta) {
        Ok(bytes) => serde_json::from_slice::<serde_json::Value>(&bytes).is_ok(),
        Err(_) => false,
    }
}

/// Escritura atómica: temporal + fsync + renombrado (con reintentos por si un programa de
/// sincronización tiene el archivo abierto un instante).
fn escribir_atomico(destino: &Path, bytes: &[u8], respaldar: bool) -> std::io::Result<()> {
    if let Some(padre) = destino.parent() {
        fs::create_dir_all(padre)?;
    }
    let temporal = con_sufijo(destino, ".tmp");
    {
        let mut archivo = fs::File::create(&temporal)?;
        archivo.write_all(bytes)?;
        archivo.sync_all()?;
    }
    if respaldar && destino.exists() && es_json_valido(destino) {
        let _ = fs::copy(destino, con_sufijo(destino, ".bak"));
    }
    let mut ultimo_error = None;
    for intento in 0..8 {
        match fs::rename(&temporal, destino) {
            Ok(()) => return Ok(()),
            Err(e) => {
                ultimo_error = Some(e);
                std::thread::sleep(Duration::from_millis(40 * (intento + 1)));
            }
        }
    }
    let _ = fs::remove_file(&temporal);
    Err(ultimo_error.unwrap_or_else(|| std::io::Error::other("no se ha podido renombrar")))
}

#[derive(Serialize)]
pub struct InfoDatos {
    carpeta: String,
    portable: bool,
    equipo: String,
}

#[derive(Serialize)]
pub struct InfoArchivo {
    nombre: String,
    bytes: u64,
    modificado: u64,
}

#[tauri::command]
pub fn datos_info(estado: State<'_, EstadoDatos>) -> InfoDatos {
    InfoDatos {
        carpeta: estado.carpeta.to_string_lossy().into_owned(),
        portable: estado.portable,
        equipo: std::env::var("COMPUTERNAME").unwrap_or_else(|_| "PC".into()),
    }
}

#[tauri::command]
pub async fn datos_leer(estado: State<'_, EstadoDatos>, ruta: String) -> Result<Option<String>, String> {
    let destino = ruta_segura(&estado.carpeta, &ruta)?;
    match fs::read(&destino) {
        Ok(bytes) => {
            let texto = String::from_utf8_lossy(&bytes);
            // Si alguien editó el archivo con el Bloc de notas puede llevar una marca BOM.
            Ok(Some(texto.trim_start_matches('\u{feff}').to_string()))
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("No se ha podido leer «{ruta}»: {e}")),
    }
}

#[tauri::command]
pub async fn datos_escribir(
    estado: State<'_, EstadoDatos>,
    ruta: String,
    contenido: String,
) -> Result<(), String> {
    let destino = ruta_segura(&estado.carpeta, &ruta)?;
    escribir_atomico(&destino, contenido.as_bytes(), true)
        .map_err(|e| format!("No se ha podido guardar «{ruta}»: {e}"))
}

#[tauri::command]
pub async fn datos_leer_binario(
    estado: State<'_, EstadoDatos>,
    ruta: String,
) -> Result<Option<String>, String> {
    let destino = ruta_segura(&estado.carpeta, &ruta)?;
    match fs::read(&destino) {
        Ok(bytes) => Ok(Some(base64::engine::general_purpose::STANDARD.encode(bytes))),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("No se ha podido leer «{ruta}»: {e}")),
    }
}

#[tauri::command]
pub async fn datos_escribir_binario(
    estado: State<'_, EstadoDatos>,
    ruta: String,
    base64: String,
) -> Result<(), String> {
    let destino = ruta_segura(&estado.carpeta, &ruta)?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64.as_bytes())
        .map_err(|e| format!("Datos no válidos: {e}"))?;
    escribir_atomico(&destino, &bytes, false).map_err(|e| format!("No se ha podido guardar «{ruta}»: {e}"))
}

#[tauri::command]
pub async fn datos_listar(
    estado: State<'_, EstadoDatos>,
    carpeta: String,
) -> Result<Vec<InfoArchivo>, String> {
    let dir = ruta_segura(&estado.carpeta, &carpeta)?;
    let mut salida = Vec::new();
    let entradas = match fs::read_dir(&dir) {
        Ok(e) => e,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(salida),
        Err(e) => return Err(format!("No se ha podido leer la carpeta «{carpeta}»: {e}")),
    };
    for entrada in entradas.flatten() {
        let Ok(meta) = entrada.metadata() else { continue };
        if !meta.is_file() {
            continue;
        }
        let nombre = entrada.file_name().to_string_lossy().into_owned();
        if nombre.ends_with(".tmp") || nombre.ends_with(".bak") {
            continue;
        }
        let modificado = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        salida.push(InfoArchivo {
            nombre,
            bytes: meta.len(),
            modificado,
        });
    }
    Ok(salida)
}

#[tauri::command]
pub async fn datos_borrar(estado: State<'_, EstadoDatos>, ruta: String) -> Result<(), String> {
    let destino = ruta_segura(&estado.carpeta, &ruta)?;
    match fs::remove_file(&destino) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("No se ha podido borrar «{ruta}»: {e}")),
    }
}

/// Abre la carpeta de datos en el Explorador de Windows.
#[tauri::command]
pub async fn datos_abrir_carpeta(estado: State<'_, EstadoDatos>) -> Result<(), String> {
    std::process::Command::new("explorer")
        .arg(&estado.carpeta)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("No se ha podido abrir la carpeta: {e}"))
}

/// Guarda un archivo exportado en la ruta que el usuario ha elegido en el diálogo de
/// "Guardar como" (la única escritura fuera de `NeuraData`, y siempre a petición suya).
#[tauri::command]
pub async fn guardar_archivo(ruta: String, base64: String) -> Result<(), String> {
    let destino = PathBuf::from(&ruta);
    if !destino.is_absolute() {
        return Err("La ruta de destino no es válida.".into());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64.as_bytes())
        .map_err(|e| format!("Datos no válidos: {e}"))?;
    escribir_atomico(&destino, &bytes, false).map_err(|e| format!("No se ha podido guardar el archivo: {e}"))
}
