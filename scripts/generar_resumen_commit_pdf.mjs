// Genera un PDF resumen del último commit de autenticación.
// Uso: node scripts/generar_resumen_commit_pdf.mjs
import { chromium } from '@playwright/test';
import path from 'node:path';

const SALIDA = path.resolve('RESUMEN_COMMIT_AUTH.pdf');

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 16mm 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: Calibri, Arial, sans-serif;
    color: #222;
    font-size: 10.5pt;
    line-height: 1.35;
  }
  h1 { color: #1F4E79; font-size: 20pt; margin: 0 0 2pt; }
  h2 { color: #1F4E79; font-size: 12pt; margin: 14pt 0 5pt; }
  p { margin: 4pt 0; }
  .sub { color: #595959; font-size: 9.5pt; margin: 0 0 10pt; }
  .box {
    background: #D9EAF7;
    border-left: 4pt solid #1F4E79;
    padding: 8pt 10pt;
    margin: 8pt 0 10pt;
  }
  .frase {
    background: #E2F0D9;
    border-left: 4pt solid #548235;
    padding: 8pt 10pt;
    margin-top: 12pt;
    font-style: italic;
  }
  table { width: 100%; border-collapse: collapse; margin-top: 5pt; }
  th, td { border: 0.5pt solid #B4C6E7; padding: 5pt 6pt; vertical-align: top; }
  th { background: #1F4E79; color: #fff; text-align: left; font-size: 9.5pt; }
  td { font-size: 9.5pt; }
  ul { margin: 4pt 0 4pt 16pt; padding: 0; }
  li { margin: 3pt 0; }
  code { font-family: Consolas, monospace; font-size: 9pt; color: #1F4E79; }
  .small { color: #595959; font-size: 8.5pt; }
</style>
</head>
<body>
  <h1>Resumen del commit 2faa75a</h1>
  <p class="sub">fix(auth): evitar exponer datos personales y JWT en el Login · Burrito FlowOS</p>

  <div class="box">
    <strong>Idea central:</strong> es un cambio de seguridad transparente para el usuario.
    El Login sigue funcionando igual, pero el token viaja menos y contiene solo lo necesario.
  </div>

  <h2>1. Problema que se corrige</h2>
  <ul>
    <li>El JWT estaba <strong>firmado, pero no cifrado</strong>: cualquiera podía decodificarlo y leer <code>nombre</code> y <code>email</code>.</li>
    <li>El gateway borraba el token de la respuesta <strong>solo cuando creaba sesión</strong>. Otras rutas podían reenviarlo al navegador.</li>
  </ul>

  <h2>2. Cambios aplicados</h2>
  <table>
    <tr><th>Archivo</th><th>Cambio</th><th>Razón</th></tr>
    <tr>
      <td>AuthController.js</td>
      <td>El payload pasa de <code>id, nombre, email, rol</code> a <code>id, rol</code>. Se quita un import de bcrypt sin uso.</td>
      <td>Minimizar datos personales. La comparación de contraseña sigue en el modelo.</td>
    </tr>
    <tr>
      <td>authProxy.js</td>
      <td>Sesión solo con <code>POST /login</code> y <code>response.ok</code>. El borrado <code>delete data?.token</code> se ejecuta siempre.</td>
      <td>El JWT queda solo en <code>req.session.token</code>, en el servidor.</td>
    </tr>
    <tr>
      <td>verifyToken.js (gateway + 3 servicios)</td>
      <td>Comentario actualizado: el token decodificado es <code>{ id, rol, iat, exp }</code>.</td>
      <td>Consistencia; ningún controlador usaba <code>email</code> ni <code>nombre</code>.</td>
    </tr>
    <tr>
      <td>dashboardGraphql.test.js</td>
      <td>Nueva aserción: la respuesta del login <strong>no</strong> contiene <code>token</code>. Prueba también <code>/Login/</code>.</td>
      <td>Prueba de regresión y ruta tolerante a mayúsculas/barra final.</td>
    </tr>
  </table>

  <h2>3. Cómo se verifica</h2>
  <p>La prueba GraphQL comprueba que la respuesta no trae el campo <code>token</code>. El flujo de Login, el endpoint <code>POST /api/v1/auth/login</code> y el mensaje <code>Login exitoso</code> no cambiaron.</p>

  <h2>4. Impacto en los entregables</h2>
  <p><strong>Ninguno.</strong> No fue necesario rehacer capturas ni los números de JMeter, ZAP o Clarity. Al contrario: refuerza el hallazgo de ZAP sobre no exponer información de más.</p>

  <div class="frase">
    “Reducimos el JWT a <code>id</code> y <code>rol</code>, garantizamos que el token nunca llegue al navegador porque vive en la sesión del servidor, y agregamos una prueba automática que lo verifica. Es seguridad transparente: el usuario no nota ningún cambio.”
  </div>

  <p class="small">Documento generado desde el commit 2faa75a · Resumen para exposición.</p>
</body>
</html>`;

const navegador = await chromium.launch({ headless: true });
const pagina = await navegador.newPage();
await pagina.setContent(html, { waitUntil: 'load' });
await pagina.pdf({
  path: SALIDA,
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
});
await navegador.close();
console.log(`PDF generado: ${SALIDA}`);
