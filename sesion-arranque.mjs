import {firebaseConfig} from "./config.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Firebase inicia la restauración de Auth al crear esta instancia. La vista
// sigue esperando su callback y el perfil correspondiente antes de usarla.
let sesion;
export function prepararSesion(){
  if (sesion !== undefined) return sesion;
  const llave = firebaseConfig?.apiKey;
  if (!llave || llave.startsWith("PEGA")) return sesion = null;
  const app = initializeApp(firebaseConfig);
  return sesion = {app, inicio:Math.round(performance.now()), auth:getAuth(app)};
}
