// Preparación común de las pruebas: en Node no hay IndexedDB, así que se instala una
// implementación en memoria. (En el banco de pruebas del navegador este import es un módulo
// vacío: allí IndexedDB existe de verdad.)
import 'fake-indexeddb/auto';
