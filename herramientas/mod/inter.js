// Sustituto de `@fontsource-variable/inter` para el modo sin Node: enlaza la misma hoja de
// estilos del paquete desde jsDelivr (en la app real, Vite la empaqueta y funciona sin red).
const enlace = document.createElement('link');
enlace.rel = 'stylesheet';
enlace.href = 'https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.2.5/index.css';
document.head.appendChild(enlace);
export {};
